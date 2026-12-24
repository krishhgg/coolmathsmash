import type { PathShape } from '../../../render/rig/types';
import { SKIN } from './head';
import { fill, linear, modelled, ring, soled, strips, taper, type Light, type Tone, inked } from './light';
import { ellipse, place, poly, smooth, type P } from './shapes';

/**
 * Johnny's body: a superhero's build in few, big muscle groups. The torso is drawn in hip space (the hip bone sits just
 * under the belt, the chest rises to y -7). Limbs hang from their bone's origin down the +y axis, each as two symbols:
 * the outline, drawn in a slot behind both segments of the limb so elbows and knees have no seam, and the fill. Every
 * fill is drawn once for each quarter turn of its bone (`TURNS`), so an arm held up, out or down is lit from the same
 * side as the rest of him; art/finish.ts picks the drawing for each frame.
 */

const INK = [0.22, 0.38] as const;

const SUIT: Tone = {
  line: 'suitLine',
  base: 'suit',
  shade: 'suitLo',
  deep: 'suitDeep',
  light: 'suitHi',
  rim: 'suitRim',
};
const SUIT_FAR: Tone = {
  ...SUIT,
  base: 'suitFar',
  shade: 'suitFarLo',
  deep: 'suitFarLo',
  light: 'suitFarHi',
};
const BOOT: Tone = {
  line: 'bootLine',
  base: 'boot',
  shade: 'bootLo',
  deep: 'bootDeep',
  light: 'bootHi',
  rim: 'bootHi',
};
const BOOT_FAR: Tone = { ...BOOT, base: 'bootFar', shade: 'bootFarLo', deep: 'bootFarLo', light: 'boot' };
const SKIN_FAR: Tone = { ...SKIN, base: 'skinFar', shade: 'skinDark', light: 'skin' };

/** The near limbs' materials, and the far ones', in the shade of his body. */
export interface Limb {
  suit: Tone;
  boot: Tone;
  skin: Tone;
}
export const NEAR: Limb = { suit: SUIT, boot: BOOT, skin: SKIN };
export const FAR: Limb = { suit: SUIT_FAR, boot: BOOT_FAR, skin: SKIN_FAR };

/** The quarter turns every limb is drawn for, in degrees. */
export const TURNS = [0, 90, 180, 270] as const;
export type Turn = (typeof TURNS)[number];

export interface Part {
  line: PathShape[];
  fill: (turn: Turn) => PathShape[];
}

// ---------------------------------------------------------------------------------------------------------
// Torso.

const TORSO: P[] = [
  [-1.2, -7.3],
  [-2.7, -7.0],
  [-3.9, -6.2],
  [-4.25, -5.05],
  [-3.85, -3.7],
  [-2.95, -2.5],
  [-2.3, -1.5],
  [-2.2, -0.8],
  [-2.35, 0.0],
  [-2.15, 0.65],
  [-1.15, 1.15],
  [0.35, 1.6, 0.4],
  [1.95, 1.15],
  [2.8, 0.65],
  [2.95, 0.0],
  [2.75, -0.8],
  [2.9, -1.5],
  [3.55, -2.5],
  [4.4, -3.7],
  [4.65, -5.05],
  [4.3, -6.2],
  [3.2, -7.0],
  [1.9, -7.3],
  [0.35, -7.4],
];

const PEC_NEAR: P[] = [
  [0.72, -6.4],
  [-1.0, -6.72],
  [-2.8, -6.3],
  [-3.55, -5.2],
  [-3.0, -4.1],
  [-1.5, -3.62],
  [0.05, -3.85],
  [0.72, -4.6],
];
const PEC_FAR: P[] = [
  [0.86, -6.4],
  [2.4, -6.7],
  [3.75, -6.2],
  [4.12, -5.2],
  [3.65, -4.15],
  [2.45, -3.7],
  [1.35, -3.88],
  [0.86, -4.6],
];
const down = (points: readonly P[], by: number): P[] => place(points, 0, by);

