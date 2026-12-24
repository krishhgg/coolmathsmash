import type { PathShape } from '../../../render/rig/types';
import { inked } from '../../../render/rig/shade';
import { FORE_ARM } from './body';
import { fill, glow, linear, modelled, placed, radial, ring, strips, taper, type Tone } from './light';
import { ellipse, poly, smooth, type P } from './shapes';

/**
 * What he holds in the near fist. Both are drawn in "gun space" (x along the barrel from the hand's centre, y down, as
 * it looks aimed level to the right) and turned into forearm space, where the barrel runs down the forearm's +y axis
 * past the hand and the top of the gun is the thumb side (+x).
 */
const held = (shapes: PathShape[]): PathShape[] =>
  placed(shapes, { a: 0, b: 1, c: -1, d: 0, tx: 0, ty: FORE_ARM });

const STEEL: Tone = {
  line: 'gunLine',
  base: 'gun',
  shade: 'gunLo',
  deep: 'gunDeep',
  light: 'gunHi',
  rim: 'gunHi',
};
const TRIM: Tone = {
  line: 'gunLine',
  base: 'suit',
  shade: 'suitLo',
  deep: 'suitDeep',
  light: 'suitHi',
  rim: 'suitHi',
};
const INK = [0.16, 0.26] as const;

/** A block with its corners rounded by `t`. */
const block = (x0: number, y0: number, x1: number, y1: number, t = 0.25): string =>
  smooth([
    [x0, y0, t],
    [x1, y0, t],
    [x1, y1, t],
    [x0, y1, t],
  ]);

/** The muzzle tip in gun space: the bore's centre line is 1.45 above the hand. */
export const GUN_MUZZLE: readonly [number, number] = [4.75, -1.45];

/** Laser Gun: a fat retro ray gun, its glass tank and coils lit from inside, a red fin and a flared emitter. */
export function gunShapes(): PathShape[] {
  const y = GUN_MUZZLE[1];
  const grip = smooth([
    [-0.95, -0.9, 0],
    [0.6, -0.9, 0],
    [0.35, 0.8],
    [-0.05, 2.1, 0.3],
    [-1.45, 2.1, 0.3],
    [-1.15, 0.8],
  ]);
  const fin = smooth([
    [-1.2, -2.0, 0],
    [0.7, -2.2, 0],
    [-0.3, -2.75],
    [-2.0, -3.45, 0],
    [-1.75, -2.7],
  ]);
  const bell = smooth([
    [3.4, y - 0.46, 0.3],
    [4.1, y - 0.62],
    [4.72, y - 1.02, 0.2],
    [4.72, y + 1.02, 0.2],
    [4.1, y + 0.62],
    [3.4, y + 0.46, 0.3],
  ]);
  const tank: P[] = [
    [-2.1, y],
    [-1.75, -2.28],
    [-0.4, -2.62],
    [1.0, -2.3],
    [1.6, y],
    [1.1, -0.68],
    [-0.4, -0.46],
    [-1.7, -0.72],
  ];
  const body = smooth(tank);
  const glass = ellipse(-0.2, y - 0.06, 1.02, 0.56);
  return held([
    ...modelled(grip, { ...STEEL, base: 'gunLo', shade: 'gunDeep' }, INK, { shade: 0.45, samples: 32 }),
    fill(block(-1.36, 1.5, -0.0, 1.92), 'suit'),
    ...modelled(fin, TRIM, INK, { shade: 0.3, light: 0.14, samples: 32 }),
    // The barrel glows between its coils.
    fill(inked(block(1.0, y - 0.36, 3.7, y + 0.36, 0), INK[0], INK[1], 32), 'gunLine'),
    fill(
      block(1.0, y - 0.36, 3.7, y + 0.36, 0),
      linear(
        [2, y - 0.36],
        [2, y + 0.36],
        [
          [0, 'laserLo'],
          [0.45, 'laserHi'],
          [1, 'laserLo'],
        ],
      ),
    ),
    ...[1.5, 2.2, 2.9].flatMap((x) =>
      modelled(block(x - 0.02, y - 0.66, x + 0.36, y + 0.66, 0.35), TRIM, [0.1, 0.16], {
        shade: 0.3,
        light: 0.12,
        samples: 24,
      }),
    ),
    ...modelled(bell, STEEL, INK, { shade: 0.5, light: 0.16, samples: 36 }),
    // The body and its glass tank.
    ...modelled(body, STEEL, INK, { shade: 0.62, deep: 0.2, light: 0.22, samples: 44 }),
    ring(glass, [0.14, 0.2], 'gunLine', 32),
    fill(
      glass,
      radial(-0.2, y + 0.05, 1.05, [
        [0, 'laserHi'],
        [0.4, 'laser'],
        [1, 'laserLo'],
      ]),
    ),
    fill(
      taper(
        [
          [-0.95, y - 0.2],
          [-0.4, y - 0.44],
          [0.3, y - 0.42],
        ],
        0.2,
      ),
      'shine',
    ),
    // The lip of the emitter and the light in it.
    ...modelled(block(4.5, y - 1.08, 4.78, y + 1.08, 0.5), TRIM, [0.12, 0.18], { shade: 0.3, samples: 24 }),
    glow(4.9, y, 1.15, 'laser', 0.85),
    fill(ellipse(4.84, y, 0.16, 0.6), 'laserHi'),
  ]);
}

