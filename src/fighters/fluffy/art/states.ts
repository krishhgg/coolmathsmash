import type { Pose } from '../../../render/rig/author';
import { retimeClip } from '../../../render/rig/timing';
import type { AnimClip } from '../../../render/rig/types';
import {
  AWAY,
  BLINK,
  BRISTLE,
  CALM,
  CLAMP,
  DELIGHT,
  DIZZY,
  DUST,
  EFFORT,
  FALL_FUR,
  FEET,
  FIERCE,
  FLAT_FUR,
  FOCUS,
  GRAB,
  HALF,
  HAPPY,
  HURT,
  LOOK_BACK,
  PALMS,
  PUFF,
  RISE_FUR,
  ROLL_FUR,
  RUN_FUR,
  SAD,
  SHOCK,
  TUCK,
  WHIP,
  YELL,
  at,
  ball,
  centreOf,
  key,
  smooth,
  type Ball,
  type Pt,
} from './poses';
import { ARMS_BEHIND } from './rig';

/**
 * Defence, ledge, hurt and grab-victim clips, plus the taunt. Lengths follow the engine's actions
 * (`src/sim/constants.ts`): dodges end on their FAF, ledge getups follow the engine's lift from the hang.
 */

const STAND: Ball = {};
const FLAT: Ball = { sx: 1.42, sy: 0.56, face: { y: 0.75 }, hair: -20 };
/** Braced behind both paws, peeking over them. */
const BRACE: Ball = {
  x: -0.35,
  sx: 1.15,
  sy: 0.84,
  tilt: -4,
  face: { y: 0.1 },
  look: [0.6, 0.1],
  pawB: [5.1, -3.9, -40, 0.95],
  pawF: [3.0, -3.1, -18, 0.95],
  footB: [-2.6, 0],
  footF: [1.6, 0],
};
/** Both arms thrown up from behind him, so neither crosses his eyes. */
const FLAIL = { pawB: 'pawOpen', pawF: 'pawOpen' };
const WORRIED = { ...EFFORT, sweat: 'sweat', ...PALMS, ...FEET };

/**
 * Where the ledge's top corner is while hanging (rig space). The engine hangs a fighter half its width plus 0.5
 * out from the corner and 0.85 of its height below it: Fluffy is 10 wide and 11 tall.
 */
export const LEDGE_GRIP: [number, number] = [5.5, -9.35];
const [GX, GY] = LEDGE_GRIP;

/**
 * The corner's rig position `frame` frames into a ledge getup that ends `distance` past the corner on frame
 * `moveEnd`: the engine slides the origin across with a smoothstep and lifts it 1.6 times faster.
 */
function corner(frame: number, moveEnd: number, distance: number): Pt {
  const u = Math.min(1, frame / moveEnd);
  const t = u * u * (3 - 2 * u);
  return [GX - (GX + distance) * t, GY * (1 - Math.min(1, 1.6 * t))];
}

/** The claw hooked over the corner: the cord from the ball's edge to just over the lip. */
const onCorner = (b: Ball, [x, y]: Pt): Ball => ({
  ...b,
  grab: {
    from: [(b.x ?? 0) + 3.6 * (b.sx ?? 1), centreOf(b)[1] - 1.4 * (b.sy ?? 1)],
    to: [x + 0.2, y - 0.45],
    near: -90,
  },
});

/** Hanging under the corner from his claw by one paw, eyes on the lip, feet dangling. `sway` swings him a little. */
const hang = (sway = 0, extra: Ball = {}): Pose =>
  ball(
    onCorner(
      {
        x: 0.45 + sway,
        y: 4.2 - Math.abs(sway) * 0.24,
        tilt: sway * 9 - 4,
        sx: 0.9,
        sy: 1.09,
        face: { x: 0.16, y: -0.24 },
        look: [0.5, -0.7],
        footB: [-1.3 + sway * 1.9, 4.6, 40 + sway * 26],
        footF: [1.2 + sway * 1.7, 4.8, 34 + sway * 22],
        hair: -8 - sway * 16,
        ...extra,
      },
      [GX, GY],
    ),
  );

/** A pull-up `frame` frames into a getup: the cord reeling him in as the engine lifts him over the corner. */
const pull = (frame: number, moveEnd: number, distance: number, b: Ball): Pose =>
  ball(onCorner(b, corner(frame, moveEnd, distance)));

/** The claw still on the lip after his paw has gone back into his fur, so the sleeve never swings out behind him. */
const LET_GO = { ...CLAMP, pawB: null };
const CLIMB = { end: 30, distance: 7 };
const ROLL = { end: 40, distance: 25 };
const ATTACK = { end: 20, distance: 7 };

