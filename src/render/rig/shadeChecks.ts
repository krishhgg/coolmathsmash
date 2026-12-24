import { flattenPath, shapesBounds, shapesContain } from './geometry';
import type { LinearGradient, Palette, PathShape, RadialGradient } from './types';

/** Checks on finished shading (shade.ts), shared by the tests of the helpers and of the fighters. */

type Gradient = LinearGradient | RadialGradient;

/** How much darker the far side of a form has to be than its lit side, as a share, before you can see a gradient. */
const VISIBLE = 0.1;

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

/** How bright a `#rrggbb` color looks, from 0 to 1. */
export function luminance(color: string): number {
  return [0.2126, 0.7152, 0.0722].reduce(
    (sum, k, i) => sum + k * (parseInt(color.slice(1 + 2 * i, 3 + 2 * i), 16) / 255) ** 2.2,
    0,
  );
}

/** How far along a gradient the point (x, y) is, from 0 where it starts to 1 where it ends. */
function along(paint: Gradient, x: number, y: number): number {
  if (paint.type === 'radial') return Math.hypot(x - paint.cx, y - paint.cy) / Math.max(paint.r, 1e-6);
  const [dx, dy] = [paint.x1 - paint.x0, paint.y1 - paint.y0];
  return ((x - paint.x0) * dx + (y - paint.y0) * dy) / Math.max(dx * dx + dy * dy, 1e-6);
}

/** Points spread evenly over a form, and the ones that draw its edge. */
function pointsIn(shape: PathShape): [number, number][] {
  const [x0, y0, x1, y1] = shapesBounds([shape]);
  const points = flattenPath(shape.d).flatMap((p) =>
    p.flatMap((x, i): [number, number][] => (i % 2 ? [] : [[x, p[i + 1]!]])),
  );
  for (let i = 0.5; i < 20; i++)
    for (let j = 0.5; j < 20; j++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / 20, y0 + ((y1 - y0) * j) / 20];
      if (shapesContain([shape], x, y)) points.push([x, y]);
    }
  return points;
}

/** How bright a gradient is `t` of the way along, from its stops' own brightness. */
function toneAt(stops: Gradient['stops'], tones: readonly number[], t: number): number {
  const next = stops.findIndex(({ offset }) => offset > t);
  if (next === 0) return tones[0]!;
  if (next < 0) return tones.at(-1)!;
  const [from, to] = [stops[next - 1]!.offset, stops[next]!.offset];
  return tones[next - 1]! + ((t - from) / (to - from)) * (tones[next]! - tones[next - 1]!);
}

/**
 * What is wrong with the gradients that shade the forms in `shapes`, a line for each fault. The light has to come from
 * the upper left of the form, or from the lower right for a part that is held `upsideDown`. It can't tell that a
 * gradient is a little off its place, so look at the picture too.
 */
export function gradientFaults(
  shapes: readonly PathShape[],
  palettes: Record<string, Palette>,
  upsideDown = false,
): string[] {
  const faults: string[] = [];
  const middle = (shape: PathShape) => {
    const [x0, y0, x1, y1] = shapesBounds([shape]);
    return [(x0 + x1) / 2, (y0 + y1) / 2] as const;
  };
  const toLight = upsideDown ? 1 : -1;
  shapes.forEach((shape, index) => {
    const paint = shape.fill;
    if (!paint || typeof paint === 'string') return;
    const { stops } = paint;
    if (paint.type === 'radial') {
      const [x, y] = middle(shape);
      if (toLight * (paint.cx - x) <= 0 || toLight * (paint.cy - y) <= 0)
        faults.push('its light is on the wrong side');
    } else if (toLight * (paint.x1 - paint.x0) >= 0 || toLight * (paint.y1 - paint.y0) >= 0)
      faults.push('it runs towards the light');
    if (stops.some(({ offset }, i) => i > 0 && offset < stops[i - 1]!.offset))
      faults.push('its stops are out of order');
    // In a match, a gradient whose last stop is short of the end comes out too solid.
    if (stops.at(-1)!.offset !== 1) faults.push('its last stop is short of the end');
    const reach = pointsIn(shape)
      .map(([x, y]) => along(paint, x, y))
      .sort((a, b) => a - b);
    // The nearest and furthest hundredth don't count, or a speck of light would pass.
    const skip = Math.floor(reach.length / 100);
    for (const [costume, palette] of Object.entries(palettes)) {
      const colors = stops.map(({ color }) => palette[color] ?? color);
      const unknown = colors.find((color) => !/^#[0-9a-f]{6}$/i.test(color));
      if (unknown) {
        faults.push(`${unknown} is not a color in ${costume}`);
        continue;
      }
      const tones = colors.map(luminance);
      const [near, far] = [reach[skip], reach.at(-1 - skip)].map((t) => toneAt(stops, tones, t!));
      if (tones.some((tone, i) => i > 0 && tone > tones[i - 1]!))
        faults.push(`it gets lighter away from the light in ${costume}`);
      else if (near! - far! <= VISIBLE * near!) faults.push(`it leaves the form one color in ${costume}`);
    }
    // A highlight in the color the light starts from only shows where the gradient is most of the way to the next one.
    const lit = stops[0]!.color;
    const next = stops.findIndex(({ color }) => color !== lit);
    if (next < 0) return;
    const [from, to] = [stops[next - 1]!.offset, stops[next]!.offset];
    for (const other of shapes.slice(index + 1))
      if (
        other.fill === lit &&
        shapesContain([shape], ...middle(other)) &&
        along(paint, ...middle(other)) < from + 0.55 * (to - from)
      )
        faults.push(`it hides the ${lit} highlight over it`);
  });
  return faults;
}
