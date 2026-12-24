import type { PathShape } from '../../../render/rig/types';
import { brow, eyeball, mouth, shut, spiral, wince, type Eye, type Look } from './eyes';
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
import { FORE_ARM, SHIN, THIGH, UPPER_ARM } from './parts';

/**
 * The older brother, seen three quarters on and facing right: a round freckled head under a yellow bucket hat, a T-shirt,
 * shorts and high-top sneakers. Every part sits around its bone's origin, y down, in rig units.
 */

const SKIN = mat('skin');
const HAIR = mat('hair');
const HAT = mat('hat', 'hatRim');
const SHIRT = mat('shirt');
const SHORTS = mat('shorts');

// ---------------------------------------------------------------------------------------------------------
// The head. The origin is where the chin meets the neck.

const HEAD = blob([
  [-2.3, -3.3],
  [-2.38, -2.2],
  [-2.05, -1.1],
  [-1.25, -0.28],
  [-0.1, 0.1],
  [1.05, 0.1],
  [2.05, -0.36],
  [2.72, -1.15],
  [2.86, -2.05],
  [2.68, -3.2],
  [2.1, -4.2],
  [0.9, -4.7],
  [-0.6, -4.7],
  [-1.7, -4.2],
]);

/** Flattened, sticking-up hair over the top of the head. */
const CAP = blob([
  [-2.42, -2.7],
  [-2.55, -3.7],
  [-2.05, -4.6],
  [-1.75, -5.15],
  [-1.2, -4.95],
  [-0.7, -5.45],
  [-0.2, -5.1],
  [0.4, -5.5],
  [0.8, -5.0],
  [1.5, -5.15],
  [1.75, -4.65],
  [2.4, -4.3],
  [2.75, -3.3],
  [2.0, -3.35],
  [1.0, -3.6],
  [-0.4, -3.55],
  [-1.6, -3.3],
]);
const EAR = oval(-1.45, -1.95, 0.52, 0.66, -8);

export const head = (): PathShape[] => [
  // Hair at the nape, behind the head.
  ...shaded(
    blob([
      [-1.5, -3.4],
      [-2.75, -3.3],
      [-3.0, -2.3],
      [-2.75, -1.55],
      [-2.3, -1.7],
      [-2.2, -1.05],
      [-1.6, -1.25],
      [-1.2, -2.2],
    ]),
    HAIR,
    { ink: MID, shade: 0.45, light: 0.14 },
  ),
  ...shaded(HEAD, SKIN, { ink: FACE, shade: 0.62, light: 0 }),
  // The top of his hair, for when the hat flies up.
  ...shaded(CAP, HAIR, { shade: 0.5, light: 0.24 }),
  // The hat's shadow on the brow.
  fill(
    blob([
      [-2.36, -2.75],
      [-1.2, -2.72],
      [0.4, -2.86],
      [1.8, -2.8],
      [2.8, -2.5],
      [2.7, -3.3],
      [1.4, -4.2],
      [-1.2, -4.2],
      [-2.3, -3.4],
    ]),
    'skinLo',
  ),
  fill(oval(-0.05, -1.18, 0.52, 0.3), 'blush'),
  fill(oval(2.42, -1.28, 0.26, 0.26), 'blush'),
  ...shaded(EAR, SKIN, { ink: MID, shade: 0.3, light: 0 }),
  pen(
    [
      [-1.35, -2.35],
      [-1.72, -2.2],
      [-1.62, -1.85],
      [-1.35, -1.75],
    ],
    0.17,
    'skinInk',
    [0.4, 0.2],
  ),
  // A sideburn in front of the ear and a lick of hair under the brim.
  ...shaded(
    blob([
      [-2.0, -3.5],
      [-1.75, -2.75],
      [-1.15, -2.55],
      [-0.85, -1.98],
      [-0.62, -2.65],
      [-0.15, -3.0],
      [-0.2, -3.6],
    ]),
    HAIR,
    { ink: FINE, shade: 0.25, light: 0.1 },
  ),
  rimLight(HEAD, 0.16),
];

// ---------------------------------------------------------------------------------------------------------
// The faces, drawn over the hat so the brows show against its brim.

const NEAR: Eye = { x: 0.52, y: -2.12, rx: 0.68, ry: 0.86, nose: 1 };
const FAR: Eye = { x: 2.02, y: -2.16, rx: 0.52, ry: 0.8, nose: -1 };