/** The point between the pole tips in gun space, where the coins arrive. */
export const MAGNET_POLES: readonly [number, number] = [4.5, 0];

/** The horseshoe: outer edge round the bend from the top tip to the bottom tip, then back along the inner edge. */
const HORSESHOE: P[] = [
  [4.3, -1.88, 0],
  [2.4, -1.94],
  [0.8, -1.84],
  [-0.3, -1.4],
  [-0.86, -0.66],
  [-1.0, 0],
  [-0.86, 0.66],
  [-0.3, 1.4],
  [0.8, 1.84],
  [2.4, 1.94],
  [4.3, 1.88, 0],
  [4.3, 0.62, 0],
  [2.4, 0.62],
  [1.55, 0.55],
  [1.1, 0.32],
  [0.95, 0],
  [1.1, -0.32],
  [1.55, -0.55],
  [2.4, -0.62],
  [4.3, -0.62, 0],
];

/** Coin Magnet: a red horseshoe gripped by its bend, prongs forward, bright steel poles sparking at the tips. */
export function magnetShapes(): PathShape[] {
  const red: Tone = {
    line: 'magnetLine',
    base: 'magnet',
    shade: 'magnetLo',
    deep: 'magnetDeep',
    light: 'magnetHi',
    rim: 'magnetHi',
  };
  const d = smooth(HORSESHOE);
  const pole = (y0: number, y1: number): PathShape[] => {
    const tip = block(3.3, y0, 4.5, y1, 0.14);
    return modelled(tip, STEEL, INK, { shade: 0.42, light: 0.18, samples: 32 });
  };
  const arc = (points: readonly P[]): PathShape[] => [
    {
      d: smooth(
        points.map(([x, y]): P => [x, y, 0]),
        false,
      ),
      stroke: { color: 'laser', width: 0.26 },
    },
    {
      d: smooth(
        points.map(([x, y]): P => [x, y, 0]),
        false,
      ),
      stroke: { color: 'laserHi', width: 0.11 },
    },
  ];
  return held([
    glow(4.4, 0, 1.9, 'laser', 0.55),
    fill(inked(d, INK[0], INK[1], 72), 'magnetLine'),
    fill(d, 'magnet'),
    ...strips(d, red, { shade: 0.46, deep: 0.18, samples: 72 }),
    fill(
      taper(
        [
          [-0.35, -0.95],
          [0.5, -1.52],
          [1.6, -1.64],
          [3.1, -1.62],
        ],
        0.24,
        0.6,
      ),
      'magnetHi',
    ),
    ...pole(-1.88, -0.62),
    ...pole(0.62, 1.88),
    ...arc([
      [4.2, -0.62],
      [4.5, -0.3],
      [4.1, -0.06],
      [4.52, 0.22],
      [4.2, 0.62],
    ]),
  ]);
}

/** A crisp four-pointed glint, `r` tall. */
export const glint = (x: number, y: number, r: number, color: string): PathShape =>
  fill(
    poly([
      [x, y - r],
      [x + r * 0.16, y - r * 0.16],
      [x + r * 0.8, y],
      [x + r * 0.16, y + r * 0.16],
      [x, y + r],
      [x - r * 0.16, y + r * 0.16],
      [x - r * 0.8, y],
      [x - r * 0.16, y - r * 0.16],
    ]),
    color,
  );
