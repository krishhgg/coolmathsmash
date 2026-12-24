import type { Paint, PathShape } from '../../../render/rig/types';
import { band, inked, KEY_LIGHT, RIM_SIDE, SHADE_SIDE } from '../../../render/rig/shade';

/**
 * Path builders for Bob's parts, in rig units (y down). Outlines are closed Catmull-Rom curves through a few anchors, the
 * way an artist pulls a brush stroke through a handful of points.
 */

export type P = readonly [number, number];

const K = 0.5523;
export const n = (v: number) => String(Math.round(v * 1000) / 1000);
const pt = ([x, y]: P) => `${n(x)} ${n(y)}`;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Ellipse centred at (x, y), turned `rot` degrees. */
export function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): string {
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const at = (u: number, v: number) => `${n(x + u * rx * c - v * ry * s)} ${n(y + u * rx * s + v * ry * c)}`;
  return [
    `M${at(1, 0)}`,
    `C${at(1, K)} ${at(K, 1)} ${at(0, 1)}`,
    `C${at(-K, 1)} ${at(-1, K)} ${at(-1, 0)}`,
    `C${at(-1, -K)} ${at(-K, -1)} ${at(0, -1)}`,
    `C${at(K, -1)} ${at(1, -K)} ${at(1, 0)}Z`,
  ].join('');
}

/** Straight-edged polygon. */
export function poly(points: readonly P[]): string {
  return `M${points.map(pt).join('L')}Z`;
}

/** Cubic segments through `points`, starting where the path already stands; `t` below 1 tightens the corners. */
function through(points: readonly P[], t = 1): string {
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[Math.max(0, i - 1)]!;
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[i + 1]!;
    const [x3, y3] = points[Math.min(points.length - 1, i + 2)]!;
    d += `C${pt([x1 + ((x2 - x0) / 6) * t, y1 + ((y2 - y0) / 6) * t])} ${pt([x2 - ((x3 - x1) / 6) * t, y2 - ((y3 - y1) / 6) * t])} ${pt([x2, y2])}`;
  }
  return d;
}

/** Smooth closed curve through `points`; `t` below 1 tightens the corners. */
export function blob(points: readonly P[], t = 1): string {
  const m = points.length;
  const at = (i: number) => points[((i % m) + m) % m]!;
  let d = `M${pt(at(0))}`;
  for (let i = 0; i < m; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + 1);
    const [x3, y3] = at(i + 2);
    d += `C${pt([x1 + ((x2 - x0) / 6) * t, y1 + ((y2 - y0) / 6) * t])} ${pt([x2 - ((x3 - x1) / 6) * t, y2 - ((y3 - y1) / 6) * t])} ${pt([x2, y2])}`;
  }
  return `${d}Z`;
}

/** A closed outline made of smooth sides that meet in corners. Each side is a list of points. */
export function sides(...runs: (readonly P[])[]): string {
  return `${runs.map((run, i) => `${i ? 'L' : 'M'}${pt(run[0]!)}${through(run)}`).join('')}Z`;
}

/** Smooth open curve through `points`, for strokes. */
export function curve(points: readonly P[], t = 1): string {
  return `M${pt(points[0]!)}${through(points, t)}`;
}

/** Open polyline, for strokes. */
export function line(points: readonly P[]): string {
  return `M${points.map(pt).join('L')}`;
}

/** Rotates points `a` degrees clockwise, then moves them by (x, y). */
export function place(points: readonly P[], a: number, x: number, y: number): P[] {
  const [c, s] = [Math.cos(rad(a)), Math.sin(rad(a))];
  return points.map(([px, py]) => [px * c - py * s + x, px * s + py * c + y] as const);
}

/** `points` moved off their line by `by(t)`, `t` running 0 to 1 along it. */
function beside(points: readonly P[], by: (t: number) => number): P[] {
  const last = points.length - 1;
  return points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)]!;
    const [bx, by_] = points[Math.min(last, i + 1)]!;
    const len = Math.hypot(bx - ax, by_ - ay) || 1;
    const d = by(i / last);
    return [x + ((by_ - ay) / len) * d, y - ((bx - ax) / len) * d];
  });
}

/**
 * A brush line through `points`: `width` at its thickest, which sits `peak` of the way along, drawn to a point at both
 * ends. `blunt` keeps that share of the width at the ends instead.
 */
export function taper(points: readonly P[], width: number, peak = 0.5, blunt = 0): string {
  const half = (t: number) => {
    const u = t < peak ? t / (peak || 1) : (1 - t) / (1 - peak || 1);
    return (width / 2) * (blunt + (1 - blunt) * Math.sin((Math.PI / 2) * u));
  };
  const [a, b] = [beside(points, half), beside(points, (t) => -half(t))];
  return blunt ? blob([...a, ...b.reverse()], 0.9) : blob([...a, ...b.slice(1, -1).reverse()]);
}

/** A capsule between two points with radii r0 and r1, for sticks, fingers and straps. */
export function capsule(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): string {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const arc = (x: number, y: number, r: number, from: number): P[] =>
    Array.from({ length: 5 }, (_, i) => {
      const t = from + (Math.PI * i) / 4;
      return [x + r * Math.cos(t), y + r * Math.sin(t)];
    });
  return sides(arc(x1, y1, r1, a - Math.PI / 2), arc(x0, y0, r0, a + Math.PI / 2));
}

/**
 * A round form standing along +y, such as a chest or a sleeve: how far its left and right edges reach at each height, and
 * how far its rings sag in the middle, the way hoops do on a barrel seen from a little above.
 */
