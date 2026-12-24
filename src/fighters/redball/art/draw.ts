/**
 * Path-data helpers for drawing Red Ball by hand: ellipse arcs, smooth closed blobs through hand-placed points and
 * tapered brush strokes (the Flash ink line). Every helper returns SVG path data in rig units with absolute
 * commands only, so the rig's even-odd splitter and the geometry tests can read it.
 */

export type Pt = readonly [number, number];

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const pt = (p: Pt) => `${num(p[0])} ${num(p[1])}`;
const RAD = Math.PI / 180;

/** A point on an ellipse at parametric angle `t` (degrees, clockwise from +x because y is down), rotated by `rot`. */
function onEllipse(cx: number, cy: number, rx: number, ry: number, t: number, rot: number): Pt {
  const [c, s] = [Math.cos(t * RAD), Math.sin(t * RAD)];
  const [cr, sr] = [Math.cos(rot * RAD), Math.sin(rot * RAD)];
  return [cx + rx * c * cr - ry * s * sr, cy + rx * c * sr + ry * s * cr];
}

/**
 * Cubic segments along an ellipse from angle a0 to a1 (degrees, either direction), without the leading move. Short
 * segments, because Pixi flattens each curve in symbol units, which are small next to the screen.
 */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, rot = 0): string {
  const segs = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 20));
  const step = (a1 - a0) / segs;
  const k = (4 / 3) * Math.tan((step * RAD) / 4);
  const [cr, sr] = [Math.cos(rot * RAD), Math.sin(rot * RAD)];
  const tangent = (t: number): Pt => {
    const dx = -rx * Math.sin(t * RAD);
    const dy = ry * Math.cos(t * RAD);
    return [dx * cr - dy * sr, dx * sr + dy * cr];
  };
  let d = '';
  for (let i = 0; i < segs; i++) {
    const t0 = a0 + step * i;
    const p0 = onEllipse(cx, cy, rx, ry, t0, rot);
    const p3 = onEllipse(cx, cy, rx, ry, t0 + step, rot);
    const d0 = tangent(t0);
    const d1 = tangent(t0 + step);
    d += ` C ${pt([p0[0] + k * d0[0], p0[1] + k * d0[1]])} ${pt([p3[0] - k * d1[0], p3[1] - k * d1[1]])} ${pt(p3)}`;
  }
  return d;
}

/** A closed ellipse (a circle when rx = ry). */
export function ellipse(cx: number, cy: number, rx: number, ry = rx, rot = 0): string {
  return `M ${pt(onEllipse(cx, cy, rx, ry, 0, rot))}${arc(cx, cy, rx, ry, 0, 360, rot)} Z`;
}

type Ellipse = [cx: number, cy: number, rx: number, ry: number];

/**
 * A crescent: ellipse `a` from angle a0 to a1, closed back along ellipse `b` from a1 to a0. Shading bands and
 * rims are crescents of two nearly equal ellipses.
 */
export function crescent(a: Ellipse, b: Ellipse, a0: number, a1: number): string {
  const start = onEllipse(a[0], a[1], a[2], a[3], a0, 0);
  const back = onEllipse(b[0], b[1], b[2], b[3], a1, 0);
  return `M ${pt(start)}${arc(...a, a0, a1)} L ${pt(back)}${arc(...b, a1, a0)} Z`;
}

/** Catmull-Rom spline through `points` as cubic segments (closed loops wrap around). */
function spline(points: readonly Pt[], closed: boolean): string {
  const n = points.length;
  const last = n - 1;
  let d = `M ${pt(points[0]!)}`;
  for (let i = 0; i < (closed ? n : last); i++) {
    const p0 = points[i > 0 ? i - 1 : closed ? last : 0]!;
    const p1 = points[i]!;
    const p2 = points[i < last ? i + 1 : 0]!;
    const p3 = points[closed ? (i + 2) % n : Math.min(i + 2, last)]!;
    d += ` C ${num(p1[0] + (p2[0] - p0[0]) / 6)} ${num(p1[1] + (p2[1] - p0[1]) / 6)}`;
    d += ` ${num(p2[0] - (p3[0] - p1[0]) / 6)} ${num(p2[1] - (p3[1] - p1[1]) / 6)} ${num(p2[0])} ${num(p2[1])}`;
  }
  return closed ? `${d} Z` : d;
}

/** A smooth closed shape through hand-placed points. */
export const blob = (points: readonly Pt[]) => spline(points, true);

/** A smooth open curve through hand-placed points, for stroked lines. */
export const curve = (points: readonly Pt[]) => spline(points, false);

