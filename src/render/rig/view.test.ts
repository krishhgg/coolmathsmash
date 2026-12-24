import { describe, expect, it } from 'vitest';
import { rigPath } from './view';

const K = 0.5523;
/** A head-sized circle as four curves, the fewest an artist would draw it with. */
const R = 3;
const circle =
  `M${R} 0C${R} ${K * R} ${K * R} ${R} 0 ${R}C${-K * R} ${R} ${-R} ${K * R} ${-R} 0` +
  `C${-R} ${-K * R} ${-K * R} ${-R} 0 ${-R}C${K * R} ${-R} ${R} ${-K * R} ${R} 0Z`;

/** The furthest any straight edge Pixi draws for `d` cuts inside radius `r`. */
function deepestCut(d: string, r: number): number {
  const shape = rigPath(d).shapePath.shapePrimitives[0]!.shape as { points: number[] };
  const p = shape.points;
  let cut = 0;
  for (let i = 0; i + 3 < p.length; i += 2)
    cut = Math.max(cut, r - Math.hypot((p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2));
  return cut;
}

describe('rigPath', () => {
  it('keeps a round head round: no edge cuts more than 0.03 units inside the curve', () => {
    expect(deepestCut(circle, R)).toBeLessThan(0.03);
  });

  it('does the same for quadratic curves', () => {
    // A quadratic arch 2 units high: its flattened edges stay close to y = 2 - x * x / 2.
    const shape = rigPath('M-2 0Q0 4 2 0Z').shapePath.shapePrimitives[0]!.shape as { points: number[] };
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
