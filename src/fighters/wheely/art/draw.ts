import type { Paint, PathShape } from '../../../render/rig/types';

/** Path helpers for Wheely's drawings. Everything is in rig units, y down. */

export type Pt = readonly [number, number];
/** A curve node. A third element 1 keeps the point a sharp corner. */
export type Node = readonly [number, number] | readonly [number, number, 1];

const n = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return String(r === 0 ? 0 : r);
};
const pt = (x: number, y: number) => `${n(x)} ${n(y)}`;
export const C = (x: number, y: number): Node => [x, y, 1];
export const rad = (deg: number) => (deg * Math.PI) / 180;

/** How far a fitted curve may stray from the points it replaces, in rig units: a tenth of a pixel in a match. */
const STRAY = 0.022;
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
const unit = (a: Pt): Pt => {
  const len = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / len, a[1] / len];
};

/**
 * Cubic curves through the smooth run `p`, leaving along `t0` and arriving along `t1` (Schneider's fit). Pixi splits every
 * curve several times however short it is, so a few long ones draw the same shape with far fewer points.
 */
function fitRun(p: readonly Pt[], from: number, to: number, t0: Pt, t1: Pt, stray: number): string {
  const [a, b] = [p[from]!, p[to]!];
  const out = (h0: number, h1: number) =>
    `C${pt(a[0] + t0[0] * h0, a[1] + t0[1] * h0)} ${pt(b[0] + t1[0] * h1, b[1] + t1[1] * h1)} ${pt(b[0], b[1])}`;
  const direct = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3;
  if (to - from < 2) return out(direct, direct);
  const u = [0];
  for (let i = from + 1; i <= to; i++)
    u.push(u.at(-1)! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  const total = u.at(-1)! || 1;
  let ts = u.map((v) => v / total);
  let worst = from + 1;
  for (let round = 0; round < 3; round++) {
    let [c00, c01, c11, x0, x1] = [0, 0, 0, 0, 0];
    const cross = t0[0] * t1[0] + t0[1] * t1[1];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i]!;
      const s = 1 - t;
      const [b1, b2] = [3 * s * s * t, 3 * s * t * t];
      const [w0, w1] = [s * s * s + b1, b2 + t * t * t];
      const q = p[from + i]!;
      const [rx, ry] = [q[0] - a[0] * w0 - b[0] * w1, q[1] - a[1] * w0 - b[1] * w1];
      c00 += b1 * b1;
      c01 += b1 * b2 * cross;
      c11 += b2 * b2;
      x0 += b1 * (t0[0] * rx + t0[1] * ry);
      x1 += b2 * (t1[0] * rx + t1[1] * ry);
    }
    const det = c00 * c11 - c01 * c01;
    let [h0, h1] = det ? [(x0 * c11 - x1 * c01) / det, (c00 * x1 - c01 * x0) / det] : [direct, direct];
    if (h0 < direct * 0.05 || h1 < direct * 0.05 || h0 > direct * 6 || h1 > direct * 6)
      [h0, h1] = [direct, direct];
    const [px, py, qx, qy] = [a[0] + t0[0] * h0, a[1] + t0[1] * h0, b[0] + t1[0] * h1, b[1] + t1[1] * h1];
    let far = 0;
    const better = new Array<number>(ts.length);
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i]!;
      const s = 1 - t;
      const [b0, b1, b2, b3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      const q = p[from + i]!;
      const dx = b0 * a[0] + b1 * px + b2 * qx + b3 * b[0] - q[0];
      const dy = b0 * a[1] + b1 * py + b2 * qy + b3 * b[1] - q[1];
      const off = dx * dx + dy * dy;
      if (off > far) [far, worst] = [off, from + i];
      const vx = 3 * (s * s * (px - a[0]) + 2 * s * t * (qx - px) + t * t * (b[0] - qx));
      const vy = 3 * (s * s * (py - a[1]) + 2 * s * t * (qy - py) + t * t * (b[1] - qy));
      const ux = 6 * (s * (qx - 2 * px + a[0]) + t * (b[0] - 2 * qx + px));
      const uy = 6 * (s * (qy - 2 * py + a[1]) + t * (b[1] - 2 * qy + py));
      const slope = vx * vx + vy * vy + dx * ux + dy * uy;
      better[i] = slope ? Math.min(1, Math.max(0, t - (dx * vx + dy * vy) / slope)) : t;
    }
    if (far < stray * stray) return out(h0, h1);
    if (far > stray * stray * 60) break;
    ts = better;
  }
  worst = Math.min(to - 1, Math.max(from + 1, worst));
  const mid = unit(sub(p[worst - 1]!, p[worst + 1]!));
  return fitRun(p, from, worst, t0, mid, stray) + fitRun(p, worst, to, [-mid[0], -mid[1]], t1, stray);
}

