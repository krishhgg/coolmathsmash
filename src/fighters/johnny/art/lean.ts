import { flattenPath } from '../../../render/rig/geometry';
import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { poly, type P } from './shapes';

/**
 * His drawings as a match needs them. Pixi splits every curve at least twice over, however short it is, and shading
 * bands and ink lines are made of dozens of short ones. Here curves become the fewest straight steps that stay within
 * TOLERANCE of them. The portraits keep the curves.
 */

/** How far, in rig units, an edge may stray: a twentieth of a pixel in the closest match camera. */
const TOLERANCE = 0.01;

/** Whether every point between `i` and `j` stays within TOLERANCE of the straight step from one to the other. */
function near(pts: readonly P[], i: number, j: number): boolean {
  const [x, y] = pts[i]!;
  const [ex, ey] = [pts[j]![0] - x, pts[j]![1] - y];
  const square = ex * ex + ey * ey;
  for (let k = i + 1; k < j; k++) {
    const [px, py] = [pts[k]![0] - x, pts[k]![1] - y];
    // The nearest point of the step itself, not of the line through it: a thin tip lies beyond its end.
    const t = square ? Math.min(Math.max((px * ex + py * ey) / square, 0), 1) : 0;
    if (Math.hypot(px - t * ex, py - t * ey) > TOLERANCE) return false;
  }
  return true;
}

/** A closed outline (x, y pairs) in straight steps, each as long as it can be. */
function steps(loop: readonly number[]): P[] {
  const pts: P[] = [];
  for (let i = 0; i < loop.length; i += 2) pts.push([loop[i]!, loop[i + 1]!]);
  pts.push(pts[0]!);
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1;) {
    out.push(pts[i]!);
    let j = i + 1;
    while (j < pts.length - 1 && near(pts, i, j + 1)) j++;
    i = j;
  }
  return out;
}

function leaner(shape: PathShape): PathShape[] {
  if (shape.stroke) return [shape];
  const loops = flattenPath(shape.d, 12)
    .map(steps)
    .filter((loop) => loop.length > 2);
  return loops.length ? [{ ...shape, d: loops.map(poly).join('') }] : [];
}

/** `symbols` in straight steps, each worked out as it is first drawn, so the game doesn't wait for them as it loads. */
export function lean(symbols: Record<string, ArtSymbol>): Record<string, ArtSymbol> {
  const out: Record<string, ArtSymbol> = {};
  for (const [name, drawn] of Object.entries(symbols)) {
    let made: ArtSymbol | undefined;
    Object.defineProperty(out, name, {
      enumerable: true,
      get: () => (made ??= Array.isArray(drawn) ? drawn.flatMap(leaner) : drawn),
    });
  }
  return out;
}
