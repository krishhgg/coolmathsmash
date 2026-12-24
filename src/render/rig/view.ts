import { Color, Container, FillGradient, Graphics, GraphicsContext, GraphicsPath, Matrix } from 'pixi.js';
import { MAX_ZOOM } from '../camera';
import { evenOdd, sampleCubic, sampleQuadratic, simplifySubpath, type SubpathSpan } from './geometry';
import { resolveColor } from './svg';
import { resolveSymbol, samplePose } from './sample';
import type { ArtSymbol, FighterArt, Paint, Palette, PropArt } from './types';

/**
 * Built geometry, shared by every view: one GraphicsContext per (symbols table, palette, scale, symbol), so several
 * fighters (and their projectiles) reuse the same tessellated paths.
 */
const cache = new WeakMap<
  Record<string, ArtSymbol>,
  WeakMap<Palette, Map<number, Map<string, GraphicsContext>>>
>();

function toFill(paint: Paint, palette: Palette): string | FillGradient {
  if (typeof paint === 'string') return resolveColor(paint, palette);
  const colorStops = paint.stops.map((s) => ({
    offset: s.offset,
    color: new Color(resolveColor(s.color, palette)).setAlpha(s.alpha ?? 1).toRgbaString(),
  }));
  return paint.type === 'radial'
    ? new FillGradient({
        type: 'radial',
        center: { x: paint.cx, y: paint.cy },
        innerRadius: 0,
        outerCenter: { x: paint.cx, y: paint.cy },
        outerRadius: paint.r,
        colorStops,
        textureSpace: 'global',
      })
    : new FillGradient({
        type: 'linear',
        start: { x: paint.x0, y: paint.y0 },
        end: { x: paint.x1, y: paint.y1 },
        colorStops,
        textureSpace: 'global',
      });
}

/**
 * The furthest a flattened curve may stray from the real one, in screen pixels. Curves are turned into straight steps
 * within this error at the drawn scale, and bones that magnify a symbol pick a higher scale in createRigView.
 */
export const CURVE_ERROR = 0.1;
/** Curve tolerance for HUD portraits, which Pixi draws to a texture once via smoothCurves. */
const ICON_ERROR = 1 / 3;

/** Fraction of the tolerance spent on initial curve sampling; the rest goes to merging steps across curves. */
const SAMPLE_SHARE = 0.04;
/** Minimum cosine of the turn angle between two curves merged as one smooth span (~11.5 degrees). */
const SMOOTH_COS = 0.98;
/** Bone stretch threshold above which createRigView picks a higher-scale cached context. */
const STRETCH_LIMIT_SQ = 1.5 * 1.5;

function unitTangent(dx: number, dy: number): [number, number] | null {
  const len = Math.hypot(dx, dy);
  return len > 1e-9 ? [dx / len, dy / len] : null;
}

function cubicStartTangent(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
): [number, number] | null {
  return unitTangent(x1 - x0, y1 - y0) ?? unitTangent(x2 - x0, y2 - y0) ?? unitTangent(x3 - x0, y3 - y0);
}

function cubicEndTangent(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
): [number, number] | null {
  return unitTangent(x3 - x2, y3 - y2) ?? unitTangent(x3 - x1, y3 - y1) ?? unitTangent(x3 - x0, y3 - y0);
}

function quadStartTangent(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): [number, number] | null {
  return unitTangent(x1 - x0, y1 - y0) ?? unitTangent(x2 - x0, y2 - y0);
}

function quadEndTangent(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): [number, number] | null {
  return unitTangent(x2 - x1, y2 - y1) ?? unitTangent(x2 - x0, y2 - y0);
}

/**
 * Path data as a Pixi path whose curves are flattened into straight steps staying within CURVE_ERROR pixels when drawn
 * at `scale` pixels per unit. Pixi's own adaptive bezier splits every curve at least twice regardless of length, which
 * multiplies vertices on shading bands and ink lines made of short curves.
 */
export function rigPath(d: string, scale = MAX_ZOOM): GraphicsPath {
  return flattenCurves(new GraphicsPath(d), scale);
}

/**
 * Makes the curves of `path` and of paths added to it smooth via Pixi's own smoothness parameter. Used by HUD icons,
 * which are baked to a texture once. For a path nothing has drawn yet.
 */