export const STATES: Record<string, AnimClip> = {
  /** Paws up, feet dug in, squeezed down behind the shield. */
  shield: {
    length: 6,
    swaps: { ...WORRIED, ...FLAT_FUR },
    keys: [
      key(0, ball({ ...BRACE, x: 0, sx: 1, sy: 1, tilt: 0, pawB: [3, -4, -30], pawF: [1, -2.4, -20] }), {
        ease: 'out',
        swaps: { ...WORRIED, sweat: null },
      }),
      key(3, ball({ ...BRACE, sx: 1.28, sy: 0.74, tilt: -8, hair: -18 }), { ease: 'out', swaps: WORRIED }),
      key(6, ball({ ...BRACE, hair: 5 })),
    ],
  },
  shieldDrop: {
    length: 11,
    swaps: { ...WORRIED, ...FLAT_FUR },
    keys: [
      key(0, ball(BRACE), { ease: 'out' }),
      key(
        4,
        ball({
          sx: 0.92,
          sy: 1.1,
          tilt: 5,
          face: { y: -0.15 },
          look: [0.32, -0.24],
          pawB: [2.4, -4.2, -20],
          pawF: [0.8, -2.2, -10],
          footB: [-2, 0],
          footF: [1.6, 0],
        }),
        {
          swaps: { ...HALF, ...FEET, mouth: 'mouthO', sweat: null, fur: 'fur', coat: 'coat' },
        },
      ),
      key(6, undefined, {
        swaps: { ...HALF, ...AWAY, mouth: 'mouthO', sweat: null, fur: 'fur', coat: 'coat' },
      }),
      key(8, ball({ sx: 1.05, sy: 0.95 }), {
        swaps: { fur: 'fur', coat: 'coat', sweat: null, ...AWAY, ...CALM },
      }),
      key(11, ball(STAND)),
    ],
  },
  /** Burst out of the shield, every hair on end, and coming down with stars in his eyes. */
  shieldBreak: {
    length: 40,
    swaps: { ...SHOCK, ...BRISTLE },
    keys: [
      key(0, ball({ sx: 1.35, sy: 0.7, puff: 1.1, fx3: at(0, -5, 0.8) }), {
        ease: 'out',
        swaps: { ...SHOCK, ...BRISTLE, fx: 'bits0' },
        z: ARMS_BEHIND,
      }),
      key(
        6,
        ball({
          sx: 0.78,
          sy: 1.3,
          float: true,
          puff: 1.12,
          look: [0, -0.7],
          pawB: [-4.8, -9.6, 226],
          pawF: [5.2, -9.2, -46],
          fx3: at(0, -5, 1.25),
        }),
        {
          ease: 'inOut',
          swaps: { ...SHOCK, ...FLAIL, ...BRISTLE, fx: 'bits1' },
        },
      ),
      key(11, undefined, { swaps: { ...SHOCK, ...FLAIL, ...FALL_FUR } }),
      key(
        20,
        ball({
          float: true,
          tilt: 9,
          look: [-0.3, -0.4],
          pawB: [-5.4, -7.6, 200],
          pawF: [5.6, -7.2, -22],
          fx3: at(0, -5, 1.6),
        }),
      ),
      key(
        28,
        ball({
          float: true,
          tilt: 2,
          look: [-0.1, 0.2],
          pawB: [-4.4, -4.4, 170],
          pawF: [4.4, -4.2, 10],
          fx3: at(0, -10.6, 0.8),
        }),
        {
          swaps: { ...DIZZY, fx: 'daze' },
        },
      ),
      key(40, ball({ float: true, tilt: -4, look: [0, 0.3], fx3: at(0, -10.6, 1) })),
    ],
  },
  /** Swaying in a slow circle, stars going round his head. */
  dizzy: {
    length: 60,
    loop: true,
    swaps: { ...DIZZY, ...FEET, fx: 'daze' },
    keys: [
      key(
        0,
        ball({
          x: -0.5,
          y: -0.4,
          tilt: -11,
          sx: 1.06,
          sy: 0.94,
          face: { x: -0.25, y: 0.2 },
          footB: [-2.2, 0],
          footF: [1.7, 0],
          fx3: at(-1.9, -10.4, 1, -8),
          hair: 14,
        }),
      ),
      key(
        15,
        ball({
          y: -0.3,
          sx: 1.12,
          sy: 0.88,
          face: { y: 0.4 },
          footB: [-2.2, 0],
          footF: [1.7, 0],
          fx3: at(0, -10, 1),
          hair: 4,
        }),
      ),
      key(
        30,
        ball({
          x: 0.5,
          y: -0.4,
          tilt: 11,
          sx: 1.06,
          sy: 0.94,
          face: { x: 0.25, y: 0.2 },
          footB: [-2.2, 0],
          footF: [1.7, 0],
          fx3: at(1.9, -10.4, 1, 8),
          hair: -14,
        }),
      ),
      key(
        45,
        ball({
          y: -0.3,
          sx: 1.02,
          sy: 0.98,
          footB: [-2.2, 0],
          footF: [1.7, 0],
          fx3: at(0, -10.6, 1),
          hair: -4,
        }),
      ),
    ],
  },
  /** Flops into a puddle of fur and lets it pass over him. */
  spotDodge: {
    length: 25,
    keys: [
      key(0, ball(STAND), { ease: 'out', swaps: BLINK }),
      key(3, ball({ sx: 1.55, sy: 0.46, face: { y: 1.1 }, hair: 22 }), {
        ease: 'inOut',
        swaps: { ...TUCK, ...FLAT_FUR },
      }),
      key(9, ball({ sx: 1.46, sy: 0.51, face: { y: 1.0 }, hair: -16 }), { swaps: { ...BLINK, ...FLAT_FUR } }),
      key(15, ball({ sx: 1.52, sy: 0.48, face: { y: 1.0 }, hair: -12 }), { ease: 'out' }),
      key(19, ball({ sx: 0.86, sy: 1.16, look: [0.2, -0.2] }), { ease: 'inOut', swaps: DELIGHT }),
      key(22, ball({ sx: 1.06, sy: 0.94 }), { swaps: {} }),
      key(25, ball(STAND)),
    ],
  },
  rollForward: {
    length: 29,
    keys: [
      key(0, ball({ sx: 1.2, sy: 0.82 }), { ease: 'in', swaps: { ...TUCK, ...ROLL_FUR } }),
      key(4, ball({ y: -0.5, sx: 1.06, sy: 0.96, tilt: 45 }), { ease: 'linear' }),
      key(18, ball({ y: -0.5, tilt: 335 }), { ease: 'out' }),
      key(21, ball({ x: 0.3, sx: 1.22, sy: 0.8, tilt: 364, face: { y: 0.3 }, hair: 22 }), {
        ease: 'inOut',
        swaps: { ...HALF, mouth: 'mouthSet' },
      }),
      key(25, ball({ sx: 0.95, sy: 1.06, tilt: 358 }), { swaps: {} }),
      key(29, ball({ tilt: 360 })),
    ],
  },
  rollBack: {
    length: 34,
    keys: [
      key(0, ball({ sx: 1.2, sy: 0.82, face: LOOK_BACK }), { ease: 'in', swaps: { ...TUCK, ...ROLL_FUR } }),
      key(4, ball({ y: -0.5, sx: 1.06, sy: 0.96, tilt: -45, face: LOOK_BACK }), { ease: 'linear' }),
      key(18, ball({ y: -0.5, tilt: -335, face: LOOK_BACK }), { ease: 'out' }),
      key(22, ball({ x: -0.3, sx: 1.22, sy: 0.8, tilt: -364, face: { y: 0.3 }, hair: -22 }), {
        ease: 'inOut',
        swaps: { ...HALF, mouth: 'mouthSet' },
      }),
      key(28, ball({ sx: 0.95, sy: 1.06, tilt: -358 }), { swaps: {} }),
      key(34, ball({ tilt: -360 })),
    ],
  },
  /** Tucks into a tight spinning ball, then pops open. */
  airDodge: {
    length: 48,
    keys: [
      key(0, ball({ float: true, sx: 1.1, sy: 0.9 }), { ease: 'out', swaps: { ...BLINK, ...PUFF } }),
      key(3, ball({ float: true, sx: 0.82, sy: 0.82, spin: 50 }), {
        ease: 'linear',
        swaps: { ...TUCK, ...ROLL_FUR },
      }),
      key(28, ball({ float: true, sx: 0.86, sy: 0.86, spin: 660 }), { ease: 'out' }),
      key(33, ball({ float: true, sx: 1.12, sy: 1.08, spin: 720, look: [0.2, 0.2], hair: -16 }), {
        swaps: { ...DELIGHT, ...PUFF },
      }),
      key(39, ball({ float: true, sx: 0.97, sy: 1.02, spin: 720, look: [0.3, 0.4], hair: 14 }), {
        swaps: { ...CALM, ...FALL_FUR },
      }),
      key(48, ball({ float: true, spin: 720, look: [0.3, 0.4], hair: 12 })),
    ],
  },
  /** The claw bites the lip and he bungees under it. */
  ledgeCatch: {
    length: 19,
    swaps: { ...SHOCK, ...CLAMP, ...FEET },
    keys: [
      key(0, hang(-0.65, { y: 5.5, sx: 0.8, sy: 1.26, tilt: -14, hair: 24 }), { ease: 'out' }),
      key(6, undefined, { swaps: { ...EFFORT, ...CLAMP, ...FEET } }),
      key(9, hang(0.25, { y: 3.4, sx: 1.06, sy: 0.93, hair: -20 }), { ease: 'inOut' }),
      key(14, hang(0.1, { y: 4.5, sx: 0.87, sy: 1.12, hair: 10 })),
      key(19, hang(0)),
    ],
  },
  ledgeHang: {
    length: 60,
    loop: true,
    swaps: { ...EFFORT, ...CLAMP, ...FEET, sweat: 'sweat' },
    keys: [
      key(0, hang(0)),
      key(15, hang(-0.85, { look: [0.6, -0.52] })),
      key(30, hang(-0.28, { look: [0.24, -0.66] })),
      key(43, undefined, { swaps: { ...CLAMP, ...FEET, ...BLINK, mouth: 'mouthSet' } }),
      key(45, hang(0.23)),
      key(48, undefined, { swaps: { ...EFFORT, ...CLAMP, ...FEET, sweat: 'sweat' } }),
    ],
  },
  /** Hauls himself up the cord hand over hand, flops over the lip and shakes himself upright. */
  ledgeClimb: {
    length: 33,
    swaps: { ...EFFORT, ...CLAMP, ...FEET },
    keys: smooth([
      key(0, hang(0), { ease: 'in' }),
      key(
        6,
        pull(6, CLIMB.end, CLIMB.distance, {
          x: 0.1,
          y: 2.6,
          sx: 0.84,
          sy: 1.2,
          tilt: 14,
          look: [0.4, -0.6],
          footB: [-2.2, 3.6, 60],
          footF: [0.4, 3.9, 50],
        }),
        {
          ease: 'linear',
          swaps: { ...EFFORT, ...LET_GO, ...FEET },
        },
      ),
      key(8, undefined, { swaps: { ...EFFORT, ...AWAY, ...FEET } }),
      key(
        12,
        pull(12, CLIMB.end, CLIMB.distance, {
          x: -0.15,
          y: 0.25,
          sx: 0.88,
          sy: 1.14,
          tilt: 10,
          look: [0.3, -0.3],
          footB: [-2.4, 0.6, 46],
          footF: [0.2, 0.9, 40],
        }),
        {
          ease: 'out',
        },
      ),
      key(
        16,
        pull(16, CLIMB.end, CLIMB.distance, {
          x: -0.4,
          y: -1.55,
          sx: 0.92,
          sy: 1.11,
          tilt: 12,
          look: [-0.1, 0.1],
          footB: [-2.4, -1.2, 40],
          footF: [0.4, -1.0, 30],
        }),
        {
          ease: 'linear',
        },
      ),
      key(
        19,
        ball({
          y: -1.9,
          sx: 0.94,
          sy: 1.08,
          tilt: 15,
          look: [0.3, 0.3],
          footB: [-2.4, -1.6, 24],
          footF: [1.4, -1.3, 14],
        }),
        {
          ease: 'in',
          swaps: { ...HAPPY, ...FEET, grabLine: null, tip: null, pawB: null },
        },
      ),
      key(26, ball({ sx: 1.3, sy: 0.74, face: { y: 0.4 }, fx3: at(0, 0, 0.85), hair: 22 }), {
        ease: 'out',
        swaps: { ...HAPPY, ...DUST, ...AWAY },
      }),
      key(30, ball({ sx: 0.96, sy: 1.05, fx3: at(0, 0, 1.0), hair: -14 }), {
        swaps: { ...AWAY, ...CALM },
      }),
      key(33, ball(STAND)),
    ]),
  },
  ledgeRoll: {
    length: 45,
    swaps: { ...EFFORT, ...CLAMP },
    keys: [
      key(0, hang(0), { ease: 'in' }),
      key(3, undefined, { swaps: { ...EFFORT, ...LET_GO } }),
      key(8, pull(8, ROLL.end, ROLL.distance, { x: 0.3, sx: 0.84, sy: 1.2, tilt: 16, look: [0.4, -0.5] }), {
        ease: 'linear',
      }),
      key(14, ball({ y: -0.6, tilt: 60 }), { ease: 'linear', swaps: { ...TUCK, ...ROLL_FUR, ...AWAY } }),
      key(34, ball({ y: -0.5, tilt: 340 }), { ease: 'out' }),
      key(38, ball({ sx: 1.22, sy: 0.8, tilt: 364, face: { y: 0.3 }, hair: 22 }), {
        ease: 'inOut',
        swaps: { ...HALF, ...AWAY, mouth: 'mouthSmile' },
      }),
      key(42, ball({ sx: 0.96, sy: 1.05, tilt: 359, hair: -10 })),
      key(45, ball({ tilt: 360 }), { swaps: { ...CALM, ...AWAY } }),
    ],
  },
  ledgeAttack: {
    length: 55,
    active: [[24, 26]],
    swaps: { ...EFFORT, ...CLAMP },
    keys: [
      key(0, hang(0), { ease: 'in' }),
      key(3, undefined, { swaps: { ...EFFORT, ...LET_GO } }),
      key(
        8,
        pull(8, ATTACK.end, ATTACK.distance, { x: 0.3, sx: 0.84, sy: 1.2, tilt: 14, look: [0.4, -0.4] }),
        {
          ease: 'linear',
          swaps: { ...EFFORT, ...LET_GO },
        },
      ),
      key(
        18,
        ball({
          grab: { from: [-1, -5], to: [-6, -9], near: -150 },
          x: -0.8,
          sx: 0.86,
          sy: 1.14,
          tilt: -13,
          look: [0.5, 0],
        }),
        {
          ease: 'in',
          swaps: { ...FIERCE, ...GRAB },
        },
      ),
      key(
        24,
        ball({
          grab: { from: [2, -5], to: [16, -5] },
          x: 1.6,
          y: -0.3,
          sx: 1.2,
          sy: 0.85,
          tilt: 11,
          face: { x: 0.6 },
          look: [0.5, 0],
          fx3: at(16, -5, 0.8),
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RUN_FUR, fxBack: 'skimSmear' },
        },
      ),
      key(
        27,
        ball({
          grab: { from: [2, -5], to: [16, -5] },
          x: 1.5,
          y: -0.3,
          sx: 1.14,
          sy: 0.9,
          tilt: 10,
          face: { x: 0.6 },
          look: [0.5, 0],
          fx3: at(16, -5, 0.7),
        }),
        {
          ease: 'in',
          swaps: { ...FOCUS, ...WHIP },
        },
      ),
      key(38, ball({ grab: { from: [0, -4.7], to: [3.4, -4.7] }, sx: 0.96, sy: 1.04 }), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(41, undefined, { swaps: { ...HALF, ...AWAY, mouth: 'mouthSmile' } }),
      key(48, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(55, ball(STAND)),
    ],
  },
  ledgeJump: {
    length: 20,
    swaps: { ...DELIGHT, ...CLAMP },
    keys: smooth([
      key(0, hang(0), { ease: 'linear', swaps: { ...EFFORT, ...CLAMP } }),
      key(4, ball(onCorner({ y: -1, sx: 0.76, sy: 1.32, tilt: 8, look: [0.3, -0.6] }, [GX - 4, GY + 6])), {
        ease: 'out',
      }),
      key(
        7,
        ball({
          sx: 0.8,
          sy: 1.26,
          float: true,
          look: [0.3, -0.5],
          hair: -18,
          footB: [-1.6, 0.4, 40],
          footF: [0.9, 0.7, 44],
        }),
        {
          ease: 'inOut',
          swaps: { ...RISE_FUR, ...FEET, grabLine: null, tip: null, pawB: null },
        },
      ),
      key(20, ball({ float: true, look: [0.35, -0.1], hair: 8, footB: [-2, 0, 14], footF: [1.6, 0.1, 10] }), {
        swaps: { ...FEET, ...CALM, grabLine: null, tip: null, pawB: null },
      }),
    ]),
  },
  /** Knocked flat on one side, fur flying off him, then wobbling back past round. */
  hitstun: {
    length: 20,
    swaps: { ...HURT, ...PUFF },
    keys: [
      key(
        0,
        ball({
          x: -1.0,
          float: true,
          sx: 0.72,
          sy: 1.26,
          tilt: -18,
          puff: 1.04,
          face: { x: -0.5 },
          hair: 24,
          pawB: [4.4, -7.6, -34],
          pawF: [4.8, -3.0, 14],
          fx3: at(-0.6, -5, 0.75),
        }),
        {
          ease: 'out',
          swaps: { ...HURT, ...BRISTLE, ...PALMS, fx: 'bits0' },
        },
      ),
      key(
        4,
        ball({
          x: -0.5,
          float: true,
          sx: 1.2,
          sy: 0.84,
          tilt: -10,
          hair: 18,
          pawB: [5.4, -7.0, -26],
          pawF: [5.0, -2.6, 20],
          fx3: at(-0.6, -5, 1.15),
        }),
        {
          ease: 'inOut',
          swaps: { ...HURT, ...PUFF, ...PALMS, fx: 'bits1' },
        },
      ),
      key(
        9,
        ball({
          x: -0.3,
          float: true,
          sx: 0.93,
          sy: 1.08,
          tilt: -7,
          hair: 8,
          pawB: [5.0, -6.6, -20],
          pawF: [4.8, -2.8, 16],
          fx3: at(-0.6, -5, 1.45),
        }),
        {
          swaps: { ...HURT, ...PUFF, ...PALMS },
        },
      ),
      key(
        14,
        ball({
          float: true,
          sx: 1.05,
          sy: 0.96,
          tilt: -4,
          pawB: [5.2, -6.0, -16],
          pawF: [4.8, -2.8, 14],
          hair: 14,
        }),
      ),
      key(20, ball({ float: true, tilt: -2, pawB: [5.0, -6.0, -14], pawF: [4.7, -2.8, 12], hair: 10 })),
    ],
  },
  /** Head over heels in a ball of puffed-up fur, eyes watering. */
  tumble: {
    length: 32,
    loop: true,
    swaps: { ...SHOCK, ...PUFF, mouth: 'mouthHurt', sweat: 'tears' },
    keys: [0, 8, 16, 24, 32].map((f, i) =>
      key(
        f,
        ball({
          float: true,
          tilt: 90 * i,
          sx: i % 2 ? 0.95 : 1.06,
          sy: i % 2 ? 1.05 : 0.95,
          look: [-0.2, i % 2 ? -0.3 : 0.2],
          hair: 20,
        }),
        {
          ease: 'linear',
        },
      ),
    ),
  },
  helpless: {
    length: 40,
    loop: true,
    swaps: { ...SAD, ...FALL_FUR, ...FEET, ...FLAIL },
    keys: [
      key(
        0,
        ball({
          float: true,
          tilt: -7,
          sx: 0.96,
          sy: 1.05,
          look: [0, 0.55],
          hair: 22,
          pawB: [4.6, -8.2, -52],
          pawF: [-5.6, -9.0, 226],
          footB: [-2, 0.4, 20],
          footF: [1.4, 0.2, 14],
        }),
        { z: ARMS_BEHIND },
      ),
      key(
        20,
        ball({
          float: true,
          tilt: 7,
          sx: 0.99,
          sy: 1.01,
          look: [0.1, 0.6],
          hair: 12,
          pawB: [5.2, -7.0, -34],
          pawF: [-6.2, -7.6, 208],
          footB: [-1.8, 0.1, 10],
          footF: [1.8, 0.5, 26],
        }),
      ),
    ],
  },
  down: {
    length: 40,
    loop: true,
    swaps: { ...DIZZY, fx: 'daze' },
    keys: [
      key(0, ball({ ...FLAT, fx3: at(0, -6.6, 0.9) })),
      key(20, ball({ ...FLAT, sx: 1.45, sy: 0.54, hair: -14, fx3: at(0, -6.4, 0.9) })),
    ],
  },
  /** Slaps down like a wet cushion, bounces once, and spreads out. */
  downBound: {
    length: 26,
    swaps: { ...HURT, ...FLAT_FUR },
    keys: [
      key(0, ball({ sx: 1.6, sy: 0.42, face: { y: 0.9 }, fx3: at(0, 0, 1.1), hair: 24 }), {
        ease: 'out',
        swaps: { ...HURT, ...FLAT_FUR, ...DUST },
      }),
      key(3, undefined, { swaps: { ...HURT, ...FLAT_FUR } }),
      key(7, ball({ y: -2.6, sx: 0.88, sy: 1.14, tilt: 10, hair: -16 }), {
        ease: 'in',
        swaps: { ...HURT, ...FALL_FUR },
      }),
      key(13, ball({ sx: 1.52, sy: 0.47, face: { y: 0.85 }, hair: 22 }), {
        ease: 'out',
        swaps: { ...HURT, ...FLAT_FUR },
      }),
      key(18, ball({ sx: 1.36, sy: 0.6, face: { y: 0.7 }, hair: -16 }), { swaps: DIZZY }),
      key(26, ball(FLAT)),
    ],
  },
  getupStand: {
    length: 29,
    keys: [
      key(0, ball(FLAT), { ease: 'inOut', swaps: DIZZY }),
      key(8, ball({ sx: 1.5, sy: 0.5, face: { y: 0.9 }, hair: 10 }), {
        ease: 'out',
        swaps: { ...EFFORT, ...FLAT_FUR },
      }),
      key(13, ball({ y: -2.2, sx: 0.82, sy: 1.22 }), { ease: 'in', swaps: { ...FOCUS, ...PUFF } }),
      key(19, ball({ sx: 1.22, sy: 0.82, face: { y: 0.2 } }), { ease: 'out', swaps: FOCUS }),
      key(24, ball({ sx: 0.96, sy: 1.05 }), { swaps: {} }),
      key(29, ball(STAND)),
    ],
  },
  techInPlace: {
    length: 26,
    keys: [
      key(0, ball({ sx: 1.36, sy: 0.62 }), { ease: 'linear', swaps: { ...TUCK, ...ROLL_FUR } }),
      key(5, ball({ y: -1.8, sx: 0.88, sy: 1.12, spin: 180 }), { ease: 'inOut' }),
      key(11, ball({ sx: 1.2, sy: 0.82, spin: 360, face: { y: 0.25 }, hair: 22 }), {
        ease: 'inOut',
        swaps: FOCUS,
      }),
      key(17, ball({ sx: 0.96, sy: 1.05, spin: 360 })),
      key(26, ball({ spin: 360 }), { swaps: {} }),
    ],
  },
  techRoll: {
    length: 40,
    keys: [
      key(0, ball({ sx: 1.36, sy: 0.62 }), { ease: 'in', swaps: { ...TUCK, ...ROLL_FUR } }),
      key(6, ball({ y: -0.5, tilt: 60 }), { ease: 'linear' }),
      key(24, ball({ y: -0.5, tilt: 340 }), { ease: 'out' }),
      key(29, ball({ sx: 1.22, sy: 0.8, tilt: 364, face: { y: 0.3 }, hair: 22 }), {
        ease: 'inOut',
        swaps: { ...HALF, mouth: 'mouthSet' },
      }),
      key(34, ball({ sx: 0.96, sy: 1.05, tilt: 359, hair: -10 }), { swaps: {} }),
      key(40, ball({ tilt: 360 })),
    ],
  },
  /** Waves down at the stage from the platform. */
  respawn: {
    length: 60,
    loop: true,
    swaps: { ...HAPPY, pawB: 'pawOpen' },
    keys: [0, 15, 30, 45].map((f, i) =>
      key(
        f,
        ball({
          y: i % 2 ? -0.7 : 0,
          sx: i % 2 ? 0.97 : 1.06,
          sy: i % 2 ? 1.04 : 0.94,
          tilt: i % 2 ? 3 : -2,
          pawB: [6.0, -7.6 - (i % 2) * 0.6, i % 2 ? -78 : -38],
          hair: i % 2 ? -10 : 12,
        }),
      ),
    ),
  },
  grabbed: {
    length: 24,
    loop: true,
    swaps: { ...HURT, ...PUFF, ...FEET },
    keys: [
      key(
        0,
        ball({
          float: true,
          sx: 0.8,
          sy: 1.14,
          tilt: -7,
          footB: [-1.9, 0.5, 34],
          footF: [1.4, 0.2, 6],
          hair: 10,
        }),
      ),
      key(
        12,
        ball({
          float: true,
          sx: 0.88,
          sy: 1.08,
          tilt: 7,
          footB: [-1.6, 0.2, 6],
          footF: [1.8, 0.5, 36],
          hair: -10,
        }),
      ),
    ],
  },
  grabRelease: {
    length: 29,
    swaps: { ...SHOCK, ...FEET },
    keys: [
      key(
        0,
        ball({
          x: -1.0,
          y: -0.8,
          tilt: -18,
          sx: 1.16,
          sy: 0.88,
          footB: [-1.6, 0, -14],
          footF: [1.9, -0.2, -24],
          hair: 20,
          fx3: at(2.6, 0, 0.6),
        }),
        {
          ease: 'out',
          swaps: { ...SHOCK, ...FEET, ...DUST },
        },
      ),
      key(
        7,
        ball({
          x: -0.5,
          y: -0.5,
          tilt: -9,
          sx: 0.96,
          sy: 1.05,
          footB: [-2.2, 0],
          footF: [1.6, 0, -8],
          hair: 8,
          fx3: at(3.4, 0, 0.95),
        }),
        { ease: 'inOut', swaps: { ...SHOCK, ...FEET } },
      ),
      key(14, ball({ y: -0.2, sx: 1.05, sy: 0.95, tilt: 3, footB: [-2, 0], footF: [1.6, 0], hair: -12 }), {
        swaps: { ...BLINK, mouth: 'mouthO', ...FEET },
      }),
      key(19, undefined, { swaps: { ...HALF, mouth: 'mouthSet', ...AWAY } }),
      key(29, ball(STAND), { swaps: { ...CALM, ...AWAY } }),
    ],
  },
  /** Tosses a peppermint up, can't take his eyes off it, and catches it for a hug. */
  taunt: {
    length: 60,
    keys: [
      key(0, ball({ pawB: [3.4, -4.0, -30], pawF: [2.0, -3.0, -30], fx1: at(3.6, -5.4, 0.2) }), {
        ease: 'out',
        swaps: { prop: 'candy', ...PALMS },
      }),
      key(
        6,
        ball({
          sx: 1.18,
          sy: 0.84,
          look: [0.4, 0.2],
          pawB: [5.6, -4.4, -48],
          pawF: [3.4, -3.2, -40],
          fx1: at(5.2, -6.6, 0.9),
          hair: 18,
        }),
        { ease: 'out', swaps: { ...DELIGHT, prop: 'candy', ...PALMS } },
      ),
      key(
        12,
        ball({
          y: -0.4,
          sx: 0.88,
          sy: 1.14,
          look: [0.35, -0.7],
          face: { y: -0.3 },
          pawB: [5.8, -9.4, -62],
          pawF: [4.4, -7.2, -56],
          fx1: at(5.0, -15.4, 0.9),
          hair: -16,
        }),
        {
          ease: 'out',
        },
      ),
      key(
        18,
        ball({
          sx: 0.94,
          sy: 1.08,
          look: [0.3, -0.75],
          face: { y: -0.35 },
          pawB: [5.6, -8.6, -58],
          pawF: [4.0, -6.6, -50],
          fx1: at(4.6, -18.2, 0.9),
          hair: 4,
        }),
        { ease: 'in' },
      ),
      key(
        26,
        ball({
          sx: 1.26,
          sy: 0.78,
          look: [0.4, 0.1],
          face: { y: 0.1 },
          pawB: [5.4, -3.8, -40],
          pawF: [3.3, -3.0, -20],
          fx1: at(5.0, -5.0, 0.9),
          hair: 22,
        }),
        {
          ease: 'out',
          swaps: { ...HAPPY, prop: 'candy', ...PALMS },
        },
      ),
      key(
        32,
        ball({
          sx: 0.95,
          sy: 1.06,
          tilt: 6,
          pawB: [5.6, -4.4, -52],
          pawF: [3.4, -2.9, -24],
          fx1: at(4.9, -5.2, 0.9),
          hair: -14,
        }),
      ),
      key(
        39,
        ball({
          sx: 1.06,
          sy: 0.95,
          tilt: -6,
          pawB: [5.0, -4.2, -50],
          pawF: [3.0, -3.0, -22],
          fx1: at(4.4, -5.0, 0.9),
          hair: 12,
        }),
      ),
      key(
        46,
        ball({
          sx: 0.98,
          sy: 1.03,
          tilt: 5,
          pawB: [5.6, -4.3, -50],
          pawF: [3.4, -2.9, -24],
          fx1: at(4.8, -5.1, 0.9),
          hair: -10,
        }),
        { ease: 'inOut' },
      ),
      key(
        54,
        ball({
          sx: 1.05,
          sy: 0.96,
          pawB: [3.0, -4.2, -30],
          pawF: [1.6, -2.6, -20],
          fx1: at(2.8, -4.4, 0.45),
          hair: 6,
        }),
        { ease: 'in' },
      ),
      key(57, undefined, { swaps: { ...CALM, ...AWAY, prop: null } }),
      key(60, ball({ fx1: at(2.8, -4.4, 0.2) })),
    ],
  },
};

/** The tech roll on the getup roll's timeline: the sim's travel ends on frame 28 instead of 30, and 35 frames in all. */
STATES.getupRoll = retimeClip(STATES.techRoll!, 35, [
  [4, 4],
  [30, 28],
]);
/** Tech and getup rolls away from the facing: the back roll with its frames moved onto each action's travel. */
STATES.techRollBack = retimeClip(STATES.rollBack!, 40, [
  [4, 4],
  [20, 30],
]);
STATES.getupRollBack = retimeClip(STATES.rollBack!, 35, [
  [4, 4],
  [20, 28],
]);
/**
 * The air dodge on the neutral dodge's 52 frames (AIR_DODGE_NEUTRAL): keys inside the intangible window (3 to 29)
 * stay put and only the recovery after it stretches. A directional dodge plays the same clip over its own length.
 */
STATES.airDodge = retimeClip(STATES.airDodge!, 52, [[29, 29]]);