const eyes = (o: Omit<Look, 'color'>, far: Partial<Look> = {}): PathShape[] => [
  ...eyeball(NEAR, { color: 'iris', ...o }),
  ...eyeball(FAR, { color: 'iris', ...o, ...far }),
];
/** Brows: `nose` and `outer` heights over the eyes (negative is up). */
const brows = (y: number, nose: number, outer: number, bow = 0.16, w = 0.4): PathShape[] => [
  brow(NEAR, y, nose, outer, bow, w, 'hairInk'),
  brow(FAR, y - 0.04, nose, outer, bow, w * 0.9, 'hairInk'),
];

const NOSE = blob([
  [1.3, -1.62],
  [1.62, -1.86],
  [2.0, -1.68],
  [2.04, -1.36],
  [1.7, -1.2],
  [1.34, -1.3],
]);
const nose = (): PathShape[] => [
  fill(oval(1.66, -1.2, 0.4, 0.16), 'skinLo'),
  fill(NOSE, 'skinNose'),
  shadow(NOSE, 'skinLo', 0.2),
  pen(
    [
      [1.3, -1.32],
      [1.58, -1.14],
      [1.92, -1.22],
      [2.08, -1.5],
    ],
    0.16,
    'skinInk',
    [0.2, 0.2],
  ),
  fill(oval(1.56, -1.66, 0.13, 0.09, -20), 'skinHi'),
];
const freckles = (): PathShape[] =>
  (
    [
      [-0.25, -1.22],
      [0.08, -1.02],
      [0.2, -1.26],
      [2.36, -1.22],
      [2.52, -1.42],
    ] as Pt[]
  ).map(([x, y]) => fill(oval(x, y, 0.075), 'freckle'));

/** His sideways grin: high at the front, teeth along the top. */
const GRIN = () =>
  mouth(
    [
      [0.55, -0.92],
      [1.2, -0.84],
      [1.9, -0.9],
      [2.45, -1.12],
      [2.3, -0.62],
      [1.75, -0.3],
      [1.05, -0.38],
    ],
    {
      tongue: [1.55, -0.42, 0.42, 0.18],
      teeth: [
        [0.66, -0.9],
        [1.25, -0.8],
        [1.9, -0.86],
        [2.38, -1.05],
        [2.24, -0.8],
        [1.8, -0.64],
        [1.2, -0.62],
        [0.8, -0.72],
      ],
    },
  );
const dimple = () =>
  pen(
    [
      [2.42, -1.3],
      [2.62, -1.1],
      [2.56, -0.86],
    ],
    0.15,
    'skinInk',
  );
const SMIRK = (): PathShape[] => [
  pen(
    [
      [0.75, -0.72],
      [1.25, -0.52],
      [1.85, -0.58],
      [2.42, -0.98],
    ],
    0.24,
    'line',
    [0.3, 0.5],
  ),
  dimple(),
];
/** A roar: wide open, teeth top, tongue. */
const ROAR = () =>
  mouth(
    [
      [0.62, -1.0],
      [1.4, -1.06],
      [2.3, -1.08],
      [2.42, -0.6],
      [2.0, -0.02],
      [1.3, 0.06],
      [0.76, -0.34],
    ],
    {
      tongue: [1.55, -0.12, 0.5, 0.2],
      teeth: [
        [0.76, -0.98],
        [1.4, -1.02],
        [2.2, -1.04],
        [2.16, -0.82],
        [1.4, -0.78],
        [0.84, -0.8],
      ],
    },
  );
/** A round "oh". */
const OH = () =>
  mouth(
    [
      [1.05, -0.62],
      [1.5, -0.98],
      [1.98, -0.7],
      [1.98, -0.26],
      [1.55, -0.02],
      [1.1, -0.22],
    ],
    { tongue: [1.55, -0.16, 0.28, 0.13] },
  );