export function smoothCurves(path: GraphicsPath, scale: number): GraphicsPath {
  const smoothness = 1 - Math.min(0.5, ICON_ERROR / scale);
  for (const { action, data } of path.instructions) {
    if (action === 'bezierCurveTo') data[6] = smoothness;
    else if (action === 'quadraticCurveTo') data[4] = smoothness;
    else if (action === 'addPath') smoothCurves(data[0] as GraphicsPath, scale);
  }
  return path;
}

/**
 * Flattens the curves of `path` into straight steps within CURVE_ERROR screen pixels at `scale` pixels per unit,
 * without introducing self-crossings in tapered strips.
 */
function flattenCurves(path: GraphicsPath, scale: number): GraphicsPath {
  let hasCurves = false;
  for (const { action } of path.instructions) {
    if (action === 'bezierCurveTo' || action === 'quadraticCurveTo') {
      hasCurves = true;
      break;
    }
  }
  if (!hasCurves) return path;

  const safeScale = Number.isFinite(scale) ? Math.min(Math.max(scale, 1e-6), 1e6) : MAX_ZOOM;
  const tol = CURVE_ERROR / safeScale;
  const sampleTol = tol * SAMPLE_SHARE;
  const mergeTol = tol * (1 - SAMPLE_SHARE);
  const src = path.instructions.slice();
  path.clear();

  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  let needMove = true;
  let spans: SubpathSpan[] = [];
  let run: number[] | null = null;
  let prevTx = 0;
  let prevTy = 0;
  let hasPrevTan = false;

  const flushRun = () => {
    if (!run) return;
    spans.push({ pts: run, curved: true });
    run = null;
    hasPrevTan = false;
  };

  const flushSubpath = (closed: boolean) => {
    flushRun();
    if (!spans.length) return;
    const origCount = spans.length;
    const anyCurved = spans.some((s) => s.curved);
    if (anyCurved && closed && (Math.abs(curX - startX) > 1e-9 || Math.abs(curY - startY) > 1e-9)) {
      spans.push({ pts: [curX, curY, startX, startY], curved: false });
    }
    const simplified = anyCurved ? simplifySubpath(spans, mergeTol) : spans.map((s) => s.pts);
    if (needMove) {
      path.moveTo(simplified[0]![0]!, simplified[0]![1]!);
      needMove = false;
    }
    for (let s = 0; s < origCount; s++) {
      const pts = simplified[s]!;
      for (let i = 2; i < pts.length; i += 2) {
        path.lineTo(pts[i]!, pts[i + 1]!);
      }
    }
    spans = [];
  };

  const beginCurve = (inTan: [number, number]): number[] => {
    if (run && hasPrevTan && prevTx * inTan[0] + prevTy * inTan[1] < SMOOTH_COS) {
      flushRun();
    }
    if (!run) run = [curX, curY];
    return run;
  };

  for (const inst of src) {
    const { action, data } = inst;
    if (action === 'bezierCurveTo') {
      const [x1, y1, x2, y2, x3, y3] = data as number[];
      const x0 = curX;
      const y0 = curY;
      const inTan = cubicStartTangent(x0, y0, x1!, y1!, x2!, y2!, x3!, y3!);
      if (!inTan) continue;
      sampleCubic(beginCurve(inTan), x0, y0, x1!, y1!, x2!, y2!, x3!, y3!, sampleTol);
      curX = x3!;
      curY = y3!;
      const outTan = cubicEndTangent(x0, y0, x1!, y1!, x2!, y2!, x3!, y3!);
      if (outTan) {
        prevTx = outTan[0];
        prevTy = outTan[1];
        hasPrevTan = true;
      } else {
        hasPrevTan = false;
      }
    } else if (action === 'quadraticCurveTo') {
      const [x1, y1, x2, y2] = data as number[];
      const x0 = curX;
      const y0 = curY;
      const inTan = quadStartTangent(x0, y0, x1!, y1!, x2!, y2!);
      if (!inTan) continue;
      sampleQuadratic(beginCurve(inTan), x0, y0, x1!, y1!, x2!, y2!, sampleTol);
      curX = x2!;
      curY = y2!;
      const outTan = quadEndTangent(x0, y0, x1!, y1!, x2!, y2!);
      if (outTan) {
        prevTx = outTan[0];
        prevTy = outTan[1];
        hasPrevTan = true;
      } else {
        hasPrevTan = false;
      }
    } else if (action === 'lineTo') {
      flushRun();
      const x = data[0] as number;
      const y = data[1] as number;
      if (x !== curX || y !== curY) {
        spans.push({ pts: [curX, curY, x, y], curved: false });
        curX = x;
        curY = y;
      }
    } else if (action === 'moveTo') {
      flushSubpath(false);
      path.instructions.push(inst);
      curX = startX = data[0] as number;
      curY = startY = data[1] as number;
      needMove = false;
    } else if (action === 'closePath') {
      flushSubpath(true);
      path.instructions.push(inst);
      curX = startX;
      curY = startY;
      needMove = true;
    } else {
      flushSubpath(false);
      path.instructions.push(inst);
      needMove = false;
      if (action === 'arcToSvg') {
        curX = data[5] as number;
        curY = data[6] as number;
      }
    }
  }
  flushSubpath(false);
  return path;
}

