import type { PathShape } from '../../../render/rig/types';
import { KEY_LIGHT, RIM_SIDE, SHADE_SIDE, band, inked } from '../../../render/rig/shade';
import { blob, crease, ellipse, tube, type Pts } from './shapes';

/**
 * The Runner's body, limbs, hands, feet and antennae. She is one plump, rubbery shape: her body is her head, a dome
 * that swells into soft cheeks and a heavy bottom, on two short sturdy legs with three-toed feet that grip the floor.
 * Everything is shaded in three steps from the upper left, with a cool rim on the lower right (docs/art-style.md).
 *
 * Limbs hang from their bone's origin down the +y axis; antennae stand up the -y axis. Colours are palette keys.
 */

/** Outline weight, towards the light and on the shaded side. */
const INK = [0.24, 0.44] as const;

/** Her round body, which is also her head (body space, centre at the origin). */
export const BODY_RX = 4.25;
export const BODY_RY = 3.75;

export const THIGH = 1.75;
/** Knee to the sole of the foot. */
export const SHIN = 2.3;
export const UPPER_ARM = 0.95;
/** Shoulder-side end of the forearm to the centre of the hand. */
export const FORE_ARM = 0.95;
/** How far the sole sits below the ankle (the foot bone's origin). */
export const ANKLE = 1.04;

export interface Part {
  line: PathShape[];
  fill: PathShape[];
}

/** Seen three-quarters on, facing right: the crown sits a little back and the cheek pushes out in front. */
const BODY_PTS: Pts = [
  [-0.15, -3.75],
  [1.55, -3.5],
  [3.0, -2.45],
  [3.85, -0.9],
  [4.25, 0.75],
  [3.75, 2.35],
  [2.2, 3.45],
  [0.05, 3.75],
  [-2.2, 3.45],
  [-3.8, 2.3],
  [-4.25, 0.65],
  [-3.75, -1.15],
  [-2.85, -2.6],
  [-1.6, -3.45],
];
export const BODY = blob(BODY_PTS);

/** The pale, cooler underside, coming up round her front. */
const BELLY = blob([
  [2.2, 1.0],
  [3.55, 1.15],
  [3.9, 1.8],
  [3.2, 2.75],
  [1.9, 3.4],
  [0.2, 3.62],
  [-1.4, 3.45],
  [-2.1, 2.95],
  [-1.85, 2.25],
  [-0.75, 1.62],
  [0.75, 1.2],
]);
const BELLY_FRONT = blob([
  [0, 0.85],
  [1.7, 1.1],
  [2.85, 2.0],
  [2.0, 3.3],
  [0, 3.62],
  [-2.0, 3.3],
  [-2.85, 2.0],
  [-1.7, 1.1],
]);

/** The body drawn towards the light: scaled about a point on its lit side, so it always fits inside the outline. */
const lit = (k: number) =>
  blob(BODY_PTS.map(([x, y]) => [-2.72 + (x + 2.72) * k, -2.5 + (y + 2.5) * k] as const));

/**
 * The body's shading, laid over its base colour and any belly. Each step is the whole body with a smaller, lit body cut
 * out of it, so the shadow's edge is as round as she is.
 */
const bodyShade = (): PathShape[] => [
  { d: BODY + lit(0.77), fill: 'skinMid' },
  { d: BODY + lit(0.865), fill: 'skinLo' },
  { d: BODY + lit(0.94), fill: 'skinDeep' },
  {
    d: band(BODY, { towards: RIM_SIDE - 6, width: 0.26, spread: 46, inset: 0.14, samples: 40 }),
    fill: 'rim',
  },
  { d: band(BODY, { towards: KEY_LIGHT, width: 0.6, spread: 50, inset: 0.4, samples: 40 }), fill: 'skinHi' },
];

