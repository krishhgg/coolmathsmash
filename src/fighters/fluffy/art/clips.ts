import type { AnimClip, Key } from '../../../render/rig/types';
import {
  BLINK,
  DELIGHT,
  DUST,
  EFFORT,
  FALL_FUR,
  FEET,
  FLAT_FUR,
  FOCUS,
  HALF,
  LOOK_BACK,
  PUFF,
  RISE_FUR,
  ROLL_FUR,
  RUN_FUR,
  TUCK,
  at,
  ball,
  key,
  type Ball,
  type Put,
} from './poses';

/**
 * Movement clips. He patters along on two short feet when he walks and tucks them in to roll when he runs. He is soft,
 * so every take-off, landing and stop squashes or stretches him, and he springs back past his own shape before he
 * settles.
 */

const STAND: Ball = {};

/** His feet planted side by side. */
const PLANTED: Pick<Ball, 'footB' | 'footF'> = { footB: [-1.9, 0], footF: [1.7, 0] };

/** Three short waddling strides over 48 frames, each foot on the floor for half of one. */
function walk(): AnimClip {
  /** A foot a quarter of a stride at a time: it lands ahead, slides under him, leaves behind him and swings through. */
  const steps: Put[] = [
    [2.9, 0, -14],
    [0.3, 0],
    [-2.3, 0, 18],
    [0.4, -1.5, 8],
  ];
  const keys: Key[] = [];
  for (let i = 0; i <= 12; i++) {
    const down = i % 2 === 0;
    const side = i % 4 < 2 ? 1 : -1;
    const [b, f] = [steps[(i + 2) % 4]!, steps[i % 4]!];
    keys.push(
      key(
        i * 4,
        ball({
          x: 0.15,
          y: down ? -0.75 : -1.45,
          sx: down ? 1.05 : 0.98,
          sy: down ? 0.95 : 1.03,
          tilt: down ? 3 : 3 + side * 4,
          face: { x: 0.35, y: down ? 0.16 : -0.06 },
          look: [0.3, 0.05],
          footB: [b[0] - 0.5, b[1], b[2]],
          footF: [f[0] + 0.3, f[1], f[2]],
        }),
        { ease: 'linear' },
      ),
    );
  }
  return { length: 48, loop: true, swaps: FEET, keys };
}

/** A bounding roll: he turns once while he covers two hops, squashing hard on each landing. */
function run(): AnimClip {
  const base: Ball = { face: { x: 0.65, y: 0.1 }, look: [0.5, 0.05] };
  const hop = (f: number, b: Ball, ease: Key['ease']) =>
    key(f, ball({ ...base, ...b, spin: 15 * f }), { ease });
  const keys = [0, 12].flatMap((f) => [
    hop(f, { y: -0.3, sx: 1.2, sy: 0.82, tilt: 5, face: { x: 0.6, y: 0.4 } }, 'out'),
    hop(f + 3, { y: -1.3, sx: 0.95, sy: 1.08, tilt: 9 }, 'out'),
    hop(f + 7, { y: -2.3, sx: 1, sy: 1, tilt: 10 }, 'in'),
    hop(f + 10, { y: -1.1, sx: 0.95, sy: 1.08, tilt: 9 }, 'in'),
  ]);
  keys.push(hop(24, { y: -0.3, sx: 1.2, sy: 0.82, tilt: 5, face: { x: 0.6, y: 0.4 } }, 'out'));
  return { length: 24, loop: true, swaps: { ...FOCUS, ...ROLL_FUR }, keys };
}