/** The per-scale context maps for one symbols table in `palette`. */
function contextsByScale(
  symbols: Record<string, ArtSymbol>,
  palette: Palette,
): Map<number, Map<string, GraphicsContext>> {
  let byPalette = cache.get(symbols);
  if (!byPalette)
    cache.set(symbols, (byPalette = new WeakMap<Palette, Map<number, Map<string, GraphicsContext>>>()));
  let byScale = byPalette.get(palette);
  if (!byScale) byPalette.set(palette, (byScale = new Map<number, Map<string, GraphicsContext>>()));
  return byScale;
}

function contextsAt(
  byScale: Map<number, Map<string, GraphicsContext>>,
  scale: number,
): Map<string, GraphicsContext> {
  let contexts = byScale.get(scale);
  if (!contexts) byScale.set(scale, (contexts = new Map<string, GraphicsContext>()));
  return contexts;
}

/** The contexts built so far for one symbols table in `palette`, smooth at `scale` pixels per unit. */
function builtContexts(
  symbols: Record<string, ArtSymbol>,
  palette: Palette,
  scale: number,
): Map<string, GraphicsContext> {
  return contextsAt(contextsByScale(symbols, palette), scale);
}

/** The shared GraphicsContext drawing `name` (a path symbol) in `palette`, smooth at `scale` pixels per unit. */
export function symbolContext(
  symbols: Record<string, ArtSymbol>,
  name: string,
  palette: Palette,
  scale = MAX_ZOOM,
): GraphicsContext {
  return contextIn(builtContexts(symbols, palette, scale), symbols, name, palette, scale);
}

/**
 * symbolContext for a view that asks every frame: it keeps `contexts`, which must be builtContexts of the same
 * `symbols`, `palette` and `scale`, instead of looking them up each time.
 */
function contextIn(
  contexts: Map<string, GraphicsContext>,
  symbols: Record<string, ArtSymbol>,
  name: string,
  palette: Palette,
  scale: number,
): GraphicsContext {
  let ctx = contexts.get(name);
  if (ctx) return ctx;
  ctx = new GraphicsContext();
  const sym = symbols[name];
  if (!Array.isArray(sym)) throw new Error(`symbol ${name} is not a path symbol`);
  for (const shape of sym) {
    if (shape.fill !== undefined) {
      const fill = toFill(shape.fill, palette);
      for (const [outer = '', ...holes] of evenOdd(shape.d)) {
        ctx.beginPath().path(rigPath(outer, scale)).fill(fill);
        if (holes.length)
          ctx
            .beginPath()
            .path(rigPath(holes.join(''), scale))
            .cut();
      }
    }
    if (shape.stroke)
      ctx.path(rigPath(shape.d, scale)).stroke({
        width: shape.stroke.width,
        color: resolveColor(shape.stroke.color, palette),
        cap: 'round',
        join: 'round',
      });
  }
  contexts.set(name, ctx);
  return ctx;
}

const EMPTY = new GraphicsContext();

