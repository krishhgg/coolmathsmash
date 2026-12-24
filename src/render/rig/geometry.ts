import type { PathShape } from './types';
import { toLocal, type Affine, type RigPose } from './sample';
import type { FighterArt } from './types';

const PATH_TOKENS = /[MLHVQCZmlhvqcz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;

/** Flattened path data by step count, then path data: each worked out once (flattenPath). */
const FLATTENED = new Map<number, Map<string, number[][]>>();
/** Paths kept before the cache starts over, so path data made on the fly can't grow it without end. */
const FLATTENED_MAX = 50_000;
let flattenedCount = 0;

/**
 * Flattens SVG path data (M L H V Q C Z, absolute or relative) into polygons, one per subpath. Curves are
 * sampled, which is plenty for hit tests, bounds and coverage checks.
 *
 * The result depends only on `d` and `steps`, and a pose's bounds, the swing checks and the fighters' floor bakes
 * flatten the same symbols on every frame they look at, so each is worked out once and shared. The polygons are
 * frozen: read them, copy them to change them.
 */
export function flattenPath(d: string, steps = 8): number[][] {
  let byPath = FLATTENED.get(steps);
  let polys = byPath?.get(d);
  if (polys) return polys;
  if (flattenedCount >= FLATTENED_MAX) {
    FLATTENED.clear();
    flattenedCount = 0;
    byPath = undefined;
  }
  if (!byPath) FLATTENED.set(steps, (byPath = new Map<string, number[][]>()));
  polys = Object.freeze(flatten(d, steps).map((p) => Object.freeze(p))) as number[][];
  byPath.set(d, polys);
  flattenedCount++;
  return polys;
}

function flatten(d: string, steps: number): number[][] {
  const tokens = d.match(PATH_TOKENS) ?? [];
  const polys: number[][] = [];
  let poly: number[] = [];
  let cmd = 'M';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M':
        if (poly.length) polys.push(poly);
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        poly = [x, y];
        cmd = rel ? 'l' : 'L';
        break;
      case 'L':
        x = ox + num();
        y = oy + num();
        poly.push(x, y);
        break;
      case 'H':
        x = ox + num();
        poly.push(x, y);
        break;
      case 'V':
        y = oy + num();
        poly.push(x, y);
        break;
      case 'Q': {
        const cx = ox + num();
        const cy = oy + num();
        const ex = ox + num();
        const ey = oy + num();
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const m = 1 - t;
          poly.push(m * m * x + 2 * m * t * cx + t * t * ex, m * m * y + 2 * m * t * cy + t * t * ey);
        }
        x = ex;
        y = ey;
        break;
      }
      case 'C': {
        const c1x = ox + num();
        const c1y = oy + num();
        const c2x = ox + num();
        const c2y = oy + num();
        const ex = ox + num();
        const ey = oy + num();
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const m = 1 - t;
          poly.push(
            m * m * m * x + 3 * m * m * t * c1x + 3 * m * t * t * c2x + t * t * t * ex,
            m * m * m * y + 3 * m * m * t * c1y + 3 * m * t * t * c2y + t * t * t * ey,
          );
        }
        x = ex;
        y = ey;
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        if (poly.length) polys.push(poly);
        poly = [];
        break;
      default:
        throw new Error(`unsupported path command ${cmd}`);
    }
  }
  if (poly.length) polys.push(poly);
  return polys;
}

/**
 * Path data (M L H V Q C Z, absolute or relative) with every point mapped through `m`, as absolute M L Q C Z
 * commands rounded to 0.001. Curves stay curves: an affine map of a Bézier's control points is exact.
 */
