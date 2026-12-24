import type { AnimClip, Key } from '../../../render/rig/types';
import {
  AIR,
  ANGRY,
  BACK,
  BLUR,
  CALM,
  DIZZY,
  DOOR,
  DOWN,
  FOCUS,
  HAPPY,
  HOOD,
  PARK,
  ROAR,
  SHOUT,
  SHUT,
  SLY,
  SQUAT,
  UP,
  at,
  bend,
  face,
  hang,
  jaw,
  key,
  lean,
  look,
  mix,
  pinned,
  roll,
  sag,
  smoke,
  spin,
  squash,
  steer,
  tilt,
  trail,
  type Pose,
} from './poses';

/**
 * Wheely's attacks, timed to src/fighters/wheely/moves.ts in Smash numbering (frame 1 is the move's first frame,
 * length = FAF - 1). Every hitbox centre is covered by the car or an effect during its active frames
 * (index.test.ts checks this against moves.ts).
 */

/** Stones and dust flung back off the rear tyres (fx1). */
const spray = (s: number, dx = 0): Pose => ({ fx1: at(-6.8 - dx, -0.05, -s, 0, s) });
/** Tyre smoke behind him (fx4). */
const burn = (s: number, dx = 0): Pose => ({ fx4: at(-8.2 - dx, -0.6 - 0.75 * s, s) });
/** Speed lines off his tail (fx3). */
const lines = (pose: Pose, s: number): Pose => pinned(pose, 'fx3', 'car', [-8.4, 0], s);
/** Fire out of the exhaust. */
const bang = (pose: Pose, s: number, fx = 'fx2'): Pose => pinned(pose, fx, 'pipe', [-0.2, 0], s);
/** The door `x` units out on its arm. */
const out = (x: number, y = 0, rot = 0): Pose => ({ door: { x, y, rot } });
const HOLD = mix(sag(0.2), tilt(3, 0.7), lean(4, 0.97), out(8.3));

/** A beep on the horn (`jab`, `jab2`): he ducks his nose into it and a ring of sound bursts over the hitbox. */
function beep(length: number, x: number, r: number, turn: number): AnimClip {
  return {
    length,
    swaps: CALM,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(1, mix(squash(0.93), sag(0.25), tilt(-turn, -0.5), lean(-5, 0.95)), { ease: 'in', swaps: SHUT }),
      key(2, mix(tilt(turn, 0.6), squash(1.02), lean(6, 1.03), jaw(0.35), { fx1: at(x, -5.5, r * 0.6) }), {
        ease: 'out',
        swaps: { ...SHOUT, fx1: 'fxBeep' },
      }),
      key(4, mix(tilt(turn, 0.8), lean(4), jaw(0.45), { fx1: at(x, -5.5, r * 1.08) }), { ease: 'out' }),
      key(6, mix(tilt(turn * 0.6, 0.5), lean(1), jaw(0.2), { fx1: at(x + 0.5, -5.5, r * 1.28) }), {
        ease: 'inOut',
        swaps: SHOUT,
      }),
      key(11, mix(sag(0.08), lean(-1)), { ease: 'inOut', swaps: CALM }),
      key(length, PARK),
    ],
  };
}

/** Grabs: the door shoots out on its folding arm, reaches `reach` by its hit and comes back after `hold`. */
function scoop(
  length: number,
  from: number,
  reach: number,
  hold: number,
  lunge: number,
  start: Pose = PARK,
): Key[] {
  return [
    key(0, start, { ease: 'out' }),
    key(from - 4, mix(squash(0.95), sag(0.25), tilt(-3, -0.7), lean(-6, 0.95), out(0)), {
      ease: 'in',
      swaps: { ...FOCUS, ...DOOR },
    }),
    key(from - 1, mix(tilt(4, lunge), sag(0.2), lean(7), jaw(0.3), out(reach)), {
      ease: 'outBack',
      swaps: { ...SHOUT, ...DOOR },
    }),
    key(hold, mix(tilt(4, lunge), sag(0.2), lean(5), jaw(0.3), out(reach)), { ease: 'inOut' }),
    key(hold + 3, mix(tilt(3, lunge * 0.8), sag(0.25), lean(3), out(reach * 0.85)), {
      ease: 'inOut',
      swaps: { ...ANGRY, ...DOOR },
    }),
    key(hold + 13, mix(sag(0.1), lean(-3), out(0)), { ease: 'inOut', swaps: { ...FOCUS, ...DOOR } }),
    key(hold + 15, mix(sag(0.05), lean(2)), { swaps: CALM }),
    key(length, PARK),
  ];
}

