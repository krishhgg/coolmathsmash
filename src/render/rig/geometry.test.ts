import { describe, expect, it } from 'vitest';
import {
  flattenPath,
  pointToSegmentSq,
  poseBounds,
  sampleCubic,
  sampleQuadratic,
  simplifySpan,
  slotsCovering,
  transformPath,
} from './geometry';
import { samplePose } from './sample';
import type { FighterArt } from './types';

describe('flattenPath', () => {
  const d = 'M0 0Q1 1 2 0C3 0 3 1 2 2ZM5 5L6 5L6 6Z';

  it('works each path out once per step count, sharing the polygons frozen', () => {
    const first = flattenPath(d, 4);
    expect(flattenPath(d, 4)).toBe(first);
    expect(flattenPath(d, 8)).not.toBe(first);
    expect(flattenPath(d, 8)[0]!.length).toBeGreaterThan(first[0]!.length);
    expect(Object.isFrozen(first) && first.every((poly) => Object.isFrozen(poly))).toBe(true);
    expect(() => first[0]!.push(1)).toThrow();
  });
});

describe('transformPath', () => {
  // Every command, absolute and relative, with a relative move after a close (relative to the subpath start).
  const d = 'M1 2L3 2H4V5l-1 1h-1v-2Q0 3 1 2Zm2 0q1 1 2 0C6 -1 7 1 8 0c1 1 2 1 3 0Z';
  const m = { a: 0.8, b: 0.6, c: -0.6, d: 0.8, tx: 2.5, ty: -1 };

  it('writes absolute M L Q C Z commands only', () => {
    expect(transformPath(d, m)).toMatch(/^[MLQCZ0-9. -]+$/);
  });

  it('maps every point of the outline through the matrix', () => {
    const want = flattenPath(d).map((poly) =>
      poly.map((v, i) => (i % 2 ? m.b * poly[i - 1]! + m.d * v + m.ty : m.a * v + m.c * poly[i + 1]! + m.tx)),
    );
    const got = flattenPath(transformPath(d, m));
    expect(got.length).toBe(want.length);
    got.forEach((poly, p) => {
      expect(poly.length).toBe(want[p]!.length);
      poly.forEach((v, i) => expect(v).toBeCloseTo(want[p]![i]!, 2));
    });
  });
});

describe('poseBounds', () => {
  // A 2 by 2 body standing on the floor, and a decoration slot (a dust puff, say) that `brake` fills with the
  // same square two units lower, so it hangs below the floor.
  const art: FighterArt = {
    height: 2,
    icon: '',
    palettes: { default: {} },
    rig: {
      bones: [
        { name: 'root', x: 0, y: 0 },
        { name: 'fx', parent: 'root', x: 0, y: 2 },
      ],
      slots: [
        { name: 'body', bone: 'root', symbol: 'square' },
        { name: 'puff', bone: 'fx', symbol: null, decor: true },
      ],
      symbols: { square: [{ d: 'M-1 -2L1 -2L1 0L-1 0Z', fill: '#000000' }] },
    },
    clips: {
      idle: { length: 0, keys: [{ frame: 0 }] },
      brake: { length: 0, swaps: { puff: 'square' }, keys: [{ frame: 0 }] },
    },
  };

  it('measures the slots drawn in the pose', () => {
    expect(poseBounds(art, samplePose(art, 'idle', 0, 0))).toEqual([-1, -2, 1, 0]);
  });

  it('counts decorations, which the renderer draws like any other slot', () => {
    expect(poseBounds(art, samplePose(art, 'brake', 0, 0))).toEqual([-1, -2, 1, 2]);
  });

  it('still leaves decorations out of hit tests', () => {
    expect(slotsCovering(art, samplePose(art, 'brake', 0, 0), 0, 1)).toEqual([]);
  });

  it('measures a turned and stretched drawing of several shapes as all of its points would', () => {
    // A round form with shading inside it, a piece apart from it, and a line.
    const shapes = [
      { d: 'M-2 0C-2 -3 2 -3 2 0C2 1 -2 1 -2 0Z', fill: '#000000' },
      { d: 'M-1 0C-1 -1 1 -1 1 0Z', fill: '#ffffff' },
      { d: 'M3 -1L4 -1L3.5 -4Z', fill: '#000000' },
      { d: 'M-3 1L0 2', stroke: { color: '#000000', width: 1 } },
    ];
    for (const rot of [0, 33, 90, 200, 315]) {
      const turned: FighterArt = {
        height: 2,
        icon: '',
        palettes: { default: {} },
        rig: {
          bones: [{ name: 'root', x: 1, y: -2, rot, sx: 1.5, sy: 0.5 }],
          slots: [{ name: 'body', bone: 'root', symbol: 'form' }],
          symbols: { form: shapes },
        },
        clips: { idle: { length: 0, keys: [{ frame: 0 }] } },
      };
      const pose = samplePose(turned, 'idle', 0, 0);
      const m = pose.world.root!;
      const xs: number[] = [];
      const ys: number[] = [];
      for (const { d } of shapes)
        for (const poly of flattenPath(d, 4))
          for (let i = 0; i < poly.length; i += 2) {
            xs.push(m.a * poly[i]! + m.c * poly[i + 1]! + m.tx);
            ys.push(m.b * poly[i]! + m.d * poly[i + 1]! + m.ty);
          }
      const want = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      poseBounds(turned, pose).forEach((v, i) => expect(v, `turned ${rot}`).toBeCloseTo(want[i]!, 9));
    }
  });
});

describe('pointToSegmentSq and simplifySpan', () => {
  it('measures distance to the finite segment, not the infinite line', () => {
    expect(pointToSegmentSq(3, 0, 0, 0, 1, 0)).toBeCloseTo(4, 10);
    expect(pointToSegmentSq(-2, 0, 0, 0, 1, 0)).toBeCloseTo(4, 10);
    expect(pointToSegmentSq(0.5, 2, 0, 0, 1, 0)).toBeCloseTo(4, 10);
    expect(pointToSegmentSq(3, 4, 0, 0, 0, 0)).toBeCloseTo(25, 10);
  });

  it('keeps a hairpin tip instead of dropping collinear points beyond the segment', () => {
    const hairpin = [0, 0, 2, 0, 0.001, 0];
    expect(simplifySpan(hairpin, 0.05)).toEqual(hairpin);
  });

  it('collapses collinear intermediate samples into one step', () => {
    const pts: number[] = [];
    for (let i = 0; i <= 50; i++) pts.push(i, 0);
    expect(simplifySpan(pts, 0.01)).toEqual([0, 0, 50, 0]);
  });

  it('samples cubic and quadratic curves within tolerance', () => {
    const cubic = [0, 0];
    sampleCubic(cubic, 0, 0, 1, 3, 3, -3, 4, 0, 0.005);
    expect(cubic.slice(-2)).toEqual([4, 0]);
    expect(cubic.length).toBeGreaterThan(6);

    const quad = [0, 0];
    sampleQuadratic(quad, 0, 0, 1, 2, 2, 0, 0.005);
    expect(quad.slice(-2)).toEqual([2, 0]);
    expect(quad.length).toBeGreaterThan(6);
  });
});
