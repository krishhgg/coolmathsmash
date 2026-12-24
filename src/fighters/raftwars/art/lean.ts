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

/**
 * The closed outline `loop` in straight steps, each as long as it can be with every point it skips within `by` of it.
 * Each point a step skips narrows the fan of directions the step may take, from (lx, ly) round to (hx, hy).
 */
export function straight(loop: Loop, by: number): number[] {
  const pts = [...loop, loop[0]!, loop[1]!];
  const last = pts.length / 2 - 1;
  const out: number[] = [];
  for (let i = 0; i < last;) {
    const [x, y] = [pts[2 * i]!, pts[2 * i + 1]!];
    out.push(x, y);
    let [lx, ly, hx, hy] = [0, 0, 0, 0];
    let open = true;
    let most = 0;
    let j = i + 1;
    let dx = pts[2 * j]! - x;
    let dy = pts[2 * j + 1]! - y;
    for (; j < last; j++) {
      const far = Math.sqrt(dx * dx + dy * dy);
      if (far > by) {
        // The two directions that pass this point `by` away on either side.
        const sin = by / far;
        const cos = Math.sqrt(1 - sin * sin);
        const [ax, ay, bx, by_] = [
          dx * cos + dy * sin,
          dy * cos - dx * sin,
          dx * cos - dy * sin,
          dy * cos + dx * sin,
        ];
        if (open || lx * ay - ly * ax > 0) [lx, ly] = [ax, ay];
        if (open || bx * hy - by_ * hx > 0) [hx, hy] = [bx, by_];
        open = false;
        most = Math.max(most, far);
      }
      dx = pts[2 * j + 2]! - x;
      dy = pts[2 * j + 3]! - y;
      if (open) continue;
      // A step that turned back would cut off the furthest point it skips.
      const back = dx * dx + dy * dy < (most - by) ** 2;
      if (back || lx * dy - ly * dx < 0 || dx * hy - dy * hx < 0) break;
    }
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

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
function box(loops: Loop[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const loop of loops)
    for (let i = 0; i < loop.length; i += 2) {
      x0 = Math.min(x0, loop[i]!);
      x1 = Math.max(x1, loop[i]!);
      y0 = Math.min(y0, loop[i + 1]!);
      y1 = Math.max(y1, loop[i + 1]!);
    }
  return [x0, y0, x1, y1];
}
const fits = (a: Box, b: Box) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];

/** The closed outline `loop` as path data. */
export const path = (loop: Loop): string =>
  `M${Array.from({ length: loop.length / 2 }, (_, k) => `${num(loop[2 * k]!)} ${num(loop[2 * k + 1]!)}`).join('L')}Z`;

/** How many steps each curve of `d` takes: the shading's outlines have dozens of short ones, an oval four long ones. */
const curves = (d: string): number => (d.split('C').length > 16 ? 4 : 12);

/** `shapes` in straight steps, drawn at up to `size` times their own size. */
export function lean(shapes: PathShape[], size = 1): PathShape[] {
  const drawn = shapes.map((shape) => ({
    shape,
    loops: shape.stroke
      ? []
      : flattenPath(shape.d, curves(shape.d))
          .map((loop) => straight(loop, TOLERANCE / size))
          .filter((loop) => loop.length >= 6 && area(loop) > SPECK / size ** 2),
  }));
  const boxes = drawn.map(({ loops }) => box(loops));
  return drawn.flatMap(({ shape, loops }, i) => {
    if (shape.stroke) return [shape];
    if (!loops.length) return [];
    const covered = drawn.some(
      (s, k) =>
        k > i &&
        s.loops.length === 1 &&
        typeof s.shape.fill === 'string' &&
        fits(boxes[i]!, boxes[k]!) &&
        loops.every((loop) => inside(loop, s.loops[0]!)),
    );
    if (covered) return [];
    return [{ ...shape, d: loops.map(path).join('') }];
  });
}
