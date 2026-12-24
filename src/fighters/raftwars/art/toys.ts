import type { PathShape } from '../../../render/rig/types';
import { inked } from '../../../render/rig/shade';
import { FINE, MID, blob, fill, flat, mat, oval, pen, shaded, shadow, type Pt } from './ink';
import { ball } from './launcher';

/** What the kids throw and ride: tennis balls, the big toy rocket and the grenade. */

/** A tennis ball, radius 1 at scale 1. */
const tennisBall = (): PathShape[] => ball(0, 0, 1, 24, 0.18);

/** Aimed Shot's ball flying right, radius 1.4, the air streaming off it and its seam turned `deg`. */
const shotBall = (deg: number): PathShape[] => [
  fill(
    blob([
      [0.4, -1.4],
      [-1.6, -1.18],
      [-3.0, -0.62],
      [-4.3, 0.05],
      [-3.0, 0.66],
      [-1.6, 1.18],
      [0.4, 1.4],
    ]),
    'ballLo',
  ),
  fill(
    blob([
      [0.3, -1.1],
      [-1.5, -0.86],
      [-2.6, -0.4],
      [-3.5, 0.05],
      [-2.6, 0.44],
      [-1.5, 0.86],
      [0.3, 1.1],
    ]),
    'ballHi',
  ),
  pen(
    [
      [-5.2, -1.05],
      [-3.4, -1.12],
      [-2.0, -1.2],
    ],
    0.26,
    'puff',
    [0, 0.3],
  ),
  pen(
    [
      [-4.7, 1.12],
      [-3.0, 1.16],
      [-1.7, 1.24],
    ],
    0.22,
    'puff',
    [0, 0.3],
  ),
  ...ball(0, 0, 1.4, deg, 0.24),
];

/** The rocket standing on its tail at the origin, nose up. */
export const ROCKET_LEN = 7.3;
const HULL = blob([
  [-0.5, -0.4],
  [-0.86, -1.3],
  [-1.02, -2.8],
  [-0.98, -4.3],
  [-0.72, -5.6],
  [-0.3, -6.7],
  [0, -ROCKET_LEN],
  [0.3, -6.7],
  [0.72, -5.6],
  [0.98, -4.3],
  [1.02, -2.8],
  [0.86, -1.3],
  [0.5, -0.4],
]);
const NOSE = blob([
  [-0.78, -5.35],
  [-0.6, -6.0],
  [-0.28, -6.75],
  [0, -ROCKET_LEN],
  [0.28, -6.75],
  [0.6, -6.0],
  [0.78, -5.35],
  [0.4, -5.14],
  [0, -5.08],
  [-0.4, -5.14],
]);
const band = (y0: number, y1: number, w: number): string =>
  blob([
    [-w, y0],
    [-w * 0.5, y0 + 0.2],
    [0, y0 + 0.26],
    [w * 0.5, y0 + 0.2],
    [w, y0],
    [w, y1],
    [w * 0.5, y1 + 0.2],
    [0, y1 + 0.26],
    [-w * 0.5, y1 + 0.2],
    [-w, y1],
  ]);
const fin = (s: 1 | -1): string =>
  blob([
    [s * 0.72, -2.5],
    [s * 1.35, -1.9],
    [s * 1.95, -0.9],
    [s * 2.1, 0.35],
    [s * 1.75, 0.3],
    [s * 1.25, -0.3],
    [s * 0.62, -0.45],
  ]);
