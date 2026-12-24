import type { PathShape } from '../../../render/rig/types';
import type { Part } from './big';
import { brow, eyeball, mouth, shut, wince, type Eye, type Look } from './eyes';
import {
  BOLD,
  FACE,
  FINE,
  MID,
  blob,
  fill,
  mat,
  oval,
  pen,
  rimLight,
  shaded,
  shadow,
  tube,
  type Pt,
} from './ink';
import { inked } from '../../../render/rig/shade';
import { BRO_ARM, BRO_LEG } from './parts';

/**
 * The little brother, riding piggyback on the back of the ring: a big round head, a fire of orange hair, swim goggles
 * and a puffy red life vest over a striped T-shirt. Head space starts at his neck, body space at his seat.
 */

const SKIN = mat('skin');
const HAIR = mat('broHair');
const VEST = mat('vest');
const line = (d: string, color: string, by: readonly [number, number] = [0.14, 0.24]) =>
  fill(inked(d, ...by), color);

// ---------------------------------------------------------------------------------------------------------
// The head.

const HEAD = blob([
  [-1.78, -1.9],
  [-1.86, -1.1],
  [-1.5, -0.38],
  [-0.75, 0.04],
  [0.2, 0.1],
  [1.1, -0.1],
  [1.72, -0.62],
  [1.9, -1.35],
  [1.76, -2.2],
  [1.2, -2.95],
  [0.1, -3.25],
  [-1.05, -2.95],
]);
const EAR = oval(-1.72, -1.1, 0.38, 0.46, -10);

export const broHead = (): PathShape[] => [
  ...shaded(EAR, SKIN, { ink: MID, shade: 0.22, light: 0 }),
  ...shaded(HEAD, SKIN, { ink: FACE, shade: 0.5, light: 0 }),
  fill(oval(-0.95, -0.72, 0.42, 0.26), 'blush'),
  fill(oval(1.4, -0.78, 0.28, 0.24), 'blush'),
  // His hair's shadow.
  fill(
    blob([
      [-1.78, -1.95],
      [-0.6, -2.14],
      [0.6, -2.18],
      [1.78, -2.0],
      [1.3, -2.9],
      [-1.1, -2.9],
    ]),
    'skinLo',
  ),
  rimLight(HEAD, 0.13),
];

/** The spikes, swept back off his forehead. */
const SPIKES = blob([
  [-1.7, -1.75],
  [-2.15, -1.95],
  [-2.0, -2.4],
  [-2.5, -2.85],
  [-1.86, -3.1],
  [-2.05, -3.85],
  [-1.2, -3.62],
  [-0.98, -4.62],
  [-0.2, -3.86],
  [0.42, -4.7],
  [0.72, -3.74],
  [1.55, -4.2],
  [1.5, -3.34],
  [2.15, -3.2],
  [1.86, -2.6],
  [1.96, -2.05],
  [1.5, -2.2],
  [1.1, -2.62],
  [0.62, -2.28],
  [0.18, -2.78],
  [-0.42, -2.3],
  [-0.86, -2.74],
  [-1.3, -2.16],
]);
export const broHair = (): PathShape[] => [
  ...shaded(SPIKES, HAIR, { ink: BOLD, shade: 0.55, light: 0.3, samples: 96 }),
  pen(
    [
      [-1.0, -2.95],
      [-1.1, -3.5],
      [-0.96, -4.05],
    ],
    0.2,
    'broHairLo',
    [0.3, 0],
  ),
  pen(
    [
      [0.28, -3.0],
      [0.36, -3.6],
      [0.4, -4.1],
    ],
    0.2,
    'broHairLo',
    [0.3, 0],
  ),
  pen(
    [
      [-1.62, -2.66],
      [-1.86, -2.78],
      [-2.15, -2.8],
    ],
    0.16,
    'broHairLo',
    [0.3, 0],
  ),
];