export function transformPath(d: string, m: Affine): string {
  const tokens = d.match(PATH_TOKENS) ?? [];
  const r = (v: number) => String(Math.round(v * 1000) / 1000);
  const pt = (px: number, py: number) => `${r(m.a * px + m.c * py + m.tx)} ${r(m.b * px + m.d * py + m.ty)}`;
  const out: string[] = [];
  let cmd = 'M';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M':
        x = sx = ox + num();
        y = sy = oy + num();
        out.push(`M${pt(x, y)}`);
        cmd = rel ? 'l' : 'L';
        break;
      case 'L':
      case 'H':
      case 'V':
        if (cmd.toUpperCase() !== 'V') x = ox + num();
        if (cmd.toUpperCase() !== 'H') y = oy + num();
        out.push(`L${pt(x, y)}`);
        break;
      case 'Q': {
        const c = pt(ox + num(), oy + num());
        x = ox + num();
        y = oy + num();
        out.push(`Q${c} ${pt(x, y)}`);
        break;
      }
      case 'C': {
        const c1 = pt(ox + num(), oy + num());
        const c2 = pt(ox + num(), oy + num());
        x = ox + num();
        y = oy + num();
        out.push(`C${c1} ${c2} ${pt(x, y)}`);
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        out.push('Z');
        break;
      default:
        throw new Error(`unsupported path command ${cmd}`);
    }
  }
  return out.join('');
}

/** Even-odd point-in-shape test over every subpath of every filled path. */
export function shapesContain(shapes: PathShape[], x: number, y: number): boolean {
  return shapes.some((shape) => {
    if (shape.fill === undefined) return false;
    let inside = false;
    for (const p of flattenPath(shape.d)) {
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const xi = p[i]!;
        const yi = p[i + 1]!;
        const xj = p[j]!;
        const yj = p[j + 1]!;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  });
}

/** [minX, minY, maxX, maxY] of the given shapes. */
export function shapesBounds(shapes: PathShape[]): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const shape of shapes)
    for (const p of flattenPath(shape.d))
      for (let i = 0; i < p.length; i += 2) {
        b[0] = Math.min(b[0], p[i]!);
        b[1] = Math.min(b[1], p[i + 1]!);
        b[2] = Math.max(b[2], p[i]!);
        b[3] = Math.max(b[3], p[i + 1]!);
      }
  return b;
}

/** Names of the visible slots (decorations aside) whose drawn symbol covers rig-space point (x, y) (y down). */
export function slotsCovering(art: FighterArt, pose: RigPose, x: number, y: number): string[] {
  return art.rig.slots
    .filter((slot) => {
      if (slot.decor) return false;
      const name = pose.symbols[slot.name];
      const sym = name ? art.rig.symbols[name] : undefined;
      if (!Array.isArray(sym)) return false;
      const [lx, ly] = toLocal(pose.world[slot.bone]!, x, y);
      return shapesContain(sym, lx, ly);
    })
    .map((slot) => slot.name);
}

type P = readonly [number, number];

const CORNERS = new WeakMap<PathShape[], P[]>();

/**
 * The convex hull of a drawing's points. However a drawing is turned or stretched, only these can be its outermost
 * points, and the shading inside a form adds none, so a drawing's bounds cost the same with its shading as without.
 */
function corners(shapes: PathShape[]): P[] {
  const known = CORNERS.get(shapes);
  if (known) return known;
  const points: P[] = [];
  for (const shape of shapes)
    for (const p of flattenPath(shape.d, 4))
      for (let i = 0; i < p.length; i += 2) points.push([p[i]!, p[i + 1]!]);
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // Andrew's monotone chain: the lower side from left to right, then the upper side back.
  const side = (from: P[]) => {
    const out: P[] = [];
    for (const [x, y] of from) {
      for (;;) {
        const a = out.at(-2);
        const b = out.at(-1);
        if (!a || !b || (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0) break;
        out.pop();
      }
      out.push([x, y]);
    }
    return out;
  };
  const hull = [...side(points), ...side([...points].reverse())];
  CORNERS.set(shapes, hull);
  return hull;
}

/**
 * Rig-space [minX, minY, maxX, maxY] of every slot drawn in `pose`, decorations included: the renderer draws
 * those too, so a glow or a hat below the floor shows on screen like any other part.
 */
export function poseBounds(art: FighterArt, pose: RigPose): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const slot of art.rig.slots) {
    const name = pose.symbols[slot.name];
    const sym = name ? art.rig.symbols[name] : undefined;
    if (!Array.isArray(sym)) continue;
    const m = pose.world[slot.bone]!;
    for (const [px, py] of corners(sym)) {
      const x = m.a * px + m.c * py + m.tx;
      const y = m.b * px + m.d * py + m.ty;
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  }
  return b;
}