export interface RigView {
  /** Rig space: origin at the feet, y down, facing right. The renderer positions, scales and mirrors it. */
  container: Container;
  /** The `under` slots (Slot.under), in the same rig space: whoever draws the rig places this with `container`. */
  under: Container;
  /** Shows `clip` at `frame` (frames since the action began) with flicker driven by `globalFrame`. */
  pose(clip: string, frame: number, globalFrame: number): void;
  /** Switches costume; unknown names fall back to `default`. */
  setPalette(name: string): void;
}

/** `scale` is the largest size it will be drawn at, in pixels per unit: the closest match camera unless told. */
export function createRigView(art: FighterArt, palette = 'default', scale = MAX_ZOOM): RigView {
  const container = new Container({ sortableChildren: true });
  const under = new Container({ sortableChildren: true });
  const graphics = art.rig.slots.map((slot, i) => {
    const g = new Graphics(EMPTY);
    g.zIndex = i;
    g.visible = false;
    return (slot.under ? under : container).addChild(g);
  });
  const matrix = new Matrix();
  let costume = art.palettes[palette] ? palette : 'default';
  let colors = art.palettes[costume] ?? art.palettes.default;
  let byScale = contextsByScale(art.rig.symbols, colors);
  let contexts = contextsAt(byScale, scale);
  let last: [string, number, number] = ['idle', 0, 0];
  const pose = (clip: string, frame: number, globalFrame: number) => {
    last = [clip, frame, globalFrame];
    const p = samplePose(art, clip, frame, globalFrame, costume);
    art.rig.slots.forEach((slot, i) => {
      const g = graphics[i]!;
      const name = p.symbols[slot.name];
      g.visible = name !== null && name !== undefined;
      if (!g.visible) return;
      const w = p.world[slot.bone]!;
      const stretchSq = Math.max(w.a * w.a + w.b * w.b, w.c * w.c + w.d * w.d);
      let target = contexts;
      let drawn = scale;
      if (stretchSq > STRETCH_LIMIT_SQ) {
        const stretch = Math.sqrt(stretchSq);
        let mult = 2;
        while (mult < stretch && mult < 32) mult *= 2;
        drawn = scale * mult;
        target = contextsAt(byScale, drawn);
      }
      g.context = contextIn(target, art.rig.symbols, name!, colors, drawn);
      g.setFromMatrix(matrix.set(w.a, w.b, w.c, w.d, w.tx, w.ty));
      g.zIndex = p.z[slot.name]!;
    });
  };
  pose('idle', 0, 0);
  return {
    container,
    under,
    pose,
    setPalette(name) {
      costume = art.palettes[name] ? name : 'default';
      colors = art.palettes[costume] ?? art.palettes.default;
      byScale = contextsByScale(art.rig.symbols, colors);
      contexts = contextsAt(byScale, scale);
      pose(...last);
    },
  };
}

export interface PropView {
  container: Container;
  /** Advances the prop's flicker on the match clock. */
  update(globalFrame: number): void;
}

/**
 * A projectile or prop from `art.projectiles`, drawn with the fighter's costume, facing right: its `symbol`, or
 * another of its symbols (its `front`).
 */
export function createPropView(
  art: FighterArt,
  name: string,
  palette = 'default',
  symbol?: string,
): PropView {
  const prop = art.projectiles?.[name];
  if (!prop) throw new Error(`fighter has no projectile art ${name}`);
  return propView(art, prop, palette, symbol);
}

/**
 * One of the fighter's prop drawings (a projectile, its reticle), drawn with the fighter's costume, facing right: its
 * `symbol`, or another of its symbols (a projectile's `front`).
 */
export function propView(
  art: FighterArt,
  prop: PropArt,
  palette = 'default',
  symbol?: string,
  scale = MAX_ZOOM,
): PropView {
  const shown = symbol ?? prop.symbol;
  const colors = art.palettes[palette] ?? art.palettes.default;
  const drawn = scale * prop.scale;
  const contexts = builtContexts(prop.symbols, colors, drawn);
  const g = new Graphics(EMPTY);
  g.scale.set(prop.scale);
  const container = new Container();
  container.addChild(g);
  const update = (globalFrame: number) => {
    const leaf = resolveSymbol(prop.symbols, shown, globalFrame);
    g.visible = leaf !== null;
    if (leaf) g.context = contextIn(contexts, prop.symbols, leaf, colors, drawn);
  };
  update(0);
  return { container, update };
}