/** Swim goggles: two big lenses on a strap. They sit on his forehead and slide down over his eyes. */
const LENSES: readonly [number, number, number, number][] = [
  [-0.3, -2.42, 0.74, 0.58],
  [1.12, -2.42, 0.62, 0.55],
];
export const goggles = (): PathShape[] => [
  pen(
    [
      [-1.9, -2.02],
      [-1.3, -2.28],
      [-0.8, -2.36],
    ],
    0.72,
    'goggleInk',
    [0.9, 0.9],
  ),
  pen(
    [
      [-1.84, -2.04],
      [-1.3, -2.28],
      [-0.8, -2.36],
    ],
    0.42,
    'goggle',
    [0.9, 0.9],
  ),
  pen(
    [
      [0.2, -2.46],
      [0.45, -2.54],
      [0.7, -2.46],
    ],
    0.5,
    'goggleInk',
    [1, 1],
  ),
  ...LENSES.flatMap(([x, y, rx, ry]) => [
    fill(oval(x, y, rx + 0.26, ry + 0.26), 'goggleInk'),
    fill(oval(x, y, rx + 0.14, ry + 0.14), 'goggle'),
    shadow(oval(x, y, rx + 0.14, ry + 0.14), 'goggleLo', 0.2),
    fill(oval(x, y, rx - 0.04, ry - 0.04), 'lensLo'),
    fill(oval(x + 0.05, y + 0.12, rx * 0.8, ry * 0.7), 'lens'),
    pen(
      [
        [x - rx * 0.62, y + ry * 0.1],
        [x - rx * 0.4, y - ry * 0.45],
        [x + rx * 0.12, y - ry * 0.62],
      ],
      0.2,
      'white',
      [0.5, 0.2],
    ),
    fill(oval(x + rx * 0.42, y + ry * 0.42, 0.11, 0.08), 'white'),
  ]),
];

const NEAR: Eye = { x: -0.28, y: -1.3, rx: 0.56, ry: 0.66, nose: 1 };
const FAR: Eye = { x: 1.05, y: -1.32, rx: 0.46, ry: 0.62, nose: -1 };
const eyes = (o: Omit<Look, 'color'>): PathShape[] => [
  ...eyeball(NEAR, { color: 'broIris', weight: 0.24, iris: 0.76, ...o }),
  ...eyeball(FAR, { color: 'broIris', weight: 0.22, iris: 0.76, ...o }),
];
const brows = (y: number, nose: number, outer: number, bow = 0.12): PathShape[] => [
  brow(NEAR, y, nose, outer, bow, 0.26, 'broHairInk'),
  brow(FAR, y, nose, outer, bow, 0.24, 'broHairInk'),
];

const nose = (): PathShape[] => [
  fill(oval(0.62, -0.92, 0.22, 0.17), 'skinNose'),
  pen(
    [
      [0.4, -0.86],
      [0.62, -0.74],
      [0.86, -0.86],
    ],
    0.13,
    'skinInk',
    [0.3, 0.3],
  ),
];
const freckles = () =>
  (
    [
      [-1.1, -0.72],
      [-0.86, -0.56],
      [-0.8, -0.8],
      [1.42, -0.72],
      [1.54, -0.92],
    ] as Pt[]
  ).map(([x, y]) => fill(oval(x, y, 0.07), 'freckle'));

/** A wide smile with a tooth missing. */
const GAP = () =>
  mouth(
    [
      [-0.25, -0.62],
      [0.5, -0.5],
      [1.3, -0.66],
      [1.1, -0.2],
      [0.55, 0.0],
      [0.0, -0.16],
    ],
    {
      tongue: [0.5, -0.12, 0.3, 0.11],
      teeth: [
        [-0.16, -0.58],
        [0.5, -0.47],
        [1.2, -0.6],
        [1.12, -0.4],
        [0.5, -0.29],
        [-0.06, -0.38],
      ],
      gap: [0.36, -0.52, 0.28, 0.25],
      line: 0.13,
    },
  );
const WIDE = () =>
  mouth(
    [
      [-0.3, -0.66],
      [0.5, -0.6],
      [1.35, -0.7],
      [1.2, -0.1],
      [0.55, 0.2],
      [-0.1, -0.02],
    ],
    {
      tongue: [0.52, 0.0, 0.42, 0.15],
      teeth: [
        [-0.2, -0.62],
        [0.5, -0.56],
        [1.26, -0.65],
        [1.18, -0.46],
        [0.5, -0.37],
        [-0.12, -0.43],
      ],
      gap: [0.36, -0.6, 0.28, 0.25],
      line: 0.13,
    },
  );
const SMALL_OH = () =>
  mouth(
    [
      [0.22, -0.4],
      [0.52, -0.6],
      [0.84, -0.42],
      [0.84, -0.12],
      [0.52, 0.04],
      [0.24, -0.12],
    ],
    { line: 0.13 },
  );