export const rocket = (): PathShape[] => {
  const TRIM = mat('trim');
  return [
    ...shaded(
      blob([
        [-0.5, -0.6],
        [0.5, -0.6],
        [0.66, 0.16],
        [0, 0.3],
        [-0.66, 0.16],
      ]),
      mat('nozzle'),
      { ink: MID, shade: 0.24, light: 0 },
    ),
    ...shaded(fin(1), TRIM, { ink: MID, shade: 0.4, light: 0 }),
    ...shaded(fin(-1), TRIM, { ink: MID, shade: 0.24, light: 0.14 }),
    fill(inked(HULL, 0.2, 0.34), 'rocketInk'),
    fill(HULL, 'rocket'),
    fill(band(-1.6, -1.05, 0.9), 'trim'),
    fill(NOSE, 'trim'),
    shadow(HULL, 'rocketLo', 0.62, 20, 80),
    shadow(NOSE, 'trimLo', 0.42, 20, 80),
    pen(
      [
        [0.36, -0.82],
        [0.66, -0.9],
        [0.88, -1.02],
      ],
      0.5,
      'trimLo',
      [1, 0.9],
    ),
    // The porthole, with the star the brother painted under it.
    fill(oval(-0.06, -4.0, 0.56), 'rocketInk'),
    fill(oval(-0.06, -4.0, 0.4), 'lensLo'),
    fill(oval(-0.02, -3.92, 0.3), 'lens'),
    fill(oval(-0.2, -4.14, 0.12, 0.08, -40), 'white'),
    fill(
      flat(
        Array.from({ length: 10 }, (_, i): Pt => {
          const a = ((-90 + i * 36) * Math.PI) / 180;
          const r = i % 2 ? 0.2 : 0.46;
          return [-0.06 + Math.cos(a) * r, -2.62 + Math.sin(a) * r];
        }),
      ),
      'star',
    ),
    pen(
      [
        [-0.72, -2.0],
        [-0.78, -3.4],
        [-0.58, -5.0],
      ],
      0.2,
      'rocketHi',
    ),
    pen(
      [
        [-0.5, -5.6],
        [-0.34, -6.2],
        [-0.12, -6.7],
      ],
      0.18,
      'trimHi',
    ),
    fill(inked(fin(1), 0.0, 0.0), 'trim'),
    ...shaded(
      blob([
        [-0.16, -1.9],
        [0.16, -1.9],
        [0.22, -0.6],
        [0.14, 0.42],
        [-0.14, 0.42],
        [-0.22, -0.6],
      ]),
      TRIM,
      { ink: FINE, shade: 0.12, light: 0 },
    ),
  ];
};

/** The grenade, in the hand's space: the fist at the origin, its lever and pin on top. */
const SHELL = blob([
  [-0.9, -0.12],
  [-0.66, -0.68],
  [0, -0.86],
  [0.66, -0.68],
  [0.9, -0.12],
  [0.74, 0.58],
  [0, 0.94],
  [-0.74, 0.58],
]);
export const grenade = (): PathShape[] => [
  ...shaded(
    blob([
      [-0.38, -1.14],
      [0.38, -1.14],
      [0.42, -0.62],
      [-0.42, -0.62],
    ]),
    mat('buckle'),
    { ink: FINE, shade: 0.14, light: 0 },
  ),
  fill(inked(oval(-0.66, -1.16, 0.34), 0.1, 0.14), 'buckleInk'),
  fill(oval(-0.66, -1.16, 0.34) + oval(-0.66, -1.16, 0.18), 'buckle'),
  pen(
    [
      [0.16, -1.2],
      [0.78, -0.98],
      [1.1, -0.4],
      [1.06, 0.1],
    ],
    0.42,
    'buckleInk',
    [0.8, 0.6],
  ),
  pen(
    [
      [0.2, -1.18],
      [0.76, -0.94],
      [1.04, -0.4],
      [1.02, 0.0],
    ],
    0.2,
    'buckleLo',
    [0.8, 0.6],
  ),
  ...shaded(SHELL, mat('grenade'), { ink: MID, shade: 0.44, light: 0.2 }),
  pen(
    [
      [-0.84, 0.0],
      [0, 0.18],
      [0.84, 0.0],
    ],
    0.13,
    'grenadeInk',
    [0.7, 0.7],
  ),
  pen(
    [
      [-0.3, -0.8],
      [-0.36, 0.04],
      [-0.26, 0.84],
    ],
    0.13,
    'grenadeInk',
    [0.7, 0.7],
  ),
  pen(
    [
      [0.36, -0.78],
      [0.44, 0.04],
      [0.34, 0.82],
    ],
    0.13,
    'grenadeInk',
    [0.7, 0.7],
  ),
];

export const toys: Record<string, () => PathShape[]> = {
  fxBall: tennisBall,
  shotBallA: () => shotBall(24),
  shotBallB: () => shotBall(114),
  rocket,
  grenade,
};
