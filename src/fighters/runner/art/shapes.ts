import { flattenPath } from '../../../render/rig/geometry';
import type { PathShape } from '../../../render/rig/types';

/** Path helpers for the Runner's drawings: capsules, ellipses and smooth outlines through points. */

export type Pts = readonly (readonly [number, number])[];

const K = 0.5523;
export const n = (v: number) => String(Math.round(v * 1000) / 1000);

/** Closed capsule from (x, y0) radius r0 to (x, y1) radius r1. */
export function tube(x: number, y0: number, y1: number, r0: number, r1: number): string {
  return [
    `M${n(x + r0)} ${n(y0)}`,
    `L${n(x + r1)} ${n(y1)}`,
    `C${n(x + r1)} ${n(y1 + K * r1)} ${n(x + K * r1)} ${n(y1 + r1)} ${n(x)} ${n(y1 + r1)}`,
    `C${n(x - K * r1)} ${n(y1 + r1)} ${n(x - r1)} ${n(y1 + K * r1)} ${n(x - r1)} ${n(y1)}`,
    `L${n(x - r0)} ${n(y0)}`,
    `C${n(x - r0)} ${n(y0 - K * r0)} ${n(x - K * r0)} ${n(y0 - r0)} ${n(x)} ${n(y0 - r0)}`,
    `C${n(x + K * r0)} ${n(y0 - r0)} ${n(x + r0)} ${n(y0 - K * r0)} ${n(x + r0)} ${n(y0)}Z`,
  ].join('');
}

/** Ellipse centred at (x, y), turned `rot` degrees. */
export function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): string {
  const [c, s] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
  const at = (u: number, v: number) => `${n(x + u * rx * c - v * ry * s)} ${n(y + u * rx * s + v * ry * c)}`;
  return [
    `M${at(1, 0)}`,
    `C${at(1, K)} ${at(K, 1)} ${at(0, 1)}`,
    `C${at(-K, 1)} ${at(-1, K)} ${at(-1, 0)}`,
    `C${at(-1, -K)} ${at(-K, -1)} ${at(0, -1)}`,
    `C${at(K, -1)} ${at(1, -K)} ${at(1, 0)}Z`,
  ].join('');
}

/** The convex outline round `pts`, as the ones on it in order. */
export function convex(pts: Pts): Pts {
  const sorted = [...pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (ordered: Pts) => {
    const out: Pts[number][] = [];
    for (const p of ordered) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** The convex outline round all of `paths`. */
export function around(...paths: string[]): string {
  const pts: Pts[number][] = [];
  for (const poly of paths.flatMap((d) => flattenPath(d)))
    for (let i = 0; i < poly.length; i += 2) pts.push([poly[i]!, poly[i + 1]!]);
  return `M${convex(pts)
    .map(([x, y]) => `${n(x)} ${n(y)}`)
    .join('L')}Z`;
}

/** A smooth closed outline through points (Catmull-Rom as cubic Béziers). */
export function blob(points: Pts): string {
  const at = (i: number) => points[(i + points.length) % points.length]!;
  let d = `M${n(points[0]![0])} ${n(points[0]![1])}`;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + 1);
    const [x3, y3] = at(i + 2);
    d += `C${n(x1 + (x2 - x0) / 6)} ${n(y1 + (y2 - y0) / 6)} ${n(x2 - (x3 - x1) / 6)} ${n(y2 - (y3 - y1) / 6)} ${n(x2)} ${n(y2)}`;
  }
  return d + 'Z';
}

/** A line through `points` that starts and ends in a point and is `width` thick in its middle. */
export function taper(points: Pts, width: number): string {
  const last = points.length - 1;
  const edge = (side: 1 | -1): [number, number][] =>
    points.map(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)]!;
      const [bx, by] = points[Math.min(last, i + 1)]!;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const half = (side * width * Math.sin((Math.PI * i) / last)) / 2;
      return [x + ((by - ay) / len) * half, y - ((bx - ax) / len) * half];
    });
  return blob([...edge(1), ...edge(-1).slice(1, -1).reverse()]);
}

/** A tapered crease through `points`, `width` thick in its middle. */
export const crease = (points: Pts, width: number, fill = 'line'): PathShape => ({
  d: taper(points, width),
  fill,
});
