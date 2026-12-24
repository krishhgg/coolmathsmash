import { flattenPath } from '../../../render/rig/geometry';
import { SHADE_SIDE, band, form, inked, type FormOptions, type Material } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';

/**
 * The kids' drawing kit on top of the cast's shared light (src/render/rig/shade.ts): their materials, a tapered pen
 * line, and shapes cut to fit inside another.
 */

export type Pt = readonly [number, number];
type Outline = readonly (readonly [number, number] | readonly [number, number, number])[];

const num = (v: number) => String(Math.round(v * 1000) / 1000);

export const fill = (d: string, color: Paint): PathShape => ({ d, fill: color });

/** A material by its palette keys: `hat` has a base `hat`, a shadow `hatLo`, a light `hatHi` and an outline `hatInk`. */
export const mat = (name: string, rim = 'rim'): Material => ({
  line: `${name}Ink`,
  base: name,
  shade: `${name}Lo`,
  light: `${name}Hi`,
  rim,
});

/** Outline weights, light side then shaded side: the silhouette of a big form, a form inside it, and a small detail. */
const BOLD: readonly [number, number] = [0.2, 0.34];
export const MID: readonly [number, number] = [0.15, 0.25];
export const FINE: readonly [number, number] = [0.13, 0.2];

/**
 * The same for the brothers themselves. Two kids, a launcher and a ring share the space of one fighter, so the dark line
 * round them all (outline.ts) carries the silhouette and the lines inside it stay thin.
 */
export const PART: readonly [number, number] = [0.12, 0.2];
export const INNER: readonly [number, number] = [0.09, 0.15];

/**
 * How many points to shade `d` from: one every seventh of a unit, so a drop of water costs less than a hat. An oval, four
 * long curves, has no corners to catch and needs no more than 20 at any size.
 */
function points(d: string): number {
  if (d.split('C').length === 5) return 20;
  const flat = flattenPath(d, 3)[0] ?? [];
  let round = 0;
  for (let i = 2; i < flat.length; i += 2)
    round += Math.hypot(flat[i]! - flat[i - 2]!, flat[i + 1]! - flat[i - 1]!);
  return Math.max(16, Math.min(48, Math.ceil(round * 7)));
}

/** The closed form `d` grown by its outline: `thin` towards the light, `thick` on the shaded side. */
export const inkRound = (d: string, thin: number, thick: number): string => inked(d, thin, thick, points(d));

export const shaded = (d: string, material: Material, options: FormOptions = {}): PathShape[] =>
  form(d, material, { ink: BOLD, shade: 0.6, light: 0.22, rim: 0, samples: points(d), ...options });

/** Only the shadow side of `d`, in `color`. */
export const shadow = (d: string, color: string, width: number, towards = SHADE_SIDE, spread = 95) =>
  fill(band(d, { towards, width, spread, samples: points(d) }), color);

/** A closed smooth curve through `points`. */
export function blob(points: readonly Pt[]): string {
  const m = points.length;
  const at = (i: number) => points[(i + m) % m]!;
  let d = `M${num(at(0)[0])} ${num(at(0)[1])}`;
  for (let i = 0; i < m; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${num(b[0] + (c[0] - a[0]) / 6)} ${num(b[1] + (c[1] - a[1]) / 6)} `;
    d += `${num(c[0] - (e[0] - b[0]) / 6)} ${num(c[1] - (e[1] - b[1]) / 6)} ${num(c[0])} ${num(c[1])}`;
  }
  return d + 'Z';
}

/** A pen stroke through `points`, `width` thick at its middle and pointed at both ends (or round where `ends` says). */
export function pen(
  points: readonly Pt[],
  width: number,
  color = 'line',
  ends: readonly [number, number] = [0, 0],
) {
  const last = points.length - 1;
  const side = (s: 1 | -1): Pt[] =>
    points.map(([x, y], i) => {
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(last, i + 1)]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = i / last;
      const w = Math.max(Math.sin(Math.PI * t), t < 0.5 ? ends[0] : ends[1]) * (width / 2) * s;
      return [x + ((b[1] - a[1]) / len) * w, y - ((b[0] - a[0]) / len) * w];
    });
  return fill(blob([...side(1), ...side(-1).reverse()]), color);
}

/** Points on the arc of an ellipse from `a0` to `a1` degrees (0 right, 90 down). */
export const arc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number, steps = 10): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });

/** An ellipse turned `rot` degrees. */
export function oval(x: number, y: number, rx: number, ry = rx, rot = 0): string {
  const [c, s] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
  const at = (u: number, v: number) =>
    `${num(x + u * rx * c - v * ry * s)} ${num(y + u * rx * s + v * ry * c)}`;
  const K = 0.5523;
  return (
    `M${at(1, 0)}C${at(1, K)} ${at(K, 1)} ${at(0, 1)}C${at(-K, 1)} ${at(-1, K)} ${at(-1, 0)}` +
    `C${at(-1, -K)} ${at(-K, -1)} ${at(0, -1)}C${at(K, -1)} ${at(1, -K)} ${at(1, 0)}Z`
  );
}

/** The part of closed path `d` inside the ellipse (x, y, rx, ry): points outside slide in to its edge. */
export function within(d: string, x: number, y: number, rx: number, ry: number): string {
  const flat = flattenPath(d, 6)[0]!;
  const pts: Pt[] = [];
  for (let i = 0; i < flat.length - 2; i += 2) {
    const [u, v] = [(flat[i]! - x) / rx, (flat[i + 1]! - y) / ry];
    const k = Math.max(1, Math.hypot(u, v));
    pts.push([x + (u / k) * rx, y + (v / k) * ry]);
  }
  return blob(pts);
}

/** A rounded limb down the y axis, from radius `r0` at (x, y0) to `r1` at (x, y1). */
export const tube = (x: number, y0: number, y1: number, r0: number, r1: number): string =>
  blob([...arc(x, y1, r1, r1, 0, 180, 6), ...arc(x, y0, r0, r0, 180, 360, 6)]);

/** Straight lines through `points`, closed. */
export const flat = (points: Outline): string =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${num(x)} ${num(y)}`).join('') + 'Z';
