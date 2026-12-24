import { pointOf, type Pose } from '../../../render/rig/author';
import type { AnimClip, BonePose, Ease, Key } from '../../../render/rig/types';
import { JET_TIP } from './parts';
import {
  AIR,
  ANGRY,
  ARMS_IN_FRONT,
  BLINK,
  CROUCH,
  FIST_B,
  FIST_F,
  FISTS,
  FRONT_ARM_IN_FRONT,
  NO_BODY,
  SIDE_ANGRY,
  SIDE_SHOUT,
  STAND,
  TUCK,
  UP,
  ball,
  feet,
  flame,
  hands,
  key,
  mix,
  BALL,
  type Pt,
} from './poses';
import { FOOT, HAND, rig } from './rig';

/**
 * Fireboy's moves. Frames use Smash numbering (frame 1 = first frame of the move, length = FAF - 1). Each
 * strike pose is keyed from the frame before the first active frame through the last active frame, so the
 * striking limb or flame covers the hitbox centre whether the engine counts from 0 or from 1.
 */

type Swaps = Record<string, string | null>;

/**
 * Fire streaking from a limb's end in `pose` (the hand, or the foot of a leg) to `to`: the jet's round hot
 * head sits on `to`, at the hitbox, and its tongues trail back until they touch the limb.
 */
function streak(pose: Pose, limb: 'foreF' | 'foreB' | 'shinF', to: Pt, r: number): BonePose {
  const [x, y] = pointOf(rig, pose, limb, 0, limb === 'shinF' ? FOOT : HAND);
  const s = r / BALL;
  const back = (Math.atan2(y - to[1], x - to[0]) * 180) / Math.PI;
  return { x: to[0], y: to[1], rot: back + 90, sx: s, sy: Math.hypot(x - to[0], y - to[1]) / JET_TIP };
}

/**
 * A strike's fire burning out after the hit: the jet `b` carried `push` further along and scaled by `k`, keeping
 * its angle so the tween from the strike never swings it round.
 */
function fade(b: BonePose, k: number, push: Pt = [0.6, 0]): BonePose {
  return { ...b, x: (b.x ?? 0) + push[0], y: (b.y ?? 0) + push[1], sx: (b.sx ?? 1) * k, sy: (b.sy ?? 1) * k };
}

/**
 * Holds `pose` from `from` to `to` (the active window), with the strike's swaps and draw order. `out` eases the
 * recovery after it: 'linear' where easing out would swing a limb too far in the first frame after the hit.
 */
function strike(
  from: number,
  to: number,
  pose: Pose,
  swaps: Swaps,
  z?: Record<string, number>,
  out: Ease = 'out',
): Key[] {
  return [key(from, pose, { ease: 'linear', swaps, ...(z ? { z } : {}) }), key(to, pose, { ease: out })];
}

/** Ends the strike: swaps and draw order back to the clip's. */
const done = (frame: number) => key(frame, undefined, { swaps: {}, z: {} });

/** Standing with the feet apart, ready to hit. */
const READY = hands(
  feet({ hip: { y: 0.35 }, body: { rot: 4 } }, [-0.75, 0], [0.85, 0], true),
  [-0.8, -3.0],
  [-0.1, -3.4],
);

/** A ground stance leaning by `rot` with the hips lowered by `drop`. */
const stance = (rot: number, drop: number, back: number, front: number, extra: Pose = {}): Pose =>
  feet(mix({ body: { rot }, hip: { y: drop } }, extra), [back, 0], [front, 0], true);

const stretch = (bones: string[], s: number): Pose => Object.fromEntries(bones.map((b) => [b, { sy: s }]));
const FRONT_ARM = ['armF', 'foreF'];
const BACK_ARM = ['armB', 'foreB'];

/**
 * Jabs punch at chest height, under the head, so the fire climbing to the hitbox never crosses the face. The back
 * fist waits at the hip with its elbow down, so the second jab drives it straight out instead of over the shoulder.
 */
const JAB1 = hands(
  hands(stance(10, 0.35, -0.75, 0.95, { body: { x: 0.7 }, ...stretch(FRONT_ARM, 1.5) }), [-1.3, -2.6], null),
  null,
  [3.4, -5.2],
  -1,
);
const JAB2 = hands(
  stance(12, 0.35, -0.7, 1.0, { body: { x: 0.8 }, ...stretch(BACK_ARM, 1.6) }),
  [2.9, -3.2],
  [-0.2, -2.9],
  -1,
);
/** The finisher kick: leaning back off the planted back foot, fists up, the front foot snapped out level. */
const JAB3_GUARD = hands(
  feet(mix({ body: { rot: -12, x: -0.2 }, hip: { y: 0.2 } }), [-0.8, 0], [0.6, 0], true),
  [0.6, -4.6],
  [1.4, -4.9],
  -1,
);
const JAB3 = mix(JAB3_GUARD, { thighF: { rot: -112 }, shinF: { rot: -6 } });
const JAB3_FX = streak(JAB3, 'shinF', [6.4, -5.7], 2.3);

