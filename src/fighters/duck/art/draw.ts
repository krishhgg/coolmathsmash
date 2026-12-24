import { KEY_LIGHT, SHADE_SIDE } from '../../../render/rig/shade';
import type { ColorRef, Paint, PathShape } from '../../../render/rig/types';

/**
 * Path helpers for the Duck's drawings: y down, facing right. A form is a list of nodes with one long curve between each
 * two, so its outline, its shadow and its highlight stay light to draw.
 */

export type Pt = readonly [number, number];
/** A point on a form's edge. A third value of 1 makes it a sharp corner, such as the tip of a feather. */
export type Node = readonly [x: number, y: number, sharp?: number];

export const rad = (deg: number) => (deg * Math.PI) / 180;
const num = (v: number) => String(Math.round(v * 1000) / 1000 || 0);
const pt = ([x, y]: Pt | Node) => `${num(x)} ${num(y)}`;
export const fill = (d: string, color: Paint): PathShape => ({ d, fill: color });
export const stroke = (d: string, color: ColorRef, width: number): PathShape => ({
  d,
  stroke: { color, width },
});

/** An ellipse as four curves, turned by `rot` degrees. */
export function ellipse(x: number, y: number, rx: number, ry = rx, rot = 0): string {
  const k = 0.5523;
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const at = (u: number, v: number) => pt([x + u * rx * c - v * ry * s, y + u * rx * s + v * ry * c]);
  return (
    `M${at(1, 0)}C${at(1, k)} ${at(k, 1)} ${at(0, 1)}C${at(-k, 1)} ${at(-1, k)} ${at(-1, 0)}` +
    `C${at(-1, -k)} ${at(-k, -1)} ${at(0, -1)}C${at(k, -1)} ${at(1, -k)} ${at(1, 0)}Z`
  );
}

export const poly = (points: readonly Pt[]) => `M${points.map(pt).join('L')}Z`;

/** The two handles of the curve from node `i` to the next, for a loop of nodes or an open run of them. */
function handles(nodes: readonly Node[], i: number, closed: boolean): [Pt, Pt] {
  const m = nodes.length;
  const at = (k: number) => (closed ? nodes[((k % m) + m) % m]! : nodes[Math.max(0, Math.min(m - 1, k))]!);
  const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const third = Math.hypot(c[0] - b[0], c[1] - b[1]) / 2.75;
  const along = (p: Node, q: Node): Pt => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [((q[0] - p[0]) / l) * third, ((q[1] - p[1]) / l) * third];
  };
  const [u, v] = [along(a, c), along(b, e)];
  let one: Pt = [b[0] + u[0], b[1] + u[1]];
  let two: Pt = [c[0] - v[0], c[1] - v[1]];
  if (b[2]) one = [b[0] + (two[0] - b[0]) * 0.45, b[1] + (two[1] - b[1]) * 0.45];
  if (c[2]) two = [c[0] + (one[0] - c[0]) * 0.45, c[1] + (one[1] - c[1]) * 0.45];
  return [one, two];
}

/** The smooth outline through `nodes`: closed, or an open line to stroke. */
export function path(nodes: readonly Node[], closed = true): string {
  let d = `M${pt(nodes[0]!)}`;
  for (let i = 0; i < nodes.length - (closed ? 0 : 1); i++) {
    const [one, two] = handles(nodes, i, closed);
    d += `C${pt(one)} ${pt(two)} ${pt(nodes[(i + 1) % nodes.length]!)}`;
  }
  return closed ? `${d}Z` : d;
}

interface EdgePoint {
  p: Pt;
  /** The way out of the form. */
  out: Pt;
  sharp: boolean;
}

