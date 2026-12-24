import type { ArtSymbol, ColorRef, PathShape } from '../../../render/rig/types';

/**
 * Drawing helpers for the twins' fire and water (fire.ts, swap.ts and Watergirl's water.ts, pumps.ts). An effect is a
 * few overlapping ribbons and blobs. Each layer draws every one of them before the next layer starts, so they merge
 * into one shape with one outline and one core.
 */

export type Pt = readonly [number, number];
/** A point of a closed outline. A third value of 'tip' makes it a sharp corner instead of a curve. */
export type OutlinePt = readonly [number, number, 'tip'?];

export const TAU = Math.PI * 2;
/** Every number written so far, by its hundredths. The effects write some 80,000 on import, few of them different. */
const WRITTEN: string[] = new Array<string>(12_001).fill('');
/** `v` to two decimals. */
export function num(v: number): string {
  const n = Math.round(v * 100);
  return n < -6000 || n > 6000 ? String(n / 100) : (WRITTEN[n + 6000] ||= String(n / 100));
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const smoothstep = (t: number) => clamp01(t) ** 2 * (3 - 2 * clamp01(t));

/** A closed curve through `pts`, bending smoothly at every point but its tips. */
export function closed(pts: readonly OutlinePt[]): string {
  const m = pts.length;
  let [a, b, c] = [pts[m - 1]!, pts[0]!, pts[1 % m]!];
  // Joined at the end: adding to a string makes a chain of small ones, which took a third of the time here.
  const d = ['M', num(b[0]), ' ', num(b[1])];
  for (let i = 0; i < m; i++) {
    const e = pts[(i + 2) % m]!;
    // At a tip the curve leaves straight for the next point instead of rounding the corner.
    const from = b[2] ? b : a;
    const to = c[2] ? c : e;
    const k = b[2] ? 3 : 6;
    const l = c[2] ? 3 : 6;
    const ux = num(b[0] + (c[0] - from[0]) / k);
    const uy = num(b[1] + (c[1] - from[1]) / k);
    const vx = num(c[0] - (to[0] - b[0]) / l);
    const vy = num(c[1] - (to[1] - b[1]) / l);
    d.push(`C${ux} ${uy} ${vx} ${vy} ${num(c[0])} ${num(c[1])}`);
    a = b;
    b = c;
    c = e;
  }
  d.push('Z');
  return d.join('');
}

/** A strip along `spine`, `widths[i]` to each side of point i. An end is pointed where its width is 0, else round. */
export interface Ribbon {
  spine: readonly Pt[];
  widths: readonly number[];
}

/** Unit direction of the spine at point `i`. */
function direction(spine: readonly Pt[], i: number): Pt {
  const [a, b] = [spine[Math.max(0, i - 1)]!, spine[Math.min(spine.length - 1, i + 1)]!];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

/** The outline of `ribbon`, `grow` units bigger all round (its pointed ends reach a little further). */
export function ribbonPath({ spine, widths }: Ribbon, grow = 0): string {
  const last = spine.length - 1;
  const left: OutlinePt[] = [];
  const right: OutlinePt[] = [];
  let [head, tail]: [OutlinePt | null, OutlinePt | null] = [null, null];
  spine.forEach(([x, y], i) => {
    const [dx, dy] = direction(spine, i);
    const w = widths[i]!;
    const end = i === 0 ? -1 : i === last ? 1 : 0;
    if (end && w < 1e-6) {
      const p: OutlinePt = [x + dx * end * grow * 1.8, y + dy * end * grow * 1.8, 'tip'];
      if (end < 0) head = p;
      else tail = p;
      return;
    }
    const k = w + grow;
    left.push([x + dy * k, y - dx * k]);
    right.push([x - dy * k, y + dx * k]);
    if (!end) return;
    const p: OutlinePt = [x + dx * end * k, y + dy * end * k];
    if (end < 0) head = p;
    else tail = p;
  });
  return closed([head!, ...left, tail!, ...right.reverse()]);
}

/** The part of `ribbon` up to `reach` (0-1) of its length and `width` times as wide, for the layers inside it. */
export function inner({ spine, widths }: Ribbon, reach: number, width: number, from = 0): Ribbon {
  const last = spine.length - 1;
  const at = (s: number): [Pt, number] => {
    const i = Math.min(last - 1, Math.floor(s * last));
    const t = s * last - i;
    const [a, b] = [spine[i]!, spine[i + 1]!];
    return [[lerp(a[0], b[0], t), lerp(a[1], b[1], t)], lerp(widths[i]!, widths[i + 1]!, t)];
  };
  const samples = spine.map((_, i) => at(lerp(from, reach, i / last)));
  return {
    spine: samples.map(([p]) => p),
    widths: samples.map(([, w], i) =>
      i === last || (from > 0 && i === 0) ? 0 : w * width * (1 - (i / last) ** 3),
    ),
  };
}

/** A teardrop: round towards `deg` (y down), its tail `tail` radii long behind it and bent sideways by `bend` radii. */
export interface Tear {
  x: number;
  y: number;
  r: number;
  deg: number;
  tail?: number;
  bend?: number;
}

export function tearPath({ x, y, r, deg, tail = 2.1, bend = 0 }: Tear, grow = 0): string {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const k = r + grow;
  const at = (u: number, v: number, tip?: 'tip'): OutlinePt => {
    const [px, py] = [x + (c * u - s * v) * k, y + (s * u + c * v) * k];
    return tip ? [px, py, tip] : [px, py];
  };
  const end = (tail * r + 1.8 * grow) / k;
  return closed([
    at(-end, bend, 'tip'),
    at(-0.42 * end - 0.2, -0.5 + bend * 0.3),
    at(-0.05, -0.98),
    at(0.72, -0.7),
    at(1, 0),
    at(0.72, 0.7),
    at(-0.05, 0.98),
    at(-0.42 * end - 0.2, 0.5 + bend * 0.3),
  ]);
}

export const circle = (x: number, y: number, r: number, ry = r): string => {
  const [k, q] = [0.5523 * r, 0.5523 * ry];
  return [
    `M${num(x + r)} ${num(y)}`,
    `C${num(x + r)} ${num(y + q)} ${num(x + k)} ${num(y + ry)} ${num(x)} ${num(y + ry)}`,
    `C${num(x - k)} ${num(y + ry)} ${num(x - r)} ${num(y + q)} ${num(x - r)} ${num(y)}`,
    `C${num(x - r)} ${num(y - q)} ${num(x - k)} ${num(y - ry)} ${num(x)} ${num(y - ry)}`,
    `C${num(x + k)} ${num(y - ry)} ${num(x + r)} ${num(y - q)} ${num(x + r)} ${num(y)}Z`,
  ].join('');
};

/** A crescent hugging the inside of a round edge `r` from (x, y), between two angles (degrees, y down). */
export function crescent(
  x: number,
  y: number,
  r: number,
  a0: number,
  a1: number,
  width: number,
  ry = r,
): string {
  const steps = 6;
  const edge = (k: number, w: number): OutlinePt => {
    const a = (lerp(a0, a1, k) * Math.PI) / 180;
    const [px, py] = [x + Math.cos(a) * Math.max(0, r - w), y + Math.sin(a) * Math.max(0, ry - w)];
    return k === 0 || k === 1 ? [px, py, 'tip'] : [px, py];
  };
  const out = Array.from({ length: steps + 1 }, (_, i) => edge(i / steps, 0));
  const back = Array.from({ length: steps - 1 }, (_, i) => {
    const k = 1 - (i + 1) / steps;
    return edge(k, width * Math.sin(Math.PI * k));
  });
  return closed([...out, ...back]);
}

export const fill = (color: ColorRef, ...paths: string[]): PathShape[] =>
  paths.map((d) => ({ d, fill: color }));

/** Names a loop's drawings `name0`, `name1`, ... and the loop itself `name`. */
export function drawings(
  name: string,
  frames: readonly PathShape[][],
  fps: number,
): Record<string, ArtSymbol> {
  return {
    ...Object.fromEntries(frames.map((d, i) => [`${name}${i}`, d])),
    [name]: { loop: frames.map((_, i) => `${name}${i}`), fps },
  };
}

/** One table from several, later ones winning. Unlike a spread it doesn't make the drawings that wait for their first use. */
export function merged(...tables: readonly Record<string, ArtSymbol>[]): Record<string, ArtSymbol> {
  const all: Record<string, ArtSymbol> = {};
  for (const table of tables) Object.defineProperties(all, Object.getOwnPropertyDescriptors(table));
  return all;
}