const JAB1_FX = streak(JAB1, 'foreF', [6.5, -9], 1.6);
const JAB2_FX = streak(JAB2, 'foreB', [5.9, -5.8], 1.5);

const FTILT = hands(
  feet(mix({ body: { rot: -14 }, hip: { y: 0.15 } }), [-0.7, 0], [0.9, 0], true),
  [-1.9, -4.7],
  [-0.9, -5.1],
);
const FTILT_LEG = mix(FTILT, { thighF: { rot: -128 }, shinF: { rot: -4 } });
const FTILT_FX = streak(FTILT_LEG, 'shinF', [9, -7], 1.8);
const FTILT_KICK = mix(FTILT_LEG, { fx1: FTILT_FX });

const DTILT = mix(
  hands(
    feet({ hip: { y: 1.25 }, body: { rot: 10 }, neck: { y: 0.3 } }, [-0.9, 0], [0.4, 0], true),
    [-1.5, -0.3],
    [0.7, -1.1],
  ),
  { thighF: { rot: -92 }, shinF: { rot: -2 } },
);
/** The flame skimming the floor from the low kick, its head resting on the floor line. */
const DTILT_FX = streak(DTILT, 'shinF', [7.4, -2.6], 1.4);

/** Smash wind-up: coiled back over the loaded back leg, both fists drawn back by the hip. */
const WIND = hands(
  stance(-28, 0.85, -1.5, 1.0, { body: { x: -0.8 }, neck: { rot: 8 } }),
  [-2.4, -3.0],
  [-1.9, -3.6],
);

/** The smash: lunging onto the front foot, back leg straight, both palms driven out together into the burst. */
const FSMASH = hands(
  stance(22, 0.55, -2.3, 2.0, {
    body: { x: 1.6 },
    neck: { rot: 2 },
    ...stretch([...FRONT_ARM, ...BACK_ARM], 1.8),
  }),
  [4.2, -4.6],
  [4.6, -5.2],
  -1,
);
const FSMASH_FX = streak(FSMASH, 'foreF', [11.5, -8.5], 3.2);
const FSMASH_FX2 = streak(FSMASH, 'foreB', [6.4, -8.2], 1.8);

/** Fireball release: weight on the front foot, back leg pushing off, open hand thrust out at shoulder height. */
const THROW = hands(
  stance(14, 0.45, -1.4, 1.5, { body: { x: 1.3 }, neck: { rot: 2 }, ...stretch(FRONT_ARM, 1.35) }),
  [-1.2, -2.6],
  [3.4, -3.7],
  -1,
);

const nairKeys: Key[] = [];
for (let f = 2; f <= 24; f += 2) {
  const t = ((f - 2) / 22) * 720;
  const orbit = (i: number) => {
    const a = ((t + i * 120) * Math.PI) / 180;
    return ball(Math.cos(a) * 5.4, -6 + Math.sin(a) * 5.4, 1.9, t + i * 120 + 90);
  };
  nairKeys.push(
    key(f, mix(TUCK, { body: { rot: t }, fx1: orbit(0), fx2: orbit(1), fx3: orbit(2) }), {
      ease: 'linear',
      ...(f === 2 ? { swaps: { fx1: 'fxBall', fx2: 'fxBall', fx3: 'fxBall', face: 'faceFrontShout' } } : {}),
    }),
  );
}

const FAIR_WIND = mix(TUCK, {
  body: { rot: -18 },
  armF: { rot: -170 },
  foreF: { rot: -20 },
  armB: { rot: 170 },
  foreB: { rot: 20 },
  fx2: ball(-0.6, -11.5, 1.2, -90),
});
const FAIR = (r: number, fx: ReturnType<typeof ball>): Pose =>
  hands(
    mix(AIR, {
      body: { rot: 24 },
      thighF: { rot: -50 },
      shinF: { rot: 60 },
      ...stretch([...FRONT_ARM, ...BACK_ARM], 1.3),
      fx1: fx,
    }),
    [2.2, -2.4 - r],
    [2.6, -2.8 - r],
    1,
  );

const BAIR = mix(AIR, {
  body: { rot: 22 },
  head: { sx: -1 },
  thighB: { rot: 118 },
  shinB: { rot: -6 },
  thighF: { rot: -40 },
  shinF: { rot: 70 },
  armF: { rot: -40 },
  armB: { rot: -60 },
  fx1: flame(-5.6, -5.7, 2.6, 188, 1.2),
});

