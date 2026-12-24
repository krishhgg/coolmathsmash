import { symbolsToSvg } from '../../../render/rig/svg';
import type { Paint, Palette, PathShape } from '../../../render/rig/types';
import { R, parts } from './parts';
import { palettes } from './palettes';

/**
 * Red Ball's portraits, one per costume, for the HUD, the stock icons and the select and results screens. The HUD draws
 * them with Pixi's SVG reader, which ignores `stop-opacity` and paints a see-through layer solid, so each such layer is
 * mixed here with the color it lies on. The reader also takes a path's second part for a hole in the first, so shapes
 * drawn once for both eyes are split into one path an eye.
 */

const LAYERS = [
  'ballLine',
  'ballFill',
  'seam',
  'ballShade',
  'eyesDetermined',
  'browAngry',
  'mouthSmirk',
  'ballShine',
];
const EVIL_LAYERS = [
  'cubeLine',
  'cubeFill',
  'evilMarks',
  'cubeShade',
  'eyesDetermined',
  'browAngry',
  'evilGrin',
  'evilShine',
];
const BOX: [number, number, number, number] = [-R - 0.3, -R - 0.3, 2 * R + 0.6, 2 * R + 0.6];

/** `over` at `alpha` on top of `under`, both '#rrggbb'. */
function mixed(under: string, over: string, alpha: number): string {
  const channel = (at: number) => {
    const [a, b] = [under, over].map((c) => parseInt(c.slice(at, at + 2), 16)) as [number, number];
    return Math.round(a + (b - a) * alpha)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/**
 * What each see-through color lies on: the lid's shadow on the white, the rim on the floor's bounce light at its foot
 * and on the form shadow above, the rest on rubber.
 */
function under(color: string, offset: number, palette: Palette): string {
  if (color === 'eyeLo') return palette.eyeWhite!;
  if (color !== 'rim') return palette.body!;
  return offset === 0
    ? mixed(palette.body!, palette.bounce!, 0.75)
    : mixed(palette.body!, palette.shadow!, 0.6);
}

function opaque(paint: Paint, palette: Palette): Paint {
  if (typeof paint === 'string') return paint;
  const stops = paint.stops.map(({ offset, color, alpha = 1 }) => ({
    offset,
    color: alpha < 1 ? mixed(under(color, offset, palette), palette[color]!, alpha) : color,
  }));
  return { ...paint, stops };
}

/** Soft light that only works see-through is left out: the glow round the window and the glow of the Evil Box's grin. */
const isGlow = ({ fill }: PathShape) =>
  typeof fill === 'object' &&
  ((fill.stops[0]!.color === 'shine' && fill.stops.at(-1)!.alpha === 0) ||
    fill.stops.every((s) => s.color === 'smearHi' && (s.alpha ?? 1) < 0.5));

/** The shapes with the lid's shadow moved under the irises: opaque, it would cut across them. */
function lidUnderIris(shapes: readonly PathShape[]): PathShape[] {
  const isLid = ({ fill }: PathShape) => typeof fill === 'object' && fill.stops[0]!.color === 'eyeLo';
  const rest = shapes.filter((shape) => !isLid(shape));
  const iris = rest.findIndex((shape) => shape.fill === 'irisLo');
  return [...rest.slice(0, iris), ...shapes.filter(isLid), ...rest.slice(iris)];
}

function icon(palette: Palette, layers: readonly string[]): string {
  const drawn = layers.flatMap((name) => parts[name] as PathShape[]).filter((shape) => !isGlow(shape));
  const shapes = lidUnderIris(drawn).flatMap((shape) => {
    const fill = shape.fill && opaque(shape.fill, palette);
    return shape.d.split(/(?=M)/).map((d): PathShape => ({ ...shape, d, ...(fill ? { fill } : {}) }));
  });
  return symbolsToSvg({ icon: shapes }, ['icon'], palette, BOX);
}

/** Drawn when first asked for: a match shows a few of the seven, and building them all slows the fighter's import. */
export const costumeIcons: Record<string, string> = {};
for (const [name, palette] of Object.entries(palettes)) {
  let made: string | undefined;
  const get = () => (made ??= icon(palette, name === 'evil' ? EVIL_LAYERS : LAYERS));
  Object.defineProperty(costumeIcons, name, { enumerable: true, get });
}
