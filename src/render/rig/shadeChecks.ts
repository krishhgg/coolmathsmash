import { flattenPath, shapesContain } from './geometry';

/** Checks on a finished shading strip (shade.ts), shared by the tests of the helpers and of the fighters. */

/**
 * The largest loop the path `strip` makes by crossing itself, in square units. Where a strip tapers to nothing its two
 * edges touch, which makes loops far too thin to see.
 */
export function largestLoop(strip: string): number {
  return Math.max(0, ...flattenPath(strip).map(loopOf));
}

/** The same for one closed polygon `p`, x and y in turn. */
function loopOf(p: readonly number[]): number {
  const n = p.length / 2;
  const side = (i: number, j: number, k: number) =>
    (p[2 * j]! - p[2 * i]!) * (p[2 * k + 1]! - p[2 * i + 1]!) -
    (p[2 * j + 1]! - p[2 * i + 1]!) * (p[2 * k]! - p[2 * i]!);
  const area = (from: number, to: number) => {
    let twice = 0;
    for (let i = from; i !== to; i = (i + 1) % n) twice += side(from, i, (i + 1) % n);
    return Math.abs(twice) / 2;
  };
  let largest = 0;
  for (let a = 0; a < n; a++)
    for (let c = a + 2; c < n; c++) {
      const [b, d] = [(a + 1) % n, (c + 1) % n];
      if (d === a) continue;
      const [s, t, u, v] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)];
      if (s * t < 0 && u * v < 0) largest = Math.max(largest, Math.min(area(b, c), area(d, a)));
    }
  return largest;
}

/** How far the path `strip` gets outside the closed form `d` at its worst, along its straight cuts too. */
export function strays(strip: string, d: string): number {
  const edge = flattenPath(d, 24)[0]!;
  const n = edge.length;
  const outside = (x: number, y: number) => {
    if (shapesContain([{ d, fill: 'x' }], x, y)) return 0;
    let gap = Infinity;
    for (let i = 0; i < n; i += 2) {
      const [ax, ay, bx, by] = [edge[i]!, edge[i + 1]!, edge[(i + 2) % n]!, edge[(i + 3) % n]!];
      const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len));
      gap = Math.min(gap, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    return gap;
  };
  let worst = 0;
  for (const p of flattenPath(strip))
    for (let i = 0; i < p.length; i += 2) {
      const [x, y] = [p[i]!, p[i + 1]!];
      const [dx, dy] = [p[(i + 2) % p.length]! - x, p[(i + 3) % p.length]! - y];
      for (const t of [0, 0.25, 0.5, 0.75]) worst = Math.max(worst, outside(x + dx * t, y + dy * t));
    }
  return worst;
}