export interface Barrel {
  /** [y, left x, right x] from top to bottom. */
  edges: readonly (readonly [number, number, number])[];
  bow: number;
}

/** The left (`side` 1) or right (2) edge of `b` at height `y`, smooth between its given heights. */
function edgeAt(b: Barrel, y: number, side: 1 | 2): number {
  const e = b.edges;
  let i = 0;
  while (i < e.length - 2 && y > e[i + 1]![0]) i++;
  const [p0, p1, p2, p3] = [e[Math.max(0, i - 1)]!, e[i]!, e[i + 1]!, e[Math.min(e.length - 1, i + 2)]!];
  const h = p2[0] - p1[0];
  const t = Math.max(0, Math.min(1, (y - p1[0]) / h));
  const m1 = ((p2[side] - p0[side]) / (p2[0] - p0[0] || 1)) * h;
  const m2 = ((p3[side] - p1[side]) / (p3[0] - p1[0] || 1)) * h;
  const [t2, t3] = [t * t, t * t * t];
  return (
    (2 * t3 - 3 * t2 + 1) * p1[side] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[side] + (t3 - t2) * m2
  );
}

type Across = number | ((y: number) => number);
const across = (u: Across, y: number) => (typeof u === 'number' ? u : u(y));

/** The point `u` of the way across `b` (0 left, 1 right) on the ring at height `y`. */
export function onBarrel(b: Barrel, u: number, y: number): P {
  const [l, r] = [edgeAt(b, y, 1), edgeAt(b, y, 2)];
  return [l + (r - l) * u, y + b.bow * 4 * u * (1 - u)];
}

/**
 * The part of `b` between the rings at `y0` and `y1`, from `u0` to `u1` of the way across, with `steps` curves to a whole
 * ring and one to every `rise` down its sides.
 */
export function wrap(
  b: Barrel,
  y0: number,
  y1: number,
  u0: Across = 0,
  u1: Across = 1,
  steps = 5,
  rise = 0.45,
): string {
  const middle = (y0 + y1) / 2;
  const arcs = Math.max(1, Math.round(steps * (across(u1, middle) - across(u0, middle))));
  const ring = (y: number): P[] => {
    const [a, c] = [across(u0, y), across(u1, y)];
    return Array.from({ length: arcs + 1 }, (_, i) => onBarrel(b, a + ((c - a) * i) / arcs, y));
  };
  const rows = Math.max(1, Math.round((y1 - y0) / rise));
  const down = (u: Across): P[] =>
    Array.from({ length: rows + 1 }, (_, i) => {
      const y = y0 + ((y1 - y0) * i) / rows;
      return onBarrel(b, across(u, y), y);
    });
  return sides(ring(y0), down(u1), ring(y1).reverse(), down(u0).reverse());
}

// Shapes ------------------------------------------------------------------------------------------------------

export const fill = (d: string, color: PathShape['fill']): PathShape => ({ d, fill: color });
export const stroke = (d: string, width: number, color = 'line'): PathShape => ({
  d,
  stroke: { color, width },
});
/** A brush line in `color`. */
export const crease = (points: readonly P[], width: number, color = 'line', peak = 0.5): PathShape =>
  fill(taper(points, width, peak), color);

/** `color` see-through at `alpha`, for a shadow or a sheen laid over a pattern. */
export const sheer = (color: string, alpha: number): Paint => ({
  type: 'linear',
  x0: 0,
  y0: -1,
  x1: 0,
  y1: 1,
  stops: [
    { offset: 0, color, alpha },
    { offset: 1, color, alpha },
  ],
});

/** A straight run of `stops` ([offset, color, alpha]) from (x0, y0) to (x1, y1). */
export const ramp = (
  [x0, y0]: P,
  [x1, y1]: P,
  stops: readonly (readonly [number, string, number?])[],
): Paint => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: stops.map(([offset, color, alpha = 1]) => ({ offset, color, alpha })),
});

/** A round glow of `stops` ([offset, color, alpha]) about (cx, cy). */
export const glow = (
  cx: number,
  cy: number,
  r: number,
  stops: readonly (readonly [number, string, number?])[],
): Paint => ({
  type: 'radial',
  cx,
  cy,
  r,
  stops: stops.map(([offset, color, alpha = 1]) => ({ offset, color, alpha })),
});

/** How one form is shaded: palette keys, and the width of each strip in rig units (0 leaves one out). */
export interface Shading {
  base: string;
  lo?: string;
  hi?: string;
  rim?: string;
  line?: string;
  /** Outline weight towards the light and on the shaded side; null for none. */
  ink?: readonly [number, number] | null;
  shade?: number;
  light?: number;
  edge?: number;
  /** Turns the light by this many degrees, for a form drawn at an angle. */
  turn?: number;
  samples?: number;
}

/** One modelled form: its outline, base, shadow, highlight and rim, back to front. */
export function model(d: string, s: Shading): PathShape[] {
  const { ink = [0.18, 0.34], shade = 0, light = 0, edge = 0, turn = 0, samples = 18, line: ln = 'line' } = s;
  const strip = (towards: number, width: number, spread: number, inset: number, color?: string) => {
    if (!width || !color) return [];
    const d2 = band(d, { towards: towards + turn, width, spread, inset, samples });
    return d2 ? [fill(d2, color)] : [];
  };
  return [
    ...(ink ? [fill(inked(d, ink[0], ink[1], samples), ln)] : []),
    fill(d, s.base),
    ...strip(SHADE_SIDE, shade, 100, 0, s.lo),
    ...strip(KEY_LIGHT, light, 58, light * 0.75, s.hi),
    ...strip(RIM_SIDE, edge, 50, edge * 0.5, s.rim),
  ];
}