/**
 * Splits path data into fill groups with even-odd semantics, which Pixi does not apply on its own: each
 * subpath nested an even number of times is an outline, followed by the subpaths directly inside it (holes).
 */
export function evenOdd(d: string): string[][] {
  const subs = d.split(/(?=M)/).filter((s) => (flattenPath(s, 1)[0]?.length ?? 0) >= 6);
  if (subs.length < 2 || /m/.test(d)) return [[d]];
  const polys = subs.map((s) => flattenPath(s, 8)[0] ?? []);
  const inside = (p: number[], x: number, y: number) => {
    let hit = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const yi = p[i + 1]!;
      const yj = p[j + 1]!;
      if (yi > y !== yj > y && x < ((p[j]! - p[i]!) * (y - yi)) / (yj - yi) + p[i]!) hit = !hit;
    }
    return hit;
  };
  const within = (p: number[], q: number[]) => {
    const n = p.length / 2;
    const votes = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)].filter((v) =>
      inside(q, p[2 * v]!, p[2 * v + 1]!),
    );
    return votes.length >= 2;
  };
  // Two pieces that overlap can each hold most of the other's corners, but only the larger one can be round the other.
  const areas = polys.map((p) => {
    let twice = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      twice += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!;
    return Math.abs(twice);
  });
  const containers = polys.map((p, i) =>
    polys.flatMap((q, j) => (areas[j]! > areas[i]! && within(p, q) ? [j] : [])),
  );
  const depth = containers.map((c) => c.length);
  const parent = containers.map((c) =>
    c.reduce((best, j) => (best < 0 || depth[j]! > depth[best]! ? j : best), -1),
  );
  return subs.flatMap((s, i) =>
    depth[i]! % 2 ? [] : [[s, ...subs.filter((_, k) => parent[k] === i && depth[k]! % 2)]],
  );
}

/** Squared distance from point (px, py) to the line segment from (ax, ay) to (bx, by). */
export function pointToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const rx = px - ax;
  const ry = py - ay;
  if (lenSq <= 1e-18) return rx * rx + ry * ry;
  const dot = rx * dx + ry * dy;
  if (dot <= 0) return rx * rx + ry * ry;
  if (dot >= lenSq) {
    const qx = rx - dx;
    const qy = ry - dy;
    return qx * qx + qy * qy;
  }
  const cross = rx * dy - ry * dx;
  return (cross * cross) / lenSq;
}

/**
 * Appends points along a cubic Bézier after its start, ending at (x3, y3), so every point on the curve stays
 * within `tol` of the resulting polyline.
 */
