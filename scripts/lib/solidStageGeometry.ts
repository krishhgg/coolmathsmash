/**
 * Pure geometric helpers for checking whether a fighter's feet or collision box enters a solid stage polygon.
 * Kept separate from simulation imports so unit tests can verify the geometry logic directly.
 */

export type Point2D = readonly [number, number];

export interface SolidPolygon {
  readonly points: readonly Point2D[];
}

export interface FloorEdgeLike {
  readonly solid: number;
  readonly index: number;
  readonly a: { readonly x: number; readonly y: number };
  readonly b: { readonly x: number; readonly y: number };
  readonly n: { readonly x: number; readonly y: number };
  readonly kind: 'floor' | 'wall' | 'ceiling';
  readonly corner: { readonly x: number; readonly y: number } | null;
}

export interface Penetration {
  readonly solid: number;
  /** Shortest Euclidean distance from the point to the polygon boundary. */
  readonly depth: number;
}

export interface FloorJoin {
  readonly x: number;
  readonly y: number;
  readonly edgeA: number;
  readonly edgeB: number;
  readonly sloped: boolean;
}

export interface CornerTarget {
  readonly x: number;
  readonly y: number;
  readonly solid: number;
  readonly edgeIndex: number;
  readonly normalX: number;
  readonly normalY: number;
}

/** Ray-casting point-in-polygon test matching `insideSolid` in src/sim/movingStage.ts. */
export function pointInPolygon(points: readonly Point2D[], px: number, py: number): boolean {
  let inside = false;
  for (let a = 0, b = points.length - 1; a < points.length; b = a++) {
    const [xa, ya] = points[a]!;
    const [xb, yb] = points[b]!;
    if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) inside = !inside;
  }
  return inside;
}

/** Shortest Euclidean distance from `(px, py)` to the line segment `(ax, ay)-(bx, by)`. */
export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** True when open segments `a-b` and `c-d` strictly intersect. */
export function segmentsProperlyCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const cross = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = cross(ax, ay, bx, by, cx, cy);
  const d2 = cross(ax, ay, bx, by, dx, dy);
  const d3 = cross(cx, cy, dx, dy, ax, ay);
  const d4 = cross(cx, cy, dx, dy, bx, by);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * Returns the deepest penetration of `(px, py)` into any solid whose index is present in `present`
 * (and optionally also present in `alsoPresent`, so newly reappearing scheduled solids are ignored).
 */
export function solidPenetration(
  solids: readonly SolidPolygon[],
  present: readonly boolean[],
  px: number,
  py: number,
  alsoPresent?: readonly boolean[],
): Penetration | null {
  let worst: Penetration | null = null;
  for (let s = 0; s < solids.length; s++) {
    if (!present[s] || (alsoPresent && !alsoPresent[s])) continue;
    const pts = solids[s]!.points;
    if (!pointInPolygon(pts, px, py)) continue;
    let minD = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      const d = distanceToSegment(px, py, ax, ay, bx, by);
      if (d < minD) minD = d;
    }
    if (!worst || minD > worst.depth) worst = { solid: s, depth: minD };
  }
  return worst;
}

/**
 * The fighter's ECB diamond vertices in world space, counter-clockwise (feet, right, top, left),
 * matching `ecb()` in src/sim/movement.ts (height * 0.75 tall, width wide).
 */
export function ecbDiamond(
  x: number,
  y: number,
  width: number,
  height: number,
): [Point2D, Point2D, Point2D, Point2D] {
  const h = height * 0.75;
  const hw = width / 2;
  return [
    [x, y],
    [x + hw, y + h / 2],
    [x, y + h],
    [x - hw, y + h / 2],
  ];
}

/**
 * True when the fighter's ECB diamond overlaps, straddles, or comes within `margin` of any present solid.
 * Used only to ensure generated airborne start states begin strictly outside every solid piece.
 */
export function ecbOverlapsSolids(
  solids: readonly SolidPolygon[],
  present: readonly boolean[],
  x: number,
  y: number,
  width: number,
  height: number,
  margin = 0.05,
): boolean {
  const diamond = ecbDiamond(x, y, width, height);
  for (let s = 0; s < solids.length; s++) {
    if (!present[s]) continue;
    const pts = solids[s]!.points;
    for (const [dx, dy] of diamond) if (pointInPolygon(pts, dx, dy)) return true;
    for (const [sx, sy] of pts) if (pointInPolygon(diamond, sx, sy)) return true;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = diamond[i]!;
      const [bx, by] = diamond[(i + 1) % 4]!;
      for (let j = 0; j < pts.length; j++) {
        const [cx, cy] = pts[j]!;
        const [dx, dy] = pts[(j + 1) % pts.length]!;
        if (segmentsProperlyCross(ax, ay, bx, by, cx, cy, dx, dy)) return true;
        if (distanceToSegment(ax, ay, cx, cy, dx, dy) < margin) return true;
        if (distanceToSegment(cx, cy, ax, ay, bx, by) < margin) return true;
      }
    }
  }
  return false;
}

/**
 * Finds every vertex where two distinct present floor edges meet at the same point (within `eps`),
 * such as Forest Temple's slopes meeting its main floor and dip floor.
 */
export function findFloorJoins(
  edges: readonly FloorEdgeLike[],
  presentSolids: readonly boolean[],
  eps = 0.01,
): FloorJoin[] {
  const joins: FloorJoin[] = [];
  const seen = new Set<string>();
  const endpoints = (e: FloorEdgeLike) => [e.a, e.b] as const;
  for (let i = 0; i < edges.length; i++) {
    const ei = edges[i]!;
    if (ei.kind !== 'floor' || !presentSolids[ei.solid]) continue;
    for (let j = i + 1; j < edges.length; j++) {
      const ej = edges[j]!;
      if (ej.kind !== 'floor' || !presentSolids[ej.solid]) continue;
      for (const pi of endpoints(ei)) {
        for (const pj of endpoints(ej)) {
          if (Math.hypot(pi.x - pj.x, pi.y - pj.y) > eps) continue;
          const x = (pi.x + pj.x) / 2;
          const y = (pi.y + pj.y) / 2;
          const key = `${Math.round(x * 100)},${Math.round(y * 100)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const sloped = Math.abs(ei.a.y - ei.b.y) > eps || Math.abs(ej.a.y - ej.b.y) > eps;
          joins.push({ x, y, edgeA: i, edgeB: j, sloped });
        }
      }
    }
  }
  return joins;
}

/** Finds every convex corner of every present solid (where `edge.corner` is set by `compileStage`). */
export function findConvexCorners(
  edges: readonly FloorEdgeLike[],
  presentSolids: readonly boolean[],
): CornerTarget[] {
  const out: CornerTarget[] = [];
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]!;
    if (!e.corner || !presentSolids[e.solid]) continue;
    const nx = e.corner.x + e.n.x;
    const ny = e.corner.y + e.n.y;
    const len = Math.hypot(nx, ny) || 1;
    out.push({
      x: e.a.x,
      y: e.a.y,
      solid: e.solid,
      edgeIndex: i,
      normalX: nx / len,
      normalY: ny / len,
    });
  }
  return out;
}
