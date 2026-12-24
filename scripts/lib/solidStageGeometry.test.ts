import { describe, expect, it } from 'vitest';
import {
  ecbOverlapsSolids,
  findConvexCorners,
  findFloorJoins,
  pointInPolygon,
  solidPenetration,
  type FloorEdgeLike,
  type SolidPolygon,
} from './solidStageGeometry';

const SLAB: SolidPolygon = {
  points: [
    [-80, 0],
    [80, 0],
    [80, -3],
    [-80, -3],
  ],
};

const STEP: SolidPolygon = {
  points: [
    [-85, 0],
    [-85, -32],
    [85, -32],
    [85, -6],
    [28, -6],
    [28, 0],
  ],
};

describe('solidStageGeometry', () => {
  it('measures penetration depth for interior points and returns null outside', () => {
    expect(pointInPolygon(SLAB.points, 0, -1.5)).toBe(true);
    expect(pointInPolygon(SLAB.points, 0, 1)).toBe(false);
    expect(solidPenetration([SLAB], [true], 0, -1.5)).toEqual({ solid: 0, depth: 1.5 });
    expect(solidPenetration([SLAB], [true], 0, 0.5)).toBeNull();
    expect(solidPenetration([SLAB], [false], 0, -1.5)).toBeNull();
    expect(solidPenetration([SLAB], [true], 0, -1.5, [false])).toBeNull();
  });

  it('rejects an ECB diamond that straddles a thin slab even when its vertices are outside', () => {
    // Feet at y = -4 (below the slab bottom at -3), head at y = +7.25 (above top at 0): slab slices right through.
    expect(ecbOverlapsSolids([SLAB], [true], 0, -4, 8, 15)).toBe(true);
    // Cleanly above the slab.
    expect(ecbOverlapsSolids([SLAB], [true], 0, 0.2, 8, 15)).toBe(false);
    // Cleanly below the slab (top of ECB at -16 + 11.25 = -4.75 < -3).
    expect(ecbOverlapsSolids([SLAB], [true], 0, -16, 8, 15)).toBe(false);
  });

  it('rejects an ECB diamond whose slanted side encloses a convex step corner', () => {
    // Corner (28, 0) lies inside the diamond placed at (29, -3) with width 8, height 12 (ecbH 9).
    expect(ecbOverlapsSolids([STEP], [true], 29, -3, 8, 12)).toBe(true);
    // Far enough right that the left ECB vertex at 33 - 4 = 29 clears the wall at x = 28.
    expect(ecbOverlapsSolids([STEP], [true], 33, -3, 8, 12)).toBe(false);
  });

  it('finds floor joins only where two floors meet at the same height, not across a wall', () => {
    const edges: FloorEdgeLike[] = [
      {
        solid: 0,
        index: 0,
        a: { x: -85, y: 0 },
        b: { x: -12, y: 0 },
        n: { x: 0, y: 1 },
        kind: 'floor',
        corner: null,
      },
      {
        solid: 0,
        index: 1,
        a: { x: -12, y: 0 },
        b: { x: -5, y: -6 },
        n: { x: 0.65, y: 0.76 },
        kind: 'floor',
        corner: null,
      },
      {
        solid: 0,
        index: 2,
        a: { x: -5, y: -6 },
        b: { x: 5, y: -6 },
        n: { x: 0, y: 1 },
        kind: 'floor',
        corner: null,
      },
      {
        solid: 0,
        index: 3,
        a: { x: 28, y: 0 },
        b: { x: 28, y: -6 },
        n: { x: 1, y: 0 },
        kind: 'wall',
        corner: { x: 0, y: 1 },
      },
      {
        solid: 0,
        index: 4,
        a: { x: 28, y: -6 },
        b: { x: 85, y: -6 },
        n: { x: 0, y: 1 },
        kind: 'floor',
        corner: null,
      },
    ];
    const joins = findFloorJoins(edges, [true]);
    expect(joins).toEqual([
      { x: -12, y: 0, edgeA: 0, edgeB: 1, sloped: true },
      { x: -5, y: -6, edgeA: 1, edgeB: 2, sloped: true },
    ]);
    const corners = findConvexCorners(edges, [true]);
    expect(corners).toHaveLength(1);
    expect(corners[0]).toMatchObject({ x: 28, y: 0, solid: 0, edgeIndex: 3 });
  });
});