/** `per` points along each curve of a closed form, each with its normal. */
function edge(nodes: readonly Node[], per: number): EdgePoint[] {
  const pts: { p: Pt; sharp: boolean }[] = [];
  nodes.forEach((b, i) => {
    const c = nodes[(i + 1) % nodes.length]!;
    const [one, two] = handles(nodes, i, true);
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const u = 1 - t;
      const on = (j: 0 | 1) =>
        u * u * u * b[j] + 3 * u * u * t * one[j] + 3 * u * t * t * two[j] + t * t * t * c[j];
      pts.push({ p: [on(0), on(1)], sharp: k === 0 && !!b[2] });
    }
  });
  const m = pts.length;
  const area = pts.reduce((sum, { p }, i) => {
    const q = pts[(i + 1) % m]!.p;
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const side = area > 0 ? 1 : -1;
  return pts.map(({ p, sharp }, i) => {
    const [a, c] = [pts[(i + m - 1) % m]!.p, pts[(i + 1) % m]!.p];
    const [dx, dy] = [c[0] - a[0], c[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    return { p, sharp, out: [(side * dy) / l, (-side * dx) / l] };
  });
}

/** Cuts the short loops out of a run of nodes that crosses itself, as an outline does between two close feathers. */
function untangle(nodes: readonly Node[]): Node[] {
  const out = [...nodes];
  const side = (a: Node, b: Node, c: Node) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < out.length; i++)
    for (let span = Math.min(7, out.length - 3); span > 1; span--) {
      const m = out.length;
      const [a, b, c, e] = [0, 1, span, span + 1].map((k) => out[(i + k) % m]!) as [Node, Node, Node, Node];
      const [u, v] = [side(c, e, a), side(c, e, b)];
      if (u * v >= 0 || side(a, b, c) * side(a, b, e) >= 0) continue;
      const t = u / (u - v);
      const met: Node = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1];
      const drop = new Set(Array.from({ length: span }, (_, k) => (i + 1 + k) % m));
      const first = (i + 1) % m;
      out.splice(0, m, ...out.flatMap((n, k) => (k === first ? [met] : drop.has(k) ? [] : [n])));
      break;
    }
  return out;
}

/**
 * The outline of `nodes` grown by `thin` towards the light and `thick` on the side in shadow. A `spare` one has half the
 * nodes, for a small part.
 */
export function ink(
  nodes: readonly Node[],
  thin = 0.24,
  thick = 0.4,
  shade = SHADE_SIDE,
  spare = false,
): string {
  const [lx, ly] = [Math.cos(rad(shade)), Math.sin(rad(shade))];
  const grown = edge(nodes, 2).map(({ p, out, sharp }): Node => {
    const w = (thin + (thick - thin) * (0.5 + 0.5 * (out[0] * lx + out[1] * ly))) * (sharp ? 1.25 : 1);
    return [p[0] + out[0] * w, p[1] + out[1] * w, sharp ? 1 : 0];
  });
  return path(untangle(spare ? grown.filter((_, i) => i % 2 === 0) : grown));
}

interface Strip {
  /** The way its widest part faces, in degrees (y down, 0 = right). */
  towards: number;
  width: number;
  /** How far round it reaches before it has tapered away, in degrees. */
  spread?: number;
  /** How far inside the edge it floats. */
  inset?: number;
  per?: number;
}

/** A strip along the inside of a form's edge, widest where the edge faces `towards`, tapering to points. */
export function strip(
  nodes: readonly Node[],
  { towards, width, spread = 90, inset = 0, per = 3 }: Strip,
): string {
  const pts = edge(nodes, per);
  const m = pts.length;
  const [lx, ly] = [Math.cos(rad(towards)), Math.sin(rad(towards))];
  const least = Math.cos(rad(spread));
  const widths = pts.map(({ out }) => {
    const t = Math.max(0, (out[0] * lx + out[1] * ly - least) / (1 - least));
    return width * t * (2 - t);
  });
  const start = widths.findIndex((w, i) => w === 0 && widths[(i + 1) % m]! > 0);
  if (start < 0) return '';
  let d = '';
  let run: number[] = [];
  const cut = () => {
    if (run.length > 3) {
      const move = (i: number, by: number): Node => {
        const { p, out } = pts[i]!;
        return [p[0] - out[0] * by, p[1] - out[1] * by];
      };
      const outer = run.map((i) => move(i, inset));
      const inner = run
        .slice(1, -1)
        .reverse()
        .filter((_, k, all) => all.length < 6 || k % 2 === 0 || k === all.length - 1)
        .map((i) => move(i, inset + widths[i]!));
      outer[0] = [outer[0]![0], outer[0]![1], 1];
      outer[outer.length - 1] = [outer.at(-1)![0], outer.at(-1)![1], 1];
      d += path([...outer, ...inner]);
    }
    run = [];
  };
  for (let k = 0; k <= m; k++) {
    const i = (start + k) % m;
    run.push(i);
    if (widths[i]! > 0 || run.length === 1) continue;
    cut();
    run = [i];
  }
  return d;
}

/** Moves nodes: turned by `deg` clockwise, scaled by `s` (and `sy` across), then shifted. */
export function place(nodes: readonly Node[], deg: number, x: number, y: number, s = 1, sy = s): Node[] {
  const [c, n] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  return nodes.map(([u, v, k]): Node => [x + s * u * c - sy * v * n, y + s * u * n + sy * v * c, k ?? 0]);
}

/** `nodes` turned upside down about their own axis, keeping their order round the form. */
export const flip = (nodes: readonly Node[]): Node[] =>
  [...nodes].reverse().map(([x, y, k]): Node => [x, -y, k ?? 0]);

/** A line of ink along the curve from `a` through `c` to `b`, `w` thick in the middle and `ends` of that at its tips. */
export function line(a: Pt, c: Pt, b: Pt, w: number, ends = 0.2): string {
  const on = (t: number, j: 0 | 1) => (1 - t) ** 2 * a[j] + 2 * (1 - t) * t * c[j] + t * t * b[j];
  const one: Node[] = [];
  const two: Node[] = [];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const [dx, dy] = [0, 1].map(
      (j) => 2 * (1 - t) * (c[j as 0]! - a[j as 0]!) + 2 * t * (b[j as 0]! - c[j as 0]!),
    ) as [number, number];
    const l = Math.hypot(dx, dy) || 1;
    const h = (w / 2) * (ends + (1 - ends) * Math.sin(Math.PI * t));
    one.push([on(t, 0) - (dy / l) * h, on(t, 1) + (dx / l) * h]);
    two.unshift([on(t, 0) + (dy / l) * h, on(t, 1) - (dx / l) * h]);
  }
  return path([...one, ...two]);
}

