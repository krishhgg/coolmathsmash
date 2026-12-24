import { flattenPath } from '../../../render/rig/geometry';
import type { PathShape } from '../../../render/rig/types';
import { area, inside, path, straight, type Loop } from './lean';

/**
 * The dark line round the two brothers as one shape. Each drawing on the outside of the pair has a copy grown by the
 * line's width, and all the copies draw behind all the drawings, so the line shows only where nothing else does: never
 * between the brothers, however they move.
 */

/** How far, in rig units, the line's outer edge may stray from its true curve: an eighth of a pixel in a match. */
const TOLERANCE = 0.025;
/** The longest step between two points of the grown outline, before the straight stretches are joined up again. */
const STEP = 0.3;

/** How far (x, y) is from the closed outline `loop`. */
function gap(x: number, y: number, loop: Loop): number {
  let near = Infinity;
  for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2) {
    const [ax, ay] = [loop[j]!, loop[j + 1]!];
    const [ex, ey] = [loop[i]! - ax, loop[i + 1]! - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    near = Math.min(near, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2);
  }
  return Math.sqrt(near);
}

/** The closed outline `loop` grown by `by`, round its corners and square into its notches. */
function grow(loop: Loop, by: number): number[] {
  const n = loop.length / 2;
  const at = (i: number) => [loop[2 * (i % n)]!, loop[2 * (i % n) + 1]!] as const;
  let turned = 0;
  for (let i = 0; i < n; i++) turned += at(i)[0] * at(i + 1)[1] - at(i + 1)[0] * at(i)[1];
  const out: number[] = [];
  /** Adds a point unless the outline comes closer to it elsewhere, as it does inside a notch. */
  const add = (x: number, y: number) => {
    if (gap(x, y, loop) > by - 0.01) out.push(x, y);
  };
  const facing = (i: number) => {
    const [[ax, ay], [bx, by]] = [at(i), at(i + 1)];
    return Math.atan2(bx - ax, ay - by) + (turned > 0 ? Math.PI : 0);
  };
  for (let i = 0; i < n; i++) {
    const [[ax, ay], [bx, by_]] = [at(i), at(i + 1)];
    const a = facing(i);
    const [ox, oy] = [Math.cos(a) * by, Math.sin(a) * by];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by_ - ay) / STEP));
    for (let k = 0; k <= steps; k++)
      add(ax + ((bx - ax) * k) / steps + ox, ay + ((by_ - ay) * k) / steps + oy);
    // Round the corner to the next side, where the outline bulges.
    const raw = facing(i + 1) - a;
    const bend = raw - 2 * Math.PI * Math.round(raw / (2 * Math.PI));
    if (Math.sign(bend) !== Math.sign(turned)) continue;
    const parts = Math.ceil(Math.abs(bend) / 0.5);
    for (let k = 1; k < parts; k++)
      add(bx + Math.cos(a + (bend * k) / parts) * by, by_ + Math.sin(a + (bend * k) / parts) * by);
  }
  return out;
}

/**
 * Everything `shapes` cover, grown by `by`, in one dark color, drawn at up to `size` times its size in a match. A glow
 * has no edge, so it gets none.
 */
export function outline(shapes: PathShape[], by: number, color: string, size = 1): PathShape[] {
  const tolerance = TOLERANCE / size;
  /** The loops of `all` that no bigger one goes all the way round. */
  const outer = (all: Loop[]) =>
    [...all]
      .sort((a, b) => area(b) - area(a))
      .reduce<Loop[]>((kept, loop) => (kept.some((k) => inside(loop, k)) ? kept : [...kept, loop]), []);
  const loops = shapes
    .filter(({ fill }) => typeof fill === 'string')
    .flatMap(({ d }) => flattenPath(d, 6))
    .map((loop) => straight(loop, tolerance))
    .filter((loop) => loop.length >= 6 && area(loop) > 0.02);
  return outer(outer(loops).map((loop) => straight(grow(loop, by), tolerance))).map((loop) => ({
    d: path(loop),
    fill: color,
  }));
}