/**
 * A smooth curve through the nodes in as few cubic Béziers as follow them. Corner nodes stay sharp. Give a drawing that is
 * shown larger than it is drawn a smaller `stray`.
 */
export function curve(nodes: readonly Node[], closed = true, stray = STRAY): string {
  const m = nodes.length;
  if (m < 2) return '';
  const first = Math.max(0, closed ? nodes.findIndex((q) => q[2]) : 0);
  const ring: Node[] = closed ? [...nodes.slice(first), ...nodes.slice(0, first), nodes[first]!] : [...nodes];
  const smooth = closed && !nodes[first]![2];
  const p = ring.map(([x, y]): Pt => [x, y]);
  const last = p.length - 1;
  /** The way the line runs at point `i`: along its neighbours, or for an end, along the curve through the next two. */
  const heading = (i: number, side: 1 | -1): Pt => {
    const [a, b] = [p[i]!, p[i + side]!];
    const c = p[i + 2 * side];
    if (!c || ring[i + side]?.[2]) return unit(sub(b, a));
    const [d1, d2] = [sub(b, a), sub(c, b)];
    const [l1, l2] = [Math.hypot(...d1), Math.hypot(...d2)];
    if (dot(d1, d2) < 0) return unit(d1);
    const k = l1 / (l1 + l2 || 1);
    return unit([
      d1[0] / (l1 || 1) - ((d2[0] / (l2 || 1) - d1[0] / (l1 || 1)) * k) / 1,
      d1[1] / (l1 || 1) - ((d2[1] / (l2 || 1) - d1[1] / (l1 || 1)) * k) / 1,
    ]);
  };
  const seamDir = smooth ? unit(sub(p[1]!, p[last - 1]!)) : null;
  let d = `M${pt(p[0]![0], p[0]![1])}`;
  for (let i = 0; i < last;) {
    let j = i + 1;
    while (j < last && !ring[j]![2]) j++;
    const t0 = i === 0 && seamDir ? seamDir : heading(i, 1);
    const t1: Pt = j === last && seamDir ? [-seamDir[0], -seamDir[1]] : heading(j, -1);
    d +=
      j - i === 1 && !(seamDir && last === 1) ? `L${pt(p[j]![0], p[j]![1])}` : fitRun(p, i, j, t0, t1, stray);
    i = j;
  }
  return closed ? d + 'Z' : d;
}

/** Straight segments through the points. */
export const poly = (points: readonly Pt[], closed = true): string =>
  points.map((p, i) => (i ? 'L' : 'M') + pt(p[0], p[1])).join('') + (closed ? 'Z' : '');