/** `pts` pulled in wherever they leave the body, so light on her skin stops short of the outline. */
export function onSkin(pts: Pts, margin = 0.3): Pts {
  const edge = Array.from({ length: BODY_PTS.length * 6 }, (_, k) => {
    const i = Math.floor(k / 6);
    const [a, b] = [BODY_PTS[i]!, BODY_PTS[(i + 1) % BODY_PTS.length]!];
    const t = (k % 6) / 6;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
  });
  return pts.map(([x, y]) => {
    const a = Math.atan2(y, x);
    const near = edge.reduce((p, q) => {
      const off = (r: readonly [number, number]) => Math.abs(Math.sin((Math.atan2(r[1], r[0]) - a) / 2));
      return off(q) < off(p) ? q : p;
    });
    const most = Math.hypot(near[0], near[1]) - margin;
    const k = Math.min(1, most / (Math.hypot(x, y) || 1));
    return [x * k, y * k] as const;
  });
}

/** The wet-rubber shine on the crown. */
const shine = (): PathShape[] => [
  { d: ellipse(-1.75, -2.35, 0.82, 0.36, -36), fill: 'gloss' },
  { d: ellipse(-2.78, -1.3, 0.26, 0.17, -56), fill: 'gloss' },
];

const spots = (...at: [number, number, number, number, number][]): PathShape[] =>
  at.map(([x, y, rx, ry, rot]) => ({ d: ellipse(x, y, rx, ry, rot), fill: 'spot' }));

const ink: PathShape = { d: inked(BODY, ...INK, 40), fill: 'line' };

export const body: PathShape[] = [
  ink,
  { d: BODY, fill: 'skin' },
  { d: BELLY, fill: 'belly' },
  ...bodyShade(),
  ...spots(
    [-3.05, -0.2, 0.42, 0.58, 12],
    [-2.25, -0.75, 0.3, 0.36, 0],
    [-3.0, 1.05, 0.26, 0.34, 8],
    [-0.2, -3.02, 0.6, 0.26, 4],
    [0.82, -2.86, 0.27, 0.16, 16],
  ),
  ...shine(),
];

/** Facing the camera, for the turn, the taunt, the dizzy spell and the portraits. */
export const bodyFront: PathShape[] = [
  ink,
  { d: BODY, fill: 'skin' },
  { d: BELLY_FRONT, fill: 'belly' },
  ...bodyShade(),
  ...spots(
    [-3.2, 0.1, 0.36, 0.56, 10],
    [-2.72, -0.85, 0.24, 0.3, 0],
    [3.05, -0.55, 0.28, 0.46, -14],
    [0.1, -3.05, 0.55, 0.24, 0],
    [1.05, -2.8, 0.24, 0.15, 18],
  ),
  ...shine(),
];

/** Her back, freckled with her biggest spots. */
export const bodyBack: PathShape[] = [
  ink,
  { d: BODY, fill: 'skin' },
  ...bodyShade(),
  ...spots(
    [0.35, -1.65, 0.86, 0.62, -8],
    [-1.35, -0.7, 0.54, 0.44, 10],
    [1.75, -0.5, 0.48, 0.42, 0],
    [0.2, 0.35, 0.66, 0.54, 6],
    [-1.75, 0.85, 0.34, 0.3, 0],
    [1.45, 1.25, 0.32, 0.28, 0],
    [-0.4, 1.85, 0.26, 0.2, 0],
  ),
  ...shine(),
];

/** The palette keys a limb is drawn in: near limbs are lit, far ones sit in the body's shade. */
interface Skin {
  base: string;
  lo: string;
  hi: string;
}
const NEAR: Skin = { base: 'skin', lo: 'skinLo', hi: 'skinHi' };
const FAR: Skin = { base: 'skinFar', lo: 'skinFarLo', hi: 'skinFarHi' };

/** A limb segment: its outline (drawn behind both segments, so the joint has no seam) and its shaded fill. */
function limb(len: number, r0: number, r1: number, skin: Skin, tucked: number): Part {
  const d = tube(0, 0, len, r0, r1);
  return {
    line: [{ d: tube(0, 0, len, r0 + INK[0], r1 + INK[0]), fill: 'line' }].concat({
      d: tube(0.09, 0.05, len, r0 + 0.33, r1 + 0.33),
      fill: 'line',
    }),
    fill: [
      { d, fill: skin.base },
      { d: band(d, { towards: 12, width: r0 * 0.75, spread: 88, samples: 28 }), fill: skin.lo },
      // Where it goes in under the body.
      ...(tucked ? [{ d: tube(0, -0.1, tucked, r0 * 0.98, r0 * 0.7), fill: skin.lo }] : []),
      { d: band(d, { towards: 190, width: 0.22, spread: 60, inset: 0.16, samples: 28 }), fill: skin.hi },
    ],
  };
}