export function sampleCubic(
  out: number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  tol: number,
  depth = 0,
): void {
  // Distance to a convex segment is convex, so max deviation from [P0, P3] is at most (3/4) * max(d1, d2).
  const limitSq = (16 / 9) * tol * tol;
  if (
    depth >= 12 ||
    !(tol > 0) ||
    !Number.isFinite(tol) ||
    (pointToSegmentSq(x1, y1, x0, y0, x3, y3) <= limitSq &&
      pointToSegmentSq(x2, y2, x0, y0, x3, y3) <= limitSq)
  ) {
    out.push(x3, y3);
    return;
  }
  const ax = x0 - 2 * x1 + x2;
  const ay = y0 - 2 * y1 + y2;
  const bx = x1 - 2 * x2 + x3;
  const by = y1 - 2 * y2 + y3;
  const m = Math.sqrt(Math.max(ax * ax + ay * ay, bx * bx + by * by));
  // Wang's bound: n equal steps keep deviation at most (3 / (4 * n^2)) * m.
  const n = Math.max(2, Math.ceil(Math.sqrt((0.75 * m) / tol)));
  if (n > 64 && depth < 10) {
    const x01 = (x0 + x1) * 0.5;
    const y01 = (y0 + y1) * 0.5;
    const x12 = (x1 + x2) * 0.5;
    const y12 = (y1 + y2) * 0.5;
    const x23 = (x2 + x3) * 0.5;
    const y23 = (y2 + y3) * 0.5;
    const x012 = (x01 + x12) * 0.5;
    const y012 = (y01 + y12) * 0.5;
    const x123 = (x12 + x23) * 0.5;
    const y123 = (y12 + y23) * 0.5;
    const mx = (x012 + x123) * 0.5;
    const my = (y012 + y123) * 0.5;
    sampleCubic(out, x0, y0, x01, y01, x012, y012, mx, my, tol, depth + 1);
    sampleCubic(out, mx, my, x123, y123, x23, y23, x3, y3, tol, depth + 1);
    return;
  }
  const steps = Math.min(n, 256);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push(
      u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
    );
  }
  out.push(x3, y3);
}

/**
 * Appends points along a quadratic Bézier after its start, ending at (x2, y2), so every point on the curve
 * stays within `tol` of the resulting polyline.
 */
export function sampleQuadratic(
  out: number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tol: number,
  depth = 0,
): void {
  // Max deviation from [P0, P2] is at most (1/2) * dist(P1, [P0, P2]).
  if (
    depth >= 12 ||
    !(tol > 0) ||
    !Number.isFinite(tol) ||
    pointToSegmentSq(x1, y1, x0, y0, x2, y2) <= 4 * tol * tol
  ) {
    out.push(x2, y2);
    return;
  }
  const m = Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2);
  // Constant second derivative: n equal steps keep deviation at most m / (4 * n^2).
  const n = Math.max(2, Math.ceil(Math.sqrt(m / (4 * tol))));
  if (n > 64 && depth < 10) {
    const x01 = (x0 + x1) * 0.5;
    const y01 = (y0 + y1) * 0.5;
    const x12 = (x1 + x2) * 0.5;
    const y12 = (y1 + y2) * 0.5;
    const mx = (x01 + x12) * 0.5;
    const my = (y01 + y12) * 0.5;
    sampleQuadratic(out, x0, y0, x01, y01, mx, my, tol, depth + 1);
    sampleQuadratic(out, mx, my, x12, y12, x2, y2, tol, depth + 1);
    return;
  }
  const steps = Math.min(n, 256);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push(u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2);
  }
  out.push(x2, y2);
}

/** Whether every point of `pts` strictly between `i` and `j` stays within squared distance `tolSq` of segment i->j. */
function spanFits(pts: readonly number[], i: number, j: number, tolSq: number): boolean {
  const ax = pts[2 * i]!;
  const ay = pts[2 * i + 1]!;
  const dx = pts[2 * j]! - ax;
  const dy = pts[2 * j + 1]! - ay;
  const lenSq = dx * dx + dy * dy;
  const crossLimit = tolSq * lenSq;
  for (let k = i + 1; k < j; k++) {
    const rx = pts[2 * k]! - ax;
    const ry = pts[2 * k + 1]! - ay;
    if (lenSq <= 1e-18) {
      if (rx * rx + ry * ry > tolSq) return false;
    } else {
      const dot = rx * dx + ry * dy;
      if (dot <= 0) {
        if (rx * rx + ry * ry > tolSq) return false;
      } else if (dot >= lenSq) {
        const qx = rx - dx;
        const qy = ry - dy;
        if (qx * qx + qy * qy > tolSq) return false;
      } else {
        const cross = rx * dy - ry * dx;
        if (cross * cross > crossLimit) return false;
      }
    }
  }
  return true;
}