/** Teeth set for effort. */
const SET = (): PathShape[] => [
  fill(
    blob([
      [0.62, -0.78],
      [1.4, -1.0],
      [2.35, -1.1],
      [2.52, -0.76],
      [2.3, -0.42],
      [1.5, -0.32],
      [0.74, -0.34],
    ]),
    'line',
  ),
  fill(
    blob([
      [0.76, -0.74],
      [1.45, -0.9],
      [2.26, -0.98],
      [2.38, -0.75],
      [2.2, -0.52],
      [1.5, -0.44],
      [0.84, -0.46],
    ]),
    'teeth',
  ),
  pen(
    [
      [0.74, -0.6],
      [1.5, -0.66],
      [2.4, -0.74],
    ],
    0.1,
    'line',
    [1, 1],
  ),
  ...[1.12, 1.52, 1.92].map((x) =>
    pen(
      [
        [x, -0.86],
        [x + 0.02, -0.66],
        [x + 0.02, -0.46],
      ],
      0.1,
      'line',
      [1, 1],
    ),
  ),
];
/** A wobbling grimace. */
const OUCH = () =>
  mouth(
    [
      [0.7, -0.42],
      [1.1, -0.86],
      [1.55, -0.68],
      [2.05, -0.92],
      [2.42, -0.56],
      [2.0, -0.32],
      [1.5, -0.26],
      [1.05, -0.12],
    ],
    { tongue: [1.5, -0.4, 0.3, 0.1] },
  );
/** Laughing out loud. */
const LAUGH = () =>
  mouth(
    [
      [0.5, -1.0],
      [1.4, -0.94],
      [2.5, -1.16],
      [2.34, -0.5],
      [1.8, -0.02],
      [1.15, -0.02],
      [0.68, -0.44],
    ],
    {
      tongue: [1.5, -0.2, 0.5, 0.22],
      teeth: [
        [0.62, -0.97],
        [1.4, -0.9],
        [2.4, -1.1],
        [2.3, -0.84],
        [1.4, -0.66],
        [0.74, -0.74],
      ],
    },
  );

const face = (...layers: PathShape[][]): PathShape[] => [...freckles(), ...layers.flat(), ...nose()];

export const faces: Record<string, () => PathShape[]> = {
  /** Sure of himself: easy lids and a sideways grin. */
  face: () =>
    face(eyes({ upper: [-0.42, -0.5, -0.1], look: [0.16, 0.06] }), brows(-3.3, 0.02, 0.06, 0.2), GRIN(), [
      dimple(),
    ]),
  faceBlink: () =>
    face(shut(NEAR, false), shut(FAR, false), brows(-3.2, 0.05, 0.08, 0.1), GRIN(), [dimple()]),
  faceSmile: () =>
    face(eyes({ upper: [-0.3, -0.42, -0.1], look: [0.2, 0.08] }), brows(-3.26, 0.04, 0.05, 0.16), SMIRK()),
  faceHappy: () => face(shut(NEAR, true), shut(FAR, true), brows(-3.45, 0, 0.12, 0.22), LAUGH(), [dimple()]),
  faceShout: () =>
    face(
      eyes({ upper: [-0.22, -0.78, 0], look: [0.2, 0.05], pupil: 0.46 }),
      brows(-3.12, 0.32, -0.26, 0.02, 0.46),
      ROAR(),
    ),
  /** One eye shut over the sights. */
  faceAim: () =>
    face(
      [...wince(NEAR, 0.34)],
      eyeball(FAR, {
        color: 'iris',
        upper: [-0.2, -0.62, 0],
        lower: [0.72, 0.8, -0.05],
        look: [0.1, 0.04],
        pupil: 0.46,
      }),
      brows(-3.06, 0.3, -0.12, 0.02, 0.46),
      SET(),
    ),
  faceGrit: () =>
    face(
      eyes({ upper: [-0.08, -0.66, 0], lower: [0.7, 0.76, -0.05], look: [0.18, 0.04], pupil: 0.46 }),
      brows(-3.06, 0.36, -0.2, 0.02, 0.48),
      SET(),
    ),
  faceHurt: () => face(wince(NEAR), wince(FAR, 0.32), brows(-3.2, -0.22, 0.18, 0.04, 0.42), OUCH()),
  faceScared: () =>
    face(
      eyes({ iris: 0.44, pupil: 0.5, look: [0.05, 0.0], shine: 0.7 }),
      brows(-3.5, -0.28, 0.12, 0.08, 0.38),
      OH(),
    ),
  faceDizzy: () => face(spiral(NEAR), spiral(FAR), brows(-3.3, -0.16, 0.14, 0.04), OUCH()),
  faceUp: () =>
    face(
      eyes({ look: [0.14, -0.38], upper: [-0.9, -0.92, -0.12] }),
      brows(-3.44, -0.04, 0.02, 0.22),
      GRIN(),
      [dimple()],
    ),
};

