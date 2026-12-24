import { flattenPath } from './geometry';
import type { ColorRef, Paint, PathShape } from './types';

/**
 * The cast's shared light, as pure path helpers (docs/art-style.md). Every form is drawn the same way: a weighted
 * outline in a dark version of its own color, the base, a shadow on the side away from the key light, a highlight
 * towards it, and a thin cool rim on the lower right edge.
 *
 * All of them are one shape, `band`: a strip along a form's edge that is widest where the edge faces `towards` and
 * tapers to nothing where it turns away. It follows the form's own outline, so nothing needs a clipping mask.
 */

type P = readonly [number, number];

/** Where the key light comes from, in degrees (y down, 0 = right, -90 = up): the upper left. */
export const KEY_LIGHT = -128;
/** The side in shadow, opposite the key light. */
export const SHADE_SIDE = KEY_LIGHT + 180;
/** Where the cool rim light catches the edge: low on the right. */
export const RIM_SIDE = 32;

export interface BandOptions {
  /** The direction the widest part of the band faces, in degrees (y down, 0 = right). */
  towards: number;
  /** Width at its widest, in rig units. Positive goes into the form, negative goes outside it. */
  width: number;
  /** Width everywhere else, for an outline that never breaks. Default 0. */
  min?: number;
  /** How far round the form it reaches: the half-angle in degrees where it has tapered away. Default 90. */
  spread?: number;
  /** Moves the band's outer edge into the form, so a rim sits just inside the outline. Default 0. */
  inset?: number;
  /** Points sampled round the outline. Default 48. */
  samples?: number;
}

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Twice the area inside the closed outline `pts`: positive when it is drawn clockwise on screen. */
function winding(pts: readonly P[]): number {
  return pts.reduce((sum, a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0);
}

/** A turn sharper than this many degrees between two flattened edges is a corner, not a curve. */
const CORNER = 35;

const EMPTY_OUTLINE: readonly P[] = Object.freeze([]);
/** Last `(d, count)` outline kept across back-to-back `band` and `inked` calls on the same form. */
let lastOutlineD = '';
let lastOutlineCount = -1;
let lastOutline: readonly P[] = EMPTY_OUTLINE;

/**
 * `count` points spaced evenly along the first subpath of `d`, in drawing order. The point nearest a sharp notch moves
 * onto its corner. Otherwise the points either side of the notch would join up straight across it, outside the form.
 * The returned array and its points are frozen so consecutive calls on the same form can share the last result.
 */
export function outline(d: string, count = 48): readonly P[] {
  if (d === lastOutlineD && count === lastOutlineCount) return lastOutline;
  const flat = flattenPath(d, 16)[0] ?? [];
  const pts: P[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    const last = pts.at(-1);
    const p: P = [flat[i]!, flat[i + 1]!];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-6) pts.push(p);
  }
  const [first, end] = [pts[0], pts.at(-1)];
  if (first && end && pts.length > 1 && Math.hypot(first[0] - end[0], first[1] - end[1]) < 1e-6) pts.pop();
  if (pts.length < 3) {
    lastOutlineD = d;
    lastOutlineCount = count;
    lastOutline = EMPTY_OUTLINE;
    return EMPTY_OUTLINE;
  }
  const lengths = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const total = lengths.reduce((a, b) => a + b, 0);
  const out: P[] = [];
  const turns = new Array<number>(count).fill(CORNER);
  let edge = 0;
  let before = 0;
  for (let k = 0; k < count; k++) {
    const at = (k / count) * total;
    while (edge < pts.length - 1 && before + lengths[edge]! < at) before += lengths[edge++]!;
    const t = (at - before) / lengths[edge]!;
    const [a, b] = [pts[edge]!, pts[(edge + 1) % pts.length]!];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  const inwards = winding(pts) > 0 ? -1 : 1;
  let at = 0;
  pts.forEach((p, i) => {
    const [a, b] = [pts.at(i - 1)!, pts[(i + 1) % pts.length]!];
    const [ax, ay, bx, by] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]];
    const turn = (inwards * Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / rad(1);
    const k = Math.round((at / total) * count) % count;
    if (turn > turns[k]!) [turns[k], out[k]] = [turn, p];
    at += lengths[i]!;
  });
  const frozen = Object.freeze(out.map((p) => Object.freeze(p))) as readonly P[];
  lastOutlineD = d;
  lastOutlineCount = count;
  lastOutline = frozen;
  return frozen;
}

/** Unit normals pointing out of the closed outline `pts`, whichever way round it is drawn. */
export function normals(pts: readonly P[]): P[] {
  const m = pts.length;
  const side = winding(pts) > 0 ? 1 : -1;
  return pts.map((_, i) => {
    const [a, b] = [pts[(i - 1 + m) % m]!, pts[(i + 1) % m]!];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy) || 1;
    return [(side * dy) / len, (-side * dx) / len];
  });
}