/** One block of his abdomen: a soft square lit on its top left with its shadow underneath. */
function ab(x0: number, x1: number, y: number, h: number): PathShape[] {
  const d = smooth([
    [x0, y, 0.7],
    [x1, y, 0.7],
    [x1 - 0.04, y + h, 0.7],
    [x0 + 0.06, y + h, 0.7],
  ]);
  return [
    fill(
      smooth([
        [x0 + 0.02, y + h * 0.4, 0.6],
        [x1, y + h * 0.4, 0.6],
        [x1 - 0.02, y + h + 0.17, 0.7],
        [x0 + 0.08, y + h + 0.17, 0.7],
      ]),
      'suitLo',
    ),
    fill(d, 'suit'),
    ...strips(d, SUIT, { light: 0.16, samples: 15 }),
  ];
}

/** The torso, `shadow` with the jaw's shadow on the chest. */
export function torso(shadow: boolean): PathShape[] {
  const d = smooth(TORSO);
  const [near, far] = [smooth(PEC_NEAR), smooth(PEC_FAR)];
  return [
    fill(d, 'suit'),
    // The flank away from the light, and the hollow under the ribs on both sides.
    ...strips(d, SUIT, { shade: 1.05, spread: 78, samples: 40 }),
    fill(
      smooth([
        [-3.6, -4.6, 0],
        [-2.6, -3.7],
        [-1.0, -3.2],
        [0.75, -3.45],
        [2.4, -3.2],
        [3.9, -4.0, 0],
        [3.2, -2.9],
        [2.2, -1.4, 0],
        [2.12, -2.6],
        [1.4, -3.02],
        [0.0, -3.02],
        [-1.05, -2.8],
        [-1.2, -1.4, 0],
        [-1.75, -2.4],
        [-2.7, -3.5],
      ]),
      'suitLo',
    ),
    ...ab(-0.92, 0.5, -3.02, 0.62),
    ...ab(0.88, 2.0, -3.02, 0.6),
    ...ab(-0.82, 0.5, -2.18, 0.6),
    ...ab(0.88, 1.92, -2.18, 0.58),
    // The chest: each half over its own cast shadow.
    fill(smooth(down(PEC_NEAR, 0.42)), 'suitDeep'),
    fill(smooth(down(PEC_FAR, 0.38)), 'suitDeep'),
    fill(near, 'suit'),
    ...strips(near, SUIT, { shade: 0.5, spread: 70, samples: 22 }),
    fill(far, 'suit'),
    ...strips(far, SUIT, { shade: 0.8, spread: 85, samples: 22 }),
    fill(
      smooth([
        [-2.85, -5.7],
        [-1.9, -6.2],
        [-0.7, -6.15],
        [-0.55, -5.7],
        [-1.5, -5.45],
        [-2.3, -5.05],
        [-2.9, -4.95],
      ]),
      'suitHi',
    ),
    fill(ellipse(-2.32, -5.62, 0.34, 0.2), 'suitShine'),
    fill(
      smooth([
        [1.35, -5.85],
        [2.2, -6.12],
        [2.95, -5.9],
        [2.35, -5.6],
        [1.6, -5.4],
      ]),
      'suitHi',
    ),
    fill(
      taper(
        [
          [0.8, -6.2],
          [0.76, -5.2],
          [0.8, -3.6],
        ],
        0.2,
        0.7,
      ),
      'suitDeep',
    ),
    ...(shadow
      ? [
          fill(
            smooth([
              [-2.2, -7.2, 0],
              [-1.75, -6.4],
              [-0.7, -5.85],
              [0.8, -5.6],
              [2.4, -5.8],
              [3.5, -6.5],
              [3.4, -7.0, 0],
              [0.4, -7.45],
            ]),
            'suitDeep',
          ),
        ]
      : []),
    // Trunks: the shadow under the belt and the folds down to the crotch.
    fill(
      smooth([
        [-2.35, -0.3, 0],
        [0.3, 0.1],
        [2.9, -0.3, 0],
        [2.85, 0.25],
        [0.3, 0.62],
        [-2.3, 0.25],
      ]),
      'suitDeep',
    ),
    fill(
      smooth([
        [0.4, 1.56, 0],
        [1.5, 0.95],
        [2.85, 0.1, 0],
        [2.8, 0.65],
        [1.95, 1.15],
      ]),
      'suitLo',
    ),
    ring(d, INK, 'suitLine', 45),
    ...strips(d, SUIT, { rim: 0.16, samples: 40 }),
    ...belt(),
  ];
}