// ---------------------------------------------------------------------------------------------------------
// The bucket hat, in head space.

const CROWN = blob([
  [-2.05, -3.5],
  [-1.98, -4.5],
  [-1.6, -5.25],
  [-0.7, -5.62],
  [0.4, -5.7],
  [1.45, -5.55],
  [2.15, -5.05],
  [2.42, -4.3],
  [2.45, -3.4],
  [0.2, -3.2],
]);
const BRIM = blob([
  [-3.05, -2.72],
  [-2.75, -3.28],
  [-1.95, -3.86],
  [-0.6, -4.12],
  [0.9, -4.16],
  [2.3, -3.98],
  [3.2, -3.5],
  [3.72, -2.98],
  [3.5, -2.76],
  [2.5, -3.12],
  [1.2, -3.3],
  [-0.2, -3.28],
  [-1.6, -3.0],
  [-2.65, -2.52],
]);
const BAND = blob([
  [-2.02, -3.95],
  [-0.9, -4.22],
  [0.4, -4.3],
  [1.6, -4.24],
  [2.45, -4.02],
  [2.42, -4.5],
  [1.5, -4.76],
  [0.3, -4.84],
  [-0.9, -4.78],
  [-1.98, -4.5],
]);

export const hat = (): PathShape[] => [
  // Its underside, showing past the head at both ends.
  fill(
    blob([
      [-2.95, -2.62],
      [-1.8, -2.62],
      [0.2, -2.98],
      [2.4, -2.88],
      [3.55, -2.76],
      [2.6, -3.7],
      [-1.9, -3.6],
    ]),
    'hatInk',
  ),
  ...shaded(CROWN, HAT, { ink: BOLD, shade: 0.95, light: 0.42, rim: 0.17 }),
  // Creases where the crown folds over.
  pen(
    [
      [1.15, -5.5],
      [1.5, -5.15],
      [1.62, -4.72],
    ],
    0.16,
    'hatLo',
    [0.2, 0.2],
  ),
  pen(
    [
      [-1.3, -5.32],
      [-1.42, -5.0],
      [-1.4, -4.72],
    ],
    0.14,
    'hatLo',
    [0.2, 0.2],
  ),
  ...shaded(BAND, mat('hatBand'), { ink: FINE, shade: 0.26, light: 0.1 }),
  ...shaded(BRIM, HAT, { ink: BOLD, shade: 0.34, light: 0.2, rim: 0 }),
  // Stitching round the brim.
  ...[-2.3, -1.45, -0.5, 0.5, 1.5, 2.4].map((x, i) => {
    const y = [-3.12, -3.52, -3.72, -3.76, -3.68, -3.46][i]!;
    const s = [-0.3, -0.2, -0.05, 0.02, 0.1, 0.24][i]!;
    return pen(
      [
        [x - 0.24, y - s * 0.6],
        [x, y],
        [x + 0.24, y + s * 0.6 * 1],
      ],
      0.1,
      'hatLo',
      [0.8, 0.8],
    );
  }),
];

// ---------------------------------------------------------------------------------------------------------
// The body, in torso space: the origin is the middle of his hips.

const TEE = blob([
  [-1.42, -2.5],
  [-0.7, -3.0],
  [0.3, -3.1],
  [1.25, -3.0],
  [1.9, -2.5],
  [2.12, -1.4],
  [2.16, -0.1],
  [1.3, 0.24],
  [0.2, 0.32],
  [-1.0, 0.22],
  [-1.72, -0.12],
  [-1.68, -1.4],
]);
const TRUNKS = blob([
  [-1.66, -0.5],
  [0.2, -0.62],
  [2.1, -0.5],
  [2.22, 0.5],
  [1.5, 1.05],
  [0.35, 0.9],
  [-0.7, 1.08],
  [-1.72, 0.6],
]);