const SCREAM = () =>
  mouth(
    [
      [0.02, -0.42],
      [0.55, -0.64],
      [1.1, -0.44],
      [1.16, 0.0],
      [0.56, 0.22],
      [-0.04, 0.0],
    ],
    {
      tongue: [0.56, 0.06, 0.34, 0.12],
      line: 0.13,
    },
  );
const WOBBLE = (): PathShape[] => [
  pen(
    [
      [-0.1, -0.24],
      [0.18, -0.42],
      [0.46, -0.22],
      [0.76, -0.42],
      [1.04, -0.24],
      [1.24, -0.36],
    ],
    0.24,
    'line',
    [0.5, 0.5],
  ),
];
const face = (...layers: PathShape[][]): PathShape[] => [...freckles(), ...layers.flat(), ...nose()];

export const broFaces: Record<string, () => PathShape[]> = {
  /** Delighted with everything. */
  broFace: () => face(eyes({ look: [0.14, 0.02] }), GAP()),
  broBlink: () => face(shut(NEAR, false, 0.26), shut(FAR, false, 0.24), GAP()),
  broCheer: () => face(shut(NEAR, true, 0.28), shut(FAR, true, 0.26), brows(-2.0, -0.02, 0.08), WIDE()),
  broShout: () => face(eyes({ look: [0.2, 0.02], iris: 0.7 }), brows(-2.06, 0.1, -0.12, 0.06), WIDE()),
  /** Awe: a small round mouth and huge eyes. */
  broAwe: () =>
    face(eyes({ look: [0.16, -0.16], iris: 0.86, shine: 1.35 }), brows(-2.16, -0.04, 0.02, 0.16), SMALL_OH()),
  broScared: () =>
    face(
      eyes({ look: [0.05, 0.05], iris: 0.42, pupil: 0.6, shine: 0.7 }),
      brows(-2.1, -0.18, 0.1, 0.06),
      SCREAM(),
    ),
  broHurt: () => face(wince(NEAR, 0.27), wince(FAR, 0.25), brows(-1.98, -0.12, 0.1, 0.02), WOBBLE()),
  broUp: () => face(eyes({ look: [0.14, -0.34] }), brows(-2.12, -0.02, 0.04, 0.16), GAP()),
  /** Behind his goggles only the mouth shows. */
  broGoggled: () => face(WIDE()),
  broGoggledOh: () => face(SCREAM()),
};

// ---------------------------------------------------------------------------------------------------------
// The body: the vest's two puffy rolls over his T-shirt, and his shorts.

const SEAT = blob([
  [-1.25, -0.6],
  [0, -0.7],
  [1.25, -0.6],
  [1.3, 0.05],
  [0.6, 0.4],
  [-0.6, 0.4],
  [-1.3, 0.05],
]);
const roll = (y: number, w: number, h: number) =>
  blob([
    [-w, y],
    [-w * 0.86, y - h],
    [0, y - h * 1.12],
    [w * 0.86, y - h],
    [w, y],
    [w * 0.86, y + h],
    [0, y + h * 1.08],
    [-w * 0.86, y + h],
  ]);
export const broBody = (): PathShape[] => [
  ...shaded(SEAT, mat('broShorts'), { ink: MID, shade: 0.35, light: 0 }),
  ...shaded(roll(-0.62, 1.34, 0.44), VEST, { ink: MID, shade: 0.34, light: 0.16 }),
  ...shaded(roll(-1.46, 1.3, 0.52), VEST, { ink: MID, shade: 0.42, light: 0.18 }),
  pen(
    [
      [0.24, -2.0],
      [0.3, -1.2],
      [0.26, -0.2],
    ],
    0.2,
    'vestInk',
    [0.8, 0.8],
  ),
  ...shaded(oval(0.3, -1.04, 0.3, 0.19), mat('buckle'), { ink: FINE, shade: 0.1, light: 0 }),
];