/** Points on an ellipse, angles in degrees counter-clockwise on screen from +x, the whole turned by `rot`. */
export function arcPts(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  step = 15,
  rot = 0,
): Pt[] {
  const count = Math.max(1, Math.round(Math.abs(to - from) / step));
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  return Array.from({ length: count + 1 }, (_, i): Pt => {
    const a = rad(from + ((to - from) * i) / count);
    const [x, y] = [rx * Math.cos(a), -ry * Math.sin(a)];
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
}

const KAPPA = 0.5523;
/** A closed ellipse as four curves. */
export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const at = (x: number, y: number) => pt(cx + x * c - y * s, cy + x * s + y * c);
  const [kx, ky] = [rx * KAPPA, ry * KAPPA];
  return (
    `M${at(rx, 0)}C${at(rx, ky)} ${at(kx, ry)} ${at(0, ry)}C${at(-kx, ry)} ${at(-rx, ky)} ${at(-rx, 0)}` +
    `C${at(-rx, -ky)} ${at(-kx, -ry)} ${at(0, -ry)}C${at(kx, -ry)} ${at(rx, -ky)} ${at(rx, 0)}Z`
  );
}
export const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);

/** A closed crescent or band: along `outer`, then back along `inner`. */
export const strip = (outer: readonly Pt[], inner: readonly Pt[], stray = STRAY): string =>
  curve(
    [
      C(...outer[0]!),
      ...outer.slice(1, -1),
      C(...outer.at(-1)!),
      C(...inner.at(-1)!),
      ...inner.slice(1, -1).reverse(),
      C(...inner[0]!),
    ],
    true,
    stray,
  );

/** A tapered ink stroke along `pts`: `thick` at its middle (or at `peak`, 0 to 1), thin at both ends. */
export function taper(pts: readonly Pt[], thick: number, ends = 0.15, peak = 0.5): string {
  const m = pts.length - 1;
  const side = (k: 1 | -1): Pt[] =>
    pts.map(([x, y], i) => {
      const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(m, i + 1)]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = i / m;
      const u = t < peak ? t / peak : (1 - t) / (1 - peak || 1);
      const w = (thick / 2) * (ends + (1 - ends) * Math.sin((Math.PI / 2) * Math.min(1, u)));
      return [x - (k * w * (b[1] - a[1])) / len, y + (k * w * (b[0] - a[0])) / len];
    });
  return strip(side(1), side(-1));
}

export const fill = (d: string, f: Paint): PathShape => ({ d, fill: f });

/** A line of one width with round ends, as a filled shape: the HUD's reader clips strokes, and bounds leave them out. */
export function rod(pts: readonly Pt[], color: Paint, width: number, stray = STRAY): PathShape {
  const m = pts.length - 1;
  const r = width / 2;
  const n = pts.map((_, i): Pt => {
    const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(m, i + 1)]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  });
  const side = (s: 1 | -1): Pt[] => pts.map(([x, y], i) => [x + s * r * n[i]![0], y + s * r * n[i]![1]]);
  const cap = (i: number, s: 1 | -1): Pt[] =>
    [-45, 0, 45].map((deg) => {
      const [c, t] = [Math.cos(rad(deg)), Math.sin(rad(deg)) * s];
      return [
        pts[i]![0] + r * (s * c * n[i]![1] + t * n[i]![0]),
        pts[i]![1] + r * (-s * c * n[i]![0] + t * n[i]![1]),
      ];
    });
  return {
    d: curve([...side(-1), ...cap(m, 1), ...side(1).reverse(), ...cap(0, -1)], true, stray),
    fill: color,
  };
}

/** A linear gradient from (x0, y0) to (x1, y1) through [offset, color, alpha] stops. */
export const grad = (
  [x0, y0]: Pt,
  [x1, y1]: Pt,
  ...stops: (readonly [number, string] | readonly [number, string, number])[]
): Paint => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: stops.map(([offset, color, alpha]) => ({
    offset,
    color,
    ...(alpha === undefined ? {} : { alpha }),
  })),
});
/** A radial gradient about (cx, cy). */
export const glow = (
  cx: number,
  cy: number,
  r: number,
  ...stops: (readonly [number, string] | readonly [number, string, number])[]
): Paint => ({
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
