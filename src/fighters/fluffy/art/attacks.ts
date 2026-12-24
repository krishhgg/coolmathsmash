import type { AnimClip, Key } from '../../../render/rig/types';
import {
  AWAY,
  BRISTLE,
  CALM,
  CLAMP,
  EFFORT,
  FALL_FUR,
  FEET,
  FIERCE,
  FLAT_FUR,
  FOCUS,
  GRAB,
  HALF,
  HAPPY,
  LOOK_BACK,
  OPEN,
  PALMS,
  PUFF,
  RISE_FUR,
  ROLL_FUR,
  RUN_FUR,
  SHOCK,
  SPIN,
  TUCK,
  WHIP,
  YELL,
  at,
  ball,
  coil,
  key,
  type Aim,
  type Ball,
  type Pt,
  type Swaps,
} from './poses';
import { CENTRE, OVER_FACE } from './rig';

/**
 * Attack clips, keyed on Fluffy's frame data in `../moves.ts`: Smash numbering (frame 1 is the move's first frame),
 * length FAF - 1, and on every active frame the grabber (or the ball, a paw or the candy) covers every hitbox centre.
 * Each swing winds up against its own direction, stretches him along it on the hit, and is paid for afterwards.
 * Moves give hitboxes with y up; `P` turns them into rig points (y down).
 */

const P = (x: number, y: number): Pt => [x, -y];

/** The grabber laid along a line of hitboxes: from `back` units behind the nearest centre to the farthest. */
function along(near: Pt, far: Pt, back = 6, turn = 0): Aim {
  const len = Math.hypot(far[0] - near[0], far[1] - near[1]);
  const ux = (far[0] - near[0]) / len;
  const uy = (far[1] - near[1]) / len;
  return { from: [near[0] - ux * back, near[1] - uy * back], to: far, near: turn };
}

/** A pose with the grabber aimed: the ball's own fields plus the aim. */
const with_ = (b: Ball, grab: Aim): Ball => ({ ...b, grab });

/** Ball shapes used across the attacks. */
const STAND: Ball = {};
const WIND: Ball = { x: -0.9, sx: 0.86, sy: 1.14, tilt: -13, face: { x: 0.2 }, look: [0.5, 0] };
const LUNGE: Ball = { x: 1.7, sx: 1.22, sy: 0.85, tilt: 11, face: { x: 0.6 }, look: [0.55, 0.05] };
const SQUAT: Ball = { sx: 1.24, sy: 0.78, face: { y: 0.35 } };
const THRUST: Ball = { x: 2.3, sx: 1.34, sy: 0.78, tilt: 6, face: { x: 0.4, y: -0.5 }, look: [0.6, 0.15] };
/** Springing back past upright once a swing is done. */
const REBOUND: Ball = { x: -0.4, sx: 0.92, sy: 1.1, tilt: -5, look: [0.5, 0] };

/** Feet dug in, back and front. */
const DUG: Pick<Ball, 'footB' | 'footF'> = { footB: [-2.6, 0], footF: [2.4, 0] };