/** One-piece limbs, from the shoulder or hip down. */
function arm(far: boolean, open: boolean): Part {
  const skin = far ? 'skinFar' : 'skin';
  const lo = far ? 'skinFarLo' : 'skinLo';
  const bare = tube(0, 0.2, BRO_ARM - 0.2, 0.34, 0.3);
  const sleeve = blob([
    [-0.48, -0.3],
    [0, -0.5],
    [0.48, -0.3],
    [0.58, 0.5],
    [0, 0.66],
    [-0.58, 0.5],
  ]);
  const palm = oval(0, BRO_ARM + 0.02, 0.44, 0.42);
  const thumb = oval(0.36, BRO_ARM - 0.16, 0.3, 0.19, open ? -30 : 30);
  const tips: string[] = open
    ? [
        oval(-0.26, BRO_ARM + 0.44, 0.17, 0.32, 18),
        oval(0.03, BRO_ARM + 0.52, 0.17, 0.34),
        oval(0.3, BRO_ARM + 0.42, 0.16, 0.3, -20),
      ]
    : [];
  return {
    line: [
      line(bare, 'skinInk'),
      line(sleeve, 'broTeeInk'),
      line(palm, 'skinInk'),
      ...[thumb, ...tips].map((d) => line(d, 'skinInk')),
    ],
    fill: [
      fill(bare, skin),
      shadow(bare, lo, 0.28),
      fill(sleeve, far ? 'broTeeLo' : 'broTee'),
      shadow(sleeve, 'broTeeLo', 0.3),
      pen(
        [
          [-0.52, 0.16],
          [0, 0.28],
          [0.52, 0.16],
        ],
        0.2,
        'broStripe',
        [0.9, 0.9],
      ),
      ...tips.flatMap((d) => [line(d, 'skinInk', [0.08, 0.1]), fill(d, skin)]),
      line(palm, 'skinInk', [0.02, 0.06]),
      fill(palm, skin),
      shadow(palm, lo, 0.24),
      line(thumb, 'skinInk', [0.08, 0.12]),
      fill(thumb, skin),
      ...(open
        ? []
        : [
            pen(
              [
                [-0.2, BRO_ARM + 0.4],
                [-0.16, BRO_ARM + 0.2],
                [-0.2, BRO_ARM + 0.06],
              ],
              0.11,
              'skinInk',
              [0.5, 0],
            ),
            pen(
              [
                [0.12, BRO_ARM + 0.42],
                [0.14, BRO_ARM + 0.22],
                [0.1, BRO_ARM + 0.08],
              ],
              0.11,
              'skinInk',
              [0.5, 0],
            ),
          ]),
    ],
  };
}
/** His pointing hand: one finger out. */
function pointing(): Part {
  const base = arm(false, false);
  const point = oval(-0.12, BRO_ARM + 0.78, 0.21, 0.64, 4);
  return {
    line: [...base.line, line(point, 'skinInk')],
    fill: [
      ...base.fill,
      line(point, 'skinInk', [0.08, 0.12]),
      fill(point, 'skin'),
      shadow(point, 'skinLo', 0.14),
    ],
  };
}
function leg(): Part {
  const bare = tube(0, 0.4, BRO_LEG, 0.38, 0.32);
  const short = blob([
    [-0.56, -0.3],
    [0, -0.52],
    [0.56, -0.3],
    [0.68, 0.62],
    [0, 0.8],
    [-0.68, 0.62],
  ]);
  const shoe = blob([
    [-0.46, BRO_LEG - 0.2],
    [0.2, BRO_LEG - 0.28],
    [0.62, BRO_LEG - 0.02],
    [1.08, BRO_LEG + 0.16],
    [1.08, BRO_LEG + 0.5],
    [0.2, BRO_LEG + 0.56],
    [-0.5, BRO_LEG + 0.48],
    [-0.58, BRO_LEG + 0.12],
  ]);
  return {
    line: [line(bare, 'skinInk'), line(short, 'broShortsInk'), line(shoe, 'sandalInk')],
    fill: [
      fill(bare, 'skin'),
      shadow(bare, 'skinLo', 0.3),
      line(short, 'broShortsInk', [0.04, 0.1]),
      fill(short, 'broShorts'),
      shadow(short, 'broShortsLo', 0.4),
      fill(shoe, 'sandal'),
      shadow(shoe, 'sandalLo', 0.26),
      pen(
        [
          [-0.5, BRO_LEG + 0.36],
          [0.3, BRO_LEG + 0.42],
          [1.04, BRO_LEG + 0.36],
        ],
        0.17,
        'white',
        [0.8, 0.8],
      ),
    ],
  };
}
export const broParts: Record<string, () => Part> = {
  broArm: () => arm(false, false),
  broArmFar: () => arm(true, false),
  broHand: () => arm(false, true),
  broHandFar: () => arm(true, true),
  broPoint: () => pointing(),
  broLeg: () => leg(),
};
