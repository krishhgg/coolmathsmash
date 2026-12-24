import type { ColorRef, PathShape } from '../../../render/rig/types';

/** Points, polygons and the block's light, shared by everything the block draws. Local space is y down. */

export type Pt = [number, number];

export const HALF_W = 6;
export const HALF_H = 12;

/**
 * The 3/4 view: the block's back face sits this far up and right of its front face on screen. It is fixed in
 * screen space, so the sides are redrawn for every ANGLE_STEP degrees of rotation and the lit top face stays on
 * top while the block tumbles.
 */
export const DEPTH: Pt = [2.38, -2.55];
export const ANGLE_STEP = 3;
export const ANGLES = 360 / ANGLE_STEP;

const rad = (deg: number) => (deg * Math.PI) / 180;
const unit = (deg: number): Pt => [Math.cos(rad(deg)), Math.sin(rad(deg))];
/** Towards the key light, the cast's upper left (docs/art-style.md), and towards the cool rim light, low right. */
export const LIGHT = unit(-128);
export const RIM = unit(32);

export const num = (v: number) => String(Math.round(v * 1000) / 1000);
export const poly = (pts: Pt[], close = true) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${num(x)} ${num(y)}`).join('') + (close ? 'Z' : '');
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const turn = ([x, y]: Pt, deg: number): Pt => {
  const [c, s] = unit(deg);
  return [x * c - y * s, x * s + y * c];
};
export const move = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);
export const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
/** A filled polygon. */
export const area = (pts: Pt[], fill: ColorRef): PathShape => ({ d: poly(pts), fill });
/** A regular polygon standing in for a small circle such as a rivet. */
export const disc = (cx: number, cy: number, r: number, n = 12): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const [c, s] = unit((360 * (i + 0.5)) / n);
    return [cx + c * r, cy + s * r];
  });

/** A circle as four cubic arcs. */
export function circle(cx: number, cy: number, r: number): string {
  const k = r * 0.5523;
  return (
    `M${num(cx + r)} ${num(cy)}` +
    `C${num(cx + r)} ${num(cy + k)} ${num(cx + k)} ${num(cy + r)} ${num(cx)} ${num(cy + r)}` +
    `C${num(cx - k)} ${num(cy + r)} ${num(cx - r)} ${num(cy + k)} ${num(cx - r)} ${num(cy)}` +
    `C${num(cx - r)} ${num(cy - k)} ${num(cx - k)} ${num(cy - r)} ${num(cx)} ${num(cy - r)}` +
    `C${num(cx + k)} ${num(cy - r)} ${num(cx + r)} ${num(cy - k)} ${num(cx + r)} ${num(cy)}Z`
  );
}

/** A closed smooth curve through `pts` (Catmull-Rom as cubics). */
export function smooth(pts: Pt[]): string {
  const n = pts.length;
  const at = (i: number) => pts[((i % n) + n) % n]!;
  let d = `M${num(at(0)[0])} ${num(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${num(b[0] + (c[0] - a[0]) / 6)} ${num(b[1] + (c[1] - a[1]) / 6)} `;
    d += `${num(c[0] - (e[0] - b[0]) / 6)} ${num(c[1] - (e[1] - b[1]) / 6)} ${num(c[0])} ${num(c[1])}`;
  }
  return `${d}Z`;
}

/** The polygon grown by `by` all round, its corners left sharp. It runs clockwise on screen, as `box` does. */
export function grow(pts: Pt[], by: number): Pt[] {
  const normals = pts.map(([x, y], i): Pt => {
    const [u, v] = pts[(i + 1) % pts.length]!;
    const len = Math.hypot(u - x, v - y);
    return [(v - y) / len, (x - u) / len];
  });
  return pts.map(([x, y], i) => {
    const [m, n] = [normals.at(i - 1)!, normals[i]!];
    const k = by / Math.max(0.4, 1 + dot(m, n));
    return [x + (m[0] + n[0]) * k, y + (m[1] + n[1]) * k];
  });
}

/** The part of the polygon on the side of a line that `n` points to: every point with dot(p, n) >= t. */
export function clip(pts: Pt[], n: Pt, t: number): Pt[] {
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length]!;
    const [a, b] = [dot(q, n) - t, dot(p, n) - t];
    if (a >= 0 !== b >= 0) {
      const u = a / (a - b);
      out.push([q[0] + (p[0] - q[0]) * u, q[1] + (p[1] - q[1]) * u]);
    }
    if (b >= 0) out.push(p);
  });
  return out;
}

export function hull(pts: Pt[]): Pt[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const side = (list: Pt[]) => {
    const h: Pt[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...side(s), ...side([...s].reverse())];
}

/** Symbol names: the drawing for world rotation `deg` (snapped to ANGLE_STEP). */
export function angleName(prefix: string, deg: number): string {
  const k = ((Math.round(deg / ANGLE_STEP) % ANGLES) + ANGLES) % ANGLES;
  return `${prefix}${k}`;
}

/**
 * The wider step that is enough where nobody can see the finer ones: for the light on the front, which only shifts its
 * shades, and for the sides of a block that turns faster than FAST_TURN degrees a frame. A drawing is built the first
 * time it shows, so a match gets by with far fewer.
 */
const WIDE_STEP = 15;
export const FAST_TURN = 7.5;
export const wide = (deg: number) => Math.round(deg / WIDE_STEP) * WIDE_STEP;

/** The last ANGLE_STEP of each quarter turn before one side of the block goes out of view and the next comes round. */
const LAST_SEEN = Math.floor((Math.atan2(DEPTH[0], -DEPTH[1]) * 180) / Math.PI / ANGLE_STEP) * ANGLE_STEP;
/**
 * The wider step for the light on the front of a block whose sides are drawn at `seen`. It never steps past the turn
 * where a side goes out of view before the sides do, or both would draw the rim light that runs along that edge.
 */
export function wideFront(deg: number, seen: number): number {
  const quarter = Math.floor(seen / 90) * 90;
  const [step, last] = [wide(deg), quarter + LAST_SEEN];
  return seen <= last && step > last ? last : step;
}

/** `shapes` drawn on a bone at (x, y) turned `rot`, as shapes in that bone's parent. */
export function placed(shapes: PathShape[], x: number, y: number, rot: number, sx = 1, sy = 1): PathShape[] {
  const at = (u: number, v: number): Pt => {
    const [p, q] = turn([u * sx, v * sy], rot);
    return [p + x, q + y];
  };
  const pair = /(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g;
  return shapes.map((s) => {
    const { fill } = s;
    const d = s.d.replace(pair, (_, u, v) => at(Number(u), Number(v)).map(num).join(' '));
    if (typeof fill !== 'object') return { ...s, d };
    if (fill.type === 'radial') {
      const [cx, cy] = at(fill.cx, fill.cy);
      return { ...s, d, fill: { ...fill, cx, cy, r: fill.r * sx } };
    }
    const [[x0, y0], [x1, y1]] = [at(fill.x0, fill.y0), at(fill.x1, fill.y1)];
    return { ...s, d, fill: { ...fill, x0, y0, x1, y1 } };
  });
}