/** The usual whip: wind up behind, crack forward along the hitbox line, hold, then reel the cord back in. */
function whip(o: {
  length: number;
  active: [number, number];
  line: Aim;
  windup?: Ball;
  strike?: Ball;
  coilDir?: number;
  recover?: number;
  /** A whip along the floor: it turns at one speed, and the fist only shows once it is out in front. */
  low?: boolean;
  /** The smear behind the claw on the first hit frame. */
  smear: string;
  size: number;
}): AnimClip {
  const [a0, a1] = o.active;
  const windup = o.windup ?? WIND;
  const strike = o.strike ?? LUNGE;
  const back = coil(windup, o.coilDir ?? -150, 6.4);
  const reel = o.recover ?? Math.min(o.length - 4, a1 + 12);
  const [fx, fy] = o.line.from;
  const [tx, ty] = o.line.to;
  const mid: Aim = { from: o.line.from, to: [fx + (tx - fx) * 0.5, fy + (ty - fy) * 0.5], near: o.line.near };
  const left = tx < fx;
  const smear = (x: number, y: number) => ({ ...at(x, y, o.size), sx: left ? -o.size : o.size });
  const held = with_({ ...strike, fx3: smear(tx, ty) }, o.line);
  return {
    length: o.length,
    active: [o.active],
    swaps: FOCUS,
    keys: [
      key(0, ball(STAND), { ease: 'out' }),
      key(Math.max(1, a0 - 3), ball(with_(windup, back)), {
        ease: o.low ? 'linear' : 'in',
        swaps: { ...FIERCE, ...GRAB, ...(o.low && { pawB: null }) },
      }),
      key(a0 - 1, ball(with_({ ...strike, fx3: smear(mid.to[0], mid.to[1]) }, mid)), {
        ease: 'out',
        swaps: { ...YELL, ...GRAB, ...RUN_FUR, fxBack: o.smear },
      }),
      key(a0, ball(held), { ease: 'linear' }),
      key(a0 + 1, undefined, { swaps: { ...YELL, ...GRAB, ...RUN_FUR } }),
      key(a1, ball({ ...held, sx: 1 + ((strike.sx ?? 1) - 1) * 0.6, sy: 1 + ((strike.sy ?? 1) - 1) * 0.6 }), {
        ease: 'inOut',
      }),
      key(
        a1 + 3,
        ball(with_({ ...REBOUND, ...(strike.float && { float: true }), face: strike.face }, o.line)),
        {
          ease: 'in',
          swaps: { ...FOCUS, ...WHIP },
        },
      ),
      key(reel, ball(with_({ sx: 1.08, sy: 0.94, float: strike.float }, coil(STAND, left ? -150 : -30, 3))), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(reel + 1, undefined, { swaps: { ...HALF, mouth: 'mouthSmile' } }),
      key(reel + 5, undefined, { swaps: CALM }),
      key(o.length, ball(STAND)),
    ],
  };
}

const TETHER = P(65.5, 6);

/** A tether grab: the claw flies out wide open over the given frames, snaps, then is reeled in for a long time. */
function tether(o: { length: number; out: [number, Pt][]; hold: number; turnFrom?: number }): AnimClip {
  const from = P(2, 6);
  const [first] = o.out[0]!;
  const startBall: Ball = o.turnFrom === undefined ? WIND : { ...WIND, face: LOOK_BACK };
  return {
    length: o.length,
    // Each frame the line flies out on is a hit window; the last lasts until it holds.
    active: o.out.map(([f], i): [number, number] => [f, i === o.out.length - 1 ? o.hold : f]),
    swaps: FOCUS,
    keys: [
      key(0, ball(o.turnFrom === undefined ? STAND : { face: LOOK_BACK }), { ease: 'out' }),
      key(first - 5, ball(with_(startBall, coil(startBall, -160, 6.4))), {
        ease: 'in',
        swaps: { ...FOCUS, ...OPEN },
      }),
      key(first - 1, ball(with_({ ...LUNGE, ...DUG }, { from, to: P(9, 6) })), {
        ease: 'linear',
        swaps: { ...YELL, ...OPEN, ...RUN_FUR, ...FEET },
      }),
      ...o.out.map(([f, tip]) =>
        key(f, ball(with_({ ...LUNGE, ...DUG }, { from, to: tip })), { ease: 'linear' }),
      ),
      key(o.hold, ball(with_({ ...LUNGE, sx: 1.12, sy: 0.92, ...DUG }, { from, to: TETHER })), {
        ease: 'inOut',
        swaps: { ...SHOCK, ...CLAMP, ...FEET },
      }),
      key(o.hold + 8, ball(with_({ ...REBOUND, x: 0.2 }, { from, to: P(48, 3) })), {
        ease: 'inOut',
        swaps: { ...HALF, ...WHIP, mouth: 'mouthSad' },
      }),
      key(o.length - 12, ball(with_({ sx: 1.08, sy: 0.94 }, coil(STAND, 10, 6))), { ease: 'out' }),
      key(o.length - 9, undefined, { swaps: { ...HALF, mouth: 'mouthSet' } }),
      key(o.length - 4, undefined, { swaps: CALM }),
      key(o.length, ball(STAND)),
    ],
  };
}

/** Where a grabbed fighter is held (in front of him, the engine's hold distance). */
const HELD = P(10, 6.5);
const HOLD: Aim = { from: P(1.5, 6), to: HELD };

/** A throw: held, then the cord swings the victim through `path` (claw positions) and lets go on `release`. */
function throwClip(o: {
  length: number;
  release: number;
  path: [number, Ball, Aim][];
  /** Swaps on the release frame and the two after it. */
  cast: Key['swaps'];
  /** The frames his feet show on, from the first up to the second. */
  feet?: [number, number];
}): AnimClip {
  const worn = (f: number, swaps: Key['swaps']) => ({
    ...swaps,
    ...(o.feet && f >= o.feet[0] && f < o.feet[1] && FEET),
  });
  const after = o.release + 3;
  const keys = [
    key(0, ball(with_(STAND, HOLD)), { ease: 'out', swaps: { ...EFFORT, ...CLAMP } }),
    ...o.path.map(([f, b, a]) =>
      key(f, ball(with_(b, a)), {
        ease: 'inOut',
        ...(f < o.release && { swaps: worn(f, { ...EFFORT, ...CLAMP }) }),
        ...(f >= after && { swaps: worn(f, { ...HAPPY, ...WHIP, tip: 'tipOpen' }) }),
      }),
    ),
    key(o.release, undefined, { swaps: worn(o.release, { ...YELL, ...OPEN, ...o.cast }) }),
    key(after, undefined, { swaps: worn(after, { ...HAPPY, ...WHIP, tip: 'tipOpen' }) }),
    key(o.length - 7, ball(with_({ sx: 1.05, sy: 0.96 }, coil(STAND, -30, 3))), {
      ease: 'out',
      swaps: { ...HAPPY, ...GRAB },
    }),
    key(o.length - 5, undefined, { swaps: { ...HALF, mouth: 'mouthSmile' } }),
    key(o.length - 2, undefined, { swaps: CALM }),
    key(o.length, ball(STAND)),
  ];
  return {
    length: o.length,
    active: [[o.release, o.release]],
    swaps: EFFORT,
    keys: keys.sort((a, b) => a.frame - b.frame),
  };
}

/** An arc smear about the ball's middle that ends at a claw `r` units out; `turn` lines its end up with the claw. */
const swing = (r: number, turn = 0) => at(0, -CENTRE, r / 16, turn);

/** What he does with the grabber and his body while a smash charges, which its clip passes through on the charge frame. */
interface Charge {
  ball: Ball;
  line: Aim;
  swaps: Swaps;
}

const HOLD_BACK: Charge = {
  ball: {
    x: -2.4,
    y: -0.3,
    sx: 0.8,
    sy: 1.02,
    puff: 0.96,
    tilt: -15,
    look: [0.55, 0.1],
    footB: [-3.4, 0],
    footF: [2.2, 0],
    hair: 4,
  },
  line: { from: P(-2, 5.5), to: P(-10.5, 5.5), near: -180 },
  swaps: { ...EFFORT, ...GRAB, ...FLAT_FUR, ...FEET },
};
const HOLD_LOW: Charge = {
  ball: { ...SQUAT, sx: 1.34, sy: 0.68, look: [0.4, -0.4], footB: [-3, 0], footF: [2.6, 0], hair: -14 },
  line: coil({ sx: 1.34, sy: 0.68 }, 8, 8.4),
  swaps: { ...EFFORT, ...SPIN, ...PUFF, ...FEET },
};
const HOLD_FLAT: Charge = {
  ball: { sx: 1.36, sy: 0.68, look: [0.4, 0.3], face: { y: 0.3 }, hair: 16 },
  line: coil({ sx: 1.36, sy: 0.68 }, 175, 8.6),
  swaps: { ...EFFORT, grabLine: 'line', tip: 'tipSpin', ...PUFF },
};

/** Frames a smash can charge for (SMASH_CHARGE_FRAMES in src/sim/actions/charge.ts). */
const CHARGE_FRAMES = 60;

/**
 * A smash held on its charge, one frame for each frame charged: he strains and trembles harder as it builds, in a halo of
 * glowing fur that grows with it, and breaks into a sweat half way.
 */
function charging({ ball: b, line, swaps }: Charge): AnimClip {
  const drawn = { ...swaps, fxBack: 'aura' };
  return {
    length: CHARGE_FRAMES,
    keys: Array.from({ length: CHARGE_FRAMES / 2 + 1 }, (_, i) => {
      const build = (i * 2) / CHARGE_FRAMES;
      const side = i ? (i % 2 ? 1 : -1) * (0.3 + 0.7 * build) : 0;
      const shaken: Ball = {
        ...b,
        x: (b.x ?? 0) + side * 0.24,
        sy: (b.sy ?? 1) * (1 - 0.04 * build),
        puff: (b.puff ?? 1) * (1 + 0.05 * build),
        hair: (b.hair ?? 0) + side * 9,
      };
      const [tx, ty] = line.to;
      const held: Aim = { ...line, to: [tx, ty + side * 0.2] };
      // The halo stands on the floor and is as squat as he is.
      const wide = 0.62 + 0.28 * build;
      const tall = wide * (0.15 + 0.65 * (b.sy ?? 1));
      const glow = { x: shaken.x, y: -9.7 * tall, sx: wide, sy: tall };
      return key(i * 2, ball(with_({ ...shaken, fx3: glow }, held)), {
        ease: 'linear',
        ...(i === 0 && { swaps: drawn }),
        ...(build === 0.5 && { swaps: { ...drawn, sweat: 'sweat' } }),
      });
    }),
  };
}

export const ATTACKS: Record<string, AnimClip> = {
  /** Fuzz Bump: a straight jab out of the fur (hits 3-4). */
  jab: {
    length: 19,
    active: [[3, 4]],
    keys: [
      key(0, ball({ ...STAND, pawB: [2, -5], fx3: at(6.5, -5.6, 0.8) }), { ease: 'out', swaps: FOCUS }),
      key(
        2,
        ball({
          x: -0.8,
          sx: 0.88,
          sy: 1.12,
          tilt: -9,
          look: [0.5, 0],
          pawB: [3.4, -5.6, -8],
          fx3: at(6.5, -5.6, 0.8),
        }),
        {
          ease: 'out',
          swaps: { ...FIERCE, pawB: 'pawFist' },
        },
      ),
      key(
        3,
        ball({
          x: 0.9,
          sx: 1.16,
          sy: 0.89,
          tilt: 9,
          face: { x: 0.5 },
          look: [0.55, 0],
          pawB: [9.2, -5.7, 0, 1.12],
          fx3: at(8.9, -5.7, 1.15),
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...RUN_FUR, pawB: 'pawFist', fxBack: 'jabSmear' },
        },
      ),
      key(
        4,
        ball({
          x: 0.9,
          sx: 1.12,
          sy: 0.92,
          tilt: 8,
          face: { x: 0.5 },
          look: [0.55, 0],
          pawB: [9.0, -5.7, 0, 1.1],
          fx3: at(8.8, -5.7, 1.05),
        }),
        {
          ease: 'inOut',
        },
      ),
      key(5, undefined, { swaps: { ...FIERCE, pawB: 'pawFist' } }),
      key(10, ball({ x: 0.2, sx: 0.95, sy: 1.06, tilt: -3, pawB: [3.6, -5, 0], fx3: at(6.5, -5.6, 0.8) })),
      key(11, undefined, { swaps: FOCUS }),
      key(16, ball({ sx: 1.02, sy: 0.98, pawB: [2, -5] }), { swaps: {} }),
      key(19, ball(STAND)),
    ],
  },
  /** Fuzz Bump 2 (hits 3-4): both palms shoved out together, low. */
  jab2: {
    length: 20,
    active: [[3, 4]],
    keys: [
      key(0, ball({ x: 0.4, pawB: [3, -5], pawF: [2.2, -2.6], fx3: at(6.8, -4.6, 1) }), {
        ease: 'out',
        swaps: FOCUS,
      }),
      key(
        2,
        ball({
          x: -0.6,
          sx: 1.16,
          sy: 0.84,
          tilt: -4,
          face: { y: 0.25 },
          pawB: [3.6, -5, -10],
          pawF: [2.6, -2.4, -6],
          fx3: at(6.8, -4.6, 1),
        }),
        {
          ease: 'out',
          swaps: { ...FIERCE, ...PALMS },
        },
      ),
      key(
        3,
        ball({
          x: 2.4,
          y: -0.3,
          sx: 1.18,
          sy: 0.88,
          tilt: 13,
          face: { x: 0.6, y: -0.2 },
          look: [0.55, 0.1],
          pawB: [8.6, -6.2, -8, 1.08],
          pawF: [7.8, -3.0, 6, 1.08],
          fx3: at(8, -4.6, 1.15),
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...PUFF, ...PALMS, fxBack: 'jabSmear' },
        },
      ),
      key(
        4,
        ball({
          x: 2.4,
          y: -0.2,
          sx: 1.14,
          sy: 0.9,
          tilt: 12,
          face: { x: 0.6, y: -0.2 },
          look: [0.55, 0.1],
          pawB: [8.5, -6.1, -8, 1.05],
          pawF: [7.7, -2.9, 6, 1.05],
          fx3: at(8.2, -4.6, 1),
        }),
      ),
      key(5, undefined, { swaps: { ...FIERCE, ...PUFF, ...PALMS } }),
      key(11, ball({ x: 0.3, sx: 0.94, sy: 1.07, tilt: -4, pawB: [3.6, -5], pawF: [2.4, -2.6] })),
      key(12, undefined, { swaps: FOCUS }),
      key(16, undefined, { swaps: {} }),
      key(20, ball(STAND)),
    ],
  },
  /** Tail Slap (hits 5-6): the claw hauled over his head and slapped down in front of him. */
  jab3: {
    length: 32,
    active: [[5, 6]],
    swaps: { ...EFFORT, ...GRAB },
    keys: [
      key(0, ball(with_({ x: 0.4 }, coil({ x: 0.4 }, -170, 3))), { ease: 'out' }),
      key(
        3,
        ball(
          with_(
            { x: -0.6, sx: 0.86, sy: 1.16, tilt: -13, look: [0.3, -0.4], fx3: at(1, -5, 1) },
            { from: P(0, 6), to: P(-6, 15), near: -120 },
          ),
        ),
        {
          ease: 'in',
          swaps: { ...FIERCE, ...GRAB },
        },
      ),
      key(
        4,
        ball(
          with_(
            { sx: 0.92, sy: 1.1, look: [0.4, -0.2], fx3: at(1, -5, 1) },
            { from: P(1, 6), to: P(5, 16), near: -70 },
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        5,
        ball(
          with_(
            { ...LUNGE, x: 1.4, sx: 1.26, sy: 0.8, fx3: at(1, -5, 1) },
            { from: P(2, 6), to: P(10.5, 5), near: 0 },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RUN_FUR, fxBack: 'arcSlap' },
        },
      ),
      key(
        6,
        ball(with_({ ...LUNGE, x: 1.4, fx3: at(1, -5, 1.03) }, { from: P(2, 6), to: P(11, 4.5), near: 0 })),
        {
          ease: 'inOut',
        },
      ),
      key(7, undefined, { swaps: { ...YELL, ...GRAB, ...RUN_FUR } }),
      key(
        10,
        ball(with_({ x: 0.9, sx: 0.95, sy: 1.06, tilt: 2 }, { from: P(1, 5.5), to: P(11, 6), near: 0 })),
        {
          swaps: { ...FOCUS, ...WHIP },
        },
      ),
      key(20, ball(with_({ sx: 1.06, sy: 0.95 }, coil(STAND, 0, 3))), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(22, undefined, { swaps: { ...HALF, ...AWAY, mouth: 'mouthSmile' } }),
      key(26, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(32, ball(STAND)),
    ],
  },
  /** Grabber Whip (hits 7-9): the claw cracks out to 40.5 units at hip height. */
  ftilt: whip({
    length: 35,
    active: [7, 9],
    line: along(P(9, 6), P(40.5, 6), 7),
    smear: 'thrustSmear',
    size: 0.85,
  }),
  /** Grabber Flick (6-7 in front, 8-10 overhead, 11-12 behind): an arc over his head. */
  utilt: {
    length: 29,
    active: [
      [6, 7],
      [8, 10],
      [11, 12],
    ],
    swaps: FOCUS,
    keys: [
      key(0, ball(STAND), { ease: 'out', swaps: FOCUS }),
      key(3, ball(with_({ ...SQUAT, look: [0.4, -0.5] }, coil(SQUAT, -10, 6))), {
        ease: 'in',
        swaps: { ...FIERCE, ...GRAB },
      }),
      key(
        5,
        ball(
          with_(
            { sx: 0.9, sy: 1.13, tilt: 5, look: [0.4, -0.5], fx3: swing(10.3, -2) },
            along(P(3, 8), P(7, 13), 4.5, -55),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, fxBack: 'arcFront' },
        },
      ),
      key(
        7,
        ball(
          with_(
            { sx: 0.9, sy: 1.13, tilt: 5, look: [0.4, -0.5], fx3: swing(10.3, -2) },
            along(P(3, 8), P(7, 13), 4.5, -55),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        8,
        ball(
          with_({ sx: 0.84, sy: 1.2, look: [0, -0.7], fx3: swing(13.6) }, along(P(0, 12), P(0, 19), 6, -90)),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RISE_FUR, fxBack: 'arcOver' },
        },
      ),
      key(
        10,
        ball(
          with_({ sx: 0.88, sy: 1.15, look: [0, -0.7], fx3: swing(13.6) }, along(P(0, 12), P(0, 19), 6, -90)),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RISE_FUR },
        },
      ),
      key(
        11,
        ball(
          with_(
            { sx: 0.92, sy: 1.1, tilt: -6, look: [-0.5, -0.5], fx3: swing(11.1, 9) },
            along(P(-2, 8.5), P(-7, 14), 4, -130),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, fxBack: 'arcBack' },
        },
      ),
      key(
        12,
        ball(
          with_(
            { sx: 0.94, sy: 1.07, tilt: -6, look: [-0.5, -0.5], fx3: swing(11.1, 9) },
            along(P(-2, 8.5), P(-7, 14), 4, -130),
          ),
        ),
        {
          ease: 'out',
        },
      ),
      key(13, undefined, { swaps: { ...FOCUS, ...WHIP } }),
      key(20, ball(with_({ sx: 1.08, sy: 0.93 }, coil(STAND, -150, 3))), {
        ease: 'inOut',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(22, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(29, ball(STAND)),
    ],
  },
  /** Low Lash (6-8): the claw skims the floor out to 26 units. */
  dtilt: whip({
    length: 26,
    active: [6, 8],
    line: along(P(8, 1.6), P(26, 1.6), 6),
    windup: { ...SQUAT, sx: 1.28, sy: 0.72, x: -0.6, look: [0.5, 0.3] },
    strike: { sx: 1.36, sy: 0.7, x: 1, tilt: 5, face: { x: 0.6, y: 0.4 }, look: [0.55, 0.35] },
    // Coiled back and up, so the line comes over the top and down to the floor instead of through it.
    coilDir: -150,
    low: true,
    recover: 18,
    smear: 'skimSmear',
    size: 1,
  }),
  /** Fuzz Roll (8-12 strong, 13-22 late): tucks in and bowls through them, then unrolls dizzy. */
  dashAttack: {
    length: 41,
    active: [
      [8, 12],
      [13, 22],
    ],
    swaps: FOCUS,
    keys: [
      key(0, ball({ sx: 1.14, sy: 0.88, tilt: 8 }), { ease: 'out', swaps: FOCUS }),
      key(4, ball({ x: -0.8, sx: 0.84, sy: 1.16, tilt: -14, y: -0.4, fx3: at(-5, 0, 0.6) }), {
        ease: 'in',
        swaps: FIERCE,
      }),
      key(7, ball({ x: 1.6, y: -0.5, sx: 1.12, sy: 0.96, tilt: 120, fx3: at(-4.6, 0, 1) }), {
        ease: 'linear',
        swaps: { ...TUCK, ...ROLL_FUR, fxBack: 'dustTrail' },
      }),
      key(12, ball({ x: 2.2, y: -0.5, sx: 1.08, sy: 0.98, tilt: 330, fx3: at(-4.4, 0, 1.15) }), {
        ease: 'linear',
      }),
      key(17, undefined, { swaps: { ...TUCK, ...ROLL_FUR } }),
      key(22, ball({ x: 1.6, y: -0.5, tilt: 720, fx3: at(-5.4, 0, 0.8) }), { ease: 'out' }),
      key(28, ball({ x: 1.0, sx: 1.2, sy: 0.82, tilt: 738, face: { y: 0.3 }, hair: 22 }), {
        ease: 'inOut',
        swaps: SHOCK,
      }),
      key(34, ball({ x: 0.3, sx: 0.93, sy: 1.08, tilt: 715, hair: -16 }), {
        swaps: { ...HALF, mouth: 'mouthWobble' },
      }),
      key(39, undefined, { swaps: CALM }),
      key(41, ball({ tilt: 720 })),
    ],
  },
  /** Spiked Ball (charge on 13, hits 16-18): the clenched claw punched out to 64 units. */
  fsmash: {
    length: 61,
    active: [[16, 18]],
    swaps: FOCUS,
    keys: [
      key(0, ball(STAND), { ease: 'out', swaps: FOCUS }),
      key(
        6,
        ball(
          with_(
            { x: -1.4, y: -0.3, sx: 0.84, sy: 1.12, tilt: -10, look: [0.5, 0.05], ...DUG },
            { from: P(-2, 6), to: P(-8, 6), near: -180 },
          ),
        ),
        {
          ease: 'inOut',
          swaps: { ...FIERCE, ...GRAB, ...FLAT_FUR, ...FEET },
        },
      ),
      key(13, ball(with_(HOLD_BACK.ball, HOLD_BACK.line)), {
        ease: 'in',
        swaps: HOLD_BACK.swaps,
      }),
      key(
        14,
        ball(
          with_(
            {
              x: -0.9,
              y: -0.2,
              sx: 1.05,
              sy: 0.92,
              tilt: 1,
              look: [0.6, 0.1],
              footB: [-3.2, 0],
              footF: [2.6, 0],
            },
            { from: P(-2, 6), to: P(3, 6) },
          ),
        ),
        {
          ease: 'in',
          // The cord slides forward through the ball here, hidden inside it.
          swaps: { ...YELL, ...RUN_FUR, ...FEET, grabLine: null, tip: null, pawB: null },
        },
      ),
      key(
        15,
        ball(
          with_(
            { ...THRUST, x: 1.5, footB: [-3.4, 0, 14], footF: [3.2, 0], fx3: at(35, -6.5, 1) },
            { from: P(2, 6.5), to: P(35, 6.5) },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RUN_FUR, ...FEET, fxBack: 'thrustSmear' },
        },
      ),
      key(
        16,
        ball(
          with_(
            { ...THRUST, footB: [-3.4, 0, 18], footF: [3.4, 0], fx3: at(64, -6.5, 1.35) },
            along(P(12, 6.5), P(64, 6.5), 10),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        18,
        ball(
          with_(
            {
              ...THRUST,
              x: 2.0,
              sx: 1.2,
              sy: 0.87,
              footB: [-3.4, 0, 14],
              footF: [3.4, 0],
              fx3: at(64, -6.5, 1.1),
            },
            along(P(12, 6.5), P(64, 6.5), 10),
          ),
        ),
        {
          ease: 'in',
          swaps: { ...YELL, ...GRAB, ...RUN_FUR, ...FEET },
        },
      ),
      key(
        22,
        ball(
          with_(
            {
              x: -1.3,
              y: -0.3,
              sx: 0.84,
              sy: 1.16,
              tilt: -19,
              look: [0.55, 0],
              footB: [-3, 0],
              footF: [2.6, 0, -12],
            },
            { from: P(0, 5), to: P(54, 7) },
          ),
        ),
        {
          ease: 'out',
          swaps: { ...SHOCK, ...WHIP, ...FEET, grabLine: 'lineWaveBig' },
        },
      ),
      key(
        34,
        ball(
          with_({ x: 0.5, sx: 1.18, sy: 0.84, tilt: 5, hair: 20, ...DUG }, { from: P(2, 5), to: P(12, 4) }),
        ),
        {
          ease: 'inOut',
          swaps: { ...HALF, ...WHIP, mouth: 'mouthSet' },
        },
      ),
      key(43, ball(with_({ x: -0.2, sx: 0.94, sy: 1.07 }, coil(STAND, 0, 3))), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(45, undefined, { swaps: { ...HALF, ...AWAY, mouth: 'mouthSmile' } }),
      key(52, ball({ sx: 1.03, sy: 0.97 }), { swaps: { ...CALM, ...AWAY } }),
      key(61, ball(STAND)),
    ],
  },
  fsmashCharge: charging(HOLD_BACK),
  /** Spike Arc (charge on 8, hits 13-14 in front, 15-16 overhead, 17-18 behind): the claw swung over his head. */
  usmash: {
    length: 49,
    active: [
      [13, 14],
      [15, 16],
      [17, 18],
    ],
    swaps: EFFORT,
    keys: [
      key(0, ball(STAND), { ease: 'out', swaps: FOCUS }),
      key(8, ball(with_(HOLD_LOW.ball, HOLD_LOW.line)), {
        ease: 'inOut',
        swaps: HOLD_LOW.swaps,
      }),
      key(
        12,
        ball(
          with_(
            { y: -0.4, sx: 0.92, sy: 1.12, tilt: 6, footB: [-2.4, 0], footF: [2, 0], fx3: swing(17.6, 8) },
            { from: P(2, 6), to: P(17, 9) },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...FEET },
        },
      ),
      key(
        13,
        ball(
          with_(
            {
              y: -0.6,
              sx: 0.88,
              sy: 1.18,
              tilt: 8,
              look: [0.45, -0.5],
              footB: [-2.4, 0],
              footF: [2, 0],
              fx3: swing(17.6, 8),
            },
            along(P(6, 11), P(14, 16), 5, -30),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...FEET, fxBack: 'arcFront' },
        },
      ),
      key(
        14,
        ball(
          with_(
            {
              y: -0.6,
              sx: 0.88,
              sy: 1.18,
              tilt: 8,
              look: [0.45, -0.5],
              footB: [-2.4, 0],
              footF: [2, 0],
              fx3: swing(18.0, 8),
            },
            along(P(6, 11), P(14, 16), 5, -30),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        15,
        ball(
          with_(
            {
              y: -1.4,
              sx: 0.78,
              sy: 1.3,
              look: [0, -0.75],
              footB: [-1.9, -0.6, 30],
              footF: [1.6, -0.5, 30],
              fx3: swing(18.0),
            },
            along(P(0, 13), P(0, 23), 6, -90),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...RISE_FUR, ...FEET, fxBack: 'arcOver' },
        },
      ),
      key(
        16,
        ball(
          with_(
            {
              y: -1.2,
              sx: 0.82,
              sy: 1.24,
              look: [0, -0.75],
              footB: [-1.9, -0.5, 24],
              footF: [1.6, -0.4, 24],
              fx3: swing(18.4),
            },
            along(P(0, 13), P(0, 23), 6, -90),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        17,
        ball(
          with_(
            {
              y: -0.6,
              sx: 0.88,
              sy: 1.16,
              tilt: -9,
              look: [-0.6, -0.5],
              footB: [-2.4, 0],
              footF: [2, 0],
              fx3: swing(17.6, -5),
            },
            { from: P(0, 6), to: P(-14, 16), near: -150 },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...GRAB, ...FEET, fxBack: 'arcBack' },
        },
      ),
      key(
        18,
        ball(
          with_(
            {
              y: -0.4,
              sx: 0.92,
              sy: 1.1,
              tilt: -9,
              look: [-0.6, -0.5],
              footB: [-2.4, 0],
              footF: [2, 0],
              fx3: swing(18.0, -5),
            },
            { from: P(0, 6), to: P(-14, 16), near: -150 },
          ),
        ),
        {
          ease: 'out',
        },
      ),
      key(19, undefined, { swaps: { ...FOCUS, ...WHIP, ...FEET } }),
      key(
        26,
        ball(
          with_(
            { sx: 1.2, sy: 0.82, tilt: -4, look: [-0.5, 0.2], hair: 20 },
            { from: P(0, 5), to: P(-12, 2.4), near: -190 },
          ),
        ),
        {
          ease: 'inOut',
          swaps: { ...HALF, ...WHIP, mouth: 'mouthSet' },
        },
      ),
      key(38, ball(with_({ sx: 0.96, sy: 1.05 }, coil(STAND, -170, 3))), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(41, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(49, ball(STAND)),
    ],
  },
  usmashCharge: charging(HOLD_LOW),
  /** Tail Twister (charge on 6, hits 10-11 in front, 15-16 behind): the claw spun round him along the floor. */
  dsmash: {
    length: 51,
    active: [
      [10, 11],
      [15, 16],
    ],
    keys: [
      key(0, ball(STAND), { ease: 'out', swaps: EFFORT }),
      // Coiled short while it turns to point behind him, then let out.
      key(3, ball(with_({ sx: 1.2, sy: 0.82 }, coil({ sx: 1.2, sy: 0.82 }, 175, 1))), {
        ease: 'inOut',
        swaps: { ...EFFORT, grabLine: 'line', tip: 'tip' },
      }),
      key(6, ball(with_(HOLD_FLAT.ball, HOLD_FLAT.line)), {
        ease: 'inOut',
        swaps: HOLD_FLAT.swaps,
      }),
      // Drawn in short as he turns, then over the ball as it passes in front of him, here and again on 13.
      key(7, ball(with_({ sx: 1.28, sy: 0.74 }, coil({ sx: 1.28, sy: 0.74 }, 175, 1.2))), { ease: 'linear' }),
      key(
        8,
        ball(with_({ sx: 1.2, sy: 0.8, face: { x: 0.9, sx: 0.6 } }, { from: P(0, 2.1), to: P(3, 2.1) })),
        {
          ease: 'linear',
          z: { grabLine: OVER_FACE, tip: OVER_FACE + 0.1 },
        },
      ),
      key(
        9,
        ball(
          with_({ sx: 1.26, sy: 0.78, tilt: 7, fx3: at(16, -2.1, 0.9) }, { from: P(1, 2.1), to: P(16, 2.1) }),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF, fxBack: 'skimSmear' },
          z: {},
        },
      ),
      key(
        10,
        ball(
          with_(
            { sx: 1.32, sy: 0.74, tilt: 7, look: [0.5, 0.3], fx3: at(24, -2.1, 1.1) },
            along(P(7, 2.1), P(24, 2.1), 6),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        11,
        ball(
          with_(
            { sx: 1.26, sy: 0.78, tilt: 7, look: [0.5, 0.3], fx3: at(24, -2.1, 1) },
            along(P(7, 2.1), P(24, 2.1), 6),
          ),
        ),
        {
          ease: 'in',
        },
      ),
      key(12, undefined, { swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF } }),
      key(
        13,
        ball(with_({ sx: 1.18, sy: 0.84, face: { x: -0.9, sx: 0.6 } }, { from: P(0, 2.1), to: P(3, 2.1) })),
        {
          ease: 'step',
          swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF },
          z: { grabLine: OVER_FACE, tip: OVER_FACE + 0.1 },
        },
      ),
      key(
        14,
        ball(
          with_(
            { sx: 1.26, sy: 0.78, tilt: -7, face: LOOK_BACK, fx3: { ...at(-16, -2.1, 0.9), sx: -0.9 } },
            { from: P(0, 2.1), to: P(-16, 2.1), near: 180 },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF, fxBack: 'skimSmear' },
          z: {},
        },
      ),
      key(
        15,
        ball(
          with_(
            {
              sx: 1.32,
              sy: 0.74,
              tilt: -7,
              face: LOOK_BACK,
              look: [0.5, 0.3],
              fx3: { ...at(-24, -2.1, 1.1), sx: -1.1 },
            },
            along(P(-7, 2.1), P(-24, 2.1), 6, 180),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        16,
        ball(
          with_(
            {
              sx: 1.26,
              sy: 0.78,
              tilt: -7,
              face: LOOK_BACK,
              look: [0.5, 0.3],
              fx3: { ...at(-24, -2.1, 1), sx: -1 },
            },
            along(P(-7, 2.1), P(-24, 2.1), 6, 180),
          ),
        ),
        {
          ease: 'inOut',
        },
      ),
      key(17, undefined, { swaps: { ...FOCUS, grabLine: 'lineWave', tip: 'tip' } }),
      key(
        22,
        ball(
          with_(
            { sx: 0.92, sy: 1.1, tilt: 4, face: LOOK_BACK, look: [0.4, 0.2] },
            { from: P(0, 3), to: P(-15, 4), near: 180 },
          ),
        ),
      ),
      key(
        30,
        ball(
          with_(
            { sx: 1.1, sy: 0.92, face: { x: -0.5, sx: -0.75 } },
            { from: P(0, 3), to: P(-6, 3.5), near: 180 },
          ),
        ),
        {
          ease: 'inOut',
          swaps: { ...HALF, grabLine: 'line', tip: 'tip', mouth: 'mouthSet' },
        },
      ),
      key(40, ball(with_({ sx: 0.97, sy: 1.03 }, coil(STAND, 180, 1.5))), { ease: 'out' }),
      key(42, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(51, ball(STAND)),
    ],
  },
  dsmashCharge: charging(HOLD_FLAT),
  /** Getup attack (17-18 in front, 25-26 behind; intangible to 26): from lying flat, the claw spun both ways. */
  getupAttack: {
    length: 45,
    active: [
      [17, 18],
      [25, 26],
    ],
    keys: [
      key(0, ball({ sx: 1.42, sy: 0.56, face: { y: 0.75 } }), {
        ease: 'inOut',
        swaps: { ...HALF, mouth: 'mouthSet', ...FLAT_FUR },
      }),
      key(
        12,
        ball(with_({ sx: 1.24, sy: 0.74, face: { y: 0.35 } }, coil({ sx: 1.24, sy: 0.74 }, 170, 6.5))),
        {
          ease: 'in',
          swaps: { ...EFFORT, ...FLAT_FUR, grabLine: 'line', tip: 'tip' },
        },
      ),
      // Round the front as on 21: drawn in short, then over the ball as it passes.
      key(13, ball(with_({ sx: 1.2, sy: 0.8 }, coil({ sx: 1.2, sy: 0.8 }, 170, 1))), { ease: 'linear' }),
      key(
        14,
        ball(with_({ sx: 1.16, sy: 0.84, face: { x: 0.9, sx: 0.6 } }, { from: P(0, 3), to: P(2, 3) })),
        {
          ease: 'linear',
          z: { grabLine: OVER_FACE, tip: OVER_FACE + 0.1 },
        },
      ),
      key(
        16,
        ball(with_({ sx: 1.18, sy: 0.83, tilt: 7, fx3: at(7, -3, 0.7) }, { from: P(1, 3), to: P(7, 3) })),
        {
          ease: 'linear',
          swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF, fxBack: 'skimSmear' },
          z: {},
        },
      ),
      key(
        17,
        ball(
          with_(
            { sx: 1.22, sy: 0.8, tilt: 7, look: [0.5, 0.2], fx3: at(10, -3, 0.85) },
            along(P(4, 3), P(10.5, 3), 4),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        18,
        ball(
          with_(
            { sx: 1.18, sy: 0.83, tilt: 7, look: [0.5, 0.2], fx3: at(10, -3, 0.8) },
            along(P(4, 3), P(10.5, 3), 4),
          ),
        ),
        {
          ease: 'in',
        },
      ),
      key(19, undefined, { swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF } }),
      key(
        21,
        ball(with_({ sx: 1.14, sy: 0.86, face: { x: -0.9, sx: 0.6 } }, { from: P(0, 3), to: P(2, 2.5) })),
        {
          ease: 'step',
          z: { grabLine: OVER_FACE, tip: OVER_FACE + 0.1 },
        },
      ),
      key(
        22,
        ball(
          with_(
            { sx: 1.16, sy: 0.84, tilt: -3, face: { x: -0.9, sx: -0.62 } },
            { from: P(0, 3), to: P(-2.4, 2.8), near: 180 },
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        23,
        ball(
          with_(
            { sx: 1.18, sy: 0.83, tilt: -7, face: LOOK_BACK, fx3: { ...at(-7, -3, 0.7), sx: -0.7 } },
            { from: P(0, 3), to: P(-6, 3), near: 180 },
          ),
        ),
        {
          ease: 'linear',
          z: {},
        },
      ),
      key(24, undefined, { swaps: { ...YELL, grabLine: 'line', tip: 'tip', ...PUFF, fxBack: 'skimSmear' } }),
      key(
        25,
        ball(
          with_(
            {
              sx: 1.22,
              sy: 0.8,
              tilt: -7,
              face: LOOK_BACK,
              look: [0.5, 0.2],
              fx3: { ...at(-10, -3, 0.85), sx: -0.85 },
            },
            along(P(-4, 3), P(-10.5, 3), 4, 180),
          ),
        ),
        {
          ease: 'linear',
        },
      ),
      key(
        26,
        ball(
          with_(
            {
              sx: 1.18,
              sy: 0.83,
              tilt: -7,
              face: LOOK_BACK,
              look: [0.5, 0.2],
              fx3: { ...at(-10, -3, 0.8), sx: -0.8 },
            },
            along(P(-4, 3), P(-10.5, 3), 4, 180),
          ),
        ),
        {
          ease: 'inOut',
        },
      ),
      key(27, undefined, { swaps: { ...FOCUS, grabLine: 'line', tip: 'tip' } }),
      key(34, ball(with_({ sx: 0.95, sy: 1.06, face: { x: -0.4, sx: 0.8 } }, coil(STAND, 180, 1.5))), {
        ease: 'out',
        swaps: { ...HALF, ...AWAY, mouth: 'mouthSet' },
      }),
      key(38, undefined, { swaps: { ...CALM, ...AWAY } }),
      key(45, ball(STAND)),
    ],
  },
  /** Bristle (5-7 strong, 8-24 lingering): he sucks himself in, then every hair stands on end. */
  nair: {
    length: 39,
    active: [
      [5, 7],
      [8, 24],
    ],
    swaps: FOCUS,
    keys: [
      key(0, ball({ float: true }), { ease: 'out' }),
      key(
        3,
        ball({ sx: 0.78, sy: 0.8, float: true, look: [0.2, 0], cross: 0.35, fx3: at(0, -CENTRE, 0.6) }),
        {
          ease: 'out',
          swaps: { ...EFFORT, ...FLAT_FUR },
        },
      ),
      key(
        5,
        ball({ sx: 1.18, sy: 1.18, float: true, puff: 1.16, look: [0, 0], fx3: at(0, -CENTRE, 1), hair: 0 }),
        {
          ease: 'inOut',
          swaps: { ...YELL, ...BRISTLE, fxBack: 'bristleRing' },
        },
      ),
      key(8, ball({ sx: 1.08, sy: 1.08, float: true, puff: 1.12, fx3: at(0, -CENTRE, 1.14), hair: 0 }), {
        ease: 'linear',
        swaps: { ...YELL, ...BRISTLE },
      }),
      key(16, ball({ sx: 1.05, sy: 1.07, float: true, puff: 1.1, tilt: 3, hair: 4 }), {
        ease: 'inOut',
        swaps: { ...FIERCE, ...BRISTLE },
      }),
      key(24, ball({ sx: 1.05, sy: 1.04, float: true, puff: 1.08, tilt: -2, hair: -4 }), { ease: 'inOut' }),
      key(25, undefined, { swaps: { ...HALF, ...PUFF, mouth: 'mouthO' } }),
      key(31, ball({ sx: 0.95, sy: 1.03, float: true, look: [0.3, 0.4], hair: 14 }), {
        swaps: { ...FALL_FUR, ...CALM },
      }),
      key(39, ball({ float: true, look: [0.3, 0.4], hair: 12 })),
    ],
  },
  /** Lash (9-11): the claw whips forward 21 units. */
  fair: whip({
    length: 41,
    active: [9, 11],
    line: along(P(9, 5), P(21, 5), 7),
    windup: { ...WIND, float: true, tilt: -20 },
    strike: { ...LUNGE, float: true, x: 1.1, tilt: 16 },
    coilDir: -120,
    recover: 26,
    smear: 'thrustSmear',
    size: 0.62,
  }),
  /** Back Lash (9-11): the claw cracks behind him, 21 units back. */
  bair: whip({
    length: 39,
    active: [9, 11],
    // Cracked back over the top from the forward coil, the short way round.
    line: along(P(-9, 5), P(-21, 5), 7, -180),
    windup: {
      float: true,
      x: 0.8,
      sx: 0.86,
      sy: 1.14,
      tilt: 14,
      face: { x: -0.8, sx: -0.8 },
      look: [0.5, 0],
    },
    strike: { float: true, x: -1.3, sx: 1.22, sy: 0.85, tilt: -14, face: LOOK_BACK, look: [0.5, 0.05] },
    coilDir: -60,
    recover: 26,
    smear: 'thrustSmear',
    size: 0.62,
  }),
  /** Whirl (6-10): the claw twirls straight up over his head at 17 units. */
  uair: {
    length: 33,
    active: [[6, 10]],
    swaps: FOCUS,
    keys: [
      key(0, ball({ float: true }), { ease: 'out' }),
      key(
        3,
        ball(with_({ float: true, sx: 1.2, sy: 0.82, look: [0.2, -0.5] }, coil({ float: true }, -60, 6.4))),
        {
          ease: 'linear',
          swaps: { ...FIERCE, ...SPIN },
        },
      ),
      key(
        5,
        ball(
          with_(
            { float: true, sx: 0.88, sy: 1.14, look: [0, -0.7] },
            { from: P(0.5, 5), to: P(1.5, 14), near: -90 },
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...SPIN, ...RISE_FUR },
        },
      ),
      key(
        6,
        ball(
          with_(
            { float: true, sx: 0.8, sy: 1.26, look: [0, -0.75], fx3: { ...at(0, -17, 0.5, -90) } },
            along(P(0, 11), P(0, 17), 5, -90),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...SPIN, ...RISE_FUR, fxBack: 'thrustSmear' },
        },
      ),
      key(
        8,
        ball(
          with_(
            { float: true, sx: 0.86, sy: 1.17, look: [0, -0.75], fx3: { ...at(0, -17.3, 0.45, -90) } },
            along(P(0, 11), P(0, 17.4), 5, -90),
          ),
        ),
        {
          ease: 'linear',
          swaps: { ...YELL, ...SPIN, ...RISE_FUR },
        },
      ),
      key(
        10,
        ball(with_({ float: true, sx: 0.9, sy: 1.12, look: [0, -0.7] }, along(P(0, 11), P(0, 17), 5, -90))),
        { ease: 'out' },
      ),
      key(
        13,
        ball(
          with_(
            { float: true, sx: 1.06, sy: 0.95, look: [-0.2, -0.4] },
            { from: P(0, 5), to: P(-5, 14), near: -110 },
          ),
        ),
        {
          ease: 'inOut',
          swaps: { ...FOCUS, ...WHIP },
        },
      ),
      key(24, ball(with_({ float: true, look: [0.3, 0.3] }, coil({ float: true }, -120, 3))), {
        ease: 'out',
        swaps: { ...HALF, ...GRAB, mouth: 'mouthSet' },
      }),
      key(26, undefined, { swaps: { ...FALL_FUR, ...AWAY, ...CALM } }),
      key(33, ball({ float: true, look: [0.3, 0.4], hair: 12 })),
    ],
  },
  /** Candy Drop (12-14 spike, 15-24): stamps a hard peppermint down beneath him with both feet. */
  dair: {
    length: 47,
    active: [
      [12, 14],
      [15, 24],
    ],
    swaps: FIERCE,
    keys: [
      key(0, ball({ float: true }), { ease: 'out' }),
      key(
        8,
        ball({
          float: true,
          sx: 1.16,
          sy: 0.84,
          y: -1.2,
          look: [0.1, 0.6],
          fx1: at(0, -2.4, 0.8),
          footB: [-1.6, -3.6],
          footF: [1.2, -3.6],
          hair: 18,
        }),
        {
          ease: 'in',
          swaps: { ...FOCUS, prop: 'candy', ...FEET },
          z: { prop: 0.5 },
        },
      ),
      key(
        11,
        ball({
          float: true,
          sx: 0.86,
          sy: 1.16,
          y: -1.0,
          look: [0, 0.65],
          fx1: at(0, 0.8, 1),
          footB: [-1.5, -1.3],
          footF: [1.1, -1.3],
          hair: 20,
        }),
        {
          ease: 'linear',
        },
      ),
      key(
        12,
        ball({
          float: true,
          sx: 0.78,
          sy: 1.28,
          y: -0.6,
          look: [0, 0.65],
          fx1: at(0, 2, 1.1),
          footB: [-1.5, -0.3],
          footF: [1.1, -0.3],
          fx3: at(0, 2.2, 0.62, 90),
          hair: 24,
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, prop: 'candy', ...FALL_FUR, ...FEET, fxBack: 'thrustSmear' },
        },
      ),
      key(
        14,
        ball({
          float: true,
          sx: 0.84,
          sy: 1.2,
          y: -0.6,
          look: [0, 0.65],
          fx1: at(0, 2, 1.1),
          footB: [-1.5, -0.3],
          footF: [1.1, -0.3],
          fx3: at(0, 2, 0.55, 90),
          hair: 24,
        }),
        {
          ease: 'linear',
        },
      ),
      key(
        15,
        ball({
          float: true,
          sx: 0.92,
          sy: 1.1,
          y: -1.0,
          look: [0, 0.6],
          fx1: at(0, 1.2, 1.05),
          footB: [-1.5, -1.1],
          footF: [1.1, -1.1],
          hair: 22,
        }),
        {
          ease: 'linear',
          swaps: { ...FIERCE, prop: 'candy', ...FALL_FUR, ...FEET },
        },
      ),
      key(
        24,
        ball({
          float: true,
          sx: 0.96,
          sy: 1.04,
          y: -1.0,
          look: [0, 0.5],
          fx1: at(0, 1, 1.05),
          footB: [-1.5, -1.3],
          footF: [1.1, -1.3],
          hair: 18,
        }),
        { ease: 'in' },
      ),
      key(
        30,
        ball({
          float: true,
          look: [0, 0.3],
          fx1: at(0, -2.6, 0.5),
          footB: [-1.8, -1.4],
          footF: [1.4, -1.4],
          hair: 6,
        }),
        {
          ease: 'out',
          swaps: { ...HALF, prop: 'candy', ...FEET, mouth: 'mouthSmile' },
        },
      ),
      key(31, undefined, { swaps: { ...CALM, ...FALL_FUR }, z: {} }),
      key(47, ball({ float: true, look: [0.3, 0.4], hair: 12 })),
    ],
  },
  /** Grabber Grab: a tether grab whose claw flies out over frames 12-14 and catches until 17. */
  grab: tether({
    length: 57,
    out: [
      [12, P(20, 6)],
      [13, P(38, 6)],
      [14, TETHER],
    ],
    hold: 17,
  }),
  /** Dash grab: the same tether, a little later (14, then 15-19). */
  dashGrab: tether({
    length: 63,
    out: [
      [14, P(22, 6)],
      [15, TETHER],
    ],
    hold: 19,
  }),
  /** Pivot grab: turns round from the slide, then fires the tether (15, then 16-20). */
  pivotGrab: tether({
    length: 65,
    out: [
      [15, P(22, 6)],
      [16, TETHER],
    ],
    hold: 20,
    turnFrom: 0,
  }),
  /** Holding the catch in the claw, rocking against its weight. */
  grabHold: {
    length: 40,
    loop: true,
    swaps: { ...FOCUS, ...CLAMP, ...FEET },
    keys: [
      key(0, ball(with_({ x: -0.3, y: -0.3, sx: 1.05, sy: 0.96, tilt: -5, look: [0.5, 0.1], ...DUG }, HOLD))),
      key(
        20,
        ball(
          with_(
            { x: -0.1, y: -0.3, sx: 0.98, sy: 1.03, tilt: -2, look: [0.45, 0.05], ...DUG },
            { ...HOLD, to: [HELD[0] + 0.3, HELD[1] - 0.2] },
          ),
        ),
      ),
    ],
  },
  /** Squeeze: the claw tightens (pummel on frame 1). */
  pummel: {
    length: 5,
    active: [[1, 1]],
    swaps: { ...EFFORT, ...GRAB, ...FEET },
    keys: [
      // The engine starts a pummel on frame 1 and holds it there through the hitlag, so the squeeze is on 1.
      key(
        1,
        ball(
          with_(
            { x: 0.4, sx: 1.22, sy: 0.84, tilt: 4, look: [0.5, 0.1], ...DUG },
            { ...HOLD, to: [HELD[0] - 1, HELD[1]] },
          ),
        ),
        { ease: 'out' },
      ),
      key(3, ball(with_({ x: -0.4, y: -0.3, sx: 0.96, sy: 1.05, tilt: -7, look: [0.5, 0.1], ...DUG }, HOLD))),
      key(5, ball(with_({ x: -0.3, y: -0.3, sx: 1.05, sy: 0.96, tilt: -5, look: [0.5, 0.1], ...DUG }, HOLD))),
    ],
  },
  /** Fling (release on 14): reels the catch in, then whips it away in front. */
  fthrow: throwClip({
    length: 33,
    release: 14,
    cast: RUN_FUR,
    path: [
      [6, { x: -1.0, sx: 0.86, sy: 1.14, tilt: -14 }, { from: P(1, 6), to: P(6.5, 7) }],
      [12, { x: 1.3, sx: 1.22, sy: 0.84, tilt: 12 }, { from: P(2, 6), to: P(14, 8) }],
      [16, { x: 1.7, sx: 1.18, sy: 0.88, tilt: 14, look: [0.5, -0.1] }, { from: P(2, 6), to: P(22, 9) }],
    ],
  }),
  /** Swing-Around (release on 32): swings the catch round over his head and lets go behind him. */
  bthrow: throwClip({
    length: 55,
    release: 32,
    cast: PUFF,
    path: [
      [8, { sx: 1.2, sy: 0.85, x: 0.6, tilt: 5 }, { from: P(1, 6), to: P(12, 4), near: 0 }],
      [16, { sx: 0.88, sy: 1.14, tilt: 6, look: [0.3, -0.6] }, { from: P(0, 6), to: P(6, 16), near: -60 }],
      [
        24,
        { sx: 0.84, sy: 1.18, tilt: -4, look: [-0.4, -0.6] },
        { from: P(0, 6), to: P(-6, 16), near: -120 },
      ],
      [
        32,
        { x: -1.1, sx: 1.22, sy: 0.84, tilt: -15, face: LOOK_BACK },
        { from: P(-1, 6), to: P(-14, 7), near: -175 },
      ],
      [
        38,
        { x: -0.6, sx: 1.06, sy: 0.95, tilt: -6, face: LOOK_BACK },
        { from: P(-1, 6), to: P(-18, 4), near: -185 },
      ],
    ],
  }),
  /** Upward Whip (release on 18): cracks the catch straight up. */
  uthrow: throwClip({
    length: 41,
    release: 18,
    cast: RISE_FUR,
    path: [
      [8, { sx: 1.32, sy: 0.7, look: [0.4, -0.3], face: { y: 0.3 } }, { from: P(1, 5), to: P(9.5, 4) }],
      [16, { sx: 0.86, sy: 1.18, look: [0.1, -0.7] }, { from: P(0.5, 6), to: P(3, 16), near: -80 }],
      [20, { y: -0.8, sx: 0.78, sy: 1.28, look: [0, -0.7] }, { from: P(0, 6), to: P(0, 24), near: -90 }],
    ],
  }),
  /** Bounce (release on 22): hops onto the catch, stamps on it and bounces off. */
  dthrow: throwClip({
    length: 43,
    release: 22,
    cast: PUFF,
    feet: [8, 34],
    path: [
      [8, { sx: 1.34, sy: 0.68, face: { y: 0.3 }, footB: [-3, 0], footF: [2.6, 0] }, HOLD],
      [
        15,
        {
          x: 6,
          y: -9.6,
          sx: 0.84,
          sy: 1.18,
          look: [0.3, 0.6],
          footB: [4.6, -8.0, 20],
          footF: [7.6, -7.8, 20],
        },
        { from: P(6, 13), to: P(10, 8) },
      ],
      [
        21,
        {
          x: 9,
          y: -6.4,
          sx: 1.4,
          sy: 0.66,
          look: [0, 0.6],
          face: { y: 0.4 },
          footB: [7.4, -6.2],
          footF: [10.8, -6.2],
        },
        { from: P(9, 10), to: P(10, 7) },
      ],
      [
        27,
        {
          x: 4,
          y: -7.6,
          sx: 0.86,
          sy: 1.16,
          tilt: -12,
          look: [0.2, 0.4],
          footB: [2.6, -6.2, 30],
          footF: [5.4, -6, 30],
        },
        { from: P(4, 10), to: P(6, 8) },
      ],
      [34, { sx: 1.26, sy: 0.78, face: { y: 0.2 }, footB: [-2.6, 0], footF: [2.4, 0] }, coil(STAND, -10, 3)],
    ],
  }),
};