/** Farthest index `lo` in [i + 1, last] whose chord from `i` keeps every skipped point within `tolSq`. */
function farthestFit(pts: readonly number[], i: number, last: number, tolSq: number): number {
  let lo = i + 1;
  let hi = Math.min(last, i + 4);
  while (lo < hi && spanFits(pts, i, lo + 1, tolSq)) lo++;
  if (lo === hi && lo < last) {
    let step = 4;
    while (lo < last) {
      const next = Math.min(last, lo + step);
      if (spanFits(pts, i, next, tolSq)) {
        lo = next;
        step *= 2;
      } else {
        hi = next;
        break;
      }
    }
    if (lo < last) {
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (spanFits(pts, i, mid, tolSq)) lo = mid;
        else hi = mid;
      }
    }
  }
  return lo;
}

/** One contiguous polyline span within a subpath. Curved spans simplify; straight spans stay pinned. */
export interface SubpathSpan {
  pts: number[];
  curved: boolean;
}

const BLOCK_EDGES = 32;

interface PolyIndex {
  pts: readonly number[];
  /** Overall [minX, maxX, minY, maxY] across all vertices in `pts`. */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Per-block [minX, maxX, minY, maxY] covering vertex indices [b * BLOCK_EDGES, min(last, (b + 1) * BLOCK_EDGES)]. */
  blocks: number[];
}

function buildPolyIndex(pts: readonly number[]): PolyIndex {
  const n = pts.length / 2;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const blocks: number[] = [];
  for (let start = 0; start < n; start += BLOCK_EDGES) {
    const end = Math.min(n - 1, start + BLOCK_EDGES);
    let bMinX = Infinity;
    let bMaxX = -Infinity;
    let bMinY = Infinity;
    let bMaxY = -Infinity;
    for (let k = start; k <= end; k++) {
      const x = pts[2 * k]!;
      const y = pts[2 * k + 1]!;
      if (x < bMinX) bMinX = x;
      if (x > bMaxX) bMaxX = x;
      if (y < bMinY) bMinY = y;
      if (y > bMaxY) bMaxY = y;
    }
    blocks.push(bMinX, bMaxX, bMinY, bMaxY);
    if (bMinX < minX) minX = bMinX;
    if (bMaxX > maxX) maxX = bMaxX;
    if (bMinY < minY) minY = bMinY;
    if (bMaxY > maxY) maxY = bMaxY;
  }
  return { pts, minX, maxX, minY, maxY, blocks };
}

