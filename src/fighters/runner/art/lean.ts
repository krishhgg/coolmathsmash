import { flattenPath } from '../../../render/rig/geometry';
import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { n } from './shapes';

/**
 * Her drawings with only what a match can show. Pixi splits every curve at least twice over, however short it is, and
 * bands and ink lines are made of dozens of short ones, so a hand a dozen pixels wide would cost 170 points. Here curves
 * become a few straight steps that stay within TOLERANCE of them, and big areas that later shapes cover are left out.
 * The portraits keep the smooth originals, whose edges a browser would draw with a seam if they only just met.
 */

/** How far, in rig units, an edge may stray: a tenth of a pixel in the closest match camera. */
const TOLERANCE = 0.02;
/** Drawings the clips blow up to several times their size, where straight steps would show. */
const BLOWN_UP = new Set(['contact', 'dust', 'streak', 'swoosh', 'tunnel', 'tunnelFaint']);
/** The smallest hidden area worth cutting out, in square units: her body, not her hands. */
const HIDDEN = 20;

/** A closed outline as x, y pairs. */
type Loop = readonly number[];

/** Whether the points between `i` and `j` of `pts` all stay within TOLERANCE of the straight step from one to the other. */
function near(pts: Loop, i: number, j: number): boolean {
  const [x, y] = [pts[2 * i]!, pts[2 * i + 1]!];
  const [ex, ey] = [pts[2 * j]! - x, pts[2 * j + 1]! - y];
  const len = Math.hypot(ex, ey);
  for (let k = i + 1; k < j; k++) {
    const [px, py] = [pts[2 * k]! - x, pts[2 * k + 1]! - y];
    if ((len < 1e-9 ? Math.hypot(px, py) : Math.abs(px * ey - py * ex) / len) > TOLERANCE) return false;
  }
  return true;
}

/** `curve` in straight steps, each as long as it can be. */
function straight(curve: Loop): Loop {
  const pts = [...curve, curve[0]!, curve[1]!];
  const last = pts.length / 2 - 1;
  const out: number[] = [];
  for (let i = 0; i < last;) {
    out.push(pts[2 * i]!, pts[2 * i + 1]!);
    let j = i + 1;
    while (j < last && near(pts, i, j + 1)) j++;
    i = j;
  }
  return out;
}

const area = (loop: Loop) => {
  let sum = 0;
  for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2)
    sum += loop[j]! * loop[i + 1]! - loop[i]! * loop[j + 1]!;
  return Math.abs(sum / 2);
};

/** Whether every point of `inner` is inside `outer`. */
function inside(inner: Loop, outer: Loop): boolean {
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

const same = (a: Loop, b: Loop) => a.length === b.length && a.every((v, i) => v === b[i]);

const path = (loops: Loop[]) =>
  loops
    .map((loop) => {
      const steps = Array.from(
        { length: loop.length / 2 },
        (_, i) => `${n(loop[2 * i]!)} ${n(loop[2 * i + 1]!)}`,
      );
      return `M${steps.join('L')}Z`;
    })
    .join('');

function leaner(shapes: PathShape[]): PathShape[] {
  const drawn = shapes.map((shape) => ({
    shape,
    // A palette colour covers what is behind it. A gradient or a colour of its own may be see-through.
    solid: typeof shape.fill === 'string' && !shape.fill.startsWith('#'),
    loops: shape.stroke
      ? []
      : flattenPath(shape.d, 16)
          .map(straight)
          .filter((loop) => loop.length >= 6),
  }));
  return drawn.flatMap(({ shape, loops }, i) => {
    if (shape.stroke) return [shape];
    const [edge, ...holes] = loops;
    if (!edge) return [];
    const later = drawn.slice(i + 1).filter((s) => s.solid);
    // Under a ring drawn along the same edge, it only shows in the hole.
    const ring = later.find((s) => s.loops.length === 2 && same(s.loops[0]!, edge))?.loops[1];
    if (ring && holes.length < 2 && (!holes[0] || inside(holes[0], ring)))
      return [{ ...shape, d: path([ring, ...holes]) }];
    const cover = later.find((s) => s.loops.length === 1 && area(s.loops[0]!) > HIDDEN)?.loops[0];
    if (cover && !holes.length && inside(cover, edge)) return [{ ...shape, d: path([edge, cover]) }];
    return [{ ...shape, d: path(loops) }];
  });
}

/** `symbols` worked out as they are first drawn, so the game doesn't wait for them all as it loads. */
export function lean(symbols: Record<string, ArtSymbol>): Record<string, ArtSymbol> {
  const out: Record<string, ArtSymbol> = {};
  for (const [name, drawn] of Object.entries(symbols)) {
    let made: ArtSymbol | undefined;
    Object.defineProperty(out, name, {
      enumerable: true,
      get: () => (made ??= Array.isArray(drawn) && !BLOWN_UP.has(name) ? leaner(drawn) : drawn),
    });
  }
  return out;
}