export const torso = (): PathShape[] => [
  ...shaded(TRUNKS, SHORTS, { ink: BOLD, shade: 0.5, light: 0 }),
  ...shaded(TEE, SHIRT, { ink: BOLD, shade: 0.85, light: 0.24 }),
  // His head's shadow, then the collar.
  fill(
    blob([
      [-0.95, -2.86],
      [0.3, -3.08],
      [1.6, -2.76],
      [1.5, -2.2],
      [0.5, -1.94],
      [-0.6, -2.2],
    ]),
    'shirtLo',
  ),
  // Folds pulled round to the front.
  pen(
    [
      [-1.45, -1.3],
      [-0.7, -1.02],
      [0.1, -1.0],
    ],
    0.2,
    'shirtLo',
    [0.2, 0],
  ),
  pen(
    [
      [1.9, -1.0],
      [1.3, -0.62],
      [0.7, -0.5],
    ],
    0.2,
    'shirtInk',
    [0.1, 0],
  ),
  pen(
    [
      [-1.4, -0.35],
      [-0.5, -0.12],
      [0.5, -0.12],
    ],
    0.18,
    'shirtLo',
    [0.2, 0],
  ),
];

// ---------------------------------------------------------------------------------------------------------
// Limbs hang from their bone's origin down the +y axis. Each segment is two symbols, its ink and its fill, so that
// both segments' ink sits behind both fills and the joint shows no seam.

export interface Part {
  line: PathShape[];
  fill: PathShape[];
}

interface Tone {
  skin: string;
  skinLo: string;
  skinHi: string | null;
  shirt: string;
  shirtLo: string;
  shorts: string;
  shortsLo: string;
}
const NEAR_TONE: Tone = {
  skin: 'skin',
  skinLo: 'skinLo',
  skinHi: 'skinHi',
  shirt: 'shirt',
  shirtLo: 'shirtLo',
  shorts: 'shorts',
  shortsLo: 'shortsLo',
};
/** Far limbs sit in the body's shade. */
const FAR_TONE: Tone = {
  skin: 'skinFar',
  skinLo: 'skinFarLo',
  skinHi: null,
  shirt: 'shirtLo',
  shirtLo: 'shirtFar',
  shorts: 'shortsLo',
  shortsLo: 'shortsFar',
};

const line = (d: string, color: string, by: readonly [number, number] = [0.15, 0.26]) =>
  fill(inked(d, ...by), color);

function upperArm(t: Tone): Part {
  const skin = tube(0, 0.2, UPPER_ARM, 0.46, 0.42);
  const sleeve = blob([
    [-0.58, -0.36],
    [0, -0.64],
    [0.58, -0.36],
    [0.74, 0.25],
    [0.78, 0.86],
    [0, 1.02],
    [-0.78, 0.86],
    [-0.74, 0.25],
  ]);
  return {
    line: [line(skin, 'skinInk'), line(sleeve, 'shirtInk')],
    fill: [
      fill(skin, t.skin),
      shadow(skin, t.skinLo, 0.4),
      // The sleeve's shadow on the arm, then the sleeve and its hem.
      fill(oval(0, 0.98, 0.45, 0.3), t.skinLo),
      line(sleeve, 'shirtInk', [0.05, 0.12]),
      fill(sleeve, t.shirt),
      shadow(sleeve, t.shirtLo, 0.5),
      pen(
        [
          [-0.72, 0.62],
          [0, 0.78],
          [0.72, 0.62],
        ],
        0.13,
        t.shirtLo,
        [0.7, 0.7],
      ),
    ],
  };
}