function appendOutBlock(idx: PolyIndex, x: number, y: number, prevX: number, prevY: number): void {
  if (x < idx.minX) idx.minX = x;
  if (x > idx.maxX) idx.maxX = x;
  if (y < idx.minY) idx.minY = y;
  if (y > idx.maxY) idx.maxY = y;
  const edgeIndex = idx.pts.length / 2 - 2;
  const b = Math.floor(edgeIndex / BLOCK_EDGES);
  const off = b * 4;
  if (off >= idx.blocks.length) {
    idx.blocks.push(
      prevX < x ? prevX : x,
      prevX > x ? prevX : x,
      prevY < y ? prevY : y,
      prevY > y ? prevY : y,
    );
  } else {
    if (x < idx.blocks[off]!) idx.blocks[off] = x;
    if (x > idx.blocks[off + 1]!) idx.blocks[off + 1] = x;
    if (y < idx.blocks[off + 2]!) idx.blocks[off + 2] = y;
    if (y > idx.blocks[off + 3]!) idx.blocks[off + 3] = y;
  }
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const d1 = orient(cx, cy, dx, dy, ax, ay);
  const d2 = orient(cx, cy, dx, dy, bx, by);
  const d3 = orient(ax, ay, bx, by, cx, cy);
  const d4 = orient(ax, ay, bx, by, dx, dy);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Whether point (px, py) lies inside the pocket closed by pts[i..j] and the chord from j back to i. */
function pointInPocket(px: number, py: number, pts: readonly number[], i: number, j: number): boolean {
  let inside = false;
  let xj = pts[2 * j]!;
  let yj = pts[2 * j + 1]!;
  for (let k = i; k <= j; k++) {
    const xi = pts[2 * k]!;
    const yi = pts[2 * k + 1]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    xj = xi;
    yj = yi;
  }
  return inside;
}

/**
 * Whether replacing pts[i..j] with the chord pts[i] -> pts[j] stays clear of every vertex and edge in `other`
 * across vertex indices [from, to]: no vertex enters the pocket or touches the chord, and no edge crosses it.
 */
function rangeSafe(
  pts: readonly number[],
  i: number,
  j: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  other: readonly number[],
  from: number,
  to: number,
): boolean {
  const ax = pts[2 * i]!;
  const ay = pts[2 * i + 1]!;
  const bx = pts[2 * j]!;
  const by = pts[2 * j + 1]!;
  const eps = 1e-9;
  const loX = minX - eps;
  const hiX = maxX + eps;
  const loY = minY - eps;
  const hiY = maxY + eps;
  for (let k = from; k <= to; k++) {
    const qx = other[2 * k]!;
    const qy = other[2 * k + 1]!;
    const qIsA = Math.abs(qx - ax) <= eps && Math.abs(qy - ay) <= eps;
    const qIsB = Math.abs(qx - bx) <= eps && Math.abs(qy - by) <= eps;
    if (!qIsA && !qIsB && qx >= loX && qx <= hiX && qy >= loY && qy <= hiY) {
      if (pointToSegmentSq(qx, qy, ax, ay, bx, by) <= 1e-12 || pointInPocket(qx, qy, pts, i, j)) return false;
    }
    if (k < to) {
      const dx = other[2 * k + 2]!;
      const dy = other[2 * k + 3]!;
      if (
        (qx < loX && dx < loX) ||
        (qx > hiX && dx > hiX) ||
        (qy < loY && dy < loY) ||
        (qy > hiY && dy > hiY)
      )
        continue;
      const dIsA = Math.abs(dx - ax) <= eps && Math.abs(dy - ay) <= eps;
      const dIsB = Math.abs(dx - bx) <= eps && Math.abs(dy - by) <= eps;
      if (!qIsA && !qIsB && !dIsA && !dIsB) {
        if (segmentsCross(ax, ay, bx, by, qx, qy, dx, dy)) return false;
      } else if ((qIsA || dIsA) && !qIsB && !dIsB) {
        if (pointToSegmentSq(bx, by, qx, qy, dx, dy) <= 1e-12) return false;
      } else if ((qIsB || dIsB) && !qIsA && !dIsA) {
        if (pointToSegmentSq(ax, ay, qx, qy, dx, dy) <= 1e-12) return false;
      }
    }
  }
  return true;
}

/** Block-culled wrapper around `rangeSafe` over vertex indices [from, to] of `idx`. */
function indexSafe(
  pts: readonly number[],
  i: number,
  j: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  idx: PolyIndex,
  from: number,
  to: number,
): boolean {
  if (from > to) return true;
  const eps = 1e-9;
  const loX = minX - eps;
  const hiX = maxX + eps;
  const loY = minY - eps;
  const hiY = maxY + eps;
  if (idx.maxX < loX || idx.minX > hiX || idx.maxY < loY || idx.minY > hiY) return true;
  const firstBlock = Math.floor(from / BLOCK_EDGES);
  const lastBlock = Math.min(idx.blocks.length / 4 - 1, Math.floor(to / BLOCK_EDGES));
  for (let b = firstBlock; b <= lastBlock; b++) {
    const off = b * 4;
    if (
      idx.blocks[off + 1]! < loX ||
      idx.blocks[off]! > hiX ||
      idx.blocks[off + 3]! < loY ||
      idx.blocks[off + 2]! > hiY
    )
      continue;
    const bFrom = Math.max(from, b * BLOCK_EDGES);
    const bTo = Math.min(to, (b + 1) * BLOCK_EDGES);
    if (!rangeSafe(pts, i, j, minX, maxX, minY, maxY, idx.pts, bFrom, bTo)) return false;
  }
  return true;
}

/**
 * Simplifies every curved span in a subpath within `tol` while rejecting any step that would cross another
 * edge of the subpath or swallow another vertex into its pocket. Keeps straight spans and span endpoints fixed.
 */
export function simplifySubpath(spans: readonly SubpathSpan[], tol: number): number[][] {
  const tolSq = tol * tol;
  const live = spans.map((s) => s.pts);
  const indices = live.map(buildPolyIndex);
  const singleCurveLoop = spans.length === 1 || (spans.length === 2 && spans[0]!.curved !== spans[1]!.curved);

  for (let si = 0; si < spans.length; si++) {
    if (!spans[si]!.curved) continue;
    const pts = live[si]!;
    const n = pts.length / 2;
    if (n <= 2) continue;
    const last = n - 1;
    const srcIdx = indices[si]!;
    const out = [pts[0]!, pts[1]!];
    const outIdx: PolyIndex = {
      pts: out,
      minX: pts[0]!,
      maxX: pts[0]!,
      minY: pts[1]!,
      maxY: pts[1]!,
      blocks: [],
    };

    const chordSafe = (i: number, j: number): boolean => {
      const ax = pts[2 * i]!;
      const ay = pts[2 * i + 1]!;
      const bx = pts[2 * j]!;
      const by = pts[2 * j + 1]!;
      // Never collapse a closed or near-closed single-curve loop into <= 2 points (drops strokes or emits NaN).
      if (i === 0 && singleCurveLoop) {
        const dx = bx - ax;
        const dy = by - ay;
        if (dx * dx + dy * dy <= 1e-8) return false;
      }
      let minX = ax < bx ? ax : bx;
      let maxX = ax > bx ? ax : bx;
      let minY = ay < by ? ay : by;
      let maxY = ay > by ? ay : by;
      for (let k = i + 1; k < j; k++) {
        const x = pts[2 * k]!;
        const y = pts[2 * k + 1]!;
        if (x < minX) minX = x;
        else if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        else if (y > maxY) maxY = y;
      }
      for (let o = 0; o < indices.length; o++) {
        if (o === si) continue;
        const other = indices[o]!;
        if (!indexSafe(pts, i, j, minX, maxX, minY, maxY, other, 0, other.pts.length / 2 - 1)) return false;
      }
      if (out.length >= 4 && !indexSafe(pts, i, j, minX, maxX, minY, maxY, outIdx, 0, out.length / 2 - 1)) {
        return false;
      }
      if (j < last && !indexSafe(pts, i, j, minX, maxX, minY, maxY, srcIdx, j, last)) {
        return false;
      }
      return true;
    };

    let i = 0;
    while (i < last) {
      let lo = farthestFit(pts, i, last, tolSq);
      if (lo > i + 1 && !chordSafe(i, lo)) {
        let low = i + 1;
        let high = lo;
        while (low + 1 < high) {
          const mid = (low + high) >> 1;
          if (spanFits(pts, i, mid, tolSq) && chordSafe(i, mid)) low = mid;
          else high = mid;
        }
        lo = low;
      }
      const prevX = out[out.length - 2]!;
      const prevY = out[out.length - 1]!;
      const nx = pts[2 * lo]!;
      const ny = pts[2 * lo + 1]!;
      out.push(nx, ny);
      appendOutBlock(outIdx, nx, ny, prevX, prevY);
      i = lo;
    }
    live[si] = out;
    indices[si] = outIdx;
  }
  return live;
}