/** A `line` for a small part, in four nodes: pointed at both ends and `w` thick in the middle. */
export function crease(a: Pt, c: Pt, b: Pt, w: number): string {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [((-dy / l) * w) / 2, ((dx / l) * w) / 2];
  const [mx, my] = [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
  return path([
    [a[0], a[1], 1],
    [mx + nx, my + ny],
    [b[0], b[1], 1],
    [mx - nx, my - ny],
  ]);
}

/** A soft-tipped feather or tuft from the origin along +x, `len` long and `w` wide, bent `bend` across at its tip. */
export const quill = (len: number, w: number, bend = 0, tip = 1): Node[] => [
  [0, -w * 0.36],
  [len * 0.45, -w * 0.52 + bend * 0.22],
  [len * 0.86, -w * 0.3 + bend * 0.76],
  [len, bend, tip],
  [len * 0.8, w * 0.36 + bend * 0.62],
  [len * 0.4, w * 0.5 + bend * 0.16],
  [0, w * 0.36],
];

/** The colors of one material, as palette keys. */
export interface Material {
  line: ColorRef;
  base: Paint;
  shade: ColorRef;
  light?: ColorRef;
}

interface Relief {
  ink?: readonly [number, number] | null;
  shade?: number;
  light?: number;
  spread?: number;
  /** How far the drawing will be turned from this angle when it is seen, so the light stays put. */
  turned?: number;
  /**
   * Fewer nodes, for a small part that sits between others in the draw order: Pixi draws neighbours in one call as long
   * as each has under 200 points.
   */
  spare?: boolean;
}

/** A small modelled form: outline, base, shadow and highlight. */
export function solid(
  nodes: readonly Node[],
  m: Material,
  { ink: weight = [0.18, 0.3], shade = 0.4, light = 0, spread = 95, turned = 0, spare = false }: Relief = {},
): PathShape[] {
  const out: PathShape[] = [];
  if (weight) out.push(fill(ink(nodes, weight[0], weight[1], SHADE_SIDE - turned, spare), m.line));
  out.push(fill(path(nodes), m.base));
  const per = spare ? 2 : 3;
  const add = (d: string, color: ColorRef) => d && out.push(fill(d, color));
  if (shade) add(strip(nodes, { towards: SHADE_SIDE - turned, width: shade, spread, per }), m.shade);
  if (light && m.light)
    add(
      strip(nodes, { towards: KEY_LIGHT - turned, width: light, spread: 60, inset: light * 0.8, per }),
      m.light,
    );
  return out;
}
