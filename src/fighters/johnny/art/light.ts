import {
  KEY_LIGHT,
  RIM_SIDE,
  SHADE_SIDE,
  band as drawBand,
  inked as drawInked,
  normals,
  outline,
  type BandOptions,
  type Material,
} from '../../../render/rig/shade';
import type { ColorRef, LinearGradient, Paint, PathShape, RadialGradient } from '../../../render/rig/types';
import { transformPath } from '../../../render/rig/geometry';
import type { Affine } from '../../../render/rig/sample';
import { ellipse, poly, smooth, type P } from './shapes';

/**
 * How Johnny's forms are lit (docs/art-style.md): the shared helpers of `src/render/rig/shade.ts`, plus the few things
 * a muscle man needs on top of them, a second, deeper shadow, limbs that keep the light when they turn, and creases
 * and strands that taper.
 */

/** A material with a second, deeper shadow for the edge that turns furthest from the light. */
export interface Tone extends Material {
  deep: ColorRef;
}

export interface Light {
  /** Width of the shadow, the deeper shadow, the highlight and the rim at their widest. 0 leaves one out. */
  shade?: number;
  deep?: number;
  light?: number;
  rim?: number;
  /** How far round the form the shadow reaches, as `BandOptions.spread`. */
  spread?: number;
  /** How far the bone this hangs on is turned (degrees), so its shading still faces the key light on screen. */
  turn?: number;
  samples?: number;
}

/**
 * His near and far limbs, and his faces, are the same forms in other colours, so each strip and outline is worked out
 * once and shared.
 */
const DRAWN = new Map<string, string>();
function once(key: string, draw: () => string): string {
  let d = DRAWN.get(key);
  if (d === undefined) DRAWN.set(key, (d = draw()));
  return d;
}
const band = (d: string, o: BandOptions) =>
  once(`band ${o.towards} ${o.width} ${o.spread} ${o.inset} ${o.min} ${o.samples} ${d}`, () =>
    drawBand(d, o),
  );
export const inked = (d: string, thin: number, thick: number, samples = 48) =>
  once(`inked ${thin} ${thick} ${samples} ${d}`, () => drawInked(d, thin, thick, samples));

export const fill = (d: string, color: Paint): PathShape => ({ d, fill: color });
export const line = (d: string, color: ColorRef, width: number): PathShape => ({
  d,
  stroke: { color, width },
});

/** The strips of light and shadow over the closed form `d`, without its base or its outline. */
export function strips(d: string, m: Tone, o: Light = {}): PathShape[] {
  const { shade = 0, deep = 0, light = 0, rim = 0, spread = 105, turn = 0, samples = 40 } = o;
  const out: [string, ColorRef][] = [];
  if (shade && m.shade !== m.base)
    out.push([band(d, { towards: SHADE_SIDE - turn, width: shade, spread, samples }), m.shade]);
  if (deep && m.deep !== m.shade)
    out.push([band(d, { towards: SHADE_SIDE - turn, width: deep, spread: spread * 0.72, samples }), m.deep]);
  if (light)
    out.push([
      band(d, { towards: KEY_LIGHT - turn, width: light, spread: 52, inset: light * 0.75, samples }),
      m.light,
    ]);
  if (rim)
    out.push([
      band(d, { towards: RIM_SIDE - turn, width: rim, spread: 48, inset: rim * 0.3, samples }),
      m.rim,
    ]);
  return out.filter(([path]) => path).map(([path, color]) => fill(path, color));
}

/** The outline of `d` alone, as a ring with the form as its hole, to draw over shading that runs up to the edge. */
export const ring = (d: string, ink: readonly [number, number], color: ColorRef, samples = 48): PathShape =>
  fill(inked(d, ink[0], ink[1], samples) + d, color);

/** A whole form: its outline underneath, its base and its strips. */
export const modelled = (
  d: string,
  m: Tone,
  ink: readonly [number, number] | null,
  o: Light = {},
): PathShape[] => [
  ...(ink ? [fill(inked(d, ink[0], ink[1], o.samples ?? 40), m.line)] : []),
  fill(d, m.base),
  ...strips(d, m, o),
];

