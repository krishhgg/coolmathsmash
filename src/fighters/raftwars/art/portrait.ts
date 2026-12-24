import { shapesBounds } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { Palette, PathShape } from '../../../render/rig/types';
import { figure } from './rig';

/** The portrait and stock icon: the older brother's head with the little one leaning in over his shoulder. */

/** Where the little brother's head goes, in the older one's head space, and its size. */
const BRO = { x: -2.2, y: 1.42, s: 0.9, deg: -6 };

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const [COS, SIN] = [Math.cos((BRO.deg * Math.PI) / 180) * BRO.s, Math.sin((BRO.deg * Math.PI) / 180) * BRO.s];
/** One of the little brother's drawings, moved to its place in the portrait. */
const beside = (name: string): PathShape[] =>
  figure[name]!().map((shape) => ({
    ...shape,
    d: shape.d.replace(
      /(-?[\d.]+(?:e-?\d+)?)[ ,]+(-?[\d.]+(?:e-?\d+)?)/g,
      (_, x: string, y: string) => `${num(BRO.x + +x * COS - +y * SIN)} ${num(BRO.y + +x * SIN + +y * COS)}`,
    ),
  }));

const drawings = (hat: string): Record<string, PathShape[]> => ({
  head: figure.head!(),
  hat: figure[hat]!(),
  face: figure.face!(),
  bro: ['broHead', 'broHair', 'broFace', 'goggles'].flatMap(beside),
});

/** Room round the outlines, for a badge that stands proud of the hat. */
const MARGIN = 0.3;

export function portrait(palette: Palette, hat = 'hat'): string {
  const symbols = drawings(hat);
  // Every costume's portrait is framed alike, whatever it wears on the hat.
  const [x0, y0, x1, y1] = shapesBounds([...symbols.head!, ...figure.hat!(), ...symbols.bro!]);
  const size = Math.max(x1 - x0, y1 - y0) + MARGIN * 2;
  return symbolsToSvg(symbols, Object.keys(symbols), palette, [
    (x0 + x1 - size) / 2,
    (y0 + y1 - size) / 2,
    size,
    size,
  ]);
}
