import { flattenPath } from '../../../render/rig/geometry';
import type { PathShape } from '../../../render/rig/types';

/**
 * A drawing with only what a match can show. Pixi splits every curve at least twice over, however short it is, and the
 * bands and outlines that shade the kids are made of dozens of short ones. Here each curve becomes a few straight steps
 * that stay within TOLERANCE of it, and a shape that a later one covers completely is left out. The portrait keeps the
 * smooth originals (index.ts).
 */

/** How far, in rig units, an edge may stray: a thirtieth of a pixel in the closest match camera, so curves stay round. */
const TOLERANCE = 0.007;
/** The smallest outline that can show, in square units. */
const SPECK = 0.004;

export type Loop = readonly number[];
const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** Whether the points between `i` and `j` of `pts` all stay within `by` of the straight step from one to the other. */
function near(pts: Loop, i: number, j: number, by: number): boolean {
  const [x, y] = [pts[2 * i]!, pts[2 * i + 1]!];
  const [ex, ey] = [pts[2 * j]! - x, pts[2 * j + 1]! - y];
  const len = ex * ex + ey * ey;
  const point = len < 1e-18;
  const most = by * by * (point ? 1 : len);
  for (let k = i + 1; k < j; k++) {
    const px = pts[2 * k]! - x;
    const py = pts[2 * k + 1]! - y;
    const off = px * ey - py * ex;
    if ((point ? px * px + py * py : off * off) > most) return false;
  }
  return true;
}

/** The closed outline `loop` in straight steps, each as long as it can be. */
export function straight(loop: Loop, by: number): number[] {
  const pts = [...loop, loop[0]!, loop[1]!];
  const last = pts.length / 2 - 1;
  const out: number[] = [];
  for (let i = 0; i < last;) {
    out.push(pts[2 * i]!, pts[2 * i + 1]!);
    let j = i + 1;
    while (j < last && near(pts, i, j + 1, by)) j++;
    i = j;
  }
  return out;
}

export const area = (loop: Loop) => {
  let sum = 0;
  for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2)
    sum += loop[j]! * loop[i + 1]! - loop[i]! * loop[j + 1]!;
  return Math.abs(sum / 2);
};

/** Whether every point of `inner` is inside `outer`. */
export function inside(inner: Loop, outer: Loop): boolean {
  for (let p = 0; p < inner.length; p += 2) {
    const [x, y] = [inner[p]!, inner[p + 1]!];
    let hit = false;
    for (let i = 0, j = outer.length - 2; i < outer.length; j = i, i += 2) {
      const [ax, ay, bx, by] = [outer[i]!, outer[i + 1]!, outer[j]!, outer[j + 1]!];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
    }
    if (!hit) return false;
  }
  return true;
}

/** The closed outline `loop` as path data. */
export const path = (loop: Loop): string =>
  `M${Array.from({ length: loop.length / 2 }, (_, k) => `${num(loop[2 * k]!)} ${num(loop[2 * k + 1]!)}`).join('L')}Z`;

/** `shapes` in straight steps, drawn at up to `size` times their own size. */
export function lean(shapes: PathShape[], size = 1): PathShape[] {
  const drawn = shapes.map((shape) => ({
    shape,
    loops: shape.stroke
      ? []
      : flattenPath(shape.d, 12)
          .map((loop) => straight(loop, TOLERANCE / size))
          .filter((loop) => loop.length >= 6 && area(loop) > SPECK / size ** 2),
  }));
  return drawn.flatMap(({ shape, loops }, i) => {
    if (shape.stroke) return [shape];
    if (!loops.length) return [];
    const covered = drawn
      .slice(i + 1)
      .some(
        (s) =>
          s.loops.length === 1 &&
          typeof s.shape.fill === 'string' &&
          loops.every((loop) => inside(loop, s.loops[0]!)),
      );
    if (covered) return [];
    return [{ ...shape, d: loops.map(path).join('') }];
  });
}