/** The black belt, bowed round his waist, and its big gold buckle. */
function belt(): PathShape[] {
  const strap = smooth([
    [-2.42, -1.42, 0.2],
    [-1.2, -1.24],
    [0.35, -1.16],
    [1.8, -1.24],
    [2.98, -1.42, 0.2],
    [3.08, -0.28, 0.2],
    [1.9, -0.06],
    [0.35, 0.04],
    [-1.3, -0.06],
    [-2.52, -0.28, 0.2],
  ]);
  const box = (x0: number, y0: number, x1: number, y1: number, t = 0.16) =>
    smooth([
      [x0, y0, t],
      [x1, y0, t],
      [x1, y1, t],
      [x0, y1, t],
    ]);
  const buckle = box(-0.35, -1.72, 1.85, 0.4);
  return [
    ring(strap, [0.12, 0.2], 'ink'),
    fill(strap, 'belt'),
    fill(
      taper(
        [
          [-2.3, -1.14],
          [-1.3, -0.98],
          [-0.4, -0.92],
        ],
        0.3,
        0.35,
      ),
      'beltHi',
    ),
    ring(buckle, [0.16, 0.28], 'buckleLine'),
    fill(
      buckle,
      linear(
        [-0.2, -1.7],
        [1.7, 0.3],
        [
          [0, 'buckleHi'],
          [0.38, 'buckle'],
          [1, 'buckleLo'],
        ],
      ),
    ),
    fill(box(0.12, -1.24, 1.4, -0.06), 'buckleLine'),
    fill(box(0.28, -1.04, 1.4, -0.06), 'belt'),
    fill(box(0.5, -0.86, 1.02, -0.4), 'buckle'),
    fill(
      poly([
        [-0.22, -1.6],
        [0.7, -1.6],
        [0.52, -1.38],
        [-0.02, -1.38],
        [-0.02, -0.86],
        [-0.22, -0.66],
      ]),
      'shine',
    ),
  ];
}

// ---------------------------------------------------------------------------------------------------------
// Limbs.

export const UPPER_ARM = 2.5;
/** Elbow to the centre of the hand. */
export const FORE_ARM = 2.1;
export const THIGH = 2.4;
/** Knee to ankle; the boot's sole is `ANKLE` below the ankle. */
export const SHIN = 2.1;
export const ANKLE = 0.55;

const limb = (points: readonly P[], tone: Tone, light: Light, extra: PathShape[] = []): Part => {
  const d = smooth(points);
  return {
    line: [fill(inked(d, INK[0], INK[1], 29), 'suitLine')],
    fill: (turn) => [fill(d, tone.base), ...strips(d, tone, { ...light, turn }), ...extra],
  };
};

/** The upper arm: a cannonball of a shoulder over a round biceps, tapering into the elbow. */
const ARM: P[] = [
  [0, -1.5],
  [1.0, -1.2],
  [1.55, -0.3],
  [1.42, 0.7],
  [1.12, 1.25],
  [1.24, 1.9],
  [0.98, 2.65],
  [0.4, 3.15],
  [-0.4, 3.15],
  [-0.92, 2.65],
  [-1.14, 1.9],
  [-1.06, 1.25],
  [-1.4, 0.6],
  [-1.5, -0.35],
  [-1.0, -1.2],
];

export function upperArm({ suit }: Limb): Part {
  const crease = [
    fill(
      taper(
        [
          [-1.15, 0.95],
          [-0.2, 1.32],
          [0.75, 1.12],
          [1.25, 0.8],
        ],
        0.26,
      ),
      suit.deep,
    ),
  ];
  return limb(ARM, suit, { shade: 0.95, deep: 0.3, light: 0.5, samples: 25 }, crease);
}

/** The forearm: thick at the elbow, down to the wrist, where a gold band matches his boots. */
const FORE: P[] = [
  [0, -1.0],
  [0.85, -0.75],
  [1.16, 0.0],
  [1.05, 0.65],
  [0.8, 1.25],
  [-0.8, 1.25],
  [-1.08, 0.6],
  [-1.16, 0.0],
  [-0.85, -0.75],
];
const BAND: P[] = [
  [-1.16, 0.22, 0.3],
  [0, 0.4],
  [1.16, 0.22, 0.3],
  [1.12, 1.05, 0.3],
  [0, 1.24],
  [-1.12, 1.05, 0.3],
];