export const attacks: Record<string, AnimClip> = {
  /** Beep. */
  jab: beep(17, 11, 3.5, 3),
  /** Beep, a little bigger, from the other shoulder. */
  jab2: beep(19, 11.5, 4, -4),
  /** HONK: draws a huge breath, then a blast that lifts his own nose off the floor. */
  jab3: {
    length: 31,
    swaps: CALM,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(2, mix(tilt(4, -0.9), squash(0.86), lean(-10, 0.9)), { ease: 'in', swaps: SHUT }),
      key(
        3,
        mix(tilt(-7, 0.5), squash(1.05), lean(5, 1.05), jaw(0.9), {
          fx1: at(12, -5.5, 2.6),
          fx2: at(9.6, -4, 0.9),
        }),
        { ease: 'out', swaps: { ...SHOUT, fx1: 'fxHonkBlast', fx2: 'fxHonk' } },
      ),
      key(
        6,
        mix(tilt(-10, 0.2), bend(6), lean(8, 1.04), jaw(1.0), {
          fx1: at(12.3, -5.5, 5.3),
          fx2: at(10, -4.2, 1.35),
        }),
        { ease: 'inOut' },
      ),
      key(9, mix(tilt(-6, 0.1), lean(3), jaw(0.7), { fx1: at(12.8, -5.8, 6.1), fx2: at(10.6, -4.4, 1.6) }), {
        ease: 'inOut',
        swaps: SHOUT,
      }),
      key(14, mix(squash(0.92), sag(0.4), lean(-3, 0.94), jaw(0.1)), { ease: 'inOut', swaps: ANGRY }),
      key(21, mix(sag(-0.06), lean(1, 1.02)), { ease: 'inOut', swaps: CALM }),
      key(31, PARK),
    ],
  },
  /** Bumper Bump: rocks back on his springs, then throws his weight behind the bumper. */
  ftilt: {
    length: 29,
    swaps: ANGRY,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(4, mix(tilt(-8, -1.2), squash(0.92), sag(0.4), lean(-9, 0.94), jaw(0.05), spin(-40)), {
        ease: 'in',
      }),
      key(
        6,
        lines(
          mix(
            tilt(6, 3.2),
            bend(-6),
            squash(0.97, 1.12),
            lean(9, 0.96),
            { jaw: { x: 0.9, y: 0.1 } },
            spin(roll(3.4)),
            { fx1: at(12.4, -3.4, 2.3) },
          ),
          0.7,
        ),
        { ease: 'linear', swaps: { ...ROAR, ...BLUR, fx1: 'fxCrash', fx3: 'fxSpeed' } },
      ),
      key(
        9,
        lines(
          mix(
            tilt(5, 3.4),
            bend(-6),
            squash(0.98, 1.08),
            lean(5),
            { jaw: { x: 0.6, y: 0.15 } },
            spin(roll(3.8)),
            { fx1: at(12.8, -3.5, 3.2, 14) },
          ),
          0.55,
        ),
        { ease: 'out' },
      ),
      key(11, undefined, { swaps: ANGRY }),
      key(15, mix(tilt(-3, 1.4), sag(0.1), lean(-5, 1.02), spin(roll(3))), { ease: 'inOut' }),
      key(22, mix(sag(0.1), lean(2), spin(roll(1))), { ease: 'inOut', swaps: CALM }),
      key(29, spin(roll(0))),
    ],
  },
  /** Wheelie: hops up on his back wheels and the front bumper swings up through them. */
  utilt: {
    length: 29,
    swaps: ANGRY,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(3, mix(squash(0.82), sag(0.6), tilt(5, 0.4), lean(6, 0.88)), { ease: 'in' }),
      key(
        5,
        mix(tilt(-34, 1.5), hang(0.7), bend(12), lean(-4, 1.03), jaw(0.3), spin(0, 200), {
          fx1: trail(-3.4, -1.4, 15.4, 55, false),
        }),
        { ease: 'out', swaps: { ...ROAR, fx1: 'fxSwipe' } },
      ),
      key(
        7,
        mix(tilt(-40, 1.7, -0.2), hang(0.7), bend(12), lean(3, 1.05), jaw(0.5), spin(0, 320), {
          fx1: trail(-3.2, -1.7, 15.4, 59, false),
        }),
        { ease: 'out' },
      ),
      key(
        10,
        mix(tilt(-40, 1.7, -0.1), hang(0.5), bend(6), lean(5), jaw(0.4), spin(0, 430), {
          fx1: trail(-3.2, -1.7, 15.4, 61, false),
        }),
        { ease: 'inOut' },
      ),
      key(11, undefined, { swaps: ANGRY }),
      key(16, mix(tilt(-14, 0.7), lean(-6), spin(0, 560)), { ease: 'in' }),
      key(19, mix(squash(0.8), sag(0.65), tilt(2, 0.3), lean(4, 0.88), spin(0, 600)), {
        ease: 'out',
        swaps: FOCUS,
      }),
      key(24, mix(squash(1.02), sag(-0.1), lean(-1, 1.03), spin(0, 620)), { ease: 'inOut', swaps: CALM }),
      key(29, spin(0, 620)),
    ],
  },
  /** Gravel Spray: turns his front wheels out and spins them backwards, throwing gravel low along the ground. */
  dtilt: {
    length: 21,
    swaps: { ...SLY, wheelF: 'wheelBlur' },
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(
        2,
        mix(tilt(7, -0.4), squash(0.9), sag(0.3), lean(5, 0.92), steer(18), spin(0, -200), {
          fx1: at(5.5, 0, 0.7),
        }),
        { ease: 'out', swaps: { ...SLY, wheelF: 'wheelBlur', fx1: 'fxGravel' } },
      ),
      key(
        4,
        mix(tilt(10, -0.8), squash(0.88), sag(0.3), lean(8, 0.9), steer(36), spin(0, -500), {
          fx1: at(5.5, 0, 2.35),
        }),
        { ease: 'out', swaps: { ...ANGRY, wheelF: 'wheelBlur', fx1: 'fxGravel' } },
      ),
      key(
        7,
        mix(tilt(9, -1.1), squash(0.9), sag(0.3), lean(5, 0.93), steer(36), spin(0, -900), {
          fx1: at(5.6, 0, 2.6),
        }),
        { ease: 'out' },
      ),
      key(
        9,
        mix(tilt(5, -0.8), sag(0.25), lean(-2), steer(18), spin(0, -1080), {
          fx1: at(5.8, 0.1, 2.8, 0, 2.4),
        }),
        { ease: 'inOut', swaps: SLY },
      ),
      key(14, mix(sag(-0.05), lean(-2, 1.02), spin(0, -1100)), { ease: 'inOut', swaps: CALM }),
      key(21, spin(0, -1100)),
    ],
  },
  /** Handbrake Drift: out of a run he yanks the handbrake and slides in broadside, up on his outer wheels. */
  dashAttack: {
    length: 41,
    swaps: { ...ANGRY, ...BLUR },
    keys: [
      key(0, mix(tilt(-5), lean(-4), spin(0), burn(0.6)), {
        ease: 'out',
        swaps: { ...ANGRY, ...BLUR, fxBack: 'fxDust' },
      }),
      key(4, mix(tilt(3, 0.6), sag(0.2), lean(7), steer(-18), spin(roll(4)), burn(0.8)), { ease: 'in' }),
      key(
        7,
        mix(tilt(-8, 2.2), face(36), lean(-9), jaw(0.3), spin(roll(5)), {
          fx1: at(3, -0.1, 1.2),
          fx2: at(9.4, -1.2, 1),
          fx4: at(-5.6, -1.6, 1.2),
        }),
        {
          ease: 'out',
          swaps: { ...ROAR, brake: null, fx1: 'fxSkid', fxBack: 'fxDust', fx2: 'fxPuffDust2' },
        },
      ),
      key(
        12,
        mix(tilt(-11, 2.6), face(36), lean(-5), jaw(0.45), spin(roll(5)), {
          fx1: at(3, -0.1, 1.7),
          fx2: at(9.8, -1.6, 1.25),
          fx4: at(-7, -1.9, 1.45),
        }),
        { ease: 'inOut' },
      ),
      key(13, undefined, { swaps: { ...ANGRY, fx1: 'fxSkid', fxBack: 'fxDust', fx2: 'fxPuffDust3' } }),
      key(
        18,
        mix(tilt(-7, 2.4), face(36), lean(2), spin(roll(5)), {
          fx1: at(3, -0.1, 1.8),
          fx2: at(10.2, -2, 1.3),
          fx4: at(-8.4, -2.4, 1.4),
        }),
        { ease: 'inOut' },
      ),
      key(
        22,
        mix(tilt(-3, 1.9), sag(0.2), face(30), lean(4), spin(roll(5)), {
          fx1: at(3, -0.1, 1.8),
          fx4: at(-9.6, -2.8, 1.25),
        }),
        { ease: 'inOut', swaps: { ...ANGRY, fx1: 'fxSkid', fxBack: 'fxPuffDust4' } },
      ),
      key(26, undefined, { swaps: FOCUS }),
      key(30, mix(tilt(-1.5, 0.6), sag(0.2), lean(-4, 0.97), spin(roll(5))), { ease: 'inOut' }),
      key(35, undefined, { swaps: CALM }),
      key(41, spin(roll(5))),
    ],
  },
  /** Rev Ram: digs in on his haunches with his back tyres burning (the charge holds on frame 10), then rams, tail up. */
  fsmash: {
    length: 51,
    swaps: { ...ANGRY, ...BLUR },
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(
        3,
        mix(tilt(-10, -1.1), squash(0.9), sag(0.45), lean(-8, 0.92), spin(300, 0), spray(0.8), burn(0.7)),
        { ease: 'inOut', swaps: { ...ANGRY, wheelB: 'wheelBlur', fx1: 'fxGravel', fxBack: 'fxDust' } },
      ),
      key(
        6,
        mix(
          tilt(-13, -1.5),
          bend(6),
          squash(0.88),
          sag(0.5),
          lean(-10, 0.9),
          spin(650, 0),
          spray(1.1),
          burn(1.0),
        ),
        { ease: 'inOut' },
      ),
      key(
        8,
        mix(
          tilt(-11, -1.4),
          bend(6),
          squash(0.89),
          sag(0.45),
          lean(-7, 0.92),
          spin(900, 0),
          spray(0.95),
          burn(0.9),
        ),
        { ease: 'inOut' },
      ),
      key(
        10,
        mix(
          tilt(-14, -1.6),
          bend(6),
          squash(0.87),
          sag(0.5),
          lean(-11, 0.9),
          spin(1150, 0),
          spray(1.2),
          burn(1.1),
        ),
        { ease: 'in' },
      ),
      key(12, lines(bang(mix(tilt(-4, 1.6), squash(1.0, 1.1), lean(-6), jaw(0.2), spin(1400)), 1.6), 0.9), {
        ease: 'linear',
        swaps: { ...ROAR, ...BLUR, fx2: 'fxFlame', fx3: 'fxSpeed' },
      }),
      key(
        15,
        lines(
          bang(
            mix(
              tilt(10, 4.9),
              bend(-12),
              squash(0.95, 1.16),
              lean(11, 0.94),
              { jaw: { x: 0.9, y: 0.1 } },
              spin(1700),
              { fx1: at(14.2, -4.4, 3.2) },
            ),
            1.9,
          ),
          1.15,
        ),
        { ease: 'linear', swaps: { ...ROAR, ...BLUR, fx1: 'fxCrash', fx2: 'fxFlame', fx3: 'fxSpeed' } },
      ),
      key(
        18,
        lines(
          bang(
            mix(
              tilt(12, 5.0),
              bend(-12),
              squash(0.96, 1.12),
              lean(6, 0.96),
              { jaw: { x: 0.6, y: 0.2 } },
              spin(1850),
              { fx1: at(14.8, -4.6, 4.4, 16) },
            ),
            1.3,
          ),
          0.95,
        ),
        { ease: 'out' },
      ),
      key(21, pinned(mix(tilt(8, 4.2), lean(1), spin(1880)), 'fx4', 'pipe', [-1.5, -0.6], 0.9), {
        ease: 'inOut',
        swaps: { ...ROAR, fxBack: 'fxPuff3' },
      }),
      key(23, undefined, { swaps: ANGRY }),
      key(29, mix(tilt(-5, 2.0), sag(0.15), lean(-6, 1.02), spin(1860)), { ease: 'inOut' }),
      key(40, mix(sag(0.12), lean(2), spin(1810)), { ease: 'inOut', swaps: CALM }),
      key(51, spin(1800)),
    ],
  },
  /** Hood Pop: squats (the charge holds on frame 6), then the bonnet goes up on its spring in a burst of steam. */
  usmash: {
    length: 47,
    swaps: ANGRY,
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(4, mix(squash(0.8), sag(0.6), lean(-6, 0.88)), { ease: 'inOut' }),
      key(6, mix(squash(0.76), sag(0.7), tilt(2), lean(-8, 0.86)), { ease: 'in' }),
      key(8, mix(squash(0.84), sag(0.5), lean(-5, 0.93), { hood: { y: -0.5, rot: 8, sx: 0.92, sy: 0.85 } }), {
        ease: 'in',
        swaps: { ...ANGRY, ...HOOD },
      }),
      key(
        10,
        mix(squash(1.02), sag(0), lean(-8, 1.04), {
          hood: { x: -0.5, y: -3.4, rot: -14 },
          fx2: at(6.6, -7.2, 0.8),
          fx3: at(5.3, -4.9, 1.5, -5, 3.6),
        }),
        { ease: 'out', swaps: { ...SHOUT, eyes: 'up', ...HOOD, fx2: 'fxPuff1', fx3: 'fxSpring' } },
      ),
      key(
        11,
        mix(squash(1.1, 0.95), sag(-0.2), lean(-9, 1.08), jaw(0.5), {
          hood: { x: -1.2, y: -8.3, rot: -22, sx: 1.08 },
          fx1: at(4.4, -9.4, 1.2),
          fx2: at(7.4, -8.6, 1.2),
          fx3: at(5.3, -4.9, 1.5, -8, 8.4),
        }),
        {
          ease: 'linear',
          swaps: { ...SHOUT, eyes: 'up', ...HOOD, fx1: 'fxPuff2', fx2: 'fxPuff3', fx3: 'fxSpring' },
        },
      ),
      key(
        15,
        mix(squash(1.06, 0.97), sag(-0.1), lean(-6, 1.05), jaw(0.4), {
          hood: { x: -1.3, y: -8.9, rot: -28, sx: 1.05 },
          fx1: at(4.2, -10.2, 1.5),
          fx2: at(7.6, -9, 1.45),
          fx3: at(5.3, -4.9, 1.5, -8, 9),
        }),
        { ease: 'in' },
      ),
      key(17, undefined, {
        swaps: { ...ANGRY, eyes: 'up', ...HOOD, fx1: 'fxPuff4', fx2: 'fxPuff4', fx3: 'fxSpring' },
      }),
      key(
        20,
        mix(sag(0.1), lean(-2), {
          hood: { x: -0.9, y: -5.8, rot: -110 },
          fx1: at(4, -11, 1.6),
          fx2: at(7.8, -9.6, 1.6),
          fx3: at(5.3, -4.9, 1.4, -4, 5.6),
        }),
        { ease: 'in' },
      ),
      key(22, undefined, { swaps: { ...FOCUS, eyes: 'up', ...HOOD, fx3: 'fxSpring' } }),
      key(
        26,
        mix(squash(0.8), sag(0.65), tilt(4), lean(6, 0.88), {
          hood: { rot: -360 },
          fx3: at(5.3, -4.9, 1.2, 0, 0.6),
        }),
        { ease: 'out', swaps: { ...SHUT, ...HOOD } },
      ),
      key(27, undefined, { swaps: SHUT }),
      key(32, mix(squash(1.03), sag(-0.1), lean(-2, 1.03)), { ease: 'inOut', swaps: CALM }),
      key(47, PARK),
    ],
  },
  /** Donut: revs (the charge holds on frame 4), then whips right round on the spot, nose out front, then behind. */
  dsmash: {
    length: 49,
    swaps: { ...ANGRY, ...BLUR },
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(2, mix(squash(0.86), sag(0.5), face(-10), lean(-4, 0.93), spin(200), burn(0.8)), {
        ease: 'inOut',
        swaps: { ...ANGRY, ...BLUR, fxBack: 'fxDust' },
      }),
      key(4, mix(squash(0.8), sag(0.65), face(-18), lean(-7, 0.9), steer(18), spin(400), burn(1.0)), {
        ease: 'in',
      }),
      key(
        8,
        mix(
          squash(0.92),
          sag(0.4),
          face(-24),
          tilt(0, -0.6),
          lean(-9, 0.94),
          steer(18),
          spin(750),
          burn(1.2),
        ),
        { ease: 'in' },
      ),
      key(
        10,
        mix(tilt(3, 1.8), sag(0.2), face(0), lean(8), jaw(0.3), spin(1000), {
          fx1: at(3, -0.05, 0.9),
          fx2: at(10.4, -2.4, 1.25),
          fx3: trail(0, -1.4, 9.6, 6),
          fx4: at(-7.4, -1.6, 1.3),
        }),
        { ease: 'linear', swaps: { ...ROAR, ...BLUR, fx2: 'fxPuffDust2', fxBack: 'fxDust', fx1: 'fxRing' } },
      ),
      key(
        12,
        mix(tilt(3, 1.4), sag(0.2), face(34), lean(5), jaw(0.4), spin(1200), {
          fx1: at(0, -0.1, 8),
          fx2: at(10.8, -2.8, 1.5),
          fx4: at(-5.6, -1.7, 1.4),
        }),
        { ease: 'linear' },
      ),
      key(
        14,
        mix(sag(0.25), face(86), lean(0), jaw(0.4), spin(1400), {
          fx1: at(0, -0.1, 10),
          fx3: at(-10, -2.4, 1.3),
          fx4: at(5.4, -1.8, 1.4),
        }),
        { ease: 'linear', swaps: { ...ROAR, ...BLUR, fx1: 'fxRing', fx3: 'fxPuffDust2', fxBack: 'fxDust' } },
      ),
      key(
        16,
        mix(tilt(-3, -1.6), sag(0.2), face(114), lean(-6), jaw(0.4), spin(1600), {
          fx1: at(0, -0.1, 11.5),
          fx3: at(-10.6, -2.8, 1.5),
          fx4: at(7.6, -1.8, 1.3),
        }),
        { ease: 'linear' },
      ),
      key(18, undefined, { swaps: { ...ANGRY, ...BLUR, fx3: 'fxPuffDust4', fxBack: 'fxPuffDust3' } }),
      key(
        21,
        mix(sag(0.25), face(210), lean(4), spin(1780), {
          fx3: at(-11.6, -3.4, 1.6),
          fx4: at(8.6, -2.2, 1.4),
        }),
        { ease: 'linear' },
      ),
      key(26, mix(sag(0.3), face(325), lean(6), spin(1900)), { ease: 'out', swaps: DIZZY }),
      key(31, mix(squash(0.94), sag(0.35), face(368), lean(-8, 0.95), spin(1950)), { ease: 'inOut' }),
      key(37, mix(sag(0.05), face(360), lean(5), spin(1960)), { ease: 'inOut' }),
      key(41, undefined, { swaps: CALM }),
      key(49, mix(face(360), spin(1960))),
    ],
  },
  /** Getup attack: rolls back off his roof onto his wheels and bumps out front, then behind. */
  getupAttack: {
    length: 45,
    swaps: ANGRY,
    keys: [
      key(0, mix(tilt(180), hang(0.2)), { ease: 'in' }),
      key(4, mix(tilt(170, -0.4), hang(0.5), spin(90)), { ease: 'in' }),
      key(8, mix(tilt(250, 0, -0.8), hang(0.6), spin(260)), { ease: 'linear', swaps: ROAR }),
      key(11, mix(tilt(320, 0, -1), hang(0.7), spin(360)), { ease: 'linear' }),
      key(13, mix(tilt(360), squash(0.78), sag(0.7), lean(0, 0.88), spin(400)), { ease: 'in', swaps: ANGRY }),
      key(
        16,
        mix(tilt(363, 1.7), squash(0.97, 1.08), lean(8), { jaw: { x: 0.8 } }, spin(460), {
          fx1: at(10.4, -2.8, 2.6),
        }),
        { ease: 'linear', swaps: { ...ROAR, fx1: 'fxCrash' } },
      ),
      key(
        18,
        mix(tilt(363, 1.8), squash(0.98, 1.05), lean(4), { jaw: { x: 0.5 } }, spin(470), {
          fx1: at(10.8, -3, 3.4, 16),
        }),
        { ease: 'inOut' },
      ),
      key(20, mix(tilt(358, 0.2), sag(0.2), lean(-6), spin(420)), {
        ease: 'in',
        swaps: { ...BACK, mouth: 'grit' },
      }),
      key(24, mix(tilt(357, -1.7), squash(0.97, 1.08), lean(-9), spin(340), { fx2: at(-10.4, -2.8, 2.6) }), {
        ease: 'linear',
        swaps: { ...BACK, mouth: 'shout', fx2: 'fxCrash' },
      }),
      key(
        26,
        mix(tilt(357, -1.8), squash(0.98, 1.05), lean(-5), spin(330), { fx2: at(-10.8, -3, 3.4, 16) }),
        { ease: 'inOut' },
      ),
      key(28, undefined, { swaps: ANGRY }),
      key(33, mix(tilt(361, 0.2), sag(0.15), lean(4), spin(360)), { ease: 'inOut' }),
      key(37, undefined, { swaps: CALM }),
      key(45, mix(tilt(360), spin(360))),
    ],
  },
  /** Barrel Roll: a full roll backwards in mid-air, wheels tucked, with a smear following the bumper round. */
  nair: {
    length: 39,
    swaps: ROAR,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(3, mix(hang(0.0), tilt(12), squash(0.93), lean(5, 0.95)), { ease: 'in', swaps: FOCUS }),
      ...[6, 9, 12, 15, 18, 21].map((f, i) => {
        const rot = -30 - 55 * i;
        return key(
          f,
          mix(hang(0.3), tilt(rot), spin(-90 * i), lean(-4), jaw(0.3), {
            fx1: trail(0, -5.2, 10.2, -9 - rot, false),
          }),
          {
            ease: 'linear',
            ...(i === 0 ? { swaps: { ...ROAR, fx1: 'fxSwoosh' } } : {}),
          },
        );
      }),
      key(23, undefined, { swaps: SHUT }),
      key(25, mix(hang(0.9), tilt(-364), spin(-560), lean(5, 1.04)), { ease: 'inOut' }),
      key(31, mix(AIR, tilt(-359), spin(-580)), { ease: 'inOut', swaps: CALM }),
      key(39, mix(AIR, tilt(-360), spin(-600))),
    ],
  },
  /** Front Flip: winds back, pitches over and slams his nose down in front of him. */
  fair: {
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(5, mix(hang(0.1), tilt(-26, -0.8, 0.3), squash(0.96), lean(-8, 0.96)), { ease: 'in' }),
      key(
        9,
        mix(hang(0.7), tilt(32, 2.6, -0.7), squash(1.02, 1.06), lean(8), jaw(0.3), {
          fx1: trail(2.6, -5.9, 9.7, -9 - 32),
        }),
        { ease: 'linear', swaps: { ...ROAR, fx1: 'fxSwoosh' } },
      ),
      key(
        13,
        mix(hang(0.9), tilt(54, 3, -0.7), squash(1.03, 1.03), lean(3), jaw(0.5), {
          fx1: trail(3, -5.9, 9.9, -9 - 54),
        }),
        { ease: 'out' },
      ),
      key(15, undefined, { swaps: ANGRY }),
      key(22, mix(hang(0.4), tilt(160, 1.2), spin(120)), { ease: 'linear' }),
      key(28, mix(hang(0.3), tilt(290, 0.4), spin(240)), { ease: 'out', swaps: SHUT }),
      key(34, mix(hang(0.9), tilt(363), spin(300)), { ease: 'inOut', swaps: CALM }),
      key(43, mix(AIR, tilt(360), spin(320))),
    ],
  },
  /** Backfire: kicks up his tail and the exhaust bangs out a burst of flame behind him. */
  bair: {
    length: 35,
    swaps: BACK,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(5, mix(hang(0.2), tilt(-13, 0.6, 0.3), squash(0.95), lean(-6, 0.95), look(18)), {
        ease: 'in',
        swaps: { ...BACK, mouth: 'press' },
      }),
      key(
        8,
        bang(mix(hang(1.0), tilt(12, 1.0, 0.3), squash(1.02, 1.05), lean(9), jaw(0.4), look(18)), 1.9, 'fx1'),
        { ease: 'out', swaps: { ...BACK, mouth: 'shout', fx1: 'fxFlame' } },
      ),
      key(11, bang(mix(hang(0.9), tilt(13, 1.6, 0.3), lean(5), jaw(0.5), look(18)), 2.05, 'fx1'), {
        ease: 'inOut',
      }),
      key(15, bang(mix(hang(0.7), tilt(9, 1.2, 0.1), lean(1), jaw(0.3), look(18)), 1.6, 'fx1'), {
        ease: 'in',
      }),
      key(16, smoke(mix(hang(0.6), tilt(8, 1), look(18)), 1.0), {
        ease: 'out',
        swaps: { ...BACK, fxBack: 'fxSmoke' },
      }),
      key(21, smoke(mix(hang(0.6), tilt(5, 0.5)), 1.2), {
        ease: 'inOut',
        swaps: { ...BACK, fxBack: 'fxPuff4' },
      }),
      key(25, mix(AIR, tilt(2)), { swaps: CALM }),
      key(35, AIR),
    ],
  },
  /** Roof Flip: flips wheels-up and runs his spinning tyres over whoever is above. */
  uair: {
    length: 34,
    swaps: ROAR,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(3, mix(hang(0), tilt(-50, 0, -0.4), squash(0.95), lean(6, 0.95)), { ease: 'linear', swaps: FOCUS }),
      key(
        6,
        mix(hang(1.1), tilt(-150, 0, -1.6), spin(-400), lean(-4), jaw(0.3), {
          fx1: trail(0, -8, 6.8, 150, false),
        }),
        { ease: 'out', swaps: { ...ROAR, ...BLUR, fx1: 'fxSwoosh' } },
      ),
      key(
        9,
        mix(hang(1.5), tilt(-180, 0, -2.3), spin(-800), lean(4), jaw(0.3), {
          fx1: trail(0, -8, 6.8, 160, false),
        }),
        { ease: 'inOut' },
      ),
      key(
        11,
        mix(hang(1.4), tilt(-190, 0, -2.2), spin(-1000), jaw(0.3), { fx1: trail(0, -8, 6.8, 165, false) }),
        { ease: 'in' },
      ),
      key(12, undefined, { swaps: { ...ROAR, ...BLUR } }),
      key(18, mix(hang(0.4), tilt(-300, 0, -1), spin(-1300)), { ease: 'out', swaps: SHUT }),
      key(25, mix(hang(0.9), tilt(-363), spin(-1440), lean(4, 1.03)), { ease: 'inOut', swaps: CALM }),
      key(34, mix(AIR, tilt(-360), spin(-1460))),
    ],
  },
  /** Wheel Stomp: swings round to face the viewer, tucks his wheels up, then stamps all four down in a shock of dust. */
  dair: {
    length: 49,
    swaps: ANGRY,
    keys: [
      key(0, AIR, { ease: 'out' }),
      key(6, mix(hang(-0.3), face(18), tilt(-4, 0, -0.4), squash(1.03)), { ease: 'inOut' }),
      key(10, mix(hang(-0.75), face(36), tilt(0, 0, -1.2), squash(0.9, 1.05), lean(0, 0.88)), {
        ease: 'in',
        swaps: { ...FOCUS, eyes: 'down' },
      }),
      key(
        12,
        mix(hang(1.9), face(36), tilt(0, 0, -0.6), squash(1.06, 0.98), lean(0, 1.08), jaw(0.4), {
          fx1: at(0, 2.5, 5.4),
          fx2: at(0, 1.6, 1.45),
          fx3: at(-4.7, -10.6, 0.8, 90),
        }),
        { ease: 'out', swaps: { ...SHOUT, eyes: 'down', fx1: 'fxRing', fx2: 'fxPuffDust2', fx3: 'fxSpeed' } },
      ),
      key(
        16,
        mix(hang(2.0), face(36), tilt(0, 0, -0.2), squash(1.02, 1.0), lean(0, 1.0), jaw(0.5), {
          fx1: at(0, 2.3, 8.2),
          fx2: at(0, 1.4, 1.75),
          fx3: at(-4.7, -11, 0.7, 90),
        }),
        { ease: 'linear' },
      ),
      key(17, mix(hang(1.8), face(36), jaw(0.5), { fx2: at(0, 1, 1.85) }), {
        ease: 'linear',
        swaps: { ...SHOUT, eyes: 'down', fx2: 'fxPuffDust3' },
      }),
      key(24, mix(hang(1.4), face(30), jaw(0.3), { fx2: at(0, 0.7, 2.1) }), { ease: 'inOut' }),
      key(25, undefined, { swaps: ANGRY }),
      key(36, mix(hang(0.7), lean(0, 1.02)), { ease: 'inOut', swaps: CALM }),
      key(49, AIR),
    ],
  },
  /** Door Scoop: the door shoots out on its folding arm and cups them in. */
  grab: { length: 39, swaps: CALM, keys: scoop(39, 9, 7.6, 10, 1.6) },
  /** Running Door Scoop: skids in with the door already swinging. */
  dashGrab: {
    length: 45,
    swaps: ANGRY,
    keys: scoop(45, 11, 8.2, 12, 2.2, mix(tilt(7, 0.6), sag(0.2), lean(6))),
  },
  /** Pivot grab: turns round out of the run (the engine faces him back on frame 1) and scoops. */
  pivotGrab: { length: 41, swaps: ANGRY, keys: scoop(41, 12, 8.8, 13, 1.8, mix(face(108), sag(0.2))) },
  /** Door Slam: hauls them in against his bumper. */
  pummel: {
    length: 7,
    swaps: { ...ANGRY, ...DOOR },
    keys: [
      key(0, HOLD, { ease: 'out' }),
      key(1, mix(tilt(-2, 0.6), sag(0.35), lean(-6, 0.95), out(8.6)), { ease: 'in' }),
      key(2, mix(tilt(6, 1.6), sag(0.25), lean(9), { jaw: { x: 0.6 } }, out(8.3)), {
        ease: 'out',
        swaps: { ...ROAR, ...DOOR },
      }),
      key(7, HOLD),
    ],
  },
  /** Eject: winds the arm in, then fires them out forward off the end of it. */
  fthrow: {
    length: 31,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'out', swaps: { ...ANGRY, ...DOOR } }),
      key(10, mix(tilt(-8, -0.8), squash(0.9), sag(0.4), lean(-10, 0.92), out(5)), { ease: 'in' }),
      key(14, mix(tilt(7, 1.6), squash(0.98, 1.06), lean(10), jaw(0.4), out(11)), {
        ease: 'out',
        swaps: { ...ROAR, ...DOOR },
      }),
      key(18, mix(tilt(4, 1.2), sag(0.15), lean(2), jaw(0.2), out(10)), { ease: 'inOut' }),
      key(25, mix(sag(0.1), lean(-3), out(0)), { ease: 'inOut', swaps: { ...SLY, ...DOOR } }),
      key(27, lean(1), { swaps: SLY }),
      key(31, PARK, { swaps: CALM }),
    ],
  },
  /** Reverse Bump: shuts the door, throws it in reverse and rams them out of the back. */
  bthrow: {
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in', swaps: { ...ANGRY, ...DOOR } }),
      key(6, mix(sag(0.25), lean(3), out(0)), { ease: 'out', swaps: { ...BACK, ...DOOR } }),
      key(8, mix(sag(0.2), look(18)), { ease: 'inOut', swaps: { ...BACK, ...BLUR } }),
      key(16, mix(tilt(6, 1.4), squash(0.92), sag(0.35), lean(8, 0.94), look(36), spin(-200)), {
        ease: 'in',
      }),
      key(
        21,
        mix(tilt(-7, -2.6), squash(0.97, 1.08), lean(-10), look(36), jaw(0.3), spin(-600), {
          fx2: at(-10.6, -2.8, 2.6),
        }),
        { ease: 'out', swaps: { ...BACK, mouth: 'shout', ...BLUR, fx2: 'fxCrash', brake: 'brakeGlow' } },
      ),
      key(
        24,
        mix(tilt(-5, -2.4), lean(-3), look(36), jaw(0.3), spin(-700), { fx2: at(-11.2, -3, 3.6, 16) }),
        { ease: 'inOut' },
      ),
      key(26, undefined, { swaps: BACK }),
      key(32, mix(sag(0.15), tilt(2, -0.8), lean(5), spin(-740)), { ease: 'inOut', swaps: SLY }),
      key(38, undefined, { swaps: CALM }),
      key(43, spin(-740)),
    ],
  },
  /** Wheelie Flip: pops a wheelie under them and flips them off the bonnet, straight up. */
  uthrow: {
    length: 41,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in', swaps: { ...ANGRY, ...DOOR } }),
      key(6, mix(sag(0.3), tilt(4, 0.8), lean(4), out(0)), { ease: 'out', swaps: { ...ANGRY, ...DOOR } }),
      key(8, mix(sag(0.4), tilt(5, 1)), { ease: 'inOut', swaps: ANGRY }),
      key(13, mix(squash(0.78), sag(0.7), tilt(7, 1.0), lean(8, 0.86)), { ease: 'in' }),
      key(18, mix(tilt(-28, 0.4, -0.2), bend(12), lean(-7, 1.04), jaw(0.4), spin(0, 200)), {
        ease: 'out',
        swaps: SHOUT,
      }),
      key(22, mix(tilt(-32, 0.4, -0.3), bend(6), lean(4), jaw(0.3), spin(0, 320)), {
        ease: 'inOut',
        swaps: UP,
      }),
      key(30, mix(squash(0.8), sag(0.65), tilt(2), lean(5, 0.88), spin(0, 400)), {
        ease: 'out',
        swaps: SHUT,
      }),
      key(35, mix(squash(1.02), sag(-0.1), lean(-2, 1.03), spin(0, 400)), { ease: 'inOut', swaps: CALM }),
      key(41, spin(0, 400)),
    ],
  },
  /** Run Over: drops them, backs up and drives right over them, front wheels then back. */
  dthrow: {
    length: 43,
    swaps: ANGRY,
    keys: [
      key(0, HOLD, { ease: 'in', swaps: { ...ANGRY, ...DOOR } }),
      key(6, mix(sag(0.2), out(0)), { ease: 'out', swaps: { ...ANGRY, ...DOOR } }),
      key(8, undefined, { swaps: { ...ANGRY, ...BLUR } }),
      key(12, mix(tilt(-6, -1.8), squash(0.92), sag(0.4), lean(-8, 0.93), spin(-roll(1.4))), {
        ease: 'inOut',
      }),
      key(17, mix(tilt(-17, 0.4, -0.3), lean(-5), jaw(0.3), spin(roll(2))), {
        ease: 'out',
        swaps: { ...ROAR, ...BLUR },
      }),
      key(21, mix(tilt(-2, 1.8, -1.3), hang(0.9), lean(4), jaw(0.2), spin(roll(5))), { ease: 'inOut' }),
      key(24, mix(tilt(13, 3.0, -0.3), lean(8), jaw(0.3), spin(roll(7)), { fx1: at(-2, -0.9, 1) }), {
        ease: 'out',
        swaps: { ...ROAR, ...BLUR, fx1: 'fxPuffDust2' },
      }),
      key(
        28,
        mix(squash(0.8), sag(0.65), tilt(0, 2.8), lean(-3, 0.88), spin(roll(8)), { fx1: at(-3, -1.4, 1.3) }),
        { ease: 'out', swaps: { ...HAPPY, fx1: 'fxPuffDust3' } },
      ),
      key(34, mix(squash(1.02), sag(-0.05), tilt(0, 1.2), lean(2, 1.03), spin(roll(8))), {
        ease: 'inOut',
        swaps: HAPPY,
      }),
      key(39, undefined, { swaps: CALM }),
      key(43, spin(roll(8))),
    ],
  },
  /** Charge Through: burns his tyres on the spot, then floors it through whoever is in the way. */
  sideB: {
    length: 51,
    swaps: { ...ANGRY, ...BLUR },
    keys: [
      key(0, PARK, { ease: 'out' }),
      key(4, mix(tilt(-7, -0.7), squash(0.92), sag(0.4), lean(-7, 0.94), spin(500, 0), spray(1), burn(0.9)), {
        ease: 'inOut',
        swaps: { ...ANGRY, wheelB: 'wheelBlur', fxBack: 'fxDust', fx1: 'fxGravel' },
      }),
      key(
        9,
        mix(tilt(-10, -1.0), squash(0.9), sag(0.45), lean(-10, 0.92), spin(1100, 0), spray(1.3), burn(1.15)),
        { ease: 'inOut' },
      ),
      key(
        13,
        mix(
          tilt(-13, -1.3),
          bend(6),
          squash(0.89),
          sag(0.45),
          lean(-11, 0.92),
          spin(1550, 0),
          spray(1.45),
          burn(1.3),
        ),
        { ease: 'in' },
      ),
      ...[14, 17, 21, 25, 28].map((f, i) =>
        key(
          f,
          lines(
            bang(
              mix(
                tilt(i % 2 ? -5 : -8, 1.0),
                sag(i % 2 ? 0.05 : 0.2),
                squash(0.96, 1.13),
                lean(i % 2 ? -6 : -9, 0.98),
                jaw(i % 2 ? 0.25 : 0.4),
                spin(1700 + 1600 * ((f - 14) / 14)),
              ),
              i % 2 ? 1.7 : 2.0,
            ),
            i % 2 ? 1.05 : 1.2,
          ),
          {
            ease: 'linear',
            ...(i === 0 ? { swaps: { ...ROAR, ...BLUR, fx2: 'fxFlame', fx3: 'fxSpeed' } } : {}),
          },
        ),
      ),
      key(
        31,
        mix(tilt(12, 0.9), bend(-6), sag(0.35), lean(9, 0.95), steer(18), spin(3400), {
          fx1: at(5.4, -0.1, 1.2),
          fx2: at(8.4, -1, 0.9),
        }),
        { ease: 'out', swaps: { ...ANGRY, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust2' } },
      ),
      key(
        37,
        mix(tilt(6, 0.5), sag(0.3), lean(3), steer(18), spin(3440), {
          fx1: at(5.4, -0.1, 1.5),
          fx2: at(10, -1.8, 1.2),
        }),
        { ease: 'inOut', swaps: { ...ANGRY, brake: 'brakeGlow', fx1: 'fxSkid', fx2: 'fxPuffDust4' } },
      ),
      key(42, mix(tilt(-3), sag(0), lean(-4, 1.02), spin(3450)), { ease: 'inOut', swaps: CALM }),
      key(51, spin(3450)),
    ],
  },
  /** Ramp Jump: his little wooden ramp drops in front of him, he drives up it and launches on a long diagonal. */
  upB: {
    length: 39,
    swaps: FOCUS,
    keys: [
      key(0, mix(hang(0), { prop: at(6.2, -5, 1) }), { ease: 'in', swaps: { ...FOCUS, prop: 'fxRamp' } }),
      key(3, mix(hang(0), squash(0.84), tilt(0, -0.4), lean(-6, 0.9), { prop: at(6.2, 0, 1) }), {
        ease: 'out',
        swaps: { ...ANGRY, prop: 'fxRamp' },
      }),
      // The engine lifts him 0.6 a frame from here, so the ramp and his wheels fall behind by as much to stay on the floor.
      ...[4, 6, 8, 10].map((f) => {
        const k = f - 4;
        const t = k / 6;
        return key(
          f,
          mix(hang(0.02), tilt(-13 * t, 0.2 * t, 0.6 * k - 1.2 * t), lean(-6), spin(roll(5.4 * t)), {
            prop: at(6.2 - 0.9 * k, 0.6 * k, 1),
          }),
          {
            ease: 'linear',
            ...(f === 4 ? { swaps: { ...ANGRY, ...BLUR, prop: 'fxRamp' } } : {}),
          },
        );
      }),
      key(
        12,
        bang(
          mix(hang(0.9), tilt(-33, 0, -1.4), squash(1.02, 1.06), lean(5), jaw(0.4), spin(roll(9)), {
            prop: at(-2, 6.6, 1),
          }),
          1.7,
        ),
        { ease: 'out', swaps: { ...SHOUT, ...BLUR, prop: 'fxRamp', fx2: 'fxFlame' } },
      ),
      key(14, undefined, { swaps: { ...SHOUT, ...BLUR, fx2: 'fxFlame' } }),
      key(18, bang(mix(hang(0.7), tilt(-28, 0, -0.8), lean(3), jaw(0.3), spin(roll(11))), 1.1), {
        ease: 'inOut',
      }),
      key(19, undefined, { swaps: { ...SHOUT, eyes: 'up' } }),
      key(27, mix(hang(0.5), tilt(-17, 0, -0.3), lean(-2), spin(roll(12))), { ease: 'inOut', swaps: UP }),
      key(39, mix(AIR, tilt(-8), spin(roll(13)))),
    ],
  },
};
void DOWN;