/** The foot from the side: a round heel, a high instep and three fat toes. The sole is flat on the floor. */
const FOOT_SHAPE = blob([
  [-0.62, -0.62],
  [0.42, -0.72],
  [1.0, -0.42],
  [1.5, -0.34],
  [2.0, -0.14],
  [2.3, 0.26],
  [2.12, 0.62],
  [1.5, 0.68],
  [0.4, 0.66],
  [-0.55, 0.68],
  [-1.02, 0.42],
  [-1.0, -0.12],
]);

function foot(skin: Skin): Part {
  return {
    line: [{ d: inked(FOOT_SHAPE, 0.3, 0.36, 32), fill: 'line' }],
    fill: [
      { d: FOOT_SHAPE, fill: skin.base },
      { d: band(FOOT_SHAPE, { towards: 84, width: 0.42, spread: 84, samples: 32 }), fill: skin.lo },
      { d: ellipse(0.86, -0.2, 0.42, 0.12, 14), fill: skin.hi },
      { d: ellipse(1.92, 0.08, 0.17, 0.12, 24), fill: skin.hi },
      crease(
        [
          [1.7, -0.22],
          [1.56, 0.08],
          [1.6, 0.44],
          [1.74, 0.62],
        ],
        0.2,
      ),
      crease(
        [
          [1.16, -0.14],
          [1.0, 0.14],
          [1.02, 0.46],
          [1.14, 0.62],
        ],
        0.18,
      ),
    ],
  };
}

/** A relaxed mitten, seen from the side: fingers together, the thumb forward. The wrist is at the top. */
const MITT = blob([
  [-0.5, -0.78],
  [0.45, -0.8],
  [0.86, -0.42],
  [1.34, -0.2],
  [1.5, 0.22],
  [1.2, 0.5],
  [0.86, 0.42],
  [0.78, 0.86],
  [0.3, 1.2],
  [-0.4, 1.14],
  [-0.86, 0.66],
  [-0.92, -0.1],
]);
/** Clenched: a round fist, knuckles down. */
const FIST = blob([
  [-0.5, -0.82],
  [0.45, -0.84],
  [1.0, -0.5],
  [1.18, 0.14],
  [0.98, 0.78],
  [0.36, 1.12],
  [-0.4, 1.1],
  [-0.96, 0.72],
  [-1.06, 0.0],
]);
/** Open, three fat fingers spread and the thumb out to the side: reaching, slapping, bracing, startled. */
const PALM = blob([
  [-0.46, -0.78],
  [0.44, -0.78],
  [0.84, -0.4],
  [1.42, -0.42],
  [1.72, -0.1],
  [1.5, 0.24],
  [0.98, 0.3],
  [1.08, 0.72],
  [1.12, 1.3],
  [0.8, 1.56],
  [0.46, 1.34],
  [0.3, 0.92],
  [0.18, 1.44],
  [-0.14, 1.72],
  [-0.46, 1.44],
  [-0.44, 0.9],
  [-0.78, 1.3],
  [-1.14, 1.32],
  [-1.24, 0.98],
  [-0.94, 0.36],
  [-0.86, -0.3],
]);

function hand(d: string, skin: Skin, details: PathShape[]): Part {
  return {
    line: [{ d: inked(d, INK[0], 0.36, 40), fill: 'line' }],
    fill: [
      { d, fill: skin.base },
      { d: band(d, { towards: SHADE_SIDE, width: 0.55, spread: 88, samples: 40 }), fill: skin.lo },
      { d: ellipse(-0.42, -0.02, 0.17, 0.4, 14), fill: skin.hi },
      ...details,
    ],
  };
}

