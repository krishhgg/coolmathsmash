import type { ColorRef, PathShape } from '../../../render/rig/types';
import { torso } from './body';
import { fill, line } from './light';
import { place, poly, star, type P } from './shapes';

/** Where a badge sits: on the breastbone, clear of his chin. */
const at = (points: P[]): string => poly(place(points, 0.78, -3.75));

/** A crisp badge: its outline, its face, and the light on its upper left. */
const badge = (d: string, face: ColorRef, lit: ColorRef, light: P[]): PathShape[] => [
  line(d, 'suitLine', 0.5),
  fill(d, face),
  fill(at(light), lit),
];

/** An upgrade arrow with its point at `y`. */
const arrow = (y: number): PathShape[] =>
  badge(
    at([
      [0, y],
      [1.3, y + 1.0],
      [1.3, y + 1.7],
      [0, y + 0.72],
      [-1.3, y + 1.7],
      [-1.3, y + 1.0],
    ]),
    'hair',
    'hairHi',
    [
      [0, y],
      [0, y + 0.3],
      [-1.3, y + 1.3],
      [-1.3, y + 1.0],
    ],
  );

const cord = (d: string): PathShape[] => [line(d, 'suitLine', 0.5), line(d, 'suitShine', 0.24)];

/** What each costume wears on the chest: a sweatshirt's cords, a bolt, upgrade arrows and a star. */
const EMBLEMS: Record<string, PathShape[]> = {
  plain: [...cord('M0.2 -5.6L0 -3.1'), ...cord('M1.4 -5.6L1.65 -3.4')],
  blue: badge(
    at([
      [0.65, -1.35],
      [-1.15, 0.3],
      [-0.2, 0.3],
      [-0.7, 1.6],
      [1.2, -0.4],
      [0.25, -0.4],
      [1.2, -1.35],
    ]),
    'hair',
    'hairHi',
    [
      [0.65, -1.35],
      [-1.15, 0.3],
      [-0.7, 0.3],
      [1.0, -1.35],
    ],
  ),
  green: [...arrow(-0.35), ...arrow(-1.4)],
  gold: badge(star(0.78, -3.7, 1.45, 0.66, 5), 'visor', 'visorGlow', [
    [0, 0.05],
    [0, -1.4],
    [-0.39, -0.48],
    [-1.38, -0.4],
  ]),
};

const chest = (costume: string): string => `torso-${costume}`;
const bare = torso(true);

/** The torso of each costume that wears something on it. */
export const chests: Record<string, PathShape[]> = Object.fromEntries(
  Object.entries(EMBLEMS).map(([costume, emblem]) => [chest(costume), [...bare, ...emblem]]),
);
/** The swaps that put them on. */
export const costumeSwaps = Object.fromEntries(
  Object.keys(EMBLEMS).map((costume) => [costume, { torso: chest(costume) }]),
);