/** The hand's middle on the forearm. */
const H = FORE_ARM;
/** A fist round a grip: the back of the hand, three fingers folded over and the thumb across them. */
function fist(t: Tone): PathShape[] {
  const palm = blob([
    [-0.56, H - 0.5],
    [0.1, H - 0.66],
    [0.6, H - 0.42],
    [0.74, H + 0.1],
    [0.56, H + 0.54],
    [0, H + 0.7],
    [-0.5, H + 0.54],
    [-0.72, H + 0.02],
  ]);
  return [
    line(palm, 'skinInk', [0.1, 0.16]),
    fill(palm, t.skin),
    shadow(palm, t.skinLo, 0.42),
    // The gaps between the fingers.
    pen(
      [
        [-0.3, H + 0.62],
        [-0.26, H + 0.34],
        [-0.32, H + 0.1],
      ],
      0.15,
      'skinInk',
      [0.6, 0],
    ),
    pen(
      [
        [0.08, H + 0.68],
        [0.1, H + 0.36],
        [0.04, H + 0.12],
      ],
      0.15,
      'skinInk',
      [0.6, 0],
    ),
    pen(
      [
        [0.42, H + 0.58],
        [0.4, H + 0.3],
        [0.34, H + 0.1],
      ],
      0.14,
      'skinInk',
      [0.6, 0],
    ),
    // The thumb.
    ...shaded(
      oval(0.42, H - 0.24, 0.46, 0.25, 28),
      { line: 'skinInk', base: t.skin, shade: t.skinLo, light: t.skin, rim: t.skin },
      { ink: FINE, shade: 0.14, light: 0 },
    ),
    ...(t.skinHi ? [fill(oval(-0.36, H - 0.16, 0.16, 0.12, -40), t.skinHi)] : []),
  ];
}
/** An open hand: three fingers spread and the thumb out. */
const FINGERS: readonly [number, number, number, number, number][] = [
  // x, y of the tip, the radius at the tip, and x, y of the knuckle.
  [-0.55, H + 0.98, 0.25, -0.3, H + 0.2],
  [0.06, H + 1.18, 0.26, 0.02, H + 0.2],
  [0.64, H + 0.92, 0.24, 0.32, H + 0.15],
  [0.98, H + 0.06, 0.24, 0.3, H - 0.18],
];
const finger = ([x, y, r, kx, ky]: (typeof FINGERS)[number]): string => {
  const [dx, dy] = [x - kx, y - ky];
  const len = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / len, dx / len];
  const w = r * 0.96;
  return blob([
    [kx + nx * w, ky + ny * w],
    [x + nx * r, y + ny * r],
    [x + (nx + dx / len) * r * 0.72, y + (ny + dy / len) * r * 0.72],
    [x + (dx / len) * r, y + (dy / len) * r],
    [x + (-nx + dx / len) * r * 0.72, y + (-ny + dy / len) * r * 0.72],
    [x - nx * r, y - ny * r],
    [kx - nx * w, ky - ny * w],
  ]);
};
const PALM = blob([
  [-0.5, H - 0.5],
  [0, H - 0.62],
  [0.5, H - 0.45],
  [0.62, H],
  [0.5, H + 0.42],
  [0, H + 0.54],
  [-0.52, H + 0.42],
  [-0.64, H],
]);
const openHand = (t: Tone): PathShape[] => [
  ...FINGERS.map((f) => line(finger(f), 'skinInk', [0.1, 0.16])),
  line(PALM, 'skinInk', [0.1, 0.16]),
  ...FINGERS.flatMap((f) => [fill(finger(f), t.skin), shadow(finger(f), t.skinLo, 0.16)]),
  fill(PALM, t.skin),
  shadow(PALM, t.skinLo, 0.3),
];

function forearm(t: Tone, hand: PathShape[], outline: string[]): Part {
  const arm = tube(0, 0, FORE_ARM - 0.3, 0.42, 0.36);
  return {
    line: [line(arm, 'skinInk'), ...outline.map((d) => line(d, 'skinInk'))],
    fill: [fill(arm, t.skin), shadow(arm, t.skinLo, 0.36), ...hand],
  };
}
const FIST_OUTLINE = [oval(0, H + 0.02, 0.72, 0.68)];

/** The far hand's fingers coming round the pump handle towards us, drawn over the launcher. */
export const fingers = (): PathShape[] =>
  [-0.42, 0, 0.42].flatMap((x) => {
    const d = oval(x, -0.12, 0.25, 0.42);
    return [line(d, 'skinInk', [0.13, 0.18]), fill(d, 'skin'), shadow(d, 'skinLo', 0.16)];
  });

/** The leg of his shorts down to the knee, and the knee itself. */
function thigh(t: Tone): Part {
  const knee = tube(0, 0.6, THIGH, 0.6, 0.52);
  const leg = blob([
    [-0.78, -0.4],
    [0, -0.62],
    [0.78, -0.4],
    [0.98, 0.5],
    [1.04, 1.3],
    [0, 1.5],
    [-1.04, 1.3],
    [-0.96, 0.5],
  ]);
  return {
    line: [line(knee, 'skinInk'), line(leg, 'shortsInk')],
    fill: [
      fill(knee, t.skin),
      shadow(knee, t.skinLo, 0.4),
      fill(oval(0, 1.46, 0.56, 0.26), t.skinLo),
      line(leg, 'shortsInk', [0.05, 0.12]),
      fill(leg, t.shorts),
      shadow(leg, t.shortsLo, 0.62),
      pen(
        [
          [-1.0, 1.06],
          [0, 1.24],
          [1.0, 1.06],
        ],
        0.13,
        t.shortsLo,
        [0.8, 0.8],
      ),
    ],
  };
}