/** Samples the Catmull-Rom spline through `points`. */
function sample(points: readonly Pt[], perSegment = 7): Pt[] {
  const last = points.length - 1;
  const out: Pt[] = [];
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [
      points[Math.max(i - 1, 0)]!,
      points[i]!,
      points[i + 1]!,
      points[Math.min(i + 2, last)]!,
    ];
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment;
      const [t2, t3] = [t * t, t * t * t];
      const at = (k: 0 | 1) =>
        0.5 *
        (2 * p1[k] +
          (p2[k] - p0[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([at(0), at(1)]);
    }
  }
  out.push(points[last]!);
  return out;
}

/**
 * A tapered brush stroke through `points`, `width` wide at its fullest, thinning to a point over the first
 * `taperIn` and last `taperOut` fractions of its length (0 leaves that end blunt).
 */
export function brush(points: readonly Pt[], width: number, taperIn = 0.3, taperOut = 0.3): string {
  const p = sample(points);
  const lengths = [0];
  for (let i = 1; i < p.length; i++)
    lengths.push(lengths[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  const total = lengths[lengths.length - 1] || 1;
  const ease = (u: number) => Math.sin((Math.min(1, Math.max(0, u)) * Math.PI) / 2);
  const left: Pt[] = [];
  const right: Pt[] = [];
  p.forEach(([x, y], i) => {
    const u = lengths[i]! / total;
    const w =
      (width / 2) *
      (taperIn > 0 ? Math.max(0.08, ease(u / taperIn)) : 1) *
      (taperOut > 0 ? Math.max(0.08, ease((1 - u) / taperOut)) : 1);
    const a = p[Math.max(0, i - 1)]!;
    const b = p[Math.min(p.length - 1, i + 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  });
  return `M ${[...left, ...right.reverse()].map(pt).join(' L ')} Z`;
}

/** A star with `points` tips, outer radius `r` and inner radius `inner`, the first tip pointing up. */
export function star(cx: number, cy: number, r: number, inner: number, points = 5): string {
  const out: Pt[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (-90 + (i * 180) / points) * RAD;
    const rr = i % 2 ? inner : r;
    out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return `M ${out.map(pt).join(' L ')} Z`;
}

/** `count` points along an ellipse from angle a0 to a1 (degrees), for brush strokes that follow an arc. */
export function arcPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  count = 6,
): Pt[] {
  return Array.from({ length: count }, (_, i) =>
    onEllipse(cx, cy, rx, ry, a0 + ((a1 - a0) * i) / (count - 1), 0),
  );
}

/**
 * A shape with one top and one bottom at every x between `x0` and `x1`: an eye, an iris, a mouth. Two of them can be
 * cut against each other (`meet`), which is how an iris stays inside its eye and teeth inside their mouth without a
 * mask.
 */
export interface Span {
  x0: number;
  x1: number;
  top: (x: number) => number;
  bot: (x: number) => number;
}

/** An ellipse as a span. `n` above 2 squares it off a little. */
export function oval(cx: number, cy: number, rx: number, ry: number, n = 2): Span {
  const h = (x: number) => ry * Math.max(0, 1 - Math.min(1, Math.abs((x - cx) / rx)) ** n) ** (1 / n);
  return { x0: cx - rx, x1: cx + rx, top: (x) => cy - h(x), bot: (x) => cy + h(x) };
}

/** The part of `a` that is also inside `b`. Empty (x1 <= x0) when they don't touch. */
export function meet(a: Span, b: Partial<Span>): Span {
  const top = (x: number) => Math.max(a.top(x), b.top?.(x) ?? -Infinity);
  const bot = (x: number) => Math.min(a.bot(x), b.bot?.(x) ?? Infinity);
  const [lo, hi] = [Math.max(a.x0, b.x0 ?? -Infinity), Math.min(a.x1, b.x1 ?? Infinity)];
  const step = (hi - lo) / 200;
  let [x0, x1] = [lo, hi];
  while (x0 < x1 && top(x0) >= bot(x0)) x0 += step;
  while (x1 > x0 && top(x1) >= bot(x1)) x1 -= step;
  if (x0 >= x1) return { x0, x1: x0, top, bot };
  // Back out to where the edges cross, so the cut ends in a point.
  return { x0: Math.max(x0 - step, lo), x1: Math.min(x1 + step, hi), top, bot };
}

/** Path data of a span: `n` points along each edge, closer together at the ends, where round shapes turn fastest. */
export function spanPath({ x0, x1, top, bot }: Span, n = 11): string {
  if (x1 - x0 < 1e-3) return '';
  const up: Pt[] = [];
  const down: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const x = (x0 + x1) / 2 - ((x1 - x0) / 2) * Math.cos((Math.PI * i) / (n - 1));
    const t = top(x);
    const b = bot(x);
    // Past the end of a cut the edges have crossed: close them on their middle.
    up.push([x, t > b ? (t + b) / 2 : t]);
    down.unshift([x, t > b ? (t + b) / 2 : b]);
  }
  return `${spline(up, false)} L${spline(down, false).slice(1)} Z`;
}

/** A smooth height function through `points` (left to right), level with the end points past them. */
export function height(points: readonly Pt[]): (x: number) => number {
  const last = points.length - 1;
  const slopes = points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(last, i + 1)]!];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    if (x <= points[0]![0]) return points[0]![1];
    if (x >= points[last]![0]) return points[last]![1];
    let i = 0;
    while (x > points[i + 1]![0]) i++;
    const a = points[i]!;
    const b = points[i + 1]!;
    const w = b[0] - a[0];
    const t = (x - a[0]) / w;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * a[1] +
      (t3 - 2 * t2 + t) * w * slopes[i]! +
      (3 * t2 - 2 * t3) * b[1] +
      (t3 - t2) * w * slopes[i + 1]!
    );
  };
}