/** Cubic segments through `pts`, continuing a path that already stands on the first of them. */
function through(pts: readonly P[]): string {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, e] = [
      pts[Math.max(0, i - 1)]!,
      pts[i]!,
      pts[i + 1]!,
      pts[Math.min(pts.length - 1, i + 2)]!,
    ];
    d += `C${num(b[0] + (c[0] - a[0]) / 6)} ${num(b[1] + (c[1] - a[1]) / 6)} `;
    d += `${num(c[0] - (e[0] - b[0]) / 6)} ${num(c[1] - (e[1] - b[1]) / 6)} ${num(c[0])} ${num(c[1])}`;
  }
  return d;
}

/** How far the form reaches straight in from its edge at each point, along that point's normal. */
function depths(pts: readonly P[], ns: readonly P[]): number[] {
  const m = pts.length;
  return pts.map((p, i) => {
    const dx = -ns[i]![0];
    const dy = -ns[i]![1];
    let near = Infinity;
    for (let j = 0; j < m; j++) {
      // The two edges that meet at the point itself always touch it.
      if (j === i || (j + 1) % m === i) continue;
      const a = pts[j]!;
      const b = pts[(j + 1) % m]!;
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const cross = dx * ey - dy * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const ax = a[0] - p[0];
      const ay = a[1] - p[1];
      const along = (ax * ey - ay * ex) / cross;
      const on = (ax * dy - ay * dx) / cross;
      if (along > 1e-6 && on >= 0 && on <= 1) near = Math.min(near, along);
    }
    return near === Infinity ? 0 : near;
  });
}

/** Whether the point `p` is more than `by` from the closed outline `pts`. */
function clear(p: P, pts: readonly P[], by: number): boolean {
  if (by < 0) return true;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const x = p[0] - a[0];
    const y = p[1] - a[1];
    const on = Math.max(0, Math.min(1, (x * ex + y * ey) / (ex * ex + ey * ey || 1)));
    if ((x - ex * on) ** 2 + (y - ey * on) ** 2 <= by * by) return false;
  }
  return true;
}

/** Whether the straight line from `a` to `b` leaves the closed outline `pts` by more than a hair. */
function leaves(a: P, b: P, pts: readonly P[]): boolean {
  for (let t = 0.05; t < 1; t += 0.1) {
    const p: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    let inside = false;
    for (let i = 0; i < pts.length; i++) {
      const [c, d] = [pts[i]!, pts[(i + 1) % pts.length]!];
      if (c[1] > p[1] !== d[1] > p[1] && p[0] < c[0] + ((d[0] - c[0]) * (p[1] - c[1])) / (d[1] - c[1]))
        inside = !inside;
    }
    if (!inside && clear(p, pts, 0.01)) return true;
  }
  return false;
}

/**
 * Path data for a strip along the edge of the closed form `d` (see BandOptions). Empty if none of it faces that way. A
 * strip that goes into the form stops halfway across it, so it can't come out of a narrow part or a sharp notch, and it
 * turns a sharp corner with one straight cut. Where such a cut would leave the form, the strip ends and starts again.
 */