function shin(t: Tone): Part {
  const calf = blob([
    [-0.5, -0.1],
    [0, -0.5],
    [0.5, -0.1],
    [0.46, 0.6],
    [0.4, 1.4],
    [0, 1.6],
    [-0.42, 1.4],
    [-0.62, 0.62],
  ]);
  const sock = blob([
    [-0.5, SHIN - 0.78],
    [0, SHIN - 0.7],
    [0.5, SHIN - 0.78],
    [0.52, SHIN - 0.1],
    [0, SHIN + 0.1],
    [-0.52, SHIN - 0.1],
  ]);
  return {
    line: [line(calf, 'skinInk'), line(sock, 'shoeInk')],
    fill: [
      fill(calf, t.skin),
      shadow(calf, t.skinLo, 0.4),
      line(sock, 'shoeInk', [0.05, 0.1]),
      fill(sock, t.skinHi ? 'shoe' : 'shoeLo'),
      shadow(sock, t.skinHi ? 'shoeLo' : 'shoeFar', 0.32),
      pen(
        [
          [-0.46, SHIN - 0.5],
          [0, SHIN - 0.42],
          [0.46, SHIN - 0.5],
        ],
        0.15,
        'accent',
        [0.9, 0.9],
      ),
    ],
  };
}

export const limbs: Record<string, () => Part> = {
  upperArm: () => upperArm(NEAR_TONE),
  upperArmFar: () => upperArm(FAR_TONE),
  fist: () => forearm(NEAR_TONE, fist(NEAR_TONE), FIST_OUTLINE),
  fistFar: () => forearm(FAR_TONE, fist(FAR_TONE), FIST_OUTLINE),
  mitten: () => forearm(NEAR_TONE, openHand(NEAR_TONE), [PALM, ...FINGERS.map(finger)]),
  mittenFar: () => forearm(FAR_TONE, openHand(FAR_TONE), [PALM, ...FINGERS.map(finger)]),
  thigh: () => thigh(NEAR_TONE),
  thighFar: () => thigh(FAR_TONE),
  shin: () => shin(NEAR_TONE),
  shinFar: () => shin(FAR_TONE),
};

// ---------------------------------------------------------------------------------------------------------
// Sneakers, in foot space: the ankle at the origin, the toe along +x.

const UPPER = blob([
  [-0.62, -0.42],
  [0.1, -0.5],
  [0.62, -0.32],
  [1.0, -0.12],
  [1.55, -0.06],
  [1.92, 0.22],
  [1.9, 0.5],
  [0.6, 0.56],
  [-0.7, 0.54],
  [-0.86, 0.2],
  [-0.76, -0.12],
]);
const SOLE_SHAPE = blob([
  [-0.92, 0.2],
  [-0.2, 0.26],
  [1.0, 0.24],
  [1.98, 0.14],
  [2.1, 0.34],
  [1.96, 0.58],
  [1.0, 0.62],
  [-0.2, 0.62],
  [-0.86, 0.58],
  [-1.0, 0.4],
]);
function shoe(far: boolean): PathShape[] {
  const base = far ? 'shoeLo' : 'shoe';
  const toe = blob([
    [1.12, -0.12],
    [1.55, -0.06],
    [1.92, 0.22],
    [1.9, 0.4],
    [1.2, 0.34],
    [1.0, 0.1],
  ]);
  return [
    line(UPPER, 'shoeInk', [0.22, 0.3]),
    line(SOLE_SHAPE, 'shoeInk', [0.2, 0.24]),
    fill(UPPER, base),
    shadow(UPPER, far ? 'shoeFar' : 'shoeLo', 0.34),
    fill(toe, far ? 'accentLo' : 'accent'),
    shadow(toe, 'accentLo', 0.18),
    // The tongue and laces.
    pen(
      [
        [0.28, -0.42],
        [0.46, -0.2],
        [0.44, 0.04],
      ],
      0.14,
      'accent',
      [0.8, 0.8],
    ),
    pen(
      [
        [0.62, -0.28],
        [0.76, -0.08],
        [0.72, 0.14],
      ],
      0.14,
      'accent',
      [0.8, 0.8],
    ),
    fill(SOLE_SHAPE, far ? 'soleLo' : 'sole'),
    shadow(SOLE_SHAPE, 'soleLo', 0.18, 90),
  ];
}
export const shoes = { shoe: () => shoe(false), shoeFar: () => shoe(true) };