/**
 * The strip of the closed outline `points` (convex, round the origin) that lies outside a copy of it moved by `by` and
 * scaled by `scale`: the shaded side of a rounded form, whatever its shape. `inset` pulls its outer edge in, for a rim
 * that floats inside the ink.
 */
export function lune(points: readonly Pt[], by: Pt, scale = 1, inset = 1): string {
  const m = points.length;
  const inner = shifted(points, scale, scale, by[0], by[1]);
  let edge = 0;
  /** How far out the moved copy reaches along the direction of `p`, as a share of `p`. Both go round together. */
  const reach = (p: Pt): number => {
    for (let tried = 0; tried < m; tried++, edge = (edge + 1) % m) {
      const a = inner[edge]!;
      const b = inner[(edge + 1) % m]!;
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const cross = p[0] * ey - p[1] * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const on = (a[0] * p[1] - a[1] * p[0]) / cross;
      const along = (a[0] * ey - a[1] * ex) / cross;
      if (along > 0 && on >= -1e-6 && on <= 1 + 1e-6) return along;
    }
    return 0;
  };
  const cut = points.map(reach);
  const start = cut.findIndex((k, i) => k >= inset && cut[(i + 1) % m]! < inset);
  if (start < 0) return '';
  const outer: Pt[] = [];
  const back: Pt[] = [];
  for (let k = 0; k <= m; k++) {
    const i = (start + k) % m;
    const [x, y] = points[i]!;
    const c = Math.min(inset, cut[i]!);
    if (k > 0 && cut[i]! >= inset) {
      outer.push([x * inset, y * inset]);
      break;
    }
    outer.push([x * inset, y * inset]);
    back.unshift([x * c, y * c]);
  }
  return `${spline(outer, false)} L${spline(back, false).slice(1)} Z`;
}

/** The outline of a span as points, corner to corner along the top and back along the bottom. */
export function spanPoints({ x0, x1, top, bot }: Span, n = 11): Pt[] {
  const xs = Array.from(
    { length: n },
    (_, i) => (x0 + x1) / 2 - ((x1 - x0) / 2) * Math.cos((Math.PI * i) / (n - 1)),
  );
  return [
    ...xs.map((x): Pt => [x, Math.min(top(x), bot(x))]),
    ...xs
      .slice(1, -1)
      .reverse()
      .map((x): Pt => [x, Math.max(top(x), bot(x))]),
  ];
}

/** A closed outline grown by `by` all round: the ink of a shape drawn as a fill under it. Drawn clockwise on screen. */
export function grown(points: readonly Pt[], by: number): Pt[] {
  const m = points.length;
  return points.map(([x, y], i) => {
    const [a, b] = [points[(i - 1 + m) % m]!, points[(i + 1) % m]!];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dy / len) * by, y - (dx / len) * by];
  });
}

/**
 * A closed shape made of smooth runs that meet in sharp points: flames, splashes and torn smears. Each run starts where
 * the last one ended, and the last run closes the shape.
 */
export function shard(...runs: readonly (readonly Pt[])[]): string {
  let last: Pt | undefined;
  let d = '';
  for (const run of runs) {
    const points: readonly Pt[] = last ? [last, ...run] : run;
    d += last ? spline(points, false).replace(/^M [-\d.]+ [-\d.]+/, '') : spline(points, false);
    last = run[run.length - 1];
  }
  return `${d} Z`;
}

/** Points moved by (dx, dy) after scaling by (sx, sy) about the origin. */
export const shifted = (points: readonly Pt[], sx: number, sy: number, dx = 0, dy = 0): Pt[] =>
  points.map(([x, y]) => [x * sx + dx, y * sy + dy]);
