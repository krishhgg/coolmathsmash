import type { Paint, PathShape } from '../../../render/rig/types';

/** Path helpers for Fluffy's drawings: y down, facing right. They only build strings, so loading the art stays fast. */

export type Pt = readonly [number, number];

export const TAU = Math.PI * 2;
export const rad = (deg: number) => (deg * Math.PI) / 180;

const n = (v: number) => String(Math.round(v * 1000) / 1000 || 0);
export const pt = ([x, y]: Pt) => `${n(x)} ${n(y)}`;
export const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
export const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** An ellipse at (x, y) as four curves, turned by `rot` degrees. */
export function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): string {
  const k = 0.5523;
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const at = (u: number, v: number): Pt => [x + u * rx * c - v * ry * s, y + u * rx * s + v * ry * c];
  const arc = (a: Pt, b: Pt, e: Pt) => `C${pt(at(...a))} ${pt(at(...b))} ${pt(at(...e))}`;
  return `M${pt(at(1, 0))}${arc([1, k], [k, 1], [0, 1])}${arc([-k, 1], [-1, k], [-1, 0])}${arc([-1, -k], [-k, -1], [0, -1])}${arc([k, -1], [1, -k], [1, 0])}Z`;
}

/** A closed polygon. */
export const poly = (points: readonly Pt[]) => `M${points.map(pt).join('L')}Z`;

/** A smooth curve through `points`: closed, or an open path to stroke. */
export function spline(points: readonly Pt[], closed = true): string {
  const m = points.length;
  const at = (i: number) => (closed ? points[(i + m) % m]! : points[Math.max(0, Math.min(m - 1, i))]!);
  let d = `M${pt(points[0]!)}`;
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${pt([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${pt([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${pt(c)}`;
  }
  return closed ? `${d}Z` : d;
}

export const fill = (d: string, color: NonNullable<PathShape['fill']>): PathShape => ({ d, fill: color });
export const stroke = (d: string, color: string, width: number): PathShape => ({
  d,
  stroke: { color, width },
});

/** `shapes` moved by (dx, dy) after scaling them by `s` about the origin. Line widths stay as they are. */
export function moved(shapes: PathShape[], [dx, dy]: Pt, s = 1): PathShape[] {
  const paint = (p: Paint): Paint =>
    typeof p === 'string'
      ? p
      : p.type === 'radial'
        ? { ...p, cx: p.cx * s + dx, cy: p.cy * s + dy, r: p.r * s }
        : { ...p, x0: p.x0 * s + dx, y0: p.y0 * s + dy, x1: p.x1 * s + dx, y1: p.y1 * s + dy };
  return shapes.map((h) => ({
    ...h,
    d: h.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) =>
      pt([Number(x) * s + dx, Number(y) * s + dy]),
    ),
    ...(h.fill !== undefined && { fill: paint(h.fill) }),
  }));
}

/** Fixed jitter, so the hand-drawn wobble is the same on every run. */
const JITTER = [
  0.42, -0.31, 0.77, -0.64, 0.12, 0.93, -0.18, -0.86, 0.55, 0.05, -0.47, 0.68, -0.92, 0.29, -0.08, 0.81,
  -0.55, 0.36, -0.73, 0.17, 0.61, -0.24, 0.88, -0.39, 0.02, -0.97, 0.49, 0.74, -0.13, -0.58,
];
export const jit = (i: number) => JITTER[((i % JITTER.length) + JITTER.length) % JITTER.length]!;