const DAIR = mix(AIR, {
  body: { sx: 0.94, sy: 1.08 },
  thighF: { rot: -4 },
  shinF: { rot: 0 },
  thighB: { rot: 4 },
  shinB: { rot: 0 },
  armF: { rot: -140 },
  foreF: { rot: -20 },
  armB: { rot: 140 },
  foreB: { rot: 20 },
  fx1: flame(0.5, -1.4, 2.8, 90, 1.3),
});

const GRAB = hands(
  stance(14, 0.4, -1.0, 1.4, { body: { x: 0.9 }, ...stretch([...FRONT_ARM, ...BACK_ARM], 1.9) }),
  [4.2, -5.0],
  [4.6, -5.6],
  -1,
);
const DASH_GRAB = hands(
  stance(22, 0.6, -1.4, 1.9, { body: { x: 2.2 }, ...stretch([...FRONT_ARM, ...BACK_ARM], 2.2) }),
  [6.2, -5.4],
  [6.7, -6.0],
  -1,
);
const HOLD = hands(stance(6, 0.3, -0.7, 0.8), [1.7, -4.0], [2.0, -3.5], -1);

/**
 * Fire Ball's dash: rolled into the ball 3.8 ahead. The hips ride up inside the head and the feet stay planted, as
 * in the rolls' `ROLL_TUCK`, so the legs don't sink through the floor on the frame he balls up.
 */
const DASH_BALL = hands(
  feet(
    { body: { x: 3.8, y: 2.46 }, hip: { y: -1.6 }, neck: { y: 1.6 }, head: { sx: 1.08, sy: 0.94 } },
    [3.0, 0],
    [4.7, 0],
    true,
  ),
  [2.45, -0.6],
  [5.3, -0.7],
);

const LIE = feet(
  { body: { rot: -90, y: 2.35, x: 0.6 }, neck: { rot: -10 }, armF: { rot: -40 }, armB: { rot: 60 } },
  [3.7, 0],
  [4.6, 0],
);