/** `inked`, stopped at the floor: nothing of it is drawn below `floor`, so a boot's sole is flat. */
export const soled = (d: string, thin: number, thick: number, floor: number, samples = 56): string =>
  once(`soled ${thin} ${thick} ${floor} ${samples} ${d}`, () => drawSoled(d, thin, thick, floor, samples));
function drawSoled(d: string, thin: number, thick: number, floor: number, samples: number): string {
  const pts = outline(d, samples);
  const ns = normals(pts);
  const a = (SHADE_SIDE * Math.PI) / 180;
  const grown = pts.map(([x, y], i): P => {
    const [nx, ny] = ns[i]!;
    const w = thin + (thick - thin) * (0.5 + 0.5 * (nx * Math.cos(a) + ny * Math.sin(a)));
    return [x + nx * w, Math.min(floor, y + ny * w)];
  });
  return poly(grown);
}

/**
 * A stroke that swells to `width` in the middle and tapers to a point at both ends, along the curve through `points`:
 * creases, strands of hair and folds. `peak` (0 to 1) is where along it the stroke is widest.
 */
export function taper(points: readonly P[], width: number, peak = 0.5): string {
  const steps = 5;
  const path: [number, number][] = [];
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = i ? 1 : 0; s <= steps; s++) {
      const t = s / steps;
      const f = (k: 0 | 1) =>
        0.5 *
        (2 * p1[k] +
          (p2[k] - p0[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      path.push([f(0), f(1)]);
    }
  }
  const last = path.length - 1;
  const side = (sign: 1 | -1): P[] =>
    path.map(([x, y], i) => {
      const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(last, i + 1)]!];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const len = Math.hypot(dx, dy) || 1;
      const u = i / last;
      const w =
        (width / 2) * Math.sin(Math.PI * (u < peak ? u / (2 * peak) : 1 - (1 - u) / (2 * (1 - peak))));
      return [x - (dy / len) * w * sign, y + (dx / len) * w * sign];
    });
  const [one, other] = [side(1), side(-1).slice(1, -1).reverse()];
  const loop = [...one, ...other];
  return smooth(loop.map(([x, y], i): P => (i === 0 || i === last ? [x, y, 0] : [x, y])));
}

export const linear = (
  from: readonly [number, number],
  to: readonly [number, number],
  stops: readonly (readonly [number, ColorRef, number?])[],
): LinearGradient => ({
  type: 'linear',
  x0: from[0],
  y0: from[1],
  x1: to[0],
  y1: to[1],
  stops: stops.map(([offset, color, alpha]) => ({
    offset,
    color,
    ...(alpha === undefined ? {} : { alpha }),
  })),
});

export const radial = (
  cx: number,
  cy: number,
  r: number,
  stops: readonly (readonly [number, ColorRef, number?])[],
): RadialGradient => ({
  type: 'radial',
  cx,
  cy,
  r,
  stops: stops.map(([offset, color, alpha]) => ({
    offset,
    color,
    ...(alpha === undefined ? {} : { alpha }),
  })),
});

/** `shapes` moved by `m`, a turn or a shift: their paths and the gradients in them. */
export function placed(shapes: readonly PathShape[], m: Affine): PathShape[] {
  const at = (x: number, y: number): [number, number] => [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty];
  const moved = (paint: Paint): Paint => {
    if (typeof paint === 'string') return paint;
    if (paint.type === 'radial') {
      const [cx, cy] = at(paint.cx, paint.cy);
      return { ...paint, cx, cy };
    }
    const [[x0, y0], [x1, y1]] = [at(paint.x0, paint.y0), at(paint.x1, paint.y1)];
    return { ...paint, x0, y0, x1, y1 };
  };
  return shapes.map((shape) => ({
    ...shape,
    d: transformPath(shape.d, m),
    ...(shape.fill !== undefined && { fill: moved(shape.fill) }),
  }));
}

/** A round glow of `color`, `alpha` strong in the middle and gone at its edge. */
export const glow = (x: number, y: number, r: number, color: ColorRef, alpha = 0.7): PathShape => ({
  d: ellipse(x, y, r),
  fill: radial(x, y, r, [
    [0, color, alpha],
    [0.45, color, alpha * 0.45],
    [1, color, 0],
  ]),
});
