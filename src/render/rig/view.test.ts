import type { Polygon } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { MAX_ZOOM } from '../camera';
import { rigPath } from './view';

const K = 0.5523;
/** A head-sized circle as four curves, the fewest an artist would draw it with. */
const R = 3;
const circle =
  `M${R} 0C${R} ${K * R} ${K * R} ${R} 0 ${R}C${-K * R} ${R} ${-R} ${K * R} ${-R} 0` +
  `C${-R} ${-K * R} ${-K * R} ${-R} 0 ${-R}C${K * R} ${-R} ${R} ${-K * R} ${R} 0Z`;

/** The furthest any straight edge Pixi draws for `d` cuts inside radius `r`. */
function deepestCut(d: string, r: number, scale: number): number {
  const shape = rigPath(d, scale).shapePath.shapePrimitives[0]!.shape as Polygon;
  const p = shape.points;
  let cut = 0;
  for (let i = 0; i + 3 < p.length; i += 2)
    cut = Math.max(cut, r - Math.hypot((p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2));
  return cut;
}

describe('rigPath', () => {
  it('keeps a round head within a third of a pixel of round, in a match and enlarged', () => {
    for (const scale of [MAX_ZOOM, 12, 40])
      expect(deepestCut(circle, R, scale) * scale, `${scale} px per unit`).toBeLessThan(1 / 3);
  });

  it('spends more points on a bigger drawing, and none extra in a match', () => {
    const points = (scale: number) =>
      (rigPath(circle, scale).shapePath.shapePrimitives[0]!.shape as Polygon).points.length;
    expect(points(40)).toBeGreaterThan(points(MAX_ZOOM));
    expect(rigPath(circle).instructions).toEqual(rigPath(circle, MAX_ZOOM).instructions);
  });

  it('does the same for quadratic curves', () => {
    // A quadratic arch 2 units high: its flattened edges stay close to y = 2 - x * x / 2.
    const shape = rigPath('M-2 0Q0 4 2 0Z', 12).shapePath.shapePrimitives[0]!.shape as Polygon;
    const p = shape.points;
    let gap = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [x, y] = [(p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2];
      if (y > 0.05) gap = Math.max(gap, 2 - (x * x) / 2 - y);
    }
    expect(p.length).toBeGreaterThan(12);
    expect(gap).toBeLessThan(0.03);
  });
});
