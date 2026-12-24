import { symbolsToSvg } from '../../../render/rig/svg';
import { R, parts } from './parts';
import { palettes } from './palettes';

/** What a portrait shows, back to front: the ball at rest with his signature look. */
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

/**
 * Red Ball's portraits, one per costume, for the HUD, the stock icons and the select and results screens. Each is drawn
 * when first asked for: a match shows a few of the seven, and drawing them all slows the fighter's import.
 */
export const costumeIcons: Record<string, string> = {};
for (const [name, palette] of Object.entries(palettes)) {
  let made: string | undefined;
  const get = () => (made ??= symbolsToSvg(parts, name === 'evil' ? EVIL_LAYERS : LAYERS, palette, BOX));
  Object.defineProperty(costumeIcons, name, { enumerable: true, get });
}