export const LOCOMOTION: Record<string, AnimClip> = {
  /** He breathes from the belly, glances back over his shoulder, and blinks. */
  idle: {
    length: 120,
    loop: true,
    keys: [
      key(0, ball({ ...STAND, hair: 0 })),
      key(28, ball({ sx: 1.045, sy: 0.955, face: { y: 0.1 }, look: [0.05, 0.05], hair: -5 })),
      key(40, ball({ sx: 1.03, sy: 0.97, face: { x: -0.12, y: 0.08 }, look: [-0.75, -0.2], hair: -3 })),
      key(60, ball({ sx: 0.99, sy: 1.015, face: { x: -0.15 }, look: [-0.8, -0.25], hair: 4 })),
      key(68, ball({ look: [0.1, 0], hair: 5 })),
      key(90, ball({ sx: 1.045, sy: 0.955, face: { y: 0.1 }, hair: -5 })),
      key(97, undefined, { swaps: HALF }),
      key(99, undefined, { swaps: BLINK }),
      key(103, undefined, { swaps: HALF }),
      key(105, undefined, { swaps: {} }),
      key(120, ball({ ...STAND, hair: 0 })),
    ],
  },
  walk: walk(),
  run: run(),
  /** Digs in with both feet and springs off into the roll. */
  dash: {
    length: 11,
    swaps: { ...EFFORT, ...RUN_FUR },
    keys: [
      key(
        0,
        ball({
          x: -0.7,
          sx: 1.2,
          sy: 0.8,
          tilt: -10,
          face: { x: 0.3, y: 0.3 },
          look: [0.5, 0],
          footB: [-2.9, 0],
          footF: [0.6, 0],
          fx3: at(-3.6, 0, 0.35),
        }),
        { ease: 'out', swaps: { ...EFFORT, ...RUN_FUR, ...FEET } },
      ),
      key(
        3,
        ball({
          x: 1.2,
          y: -1.0,
          sx: 1.24,
          sy: 0.84,
          tilt: 16,
          face: { x: 0.8 },
          look: [0.6, 0.05],
          footB: [-4.2, -0.5, 40],
          footF: [-2.4, -0.3, 34],
          fx3: at(-4.6, 0, 0.85),
        }),
        { ease: 'inOut', swaps: { ...EFFORT, ...RUN_FUR, ...FEET, fxBack: 'dustTrail' } },
      ),
      key(
        6,
        ball({
          x: 0.9,
          y: -0.9,
          sx: 1.12,
          sy: 0.9,
          tilt: 13,
          face: { x: 0.8 },
          look: [0.6, 0.05],
          footB: [-3, -1.2, 40],
          footF: [-1.6, -1.2, 34],
          fx3: at(-5.6, 0, 0.95),
        }),
        { swaps: { ...FOCUS, ...RUN_FUR, fxBack: 'dustTrail' } },
      ),
      key(9, undefined, { swaps: { ...FOCUS, ...RUN_FUR } }),
      key(
        11,
        ball({
          x: 0.2,
          y: -0.4,
          tilt: 7,
          sx: 1.12,
          sy: 0.88,
          face: { x: 0.6, y: 0.2 },
          look: [0.5, 0.05],
          fx3: at(-6, 0, 0.6),
        }),
      ),
    ],
  },
  /** Drops his feet and skids on his heels, leaning back, then rocks upright. */
  runBrake: {
    length: 14,
    swaps: { ...EFFORT, ...FEET },
    keys: [
      key(
        0,
        ball({
          x: 0.8,
          y: -0.7,
          sx: 1.18,
          sy: 0.88,
          tilt: -17,
          face: { x: 0.8 },
          look: [0.6, 0.1],
          footB: [1.6, -0.15, -24],
          footF: [4.4, -0.15, -26],
          fx3: at(4.4, 0, 0.55),
          hair: 20,
        }),
        { ease: 'out', swaps: { ...EFFORT, ...FEET, ...DUST } },
      ),
      key(
        6,
        ball({
          x: 0.3,
          y: -0.6,
          sx: 1.08,
          sy: 0.95,
          tilt: -13,
          face: { x: 0.6 },
          look: [0.6, 0],
          footB: [0.9, -0.1, -16],
          footF: [3.8, -0.1, -18],
          fx3: at(5.6, 0, 0.8),
          hair: 24,
        }),
      ),
      key(9, undefined, { swaps: { ...FOCUS, ...FEET } }),
      key(
        11,
        ball({
          y: -0.3,
          sx: 0.96,
          sy: 1.05,
          tilt: 5,
          face: { x: 0.2 },
          ...PLANTED,
          fx3: at(6.2, 0, 0.3),
          hair: -14,
        }),
      ),
      key(14, ball({ ...STAND, ...PLANTED }), { swaps: {} }),
    ],
  },
  /** His face slides round the ball to the new side and the fur follows. */
  turn: {
    length: 8,
    keys: [
      key(0, ball({ face: LOOK_BACK, look: [0.3, 0] }), { ease: 'in' }),
      key(3, ball({ sx: 1.12, sy: 0.9, x: -0.3, face: { x: -1.7, y: 0.25, sx: -0.6 }, hair: -14 }), {
        ease: 'step',
        swaps: BLINK,
      }),
      key(4, ball({ sx: 1.1, sy: 0.92, x: -0.2, face: { x: -0.4, y: 0.2, sx: 0.62 }, hair: -18 }), {
        ease: 'out',
        swaps: {},
      }),
      key(6, ball({ sx: 0.97, sy: 1.04, face: { x: 0.25 }, hair: 12 })),
      key(8, ball(STAND)),
    ],
  },
  /** Sinks into his own fur like a dropped cushion, eyes still up. */
  crouch: {
    length: 6,
    swaps: { ...HALF, ...FLAT_FUR },
    keys: [
      key(0, ball(STAND), { ease: 'out' }),
      key(3, ball({ sx: 1.38, sy: 0.6, face: { y: 0.7 }, look: [0.4, -0.2], hair: 18 }), { ease: 'inOut' }),
      key(6, ball({ sx: 1.3, sy: 0.68, face: { y: 0.6 }, look: [0.4, -0.15], hair: -10 })),
    ],
  },
  jumpSquat: {
    length: 3,
    swaps: FOCUS,
    keys: [
      key(0, ball(STAND), { ease: 'out' }),
      key(3, ball({ sx: 1.34, sy: 0.66, face: { y: 0.5 }, look: [0.15, -0.6], hair: 20 })),
    ],
  },
  /** Shot out of the squash, long and thin with his feet dangling, then round again at the top. */
  jump: {
    length: 30,
    swaps: { ...DELIGHT, ...RISE_FUR },
    keys: [
      key(
        0,
        ball({
          sx: 0.74,
          sy: 1.34,
          face: { y: -0.3 },
          look: [0.25, -0.7],
          hair: -22,
          footB: [-1.4, 0.6, 50],
          footF: [0.9, 0.9, 56],
        }),
        {
          ease: 'out',
          swaps: { ...DELIGHT, ...RISE_FUR, ...FEET },
        },
      ),
      key(
        9,
        ball({
          sx: 0.9,
          sy: 1.12,
          float: true,
          look: [0.3, -0.6],
          hair: -18,
          footB: [-1.7, 0.1, 34],
          footF: [1.0, 0.4, 38],
        }),
        { ease: 'inOut' },
      ),
      key(15, undefined, { swaps: { ...FEET } }),
      key(
        20,
        ball({
          sx: 1.1,
          sy: 0.92,
          float: true,
          tilt: -4,
          face: { x: 0.3, y: 0.28 },
          look: [0.45, 0.52],
          hair: 6,
          footB: [-2.2, -0.5, 10],
          footF: [1.8, -0.4, 6],
        }),
        {
          ease: 'out',
          swaps: { ...FALL_FUR, ...FEET },
        },
      ),
      key(
        30,
        ball({
          sx: 1.05,
          sy: 0.96,
          float: true,
          face: { x: 0.34, y: 0.32 },
          look: [0.45, 0.6],
          hair: 18,
          footB: [-2.1, 0.1, 16],
          footF: [1.7, 0.2, 14],
        }),
      ),
    ],
  },
  /** Kicks off nothing and tumbles once head over heels in a tight ball. */
  doubleJump: {
    length: 30,
    swaps: { ...DELIGHT, ...PUFF },
    keys: [
      key(0, ball({ sx: 1.28, sy: 0.76, float: true, puff: 1.04, look: [0.2, 0.6], hair: 16 }), {
        ease: 'out',
      }),
      key(3, ball({ sx: 0.8, sy: 1.26, float: true, tilt: 40, look: [0.25, -0.5] }), {
        ease: 'linear',
        swaps: { ...TUCK, ...ROLL_FUR },
      }),
      key(15, ball({ sx: 0.98, sy: 1.02, float: true, tilt: 340, look: [0.3, -0.3] }), { ease: 'out' }),
      key(16, undefined, { swaps: { ...DELIGHT, ...FALL_FUR } }),
      key(21, ball({ sx: 1.08, sy: 0.94, float: true, tilt: 368, look: [0.42, 0.46], hair: 14 }), {
        swaps: FALL_FUR,
      }),
      key(30, ball({ sx: 1.03, sy: 0.97, float: true, tilt: 360, look: [0.35, 0.3], hair: 16 })),
    ],
  },
  /** Fur and hair blown up, feet paddling for the floor. */
  fall: {
    length: 40,
    loop: true,
    swaps: { ...FALL_FUR, ...FEET },
    keys: [
      key(
        0,
        ball({
          sx: 0.95,
          sy: 1.06,
          float: true,
          tilt: -2,
          face: { y: 0.25 },
          look: [0.25, 0.6],
          hair: 20,
          footB: [-2.0, 0.5, 22],
          footF: [1.5, 0.2, 10],
        }),
      ),
      key(
        10,
        ball({
          sx: 0.97,
          sy: 1.04,
          float: true,
          face: { y: 0.28 },
          look: [0.28, 0.6],
          hair: 13,
          footB: [-1.8, 0.1, 8],
          footF: [1.8, 0.6, 26],
        }),
      ),
      key(
        20,
        ball({
          sx: 0.98,
          sy: 1.02,
          float: true,
          tilt: 2,
          face: { y: 0.3 },
          look: [0.25, 0.62],
          hair: 22,
          footB: [-2.0, 0.5, 22],
          footF: [1.5, 0.2, 10],
        }),
      ),
      key(
        30,
        ball({
          sx: 0.97,
          sy: 1.04,
          float: true,
          face: { y: 0.28 },
          look: [0.28, 0.6],
          hair: 14,
          footB: [-1.8, 0.1, 8],
          footF: [1.8, 0.6, 26],
        }),
      ),
    ],
  },
  land: {
    length: 4,
    swaps: { ...DUST, ...BLINK, ...FLAT_FUR },
    keys: [
      key(0, ball({ sx: 1.42, sy: 0.58, face: { y: 0.6 }, look: [0.2, 0.2], fx3: at(0, 0, 0.8), hair: 22 }), {
        ease: 'out',
      }),
      key(2, ball({ sx: 1.12, sy: 0.88, face: { y: 0.2 }, fx3: at(0, 0, 1.0), hair: -16 }), {
        swaps: { ...DUST },
      }),
      key(4, ball({ sx: 0.99, sy: 1.01, fx3: at(0, 0, 1.12), hair: -8 })),
    ],
  },
};
