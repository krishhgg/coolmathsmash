import { transformPath } from '../../../render/rig/geometry';
import type { ArtSymbol, ColorRef, Paint, PathShape } from '../../../render/rig/types';
import { blob, n, poly, type BlobPt, type Pt } from './shapes';

/** Drawing helpers for his props and effects (props.ts, fx.ts, ship.ts). */

export const area = (d: string, fill: Paint): PathShape => ({ d, fill });
/** A line along `d`, for joints, cables and grain. */
export const line = (d: string, color: ColorRef, width: number): PathShape => ({
  d,
  stroke: { color, width },
});
/** A shape whose outline is a stroke, for one whose bounds have to stay as they are. */
export const lined = (d: string, fill: Paint, color: ColorRef, width: number): PathShape => ({
  d,
  fill,
  stroke: { color, width },
});

export const box = (x0: number, y0: number, x1: number, y1: number): string =>
  poly([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]);

const rad = (deg: number) => (deg * Math.PI) / 180;
export const polar = (r: number, deg: number): Pt => [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r];

/** Path data moved to (x, y) and scaled. */
export const placed = (d: string, x: number, y: number, s = 1): string =>
  transformPath(d, { a: s, b: 0, c: 0, d: s, tx: x, ty: y });
/** Shapes moved to (x, y) and scaled, lines and all. Their fills must be plain colors. */
export const placedAll = (shapes: PathShape[], x: number, y: number, s = 1): PathShape[] =>
  shapes.map((p) => ({
    ...p,
    d: placed(p.d, x, y, s),
    ...(p.stroke && { stroke: { ...p.stroke, width: p.stroke.width * s } }),
  }));

/** A fade from `from` to `to` along a line. An alpha of 0 ends it in nothing. */
export const fade = (
  [x0, y0]: Pt,
  [x1, y1]: Pt,
  ...stops: [offset: number, color: ColorRef, alpha?: number][]
): Paint => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: stops.map(([offset, color, alpha]) => ({
    offset,
    color,
    ...(alpha === undefined ? {} : { alpha }),
  })),
});

/** A needle from its point at `a`, widest near `b`, `w` across. */
export function needle([ax, ay]: Pt, [bx, by]: Pt, w: number): string {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const [nx, ny] = [(-(by - ay) / len) * w * 0.5, ((bx - ax) / len) * w * 0.5];
  const on = (t: number, side: number, corner?: true): BlobPt => {
    const [x, y] = [ax + (bx - ax) * t + nx * side, ay + (by - ay) * t + ny * side];
    return corner ? [x, y, corner] : [x, y];
  };
  return blob([on(0, 0, true), on(0.55, 0.62), on(0.88, 1), on(1, 0, true), on(0.88, -1), on(0.55, -0.62)]);
}

/** An uneven star round the origin: `radii` in turn for its tips, `inner` between them. */
export const star = (radii: readonly number[], points: number, inner: number, turn = -90): string =>
  poly(
    Array.from({ length: points * 2 }, (_, i) =>
      polar(i % 2 ? inner : radii[(i / 2) % radii.length]!, turn + (i * 180) / points),
    ),
  );

/**
 * A blade of a crescent swept from `tail` to `lead` (degrees, y down) round the origin. It keeps to the radius `r1`,
 * starts as a point, swells to reach in to `r0` near the lead and closes there in a short point.
 */
export function blade(r0: number, r1: number, tail: number, lead: number, swell = 0.7): string {
  const steps = 10;
  const at = (i: number, inner: boolean): BlobPt => {
    const t = i / steps;
    const full =
      t < swell
        ? Math.sin(((t / swell) * Math.PI) / 2) ** 1.4
        : Math.cos((((t - swell) / (1 - swell)) * Math.PI) / 2) ** 1.15;
    const [x, y] = polar(inner ? r1 - (r1 - r0) * full : r1, tail + (lead - tail) * t);
    return i === 0 || i === steps ? [x, y, true] : [x, y];
  };
  const out = Array.from({ length: steps + 1 }, (_, i) => at(i, false));
  const back = Array.from({ length: steps - 1 }, (_, i) => at(steps - 1 - i, true));
  return blob([...out, ...back]);
}

/** Path data written once and kept: `make` runs the first time something reads `name` in `table`. */
export function lazy<T>(table: Record<string, T>, name: string, make: () => T): void {
  let made: T | undefined;
  Object.defineProperty(table, name, { enumerable: true, configurable: true, get: () => (made ??= make()) });
}

/** The table's own drawings plus `more`, whose drawings wait for their first use. */
export function withLazy(
  table: Record<string, ArtSymbol>,
  more: Record<string, () => ArtSymbol>,
): Record<string, ArtSymbol> {
  for (const [name, make] of Object.entries(more)) lazy(table, name, make);
  return table;
}

export { n };