export const attacks: Record<string, AnimClip> = {
  jab: {
    active: [[3, 4]],
    length: 16,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'out' }),
      ...strike(2, 4, mix(JAB1, { fx1: JAB1_FX }), { ...FIST_F, fx1: 'fxJet' }, FRONT_ARM_IN_FRONT),
      key(7, mix(JAB1, { fx1: fade(JAB1_FX, 0.3) }), { ease: 'inOut' }),
      done(8),
      key(16, READY),
    ],
  },
  jab2: {
    active: [[3, 4]],
    length: 18,
    swaps: ANGRY,
    keys: [
      key(0, mix(JAB1, { body: { rot: 6 } }), { ease: 'linear' }),
      ...strike(2, 4, mix(JAB2, { fx1: JAB2_FX }), { ...FIST_B, fx1: 'fxJet' }, ARMS_IN_FRONT),
      key(7, mix(JAB2, { fx1: fade(JAB2_FX, 0.3) }), { ease: 'inOut' }),
      done(8),
      key(18, READY),
    ],
  },
  jab3: {
    active: [[5, 7]],
    length: 31,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'in' }),
      key(3, mix(JAB3_GUARD, { thighF: { rot: -85 }, shinF: { rot: 80 } }), { ease: 'in', swaps: FISTS }),
      ...strike(4, 7, mix(JAB3, { fx1: JAB3_FX }), { ...FISTS, fx1: 'fxJet', face: 'faceFrontShout' }),
      key(11, mix(JAB3, { thighF: { rot: -100 }, fx1: { ...JAB3_FX, x: 7.2, sx: 0.08, sy: 0.08 } }), {
        ease: 'inOut',
      }),
      done(12),
      key(18, mix(JAB3_GUARD, { thighF: { rot: -40 }, shinF: { rot: 60 } }), { ease: 'inOut' }),
      key(31, STAND),
    ],
  },
  ftilt: {
    active: [[6, 8]],
    length: 27,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(3, mix(FTILT, { thighF: { rot: -75 }, shinF: { rot: 105 } }), { ease: 'linear' }),
      ...strike(5, 8, FTILT_KICK, { fx1: 'fxJet', face: 'faceFrontShout' }, {}),
      key(12, mix(FTILT_KICK, { fx1: fade(FTILT_FX, 0.25), thighF: { rot: -115 } }), { ease: 'inOut' }),
      done(13),
      key(18, mix(FTILT, { thighF: { rot: -40 }, shinF: { rot: 60 } }), { ease: 'inOut' }),
      key(27, STAND),
    ],
  },
  utilt: {
    active: [[5, 10]],
    length: 29,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(
        3,
        mix(stance(-10, 0.5, -0.8, 0.8), {
          neck: { rot: -26, y: 0.2 },
          armF: { rot: 20 },
          foreF: { rot: 60 },
          armB: { rot: -20 },
        }),
        { ease: 'in' },
      ),
      ...strike(
        4,
        10,
        hands(
          stance(6, 0.1, -0.6, 0.7, {
            neck: { rot: 18 },
            head: { sx: 0.92, sy: 1.16 },
            fx1: flame(1.7, -12.4, 2.5, -95, 1.6),
          }),
          [-1.6, -2.5],
          [1.9, -2.8],
        ),
        { fx1: 'fxJet', face: 'faceFrontShout' },
        { fx1: 0.5 },
      ),
      key(14, mix(stance(4, 0.15, -0.6, 0.7), { neck: { rot: 12 }, fx1: flame(2.0, -15, 0.6, -95) }), {
        ease: 'inOut',
      }),
      done(15),
      key(29, STAND),
    ],
  },
  dtilt: {
    active: [[5, 7]],
    length: 21,
    swaps: ANGRY,
    keys: [
      key(0, CROUCH, { ease: 'out' }),
      key(
        3,
        hands(
          feet({ hip: { y: 1.25 }, body: { rot: 6 }, neck: { y: 0.3 } }, [-0.9, 0], [0.4, 0], true),
          [-1.4, -0.3],
          [0.6, -1.2],
        ),
        { ease: 'in' },
      ),
      ...strike(
        4,
        7,
        mix(DTILT, { fx1: DTILT_FX }),
        { fx1: 'fxJet', face: 'faceFrontShout' },
        undefined,
        'linear',
      ),
      key(10, mix(CROUCH, { thighF: { rot: -70 }, fx1: fade(DTILT_FX, 0.3, [-1, -0.2]) }), { ease: 'inOut' }),
      done(11),
      key(21, CROUCH),
    ],
  },
  dashAttack: {
    active: [[6, 18]],
    length: 37,
    swaps: SIDE_ANGRY,
    keys: [
      key(0, hands(stance(16, 0.7, -1.0, 1.2), [-1.6, -3.4], [-0.8, -3.6]), { ease: 'in' }),
      ...strike(
        5,
        18,
        mix(AIR, {
          body: { rot: 32, x: 1.6, y: 1.3 },
          thighF: { rot: 30 },
          shinF: { rot: 40 },
          thighB: { rot: 55 },
          shinB: { rot: 20 },
          armF: { rot: 90 },
          armB: { rot: 30 },
          fx1: ball(6, -4, 3.4, 4),
        }),
        { fx1: 'fxBall', face: 'faceSideShout' },
        { fx1: 18.9 },
        'linear',
      ),
      key(22, mix(stance(10, 0.6, -0.9, 1.4), { fx1: ball(6.5, -3.6, 0.8, 4) }), { ease: 'inOut' }),
      done(23),
      key(30, undefined, { swaps: ANGRY }),
      key(37, STAND),
    ],
  },
  fsmash: {
    active: [[15, 17]],
    length: 49,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(3, mix(WIND, { body: { rot: -16 }, fx3: flame(-2.6, -3.4, 0.5) }), {
        ease: 'inOut',
        swaps: { ...FISTS, fx3: 'fxJet' },
        z: { fx3: 0.5 },
      }),
      key(11, mix(WIND, { fx3: flame(-2.9, -3.6, 1.1) }), { ease: 'linear' }),
      key(12, mix(WIND, { fx3: flame(-2.9, -3.6, 1.15) }), { ease: 'in' }),
      ...strike(
        14,
        17,
        mix(FSMASH, { fx1: FSMASH_FX, fx2: FSMASH_FX2, fx3: flame(-2.9, -3.6, 0.2) }),
        { face: 'faceFrontShout', fx1: 'fxJet', fx2: 'fxJet', fx3: null },
        ARMS_IN_FRONT,
      ),
      key(
        20,
        mix(FSMASH, {
          body: { rot: 26 },
          fx1: fade(FSMASH_FX, 1.12, [1.4, -0.2]),
          fx2: fade(FSMASH_FX2, 0.6, [1, 0]),
        }),
        {
          ease: 'inOut',
        },
      ),
      key(
        24,
        mix(FSMASH, {
          body: { rot: 18 },
          fx1: fade(FSMASH_FX, 0.2, [2.8, -0.3]),
          fx2: fade(FSMASH_FX2, 0.1, [1.6, 0]),
        }),
        {
          ease: 'inOut',
        },
      ),
      done(25),
      key(32, mix(READY, { body: { rot: 8 } }), { ease: 'inOut', swaps: ANGRY }),
      key(49, STAND),
    ],
  },
  usmash: {
    active: [[10, 14]],
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'out' }),
      key(7, mix(CROUCH, { head: { sx: 1.12, sy: 0.84 }, fx4: flame(0, -7, 1.2) }), {
        ease: 'in',
        swaps: { ...BLINK, fxBack: 'fxJet' },
      }),
      ...strike(
        9,
        14,
        hands(
          stance(0, 0, -0.7, 0.7, {
            body: { sx: 0.94, sy: 1.1 },
            fx1: flame(0, -15, 4.6, -90, 1.5),
            fx4: flame(0, -7, 0.2),
          }),
          [-2.3, -5.6],
          [2.3, -5.6],
          -1,
        ),
        { fx1: 'fxJet', face: 'faceFrontShout' },
        { fx1: 0.2 },
      ),
      key(20, mix(STAND, { fx1: flame(0, -17, 1, -90) }), { ease: 'inOut' }),
      done(21),
      key(43, STAND),
    ],
  },
  dsmash: {
    active: [
      [5, 7],
      [11, 13],
    ],
    length: 45,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'out' }),
      key(4, hands(stance(0, 0.4, -0.9, 0.9), [-0.6, -5.0], [1.2, -5.0], -1), { ease: 'in', swaps: FISTS }),
      ...strike(
        5,
        7,
        mix(hands(stance(10, 1.1, -1.0, 1.1), [1.6, -0.75], [2.1, -0.75]), {
          fx1: flame(9, -3.3, 2.8, -90, 1.4),
        }),
        { ...FISTS, fx1: 'fxJet', face: 'faceFrontShout' },
        {},
        'linear',
      ),
      key(
        9,
        mix(hands(stance(0, 0.8, -1.0, 1.0), [0.5, -1.0], [1.0, -1.2]), { fx1: flame(9, -1.4, 1.0, -90) }),
        { ease: 'inOut' },
      ),
      // The first flame burns out where it is as the second rises behind him.
      ...strike(
        11,
        13,
        mix(hands(stance(-10, 1.1, -1.1, 1.0), [-2.1, -0.75], [-1.6, -0.75]), {
          fx1: flame(9, -1.4, 0.2, -90),
          fx2: flame(-9, -3.3, 2.8, -90, 1.4),
        }),
        { ...FISTS, fx2: 'fxJet', face: 'faceFrontShout' },
        ARMS_IN_FRONT,
        'linear',
      ),
      key(17, mix(CROUCH, { fx2: flame(-9, -1.4, 0.8, -90) }), { ease: 'inOut' }),
      done(18),
      key(45, STAND),
    ],
  },
  nair: {
    active: [[3, 24]],
    length: 41,
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      ...nairKeys,
      key(25, undefined, { swaps: { face: 'faceFrontShout' } }),
      key(26, mix(TUCK, { body: { rot: 750 } }), { swaps: {} }),
      key(41, mix(AIR, { body: { rot: 720 } })),
    ],
  },
  fair: {
    active: [[14, 17]],
    length: 51,
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(10, FAIR_WIND, { ease: 'in', swaps: { fx2: 'fxBall' } }),
      key(13, FAIR(2.4, ball(6.4, -5.8, 4.0, 70)), {
        ease: 'linear',
        swaps: { fx1: 'fxBall', face: 'faceFrontShout' },
      }),
      key(15, FAIR(1.4, ball(7, -4.2, 4.4, 85)), { ease: 'linear' }),
      key(17, FAIR(0.8, ball(6.2, -6.0, 4.4, 95)), { ease: 'out' }),
      key(23, FAIR(0.4, ball(6.2, -1.6, 0.8, 110)), { ease: 'inOut' }),
      done(24),
      key(51, AIR),
    ],
  },
  bair: {
    active: [[6, 9]],
    length: 32,
    swaps: SIDE_ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(4, mix(TUCK, { body: { rot: 16 }, head: { sx: -1 }, thighB: { rot: 10 }, shinB: { rot: 100 } }), {
        ease: 'in',
      }),
      ...strike(5, 9, BAIR, { fx1: 'fxJet', face: 'faceSideShout' }, { fx1: 22 }),
      key(13, mix(BAIR, { thighB: { rot: 90 }, fx1: flame(-6, -5.8, 0.6, 188) }), { ease: 'inOut' }),
      done(14),
      key(20, mix(AIR, { head: { sx: -1 } }), { ease: 'inOut', swaps: ANGRY }),
      key(32, AIR),
    ],
  },
  uair: {
    active: [[4, 8]],
    length: 31,
    swaps: ANGRY,
    keys: [
      // Tucking in, then flipping back over into the kick: the tuck tips 50 degrees with the front knee already
      // opening, so the flip and the kick take 115 degrees in their one frame.
      key(0, AIR, { ease: 'in' }),
      key(2, mix(TUCK, { body: { rot: -50 }, shinF: { rot: 80 } }), { ease: 'linear' }),
      ...strike(
        3,
        8,
        mix(AIR, {
          body: { rot: -165 },
          thighF: { rot: -10 },
          shinF: { rot: 0 },
          thighB: { rot: 30 },
          shinB: { rot: 40 },
          fx1: flame(1.8, -11.6, 2.4, -88, 1.65),
        }),
        { fx1: 'fxJet', face: 'faceFrontShout' },
        { fx1: 0.5 },
        'linear',
      ),
      key(12, mix(TUCK, { body: { rot: -250 }, fx1: flame(2.2, -14, 0.6, -88) }), { ease: 'out' }),
      done(13),
      key(20, mix(AIR, { body: { rot: -360 } }), { ease: 'inOut' }),
      key(31, mix(AIR, { body: { rot: -360 } })),
    ],
  },
  dair: {
    active: [[14, 17]],
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(11, mix(TUCK, { body: { y: -0.8 }, armF: { rot: -150 }, armB: { rot: 150 } }), { ease: 'in' }),
      ...strike(13, 17, DAIR, { fx1: 'fxJet', face: 'faceFrontShout' }),
      key(22, mix(DAIR, { fx1: flame(0, 2, 0.6, 90) }), { ease: 'inOut' }),
      done(23),
      key(43, AIR),
    ],
  },
  grab: {
    active: [[6, 7]],
    length: 29,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(3, hands(stance(-4, 0.4, -0.8, 1.0), [-0.8, -2.2], [-0.5, -2.0]), { ease: 'linear' }),
      ...strike(5, 8, mix(GRAB, { fx1: ball(5.7, -5.9, 1.4, 0) }), { fx1: 'fxBall' }, ARMS_IN_FRONT),
      key(12, mix(GRAB, { body: { x: 0.6, rot: 10 }, fx1: ball(5.4, -5.8, 0.4, 0) }), { ease: 'inOut' }),
      done(13),
      key(29, STAND),
    ],
  },
  dashGrab: {
    active: [[9, 10]],
    length: 37,
    swaps: ANGRY,
    keys: [
      key(0, hands(stance(16, 0.6, -1.0, 1.2), [-1.4, -3.3], [-0.9, -3.5]), { ease: 'in' }),
      ...strike(8, 10, mix(DASH_GRAB, { fx1: ball(7.6, -6, 1.5, 0) }), { fx1: 'fxBall' }, ARMS_IN_FRONT),
      key(16, mix(DASH_GRAB, { body: { x: 1.4, rot: 14 }, fx1: ball(7.4, -5.8, 0.4, 0) }), { ease: 'inOut' }),
      done(17),
      key(37, STAND),
    ],
  },
  /** Plants against the slide, swings round to the new facing and lunges with both hands. */
  pivotGrab: {
    active: [[10, 11]],
    length: 36,
    swaps: ANGRY,
    keys: [
      key(0, hands(stance(-16, 0.5, -1.2, 1.0), [-2.0, -3.2], [-1.6, -3.5]), { ease: 'in' }),
      key(6, hands(stance(10, 0.6, -1.2, 1.4), [-0.8, -3.3], [-0.3, -3.6]), { ease: 'in' }),
      ...strike(
        10,
        11,
        mix(DASH_GRAB, { body: { x: 2.8 }, fx1: ball(9, -6.8, 1.7, 0) }),
        { fx1: 'fxBall' },
        ARMS_IN_FRONT,
      ),
      key(18, mix(DASH_GRAB, { body: { x: 1.8, rot: 14 }, fx1: ball(8.6, -6.4, 0.4, 0) }), { ease: 'inOut' }),
      done(19),
      key(36, STAND),
    ],
  },
  pummel: {
    active: [[2, 4]],
    length: 17,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in' }),
      ...strike(
        2,
        4,
        mix(HOLD, { body: { rot: 9 }, fx1: ball(2.7, -4.2, 1.7, 0) }),
        { fx1: 'fxBall', face: 'faceFrontShout' },
        ARMS_IN_FRONT,
      ),
      key(8, mix(HOLD, { fx1: ball(2.9, -4.3, 0.4, 0) }), { ease: 'inOut' }),
      done(9),
      key(17, HOLD),
    ],
  },
  fthrow: {
    active: [[11, 13]],
    length: 29,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'inOut' }),
      key(8, hands(stance(-10, 0.4, -0.9, 0.8), [0.9, -4.1], [1.2, -3.8], -1), { ease: 'in' }),
      ...strike(
        11,
        13,
        mix(
          hands(
            stance(16, 0.4, -1.0, 1.4, stretch([...FRONT_ARM, ...BACK_ARM], 1.4)),
            [3.4, -4.7],
            [3.7, -5.0],
            -1,
          ),
          { fx1: ball(6, -5, 2.6, 0) },
        ),
        { fx1: 'fxBall', face: 'faceFrontShout' },
        ARMS_IN_FRONT,
      ),
      key(18, mix(stance(8, 0.3, -0.9, 1.1), { fx1: ball(7.4, -5.2, 0.5, 0) }), { ease: 'inOut' }),
      done(19),
      key(29, STAND),
    ],
  },
  bthrow: {
    active: [[15, 17]],
    length: 37,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in' }),
      key(6, mix(HOLD, { body: { sx: 0.1 } }), { ease: 'out', swaps: BLINK }),
      key(10, mix(hands(stance(-8, 0.4, -0.9, 0.9), [1.3, -4.2], [1.5, -3.9], -1), { body: { sx: -1 } }), {
        ease: 'in',
        swaps: ANGRY,
      }),
      ...strike(
        15,
        17,
        mix(
          hands(
            stance(14, 0.4, -1.0, 1.4, stretch([...FRONT_ARM, ...BACK_ARM], 1.4)),
            [3.4, -4.7],
            [3.7, -5.0],
            -1,
          ),
          { body: { sx: -1 }, fx1: ball(-6, -5, 2.6, 180) },
        ),
        { fx1: 'fxBall', face: 'faceFrontShout' },
        ARMS_IN_FRONT,
        'linear',
      ),
      key(21, mix(stance(8, 0.3, -0.9, 1.1), { body: { sx: -1 }, fx1: ball(-7.4, -5.2, 0.5, 180) }), {
        ease: 'inOut',
      }),
      done(22),
      key(28, mix(STAND, { body: { sx: 0.1 } }), { ease: 'out' }),
      key(37, STAND),
    ],
  },
  uthrow: {
    active: [[11, 13]],
    length: 33,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in' }),
      key(8, mix(CROUCH, { armF: { rot: -60 }, armB: { rot: 60 } }), { ease: 'in' }),
      ...strike(
        11,
        13,
        mix(hands(stance(0, 0, -0.7, 0.7, { body: { sy: 1.08, sx: 0.95 } }), [-1.0, -5.4], [1.0, -5.4], -1), {
          fx1: flame(0.6, -13.5, 3.2, -90, 1.4),
        }),
        { fx1: 'fxJet', face: 'faceFrontShout' },
        { fx1: 0.2 },
      ),
      key(20, mix(STAND, { fx1: flame(0.6, -16, 0.6, -90) }), { ease: 'inOut' }),
      done(21),
      key(33, STAND),
    ],
  },
  dthrow: {
    active: [[17, 19]],
    length: 37,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'out' }),
      key(10, hands(stance(-6, 0, -0.7, 0.8, { body: { sy: 1.05 } }), [-1.5, -5.2], [1.6, -5.2], -1), {
        ease: 'in',
        swaps: FISTS,
      }),
      ...strike(
        17,
        19,
        mix(hands(stance(12, 1.1, -1.0, 1.2), [1.9, -0.75], [2.4, -0.75]), {
          fx1: flame(3.2, -2.7, 2.6, -90, 1.2),
        }),
        { ...FISTS, fx1: 'fxJet', face: 'faceFrontShout' },
      ),
      key(24, mix(CROUCH, { fx1: flame(3.4, -1.4, 0.6, -90) }), { ease: 'inOut' }),
      done(25),
      key(37, STAND),
    ],
  },
  neutralB: {
    active: [[14, 14]],
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(
        2,
        mix(hands(stance(-8, 0.45, -1.0, 0.9), [0.8, -3.4], [-1.3, -4.4]), {
          fx1: ball(-1.4, -4.7, 0.4, -90),
        }),
        { swaps: { fx1: 'fxBall' }, z: { fx1: 0.5 } },
      ),
      // The wind-up holds the fireball up behind his shoulder, so the throw sweeps his arm 112 degrees over two
      // even frames (56 a frame): the move has no hitbox of its own, so a match counts no strike frames here.
      key(
        10,
        mix(hands(stance(-14, 0.5, -1.1, 0.9), [0.9, -3.3], [-1.3, -5.4]), {
          fx1: ball(-1.4, -5.8, 1.5, -90),
        }),
        { ease: 'linear' },
      ),
      key(
        12,
        mix(THROW, {
          fx1: ball(4.9, -4.3, 1.5, 0),
          fx2: flame(4.1, -3.9, 0.7, 0, 1.2),
        }),
        {
          ease: 'linear',
          swaps: { fx1: 'fxBall', fx2: 'fxJet', face: 'faceFrontShout' },
          z: FRONT_ARM_IN_FRONT,
        },
      ),
      key(13, mix(THROW, { fx1: ball(6.9, -4.5, 2.1, 0), fx2: flame(4.2, -3.9, 0.95, 0, 1.3) }), {
        ease: 'out',
      }),
      key(14, undefined, { swaps: { fx2: 'fxJet', face: 'faceFrontShout' } }),
      key(18, mix(THROW, { fx2: flame(4.3, -3.9, 0.4, 0, 1.3) }), { ease: 'inOut' }),
      key(19, undefined, { swaps: { face: 'faceFrontShout' } }),
      key(20, THROW, { ease: 'inOut' }),
      done(24),
      key(43, STAND),
    ],
  },
  sideB: {
    active: [[10, 24]],
    length: 49,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'in' }),
      key(7, mix(CROUCH, { body: { rot: 14 }, fx4: ball(-0.5, -6, 3, 0) }), {
        ease: 'in',
        swaps: { fxBack: 'fxBall' },
      }),
      ...strike(
        9,
        24,
        mix(DASH_BALL, { fx1: ball(5.4, -5, 4.2, 0), fx4: ball(-0.5, -6, 0.3, 0) }),
        { ...NO_BODY, ...SIDE_SHOUT, fx1: 'fxBall' },
        { fx1: 18.9 },
      ),
      // The fire burns down where it is as he unrolls.
      key(27, mix(CROUCH, { body: { x: 2.4, rot: 10 }, fx1: ball(5.4, -5, 0.4, 0) }), {
        ease: 'out',
        swaps: {},
        z: {},
      }),
      key(36, mix(READY, { body: { x: 0.6 } }), { ease: 'inOut' }),
      key(49, STAND),
    ],
  },
  upB: {
    active: [
      [5, 5],
      [6, 34],
    ],
    length: 39,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'linear' }),
      key(5, mix(CROUCH, { fx4: flame(0, -1, 1.2, 90) }), { ease: 'in', swaps: { fxBack: 'fxJet' } }),
      ...strike(
        6,
        34,
        { body: { y: 1.46 }, head: { sx: 0.92, sy: 1.1 }, fx4: flame(0, -1.6, 2.6, 90, 1.5) },
        { ...NO_BODY, ...UP, fxBack: 'fxJet' },
      ),
      key(39, mix(AIR, { armF: { rot: -70 }, armB: { rot: 70 }, fx4: flame(0, -1.6, 0.3, 90, 1.5) }), {
        swaps: { head: 'headFront', face: 'faceFrontBlink' },
      }),
    ],
  },
  downB: {
    active: [[9, 12]],
    length: 39,
    swaps: ANGRY,
    keys: [
      key(0, READY, { ease: 'out' }),
      // A flame flickers up from his middle and grows into the pillar. A ball here grew to the pillar's size
      // between frames 7 and 8, still drawn as a ball, and sank up to 1.47 under the floor on the frames between.
      key(
        7,
        mix(hands(CROUCH, [-1.3, -2.6], [1.3, -2.6], -1), {
          head: { sx: 1.1, sy: 0.88 },
          fx4: flame(0, -4.5, 1.6, -90),
        }),
        { ease: 'in', swaps: { ...BLINK, fxBack: 'fxJet' } },
      ),
      ...strike(
        8,
        12,
        hands(
          stance(0, 0, -1.1, 1.1, {
            fx4: flame(0, -6.2, 7, -90, 1.05),
            fx1: ball(-6.6, -3, 2.6, 180),
            fx2: ball(6.6, -3, 2.6, 0),
            fx3: flame(0, -13, 2.4, -90),
          }),
          [-2.4, -4.6],
          [2.4, -4.6],
          -1,
        ),
        { fxBack: 'fxJet', fx1: 'fxBall', fx2: 'fxBall', fx3: 'fxJet', face: 'faceFrontShout' },
      ),
      key(
        19,
        mix(STAND, {
          fx4: flame(0, -5, 1, -90),
          fx1: ball(-8, -3, 0.5, 180),
          fx2: ball(8, -3, 0.5, 0),
          fx3: flame(0, -15, 0.5, -90),
        }),
        { ease: 'inOut' },
      ),
      done(20),
      key(39, STAND),
    ],
  },
  getupAttack: {
    active: [[18, 20]],
    length: 49,
    swaps: ANGRY,
    keys: [
      key(0, LIE, { ease: 'inOut', swaps: { head: 'headDown' } }),
      key(12, mix(LIE, { body: { rot: -60, y: 1.6 } }), { ease: 'in', swaps: {} }),
      ...strike(
        17,
        20,
        mix(
          hands(
            feet({ hip: { y: 1.4 }, body: { rot: 0 } }, [-0.6, 0], [0.6, 0], true),
            [-1.6, -0.2],
            [1.6, -0.2],
          ),
          {
            thighF: { rot: -94 },
            shinF: { rot: -2 },
            thighB: { rot: 94 },
            shinB: { rot: 2 },
            fx1: flame(4.6, -2.4, 2.3, -6, 1.3),
            fx2: flame(-4.6, -2.4, 2.3, 186, 1.3),
          },
        ),
        { fx1: 'fxJet', fx2: 'fxJet', face: 'faceFrontShout' },
        { fx1: 22, fx2: 22.5 },
      ),
      key(25, mix(CROUCH, { fx1: flame(6, -2.4, 0.5, -6), fx2: flame(-6, -2.4, 0.5, 186) }), {
        ease: 'inOut',
      }),
      done(26),
      key(49, STAND),
    ],
  },
};