const thumbCrease = crease(
  [
    [0.46, -0.24],
    [0.62, 0.1],
    [0.92, 0.36],
  ],
  0.17,
);
const knuckles = [
  crease(
    [
      [-0.42, 1.04],
      [-0.38, 0.72],
      [-0.44, 0.42],
    ],
    0.16,
  ),
  crease(
    [
      [0.16, 1.1],
      [0.18, 0.76],
      [0.1, 0.46],
    ],
    0.16,
  ),
  // The thumb, folded across the fingers.
  crease(
    [
      [-0.3, 0.3],
      [0.4, 0.42],
      [1.02, 0.1],
    ],
    0.2,
  ),
];

const hands = (skin: Skin) => ({
  mitt: hand(MITT, skin, [thumbCrease]),
  fist: hand(FIST, skin, knuckles),
  palm: hand(PALM, skin, []),
});
const [nearHands, farHands] = [hands(NEAR), hands(FAR)];

export const limbs: Record<string, Part> = {
  thigh: limb(THIGH, 1.02, 0.92, NEAR, 0.35),
  thighFar: limb(THIGH, 1.02, 0.92, FAR, 0.35),
  shin: limb(SHIN - ANKLE, 0.92, 0.7, NEAR, 0),
  shinFar: limb(SHIN - ANKLE, 0.92, 0.7, FAR, 0),
  foot: foot(NEAR),
  footFar: foot(FAR),
  upperArm: limb(UPPER_ARM, 0.64, 0.58, NEAR, 0),
  upperArmFar: limb(UPPER_ARM, 0.64, 0.58, FAR, 0),
  foreArm: limb(FORE_ARM - 0.3, 0.58, 0.54, NEAR, 0),
  foreArmFar: limb(FORE_ARM - 0.3, 0.58, 0.54, FAR, 0),
  hand: nearHands.mitt,
  handFar: farHands.mitt,
  fist: nearHands.fist,
  fistFar: farHands.fist,
  palm: nearHands.palm,
  palmFar: farHands.palm,
};

/** Where the antennae meet the body (body space) and how they splay. */
export const ANTENNA_BASES = { back: [-1.75, -3.2, -34], front: [1.3, -3.4, 29] } as const;
/** An antenna's two segments: from the crown to the bend, and from the bend to the middle of the tip. */
export const ANTENNA = { low: 1.55, high: 1.62 };
const BALL = 0.86;

/** The lower stalk: thick where it leaves the crown, in a collar of skin. */
export const antenna: PathShape[] = [
  { d: tube(0, -ANTENNA.low, 0.1, 0.36, 0.52), fill: 'line' },
  { d: tube(-0.05, -ANTENNA.low + 0.1, -0.35, 0.13, 0.2), fill: 'stalk' },
  { d: ellipse(0, -0.02, 0.82, 0.5), fill: 'line' },
  { d: ellipse(-0.05, -0.02, 0.52, 0.26), fill: 'skinLo' },
];

/** The upper stalk and its glowing tip. */
export const antennaTip: PathShape[] = [
  { d: tube(0, -ANTENNA.high, 0, 0.32, 0.36), fill: 'line' },
  { d: tube(-0.05, -ANTENNA.high + 0.8, 0.05, 0.11, 0.13), fill: 'stalk' },
  { d: inked(ellipse(0, -ANTENNA.high, BALL, BALL), 0.24, 0.4, 28), fill: 'line' },
  { d: ellipse(0, -ANTENNA.high, BALL, BALL), fill: 'tip' },
  {
    d: band(ellipse(0, -ANTENNA.high, BALL, BALL), { towards: 70, width: 0.55, spread: 100, samples: 28 }),
    fill: 'tipLo',
  },
  { d: ellipse(-0.1, -ANTENNA.high - 0.1, 0.42, 0.42), fill: 'tipHi' },
  { d: ellipse(-0.32, -ANTENNA.high - 0.36, 0.2, 0.15, -30), fill: 'white' },
];

/** The light round a lit tip, drawn on a bone that grows with it. */
export const tipGlow: PathShape[] = [
  {
    d: ellipse(0, 0, 2.3, 2.3),
    fill: {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: 2.3,
      stops: [
        { offset: 0, color: 'glow', alpha: 0.75 },
        { offset: 0.4, color: 'glow', alpha: 0.38 },
        { offset: 1, color: 'glow', alpha: 0 },
      ],
    },
  },
];
