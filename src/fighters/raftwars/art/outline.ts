import { flattenPath } from '../../../render/rig/geometry';
import type { PathShape } from '../../../render/rig/types';
import type { Pt } from './ink';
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

/** The point where the steps a to b and c to d cross, if they do. */
function crossing(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const [ex, ey, fx, fy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const turn = ex * fy - ey * fx;
  if (!turn) return null;
  const t = ((c[0] - a[0]) * fy - (c[1] - a[1]) * fx) / turn;
  const u = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / turn;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a[0] + ex * t, a[1] + ey * t] : null;
}

/** The closed outline `loop` without the small loops it makes where it crosses itself. */
function uncrossed(loop: Loop): Loop {
  const n = loop.length / 2;
  const at = (i: number): Pt => [loop[2 * (i % n)]!, loop[2 * (i % n) + 1]!];
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      const point = crossing(at(i), at(i + 1), at(j), at(j + 1));
      if (!point) continue;
      const between = [...point, ...loop.slice(2 * (i + 1), 2 * (j + 1))];
      const round = [...loop.slice(0, 2 * (i + 1)), ...point, ...loop.slice(2 * (j + 1))];
      return uncrossed(area(round) > area(between) ? round : between);
    }
  return loop;
}

/** The closed outline `loop` grown by `by`, round its corners and square into its notches. */
function grow(loop: Loop, by: number): number[] {
  const n = loop.length / 2;
  const at = (i: number) => [loop[2 * (i % n)]!, loop[2 * (i % n) + 1]!] as const;
  let turned = 0;
  for (let i = 0; i < n; i++) turned += at(i)[0] * at(i + 1)[1] - at(i + 1)[0] * at(i)[1];
  const out: number[] = [];
  /** Adds a point unless the outline is closer to it elsewhere, as it is inside a notch, or goes round it. */
  const add = (x: number, y: number) => {
    if (gap(x, y, loop) > by - 0.01 && !inside([x, y], loop)) out.push(x, y);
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
    .map((loop) => uncrossed(straight(loop, tolerance)))
    .filter((loop) => loop.length >= 6 && area(loop) > 0.02);
  const grown = outer(loops)
    .map((loop) => grow(loop, by))
    .filter((loop) => loop.length >= 6)
    .map((loop) => uncrossed(straight(loop, tolerance)));
  return outer(grown).map((loop) => ({ d: path(loop), fill: color }));
}