export function forearm({ suit, boot, skin }: Limb, hand: (skin: Tone, turn: Turn) => PathShape[]): Part {
  const [arm, band] = [smooth(FORE), smooth(BAND)];
  return {
    line: [fill(inked(arm, INK[0], INK[1], 24), 'suitLine'), fill(inked(band, 0.2, 0.3, 19), 'bootLine')],
    fill: (turn) => [
      fill(arm, suit.base),
      ...strips(arm, suit, { shade: 0.72, light: 0.28, turn, samples: 20 }),
      ring(band, [0.1, 0.14], 'bootLine', 20),
      ...modelled(band, boot, null, { shade: 0.6, light: 0.2, turn, samples: 17 }),
      ...hand(skin, turn),
    ],
  };
}

const H = FORE_ARM;
/** Hands are drawn around the hand point (0, 0) and scaled up: his fists and palms are huge. */
const FIST_SCALE = 1.3;
const PALM_SCALE = 1.42;
const hand = (pts: readonly P[], k: number) => place(pts, 0, H, k);
const HAND_INK = [0.18, 0.32] as const;

const FIST: P[] = [
  [-0.82, -0.78],
  [0.0, -0.95],
  [0.82, -0.78],
  [1.08, -0.2],
  [1.1, 0.5],
  [0.86, 0.96],
  [0.3, 1.1],
  [-0.4, 1.1],
  [-0.9, 0.92],
  [-1.1, 0.4],
  [-1.06, -0.3],
];
const THUMB: P[] = [
  [0.62, -0.72],
  [1.12, -0.5],
  [1.3, 0.02],
  [1.0, 0.42],
  [0.35, 0.5],
  [-0.12, 0.4],
  [-0.1, 0.06],
  [0.35, -0.02],
  [0.5, -0.32],
];

/** A balled fist: four knuckles at the front, the thumb locked across them on the +x side. */
export function fist(k = FIST_SCALE) {
  const d = smooth(hand(FIST, k));
  const thumb = smooth(hand(THUMB, k));
  return (skin: Tone, turn: Turn): PathShape[] => [
    fill(d, skin.base),
    ...strips(d, skin, { shade: 0.85, deep: 0.26, light: 0.3, turn, samples: 22 }),
    // Between the fingers, from the back of the hand over the knuckles.
    ...[-0.56, 0.0, 0.56].map((x) =>
      fill(
        taper(
          hand(
            [
              [x * 0.86, 0.1],
              [x, 0.55],
              [x * 0.98, 1.12],
            ],
            k,
          ),
          0.17,
          0.75,
        ),
        'skinLine',
      ),
    ),
    ...[-0.84, -0.28, 0.28, 0.8].map((x) =>
      fill(ellipse(x * k * 0.96, H + 0.68 * k, 0.17 * k, 0.12 * k), skin.light),
    ),
    ring(d, HAND_INK, 'skinLine', 27),
    ...modelled(thumb, skin, [0.1, 0.16], { shade: 0.26, light: 0.15, turn, samples: 20 }),
  ];
}

/** A finger: a capsule from its knuckle to its rounded tip. */
const finger = (x: number, y: number, lean: number, len: number, r: number): P[] => {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const on = (u: number, v: number): P => [x + s * u + c * v, y + c * u - s * v];
  return [
    on(0, -r),
    on(len * 0.55, -r * 1.04),
    on(len, -r * 0.62),
    on(len + r * 0.42, 0),
    on(len, r * 0.62),
    on(len * 0.55, r * 1.04),
    on(0, r),
  ];
};

const PALM: P[] = [
  [-0.72, -0.72],
  [0.0, -0.85],
  [0.72, -0.72],
  [0.94, -0.1],
  [0.9, 0.5],
  [0.4, 0.78],
  [-0.4, 0.78],
  [-0.9, 0.5],
  [-0.94, -0.1],
];