export function band(d: string, options: BandOptions): string {
  const { towards, width, min = 0, spread = 90, inset = 0, samples = 48 } = options;
  const pts = outline(d, samples);
  if (!pts.length) return '';
  const m = pts.length;
  const ns = normals(pts);
  const [lx, ly] = [Math.cos(rad(towards)), Math.sin(rad(towards))];
  const edge = Math.cos(rad(spread));
  const sign = width < 0 ? -1 : 1;
  const widths = ns.map(([nx, ny]) => {
    const t = Math.max(0, (nx * lx + ny * ly - edge) / (1 - edge));
    return sign * (min + (Math.abs(width) - min) * t * t * (3 - 2 * t));
  });
  const limits = width < 0 ? null : depths(pts, ns).map((depth) => depth / 2);
  const reach = (i: number, to: number) => (limits ? Math.min(to, limits[i]!) : to);
  const move = (i: number, to: number): P => {
    const by = reach(i, to);
    return [pts[i]![0] - ns[i]![0] * by, pts[i]![1] - ns[i]![1] * by];
  };
  /**
   * One long edge of the strip, `by(i)` in from the outline, as smooth stretches. Round a sharp corner the edge would
   * fold back over itself, and beside a sharp tip a point can have no form to move into. Both are left out, and the
   * edge starts a new stretch after them. A point that folds back is nearer the outline than it was moved.
   */
  const free = (i: number, by: number) => {
    const moved = Math.abs(reach(i, by));
    const stuck = moved < 1e-6 && by > 1e-6;
    return !stuck && clear(move(i, by), pts, 0.9 * moved - 1e-6);
  };
  const stretches = (run: readonly number[], by: (i: number) => number): P[][] => {
    const out: P[][] = [[]];
    for (const i of run) {
      if (free(i, by(i))) out.at(-1)!.push(move(i, by(i)));
      else if (out.at(-1)!.length) out.push([]);
    }
    return out.filter((s) => s.length);
  };
  /** The parts of `run` where both long edges can be drawn, cut wherever a line across a gap would leave the form. */
  const pieces = (run: readonly number[]): number[][] => {
    const out: number[][] = [];
    for (const i of run) {
      if (!free(i, inset) || !free(i, inset + widths[i]!)) continue;
      const last = out.at(-1)?.at(-1);
      const cut =
        last === undefined ||
        ((last + 1) % m !== i &&
          (leaves(move(last, inset), move(i, inset), pts) ||
            leaves(move(last, inset + widths[last]!), move(i, inset + widths[i]!), pts)));
      if (cut) out.push([i]);
      else out.at(-1)!.push(i);
    }
    return out.filter((piece) => piece.length > 1);
  };
  const strip = (run: readonly number[]): P[][] => [
    ...stretches(run, () => inset),
    ...stretches([...run].reverse(), (j) => inset + widths[j]!),
  ];
  const path = (sides: P[][]) =>
    `${sides.map((s, j) => `${j ? 'L' : 'M'}${num(s[0]![0])} ${num(s[0]![1])}${through(s)}`).join('')}Z`;
  const start = widths.findIndex((w, i) => w === 0 && widths[(i + 1) % m] !== 0);
  // An outline that never tapers to nothing: the whole ring, with the form itself as its hole.
  if (start < 0) {
    if (widths[0] === 0) return '';
    const ring = (by: (i: number) => number) => {
      const loop = Array.from({ length: m + 1 }, (_, i) => move(i % m, by(i % m)));
      return `M${num(loop[0]![0])} ${num(loop[0]![1])}${through(loop)}Z`;
    };
    return ring(() => inset) + ring((i) => inset + widths[i]!);
  }
  let out = '';
  let run: number[] = [];
  for (let k = 0; k <= m; k++) {
    const i = (start + k) % m;
    run.push(i);
    if (widths[i] !== 0 || run.length === 1) continue;
    if (run.length > 2) {
      const sides = strip(run);
      const whole =
        width < 0 || !sides.some((s, j) => leaves(s.at(-1)!, sides[(j + 1) % sides.length]![0]!, pts));
      out += whole
        ? path(sides)
        : pieces(run)
            .map((piece) => path(strip(piece)))
            .join('');
    }
    run = [i];
  }
  return out;
}

/** The closed form `d` grown by the weighted outline: `thin` towards the light, `thick` on the shaded side. */
export function inked(d: string, thin: number, thick: number, samples = 48): string {
  const pts = outline(d, samples);
  const ns = normals(pts);
  const [lx, ly] = [Math.cos(rad(SHADE_SIDE)), Math.sin(rad(SHADE_SIDE))];
  const grown = pts.map(([x, y], i): P => {
    const [nx, ny] = ns[i]!;
    const w = thin + (thick - thin) * (0.5 + 0.5 * (nx * lx + ny * ly));
    return [x + nx * w, y + ny * w];
  });
  if (!grown.length) return '';
  const loop = [...grown, grown[0]!];
  return `M${num(loop[0]![0])} ${num(loop[0]![1])}${through(loop)}Z`;
}

/** The colors of one material: palette keys, so every costume shades itself. */
export interface Material {
  line: ColorRef;
  base: Paint;
  shade: ColorRef;
  light: ColorRef;
  rim: ColorRef;
}

export interface FormOptions {
  /** Outline weight towards the light and on the shaded side. Pass null to leave the outline out. */
  ink?: readonly [number, number] | null;
  /** Width of the shadow, highlight and rim at their widest, in rig units. 0 leaves one out. */
  shade?: number;
  light?: number;
  rim?: number;
  samples?: number;
}

/** One modelled form: its outline, base, shadow, highlight and rim, back to front. */
export function form(d: string, material: Material, options: FormOptions = {}): PathShape[] {
  const { ink = [0.16, 0.34], shade = 0.9, light = 0.35, rim = 0.16, samples = 48 } = options;
  const strips: [string, ColorRef][] = [
    [shade ? band(d, { towards: SHADE_SIDE, width: shade, spread: 100, samples }) : '', material.shade],
    [
      light ? band(d, { towards: KEY_LIGHT, width: light, spread: 55, inset: light * 0.7, samples }) : '',
      material.light,
    ],
    [
      rim ? band(d, { towards: RIM_SIDE, width: rim, spread: 50, inset: rim * 0.4, samples }) : '',
      material.rim,
    ],
  ];
  return [
    ...(ink ? [{ d: inked(d, ink[0], ink[1], samples), fill: material.line }] : []),
    { d, fill: material.base },
    ...strips.filter(([path]) => path).map(([path, fill]) => ({ d: path, fill })),
  ];
}