/** An open hand, palm out: four thick fingers spread along +y and the thumb out to +x. */
export function palm(k = PALM_SCALE) {
  const fingers = [
    finger(-0.64, 0.42, -0.3, 0.86, 0.23),
    finger(-0.22, 0.6, -0.1, 0.98, 0.24),
    finger(0.24, 0.6, 0.1, 0.94, 0.24),
    finger(0.66, 0.42, 0.34, 0.78, 0.22),
    [
      [0.55, -0.55],
      [1.05, -0.35],
      [1.5, 0.05],
      [1.62, 0.36],
      [1.35, 0.5],
      [0.95, 0.32],
      [0.55, 0.3],
    ] satisfies P[],
  ].map((points) => smooth(hand(points, k)));
  const d = smooth(hand(PALM, k));
  return (skin: Tone, turn: Turn): PathShape[] => [
    ...[...fingers, d].map((path) => fill(inked(path, HAND_INK[0], HAND_INK[1], 19), 'skinLine')),
    // Curled shadows down the fingers; the ink of each one shows between it and the next.
    ...fingers.flatMap((path) => [
      fill(path, skin.base),
      ...strips(path, skin, { shade: 0.26, spread: 80, turn, samples: 14 }),
    ]),
    fill(d, skin.base),
    ...strips(d, skin, { shade: 0.6, turn, samples: 17 }),
    fill(
      smooth(
        hand(
          [
            [0.28, -0.5],
            [0.66, -0.38],
            [0.74, 0.08],
            [0.5, 0.2],
            [0.26, -0.1],
          ],
          k,
        ),
      ),
      skin.light,
    ),
    fill(
      taper(
        hand(
          [
            [0.12, -0.6],
            [0.02, -0.05],
            [0.5, 0.4],
          ],
          k,
        ),
        0.13,
      ),
      skin.shade,
    ),
    fill(
      taper(
        hand(
          [
            [-0.72, 0.28],
            [-0.1, 0.36],
            [0.62, 0.48],
          ],
          k,
        ),
        0.12,
      ),
      skin.shade,
    ),
  ];
}

const THIGH_SHAPE: P[] = [
  [0, -1.1],
  [0.95, -0.8],
  [1.22, 0.1],
  [1.12, 1.1],
  [0.86, 2.0],
  [0.78, 2.7],
  [0, 3.15],
  [-0.78, 2.7],
  [-0.88, 2.0],
  [-1.14, 1.1],
  [-1.2, 0.1],
  [-0.95, -0.8],
];
const SHIN_SHAPE: P[] = [
  [0, -0.85],
  [0.7, -0.6],
  [0.9, 0.05],
  [0.96, 0.6],
  [0.78, 1.05],
  [0.5, 1.35],
  [-0.5, 1.35],
  [-0.78, 1.05],
  [-0.96, 0.6],
  [-0.86, 0.05],
  [-0.7, -0.6],
];

export const thigh = ({ suit }: Limb): Part =>
  limb(THIGH_SHAPE, suit, { shade: 0.8, light: 0.32, samples: 22 });
export const shin = ({ suit }: Limb): Part =>
  limb(SHIN_SHAPE, suit, { shade: 0.62, light: 0.24, samples: 20 });

/** The boot in foot space: ankle at the origin, a flat sole at `ANKLE`, the toe along +x, a rolled cuff up the shin. */
const BOOT_SHAPE: P[] = [
  [-0.82, -1.15, 0.4],
  [0.82, -1.15, 0.4],
  [0.86, -0.62],
  [1.2, -0.38],
  [1.95, -0.2],
  [2.45, 0.16],
  [2.5, 0.34, 0],
  [-1.0, 0.34, 0],
  [-1.08, -0.1],
  [-0.92, -0.6],
];
const CUFF: P[] = [
  [-1.08, -1.5, 0.3],
  [0, -1.36],
  [1.08, -1.5, 0.3],
  [1.02, -0.92, 0.3],
  [0, -0.76],
  [-1.02, -0.92, 0.3],
];

export function boot({ boot: tone }: Limb, turn: Turn): PathShape[] {
  const [d, cuff] = [smooth(BOOT_SHAPE), smooth(CUFF)];
  return [
    fill(soled(d, 0.24, 0.36, ANKLE), 'bootLine'),
    fill(d, tone.base),
    ...strips(d, tone, { shade: 0.62, light: 0.26, turn, samples: 30 }),
    // The toe cap's seam and the shadow under the cuff.
    fill(
      taper(
        [
          [0.98, -0.44],
          [1.2, -0.05],
          [1.12, 0.34],
        ],
        0.15,
      ),
      tone.deep,
    ),
    fill(
      smooth([
        [-0.96, -0.95, 0],
        [0, -0.72],
        [0.96, -0.95, 0],
        [0.9, -0.62],
        [0, -0.44],
        [-0.94, -0.6],
      ]),
      tone.shade,
    ),
    ...modelled(cuff, { ...tone, line: 'bootLine' }, [0.18, 0.26], {
      shade: 0.45,
      light: 0.18,
      turn,
      samples: 20,
    }),
  ];
}
