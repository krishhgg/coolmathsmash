import { retimeClip } from '../../../render/rig/timing';
import { LEDGE_CATCH_FRAMES, LEDGE_CLIMB, LEDGE_ROLL } from '../../../sim/constants';
import type { AnimClip, Key } from '../../../render/rig/types';
import { R } from './parts';
import {
  BLINK,
  BUN,
  COCKY,
  DAZED,
  DETERMINED,
  DETERMINED_DOWN,
  DETERMINED_UP,
  DIZZY,
  FLINCH,
  FURY,
  GRIN,
  GRIT,
  GRIT_UP,
  HOLD_ON,
  HURT,
  LICK_AIM,
  SHOCK,
  SMILE,
  WHEE,
  WINNER,
  WORRY,
  along,
  body,
  drag,
  fx,
  ground,
  key,
  stood,
  lick,
  lickAt,
  look,
  mix,
  roll,
  type Pose,
  type Pt,
} from './poses';

/**
 * Red Ball's movement, defence, ledge and hurt clips. He has no limbs, so every one is the ball squashing,
 * stretching, rolling and bouncing, and his face doing the acting. Deep squashes swap in the body with a flat foot
 * (BUN), and his brow and mouth lag a frame or two behind the rubber (`drag`).
 */

/** Where the ledge's top corner sits while he hangs (sim/movement.ts hangPos: width / 2 + 0.5, 0.85 x height). */
export const LEDGE_GRIP: [number, number] = [5.5, -9.35];
const [GX, GY] = LEDGE_GRIP;

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * The ledge corner in rig space `frame` frames into a getup that carries him `dist` past it by `moveEnd`: the
 * engine slides the origin from the hang position onto the stage, rising 1.6 times faster than it moves across.
 */
function cornerAt(frame: number, moveEnd: number, dist: number): Pt {
  const t = smooth(Math.min(1, frame / moveEnd));
  return [GX + (-dist - GX) * t, GY * (1 - Math.min(1, t * 1.6))];
}

/** Puts the ball's centre at `corner` + `rel`. */
const nearCorner = (corner: Pt, rel: Pt, sx = 1, sy = 1): Pose =>
  mix(ground(1, 1, corner[0] + rel[0], -(corner[1] + rel[1] + R)), body(sx, sy));

/** Hanging by his teeth: the ball pressed to the wall under the lip, face slid down and back from the bite. */
const HANG_REL: Pt = [-4.7, 2.35];
/** The eyes draw over the lips. */
const OVER_LIPS = { fx2: 10.5 };
/** `costumeMouth` is off: the bite is the Evil Box's mouth too. */
const BITE = { fxBack: 'biteInk', fx2: 'bite', fx4: 'sweat', costumeMouth: null };
const HANG = mix(
  nearCorner(LEDGE_GRIP, HANG_REL, 0.95, 1.06),
  roll(-26),
  look(-1.75, -0.35, 0.95),
  fx('fx2', GX, GY),
  fx('fx3', GX, GY),
  fx('fx4', -3.9, -10.2, 0.85),
);
const HANG_SWAY = mix(HANG, body(0.93, 1.09), roll(-21), drag(0.12), fx('fx4', -4.7, -8.0, 0.75));
const HANG_SWAY_B = mix(HANG, body(0.96, 1.05), roll(-30), drag(-0.1), fx('fx4', -3.4, -9.9, 0.72));

/** Tongue Lash's reel: stretched up towards the ledge, the tongue's tip on its corner, far from it and near. */
const REEL_FAR = mix(
  lickAt(mix(along(-24, 1.24, 0.6, -0.4), roll(-14), drag(0.2)), [23.2, -13.3]),
  fx('fx3', -3.6, -3.4, 1, -24),
);
const REEL_NEAR = mix(
  lickAt(mix(along(-34, 1.18, 0.8, -0.4), roll(-20), drag(0.15)), [8.6, -10]),
  fx('fx3', -3.2, -3.4, 0.9, -30),
);

/** Splatted on his back after a missed tech, like a dropped water balloon. */
const DOWN = mix(ground(1.42, 0.7), roll(-68), look(0, 0, 0.92));

/** Stars circling his head: fx bone poses for three stars `phase` (0-1) of the way round. */
function stars(phase: number, rx = 4.6, ry = 1.2, y = -12): Pose {
  return mix(
    ...(['fx1', 'fx2', 'fx4'] as const).map((bone, i) => {
      const a = (phase + i / 3) * Math.PI * 2;
      return fx(bone, Math.cos(a) * rx, y + Math.sin(a) * ry, 0.72 + 0.24 * Math.sin(a), Math.cos(a) * 24);
    }),
  );
}
const STARS = { fx1: 'star', fx2: 'star', fx4: 'star' };

/** A wobbling loop with stars going round: dizzy, helpless. */
function woozy(length: number, wobble: (i: number) => Pose, starY: number): AnimClip {
  const n = 8;
  return {
    length,
    loop: true,
    swaps: { ...DIZZY, ...STARS },
    keys: Array.from({ length: n }, (_, i) =>
      key((i * length) / n, mix(wobble(i), stars(i / n, 4.6, 1.2, starY)), { ease: 'linear' }),
    ),
  };
}

/** A ball rolling along the floor: `deg` per loop of `length` frames, with a bump every half turn. */
function rolling(
  length: number,
  from: number,
  deg: number,
  lean: Pose,
  bump: Pose,
  extra: Partial<AnimClip> = {},
): AnimClip {
  return {
    length,
    loop: true,
    keys: [
      key(0, mix(lean, roll(from)), { ease: 'linear' }),
      key(length / 4, mix(lean, bump, roll(from + deg / 4)), { ease: 'linear' }),
      key(length / 2, mix(lean, roll(from + deg / 2)), { ease: 'linear' }),
      key((3 * length) / 4, mix(lean, bump, roll(from + (3 * deg) / 4)), { ease: 'linear' }),
      key(length, mix(lean, roll(from + deg)), { ease: 'linear' }),
    ],
    ...extra,
  };
}

/** Running: leaning into it, ribbons of red behind. */
const RUN = fx('fx3', -4.9, -5.2, 0.95);

/** Dust kicked up behind a rolling ball. */
const dustBehind = (x: number, s: number): Pose => fx('fx1', x, -0.62 * s, s);
/** Dust thrown out on both sides of him. */
const dustBoth = (x: number, y: number, s: number): Pose =>
  mix(fx('fx1', -x, y, s), fx('fx2', x, y, -s, 0, s));

/**
 * A ledge getup's keys after the hang: the ball's path relative to the corner, keyed on the engine's own lift of
 * the origin, with face and effect swaps where they change.
 */
function getup(
  moveEnd: number,
  dist: number,
  path: [frame: number, rel: Pt, extra: Pose, swaps?: Key['swaps']][],
): Key[] {
  return [
    key(0, HANG, { swaps: { ...HOLD_ON, ...BITE }, z: OVER_LIPS }),
    ...path.map(([frame, rel, extra, swaps]) =>
      key(frame, mix(nearCorner(cornerAt(frame, moveEnd, dist), rel), extra), swaps ? { swaps } : {}),
    ),
  ];
}

const BITE_AT = (frame: number, moveEnd: number, dist: number): Pose => {
  const [cx, cy] = cornerAt(frame, moveEnd, dist);
  return mix(fx('fx2', cx, cy), fx('fx3', cx, cy), fx('fx4', -4.4, -8.6, 0.4));
};
/** Heaving himself up for a getup: the face still slid off the bite. */
const HEAVE = mix(body(1.08, 0.94), roll(-34), look(-1.75, -0.35, 0.95), drag(0.2));

export const clips: Record<string, AnimClip> = {
  /** Breathing on the spot, never quite still, with a blink. The brow follows a beat behind. */
  idle: {
    length: 72,
    loop: true,
    keys: [
      key(0, mix(ground(1.03, 0.975), drag(0.06, 0.03))),
      key(18, mix(ground(1, 1), roll(-1.5), drag(0.05))),
      key(36, mix(ground(0.97, 1.028), look(0, -0.06), roll(-2.5), drag(-0.12, -0.04))),
      key(54, mix(ground(1.005, 0.997), roll(-1), drag(-0.05))),
      key(58, undefined, { swaps: BLINK }),
      key(62, undefined, { swaps: {} }),
    ],
  },
  /** Rolling along: one turn every 33 frames, the distance a walking-speed ball covers. */
  walk: rolling(33, 0, 360, ground(), ground(1.04, 0.965), { swaps: SMILE }),
  /** The push-off: a squash back, then the roll gets going. */
  dash: {
    length: 11,
    swaps: { ...FURY, fx1: 'dust' },
    keys: [
      key(0, mix(ground(1.2, 0.84, -0.6), RUN, roll(-16), drag(0.1), dustBehind(-4.4, 0.5)), { ease: 'out' }),
      key(3, mix(ground(1.24, 0.82, 0.7), RUN, roll(26), drag(-0.2), dustBehind(-6.4, 0.8)), { ease: 'in' }),
      key(6, undefined, { swaps: { fx1: 'dustThin', fxBack: 'speed' } }),
      key(11, mix(ground(1.13, 0.9, 0.5), RUN, roll(180), dustBehind(-8.4, 0.95))),
    ],
  },
  /** Full speed: a turn every 15 frames, leaning into it, red ribbons and dust behind. */
  run: {
    length: 15,
    loop: true,
    swaps: { ...DETERMINED, fxBack: 'speed', fx1: 'dust' },
    keys: [
      key(0, mix(ground(1.13, 0.9, 0.5), RUN, roll(180), dustBehind(-4.6, 0.45)), {
        ease: 'linear',
        swaps: {},
      }),
      key(3.75, mix(ground(1.18, 0.86, 0.6), RUN, roll(270), dustBehind(-6.0, 0.7)), { ease: 'linear' }),
      key(5, undefined, { swaps: { fx1: 'dustThin' } }),
      key(7.5, mix(ground(1.1, 0.92, 0.5), RUN, roll(360), dustBehind(-7.4, 0.85)), { ease: 'linear' }),
      key(9, undefined, { swaps: { fx1: null } }),
      key(11.25, mix(ground(1.18, 0.86, 0.6), RUN, roll(450), dustBehind(-6.0, 0.7)), { ease: 'linear' }),
      key(15, mix(ground(1.13, 0.9, 0.5), RUN, roll(540), dustBehind(-4.6, 0.45)), { ease: 'linear' }),
    ],
  },
  /** Skidding to a stop: piled up against his own speed, dust thrown up in front, then a rebound. */
  runBrake: {
    length: 14,
    swaps: { ...GRIT, fx1: 'dust' },
    keys: [
      key(0, mix(ground(0.88, 1.12, 0.9), roll(-14), drag(0, 0.1), fx('fx1', 5.4, -0.3, 0.5))),
      key(4, mix(ground(1.26, 0.8, 0.5), roll(-22), drag(0.25, 0.15), fx('fx1', 7.0, -0.55, 0.85)), {
        ease: 'out',
      }),
      key(7, undefined, { swaps: { fx1: 'dustThin' } }),
      key(9, mix(ground(0.94, 1.06, 0.1), roll(-8), drag(-0.2), fx('fx1', 7.9, -0.8, 0.95))),
      key(10, undefined, { swaps: { ...DETERMINED, fx1: null } }),
      key(14, ground()),
    ],
  },
  /** Turning round mid-run: the face swings across the ball while the old momentum skids him backwards. */
  turn: {
    length: 12,
    swaps: { ...GRIT, fx1: 'dust' },
    keys: [
      key(0, mix(ground(1.2, 0.84), look(-2.5, 0, 0.45), roll(-26), fx('fx1', -5.0, -0.3, 0.5))),
      key(4, mix(ground(0.92, 1.08), look(-0.9, 0, 0.8), roll(-16), drag(-0.2), fx('fx1', -6.8, -0.6, 0.85))),
      // The dust settles where it is (a bone a key leaves out would slide back under him).
      key(8, mix(ground(1.06, 0.95), roll(-4), drag(0.1), fx('fx1', -7.6, -0.7, 0.95)), {
        swaps: { ...DETERMINED, fx1: null },
      }),
      key(12, ground()),
    ],
  },
  /** Sinks onto a flat foot and stays there, watching from under his brow. */
  crouch: {
    length: 6,
    swaps: DETERMINED_DOWN,
    keys: [
      key(0, ground()),
      key(2, undefined, { swaps: BUN }),
      key(4, mix(ground(1.36, 0.72), look(0, 0.3), drag(0.35, 0.05))),
      key(6, mix(ground(1.3, 0.76), look(0, 0.3), drag(0.2))),
    ],
  },
  jumpSquat: {
    length: 3,
    swaps: { ...GRIT_UP, ...BUN },
    keys: [
      key(0, ground(1.14, 0.88), { ease: 'out' }),
      key(3, mix(ground(1.42, 0.7), look(0, 0.2), drag(0.3, 0.1))),
    ],
  },
  /** Takes off stretched tall, his features dragged down by it, rounds out on the way up and floats at the top. */
  jump: {
    length: 40,
    swaps: DETERMINED_UP,
    keys: [
      key(0, mix(ground(0.74, 1.35), drag(0.45, 0.35)), { ease: 'out' }),
      key(5, mix(body(0.85, 1.17), roll(4), drag(0.25, 0.2))),
      key(12, mix(body(0.96, 1.04), roll(12))),
      key(16, undefined, { swaps: DETERMINED }),
      key(22, mix(body(1.03, 0.97), roll(18), drag(-0.18, -0.08))),
      key(30, mix(body(1.07, 0.94), roll(22), drag(-0.22, -0.1))),
      key(40, mix(body(1.03, 0.975), roll(20), drag(-0.12))),
    ],
  },
  /** A midair jump: squashes, pops off a ring of heat and does a forward flip, whooping. */
  doubleJump: {
    length: 30,
    swaps: { ...WHEE, fx1: 'ring' },
    keys: [
      key(0, mix(body(1.42, 0.7), drag(0.2), fx('fx1', 0, 0.2, 0.5)), { ease: 'out' }),
      key(3, mix(body(0.84, 1.18, 0.25, -0.6), roll(48), fx('fx1', 0, 2.0, 1.0))),
      key(6, mix(body(0.9, 1.1), roll(130), fx('fx1', 0, 3.6, 1.35)), { swaps: { fx1: 'ring' } }),
      key(9, undefined, { swaps: { fx1: null } }),
      key(15, mix(body(1.03, 0.97), roll(300), fx('fx1', 0, 6.4, 1.8))),
      key(21, mix(body(1.06, 0.95), roll(368), drag(-0.2)), { swaps: { ...DETERMINED_UP, fx1: null } }),
      key(30, mix(body(1, 1), roll(360))),
    ],
  },
  /** Coming down: stretched towards the floor, brow blown up, the rubber fluttering. */
  fall: {
    length: 30,
    loop: true,
    swaps: DETERMINED_DOWN,
    keys: [
      key(0, mix(body(0.92, 1.085), roll(-4), drag(-0.3, -0.12))),
      key(8, mix(body(0.95, 1.055), roll(-1), drag(-0.2, -0.05))),
      key(15, mix(body(0.92, 1.085), roll(3), drag(-0.3, -0.12))),
      key(23, mix(body(0.95, 1.055), roll(0), drag(-0.2, -0.05))),
    ],
  },
  /** Every landing pancakes him onto a flat foot, puffing dust out both sides, and bounces him back. */
  land: {
    length: 4,
    swaps: { ...GRIT, fx1: 'dust', fx2: 'dust' },
    keys: [
      key(0, mix(ground(1.5, 0.66), drag(0.4, 0.2), dustBoth(6.2, -0.3, 0.55)), {
        ease: 'out',
        swaps: { ...GRIT, ...BUN, fx1: 'dust', fx2: 'dust' },
      }),
      key(2, mix(ground(1.14, 0.88), drag(0.1), dustBoth(7.4, -0.5, 0.75)), {
        swaps: { fx1: 'dustThin', fx2: 'dustThin' },
      }),
      key(4, mix(ground(0.95, 1.05), drag(-0.15), dustBoth(8.2, -0.7, 0.8))),
    ],
  },
  /** Two bounces, a flip, and a wink: he knows how good that looked. */
  taunt: {
    length: 60,
    keys: [
      key(0, ground()),
      key(4, mix(ground(1.36, 0.73), drag(0.3)), { swaps: { ...GRIN, ...BUN }, ease: 'out' }),
      key(5, undefined, { swaps: GRIN }),
      key(9, mix(ground(0.8, 1.24, 0, 4.0), drag(0.2, 0.15)), { ease: 'out' }),
      key(13, mix(ground(1.03, 0.97, 0, 6), roll(-8), drag(-0.2)), { ease: 'in' }),
      key(18, ground(0.88, 1.12, 0, 1.2), { ease: 'out' }),
      key(21, mix(ground(1.4, 0.71), drag(0.35)), { ease: 'out', swaps: { ...GRIN, ...BUN } }),
      key(22, undefined, { swaps: GRIN }),
      key(27, mix(ground(0.82, 1.2, 0, 4.4), roll(20)), { ease: 'out' }),
      key(33, mix(ground(1.02, 0.98, 0, 6.8), roll(170)), { ease: 'in' }),
      key(39, mix(ground(0.9, 1.1, 0, 1.4), roll(330)), { ease: 'out' }),
      key(42, mix(ground(1.38, 0.72), roll(360), drag(0.35), fx('fx3', 0, -1.2, 1.7)), {
        ease: 'out',
        swaps: { ...GRIN, ...BUN, fxBack: 'crown' },
      }),
      key(43, undefined, { swaps: { ...GRIN, fxBack: 'crown' } }),
      key(
        45,
        mix(ground(0.86, 1.15), roll(360), drag(-0.2), fx('fx3', 0, -1.2, 2.3), fx('fx4', 5.6, -9.4, 0.5)),
        {
          swaps: { ...WINNER, fxBack: 'crown', fx4: 'star' },
          ease: 'out',
        },
      ),
      key(49, mix(ground(1.06, 0.95), roll(366), fx('fx3', 0, -1.2, 2.6), fx('fx4', 7.4, -11.4, 1.25, 40)), {
        swaps: { ...WINNER, fx4: 'star' },
      }),
      key(54, mix(ground(0.99, 1.01), roll(363), fx('fx3', 0, -1.2, 2.6), fx('fx4', 7.9, -11.7, 0.9, 80)), {
        swaps: WINNER,
      }),
      key(60, mix(ground(), roll(360))),
    ],
  },
  /** Braced behind the bubble: low, wide, eyes screwed up. */
  shield: {
    length: 10,
    swaps: FLINCH,
    keys: [
      key(0, ground(), { swaps: DETERMINED }),
      key(3, mix(ground(1.24, 0.81), roll(-7), look(-0.3, 0.25), drag(0.25)), { swaps: FLINCH, ease: 'out' }),
      key(6, mix(ground(1.12, 0.89), roll(-5), look(-0.3, 0.2))),
      key(10, mix(ground(1.16, 0.87), roll(-6), look(-0.3, 0.2), drag(0.08))),
    ],
  },
  shieldDrop: {
    length: 11,
    keys: [
      key(0, mix(ground(1.16, 0.87), roll(-6), look(-0.3, 0.2), drag(0.08)), { swaps: FLINCH }),
      key(4, undefined, { swaps: DETERMINED }),
      key(6, mix(ground(0.94, 1.06), drag(-0.2))),
      key(11, ground()),
    ],
  },
  /** Shield broken: popped up wide-eyed, then woozy. */
  shieldBreak: {
    length: 30,
    keys: [
      key(0, mix(ground(1.5, 0.66), fx('fx3', 0, -1.2, 1.9)), {
        swaps: { ...SHOCK, ...BUN, fxBack: 'crown' },
        ease: 'out',
      }),
      key(2, undefined, { swaps: { ...SHOCK, fxBack: 'crown' } }),
      key(5, mix(body(0.74, 1.35), roll(-20), drag(0.3, 0.3), fx('fx3', 0, -1.2, 2.9))),
      key(6, undefined, { swaps: SHOCK }),
      key(12, mix(body(1.12, 0.9), roll(10), drag(-0.3, -0.2))),
      key(18, mix(body(0.95, 1.05), roll(16)), { swaps: DAZED }),
      key(30, mix(body(1, 1), roll(-10)), { swaps: DAZED }),
    ],
  },
  dizzy: woozy(
    48,
    (i) =>
      mix(
        ground(i % 2 ? 0.95 : 1.08, i % 2 ? 1.05 : 0.93),
        roll([-13, -7, 0, 7, 13, 7, 0, -7][i]!),
        drag(i % 2 ? -0.12 : 0.12, i % 2 ? 0.1 : -0.05),
      ),
    -12.4,
  ),
  /** Goes flat as a pancake under the attack, then pops back up. */
  spotDodge: {
    length: 25,
    keys: [
      key(0, ground(), { swaps: DETERMINED }),
      key(1, undefined, { swaps: { ...FLINCH, ...BUN } }),
      key(3, mix(ground(1.75, 0.57), drag(0.3)), { ease: 'out' }),
      key(8, ground(1.66, 0.6)),
      key(14, ground(1.72, 0.58), { ease: 'in' }),
      key(16, undefined, { swaps: DETERMINED }),
      key(18, mix(ground(0.82, 1.22), drag(0.2, 0.15)), { ease: 'out' }),
      key(21, mix(ground(1.09, 0.92), drag(-0.1))),
      key(25, ground()),
    ],
  },
  /** One turn over the sim's travel (ROLL_FORWARD.move, frames 4 to 20), then a squash as he brakes. */
  rollForward: {
    length: 29,
    swaps: GRIT,
    keys: [
      key(0, ground()),
      key(3, mix(ground(1.22, 0.83, -0.4), roll(-12), drag(0.2))),
      key(20, mix(ground(1.05, 0.96), roll(360))),
      key(24, mix(ground(0.93, 1.07, 0.3), roll(368), drag(-0.2)), { swaps: DETERMINED }),
      key(29, mix(ground(), roll(360))),
    ],
  },
  /** The same turn backwards over ROLL_BACK.move, with the longer recovery of Mario's back roll. */
  rollBack: {
    length: 34,
    swaps: GRIT,
    keys: [
      key(0, ground()),
      key(3, mix(ground(1.22, 0.83, 0.4), roll(12), drag(0.2))),
      key(20, mix(ground(1.05, 0.96), roll(-360))),
      key(25, mix(ground(0.93, 1.07, -0.3), roll(-368), drag(-0.2)), { swaps: DETERMINED }),
      key(34, mix(ground(), roll(-360))),
    ],
  },
  /** A quick tuck and spin, a blade of red round it. */
  airDodge: {
    length: 52,
    swaps: FLINCH,
    keys: [
      key(0, body()),
      key(3, mix(body(1.22, 0.83), roll(-15), drag(0.2), fx('fx4', 0, -R, 0.9)), {
        ease: 'out',
        swaps: { fx4: 'swirl' },
      }),
      key(9, mix(body(0.92, 1.08), roll(290), fx('fx4', 0, -R, 1.0, 170))),
      key(10, undefined, { swaps: {} }),
      key(13, mix(body(1.04, 0.96), roll(352), fx('fx4', 0, -R, 1.0, 215))),
      key(16, mix(body(), roll(360)), { swaps: DETERMINED }),
      key(29, mix(body(0.97, 1.03), roll(360), drag(-0.15))),
      key(52, mix(body(), roll(360))),
    ],
  },

  /**
   * Reeling in on Tongue Lash (the tetherPull action): stretched towards the ledge his tongue is stuck to and
   * looking up at it, with speed ribbons behind. The tip stays on the ledge's corner through the usual catch from
   * below: the reel starts with the corner about 23 units ahead and 13 up and closes 3 units a frame (frame 1 is
   * the reel's first frame), so by frame 6 it is about 9 ahead and 10 up, where the ledge catch takes over.
   */
  tetherPull: {
    length: 20,
    swaps: { ...LICK_AIM, eyes: 'eyesDeterminedUp', fxBack: 'speed' },
    keys: [key(0, REEL_FAR), key(1, REEL_FAR, { ease: 'linear' }), key(6, REEL_NEAR), key(20, REEL_NEAR)],
  },

  /** Bites onto the lip: keyed over 8 frames and stretched over the whole catch. */
  ledgeCatch: retimeClip(
    {
      length: 8,
      keys: [
        key(
          0,
          mix(
            HANG,
            nearCorner(LEDGE_GRIP, [HANG_REL[0] - 0.6, HANG_REL[1] - 1.6], 0.84, 1.2),
            roll(-10),
            look(0),
          ),
          { swaps: { ...SHOCK, mouth: 'mouthRoar', fx4: null }, z: OVER_LIPS },
        ),
        key(3, mix(HANG, body(1.12, 0.91), roll(-32), drag(0.3), fx('fx1', GX - 0.2, GY - 0.6, 0.9)), {
          swaps: { ...HOLD_ON, ...BITE, fx1: 'pop', fx4: null },
          z: { ...OVER_LIPS, fx1: 0.4 },
        }),
        key(6, undefined, { swaps: { ...HOLD_ON, ...BITE, fx4: null } }),
        key(8, mix(HANG, fx('fx1', GX - 0.2, GY - 0.6, 1.2)), { swaps: { ...HOLD_ON, ...BITE } }),
      ],
    },
    LEDGE_CATCH_FRAMES,
  ),
  /** Hanging on by his teeth, sweating: the grip sags and pulls up again every two thirds of a second. */
  ledgeHang: {
    length: 90,
    loop: true,
    swaps: { ...HOLD_ON, ...BITE },
    keys: [
      key(0, HANG, { z: OVER_LIPS }),
      key(24, HANG_SWAY),
      key(48, HANG_SWAY_B),
      key(70, HANG_SWAY),
      key(90, HANG),
    ],
  },
  /**
   * Lets go of the lip, hops up and rolls onto the stage. The keys up to frame 24 follow the engine's path, so only
   * the settle after them stretches to the climb's last frame.
   */
  ledgeClimb: retimeClip(
    {
      length: 33,
      keys: getup(30, 7, [
        [4, [-4.8, 2.9], mix(HEAVE, BITE_AT(4, 30, 7)), { ...HOLD_ON, ...BITE, fx4: null }],
        [6, [-4.4, 1.6], mix(body(0.92, 1.09), roll(-8), BITE_AT(6, 30, 7)), GRIT],
        [9, [-2.4, -2.8], mix(body(0.78, 1.28), roll(40), drag(0.3, 0.2)), GRIT],
        [14, [1.5, -6.4], mix(body(1, 1), roll(200))],
        [19, [5.2, -4.6], mix(body(1.22, 0.84), roll(340))],
        [24, [7, -5.25], mix(body(1, 1), roll(360)), DETERMINED],
        [33, [7, -5.25], roll(360)],
      ]),
    },
    LEDGE_CLIMB.faf - 1,
    [[24, 24]],
  ),
  /**
   * Lets go, pops over the lip and rolls a long way in. The keys up to frame 40 follow the engine's path, so only the
   * landing after them fits into the roll's last frames.
   */
  ledgeRoll: retimeClip(
    {
      length: 49,
      keys: getup(40, 25, [
        [4, [-4.8, 2.9], mix(HEAVE, BITE_AT(4, 40, 25)), { ...HOLD_ON, ...BITE, fx4: null }],
        [6, [-4.0, 0.6], mix(body(0.9, 1.11), roll(-6), BITE_AT(6, 40, 25)), GRIT],
        [8, [-2.0, -3.2], mix(body(0.8, 1.25), roll(30), drag(0.3, 0.2)), GRIT],
        [13, [2.5, -5.25], mix(body(1.14, 0.89), roll(90))],
        [40, [25, -5.25], roll(360)],
        [44, [25, -5.25], mix(ground(0.94, 1.06, 25), body(), roll(366), drag(-0.2)), DETERMINED],
        [49, [25, -5.25], roll(360)],
      ]),
    },
    LEDGE_ROLL.faf - 1,
    [[40, 40]],
  ),
  /** Pops up over the lip and rams forward. */
  ledgeAttack: {
    length: 55,
    keys: getup(20, 7, [
      [3, [-4.8, 2.8], mix(HEAVE, BITE_AT(3, 20, 7)), { ...HOLD_ON, ...BITE, fx4: null }],
      [5, [-3.8, 0.6], mix(body(0.9, 1.11), roll(4), BITE_AT(5, 20, 7)), GRIT],
      [7, [-1.5, -3.5], mix(body(0.78, 1.28), roll(60), drag(0.3, 0.2)), GRIT],
      [12, [3.5, -5.0], mix(body(1.16, 0.88), roll(300))],
      [17, [7, -5.25], roll(360)],
      // Standing on the stage from here: a stretch lifts the ball so it doesn't sink into the floor (stood).
      [21, [7, -5.25], mix(stood(0.88, 1.1, -0.9), roll(348), drag(-0.2)), FURY],
      [
        25,
        [7, -5.25],
        mix(body(1.32, 0.82, 3.0), roll(370), fx('fx3', -0.6, -R, 1.0)),
        {
          ...FURY,
          fxBack: 'speed',
        },
      ],
      [31, [7, -5.25], mix(body(1.24, 0.86, 3.2), roll(370), fx('fx3', 0.4, -R, 0.9)), GRIT],
      [42, [7, -5.25], mix(stood(0.97, 1.03, 0.4), roll(360)), DETERMINED],
      [55, [7, -5.25], roll(360)],
    ]),
  },
  /** Springs off the lip straight into the jump. */
  ledgeJump: {
    length: 20,
    keys: [
      key(0, HANG, { swaps: { ...HOLD_ON, ...BITE }, z: OVER_LIPS }),
      key(3, mix(HANG, body(1.2, 0.85), roll(-50), drag(0.3)), { swaps: { ...HOLD_ON, ...BITE, fx4: null } }),
      key(4, undefined, { swaps: WHEE }),
      key(6, mix(body(0.74, 1.35), roll(-8), drag(0.4, 0.3))),
      key(20, mix(body(0.95, 1.05), roll(10))),
    ],
  },

  /** Hit: flattened against the blow, a wave running through the rubber, then wobbling back into shape. */
  hitstun: {
    length: 20,
    swaps: HURT,
    keys: [
      key(0, mix(body(0.72, 1.38, -0.9), roll(-14), drag(-0.25, 0.35)), {
        ease: 'out',
        swaps: { ...HURT, ripple: 'ripple0' },
      }),
      key(2, undefined, { swaps: { ...HURT, ripple: 'ripple1' } }),
      key(3, mix(body(1.28, 0.79, 0.3), roll(-20), drag(0.3, -0.1))),
      key(5, undefined, { swaps: { ...HURT, ripple: 'ripple2' } }),
      key(7, mix(body(0.86, 1.15), roll(-14), drag(-0.2, 0.2)), { swaps: HURT }),
      key(11, mix(body(1.09, 0.92), roll(-10), drag(0.15))),
      key(15, mix(body(0.96, 1.04), roll(-7), drag(-0.08))),
      key(20, mix(body(), roll(-6))),
    ],
  },
  /** Launched: tumbling backwards, wide-eyed, the rubber flapping. */
  tumble: {
    length: 40,
    loop: true,
    swaps: SHOCK,
    keys: [
      key(0, mix(body(0.9, 1.1), roll(0), drag(-0.2, 0.15)), { ease: 'linear' }),
      key(10, mix(body(1.09, 0.92), roll(-90), drag(0.15, -0.1)), { ease: 'linear' }),
      key(20, mix(body(0.92, 1.08), roll(-180), drag(-0.2, 0.15)), { ease: 'linear' }),
      key(30, mix(body(1.09, 0.92), roll(-270), drag(0.15, -0.1)), { ease: 'linear' }),
      key(40, mix(body(0.9, 1.1), roll(-360), drag(-0.2, 0.15)), { ease: 'linear' }),
    ],
  },
  /** After the recovery: dizzy, stars round his head, sagging like a half-empty balloon. */
  helpless: woozy(
    48,
    (i) =>
      mix(
        body(i % 2 ? 0.92 : 1.02, i % 2 ? 1.09 : 0.98),
        roll([-11, -6, 0, 6, 11, 6, 0, -6][i]!),
        drag(i % 2 ? -0.2 : 0.05),
      ),
    -12.8,
  ),
  /** Splatted on the floor. */
  down: {
    length: 40,
    loop: true,
    swaps: { ...DIZZY, ...BUN },
    keys: [key(0, DOWN), key(20, mix(DOWN, ground(1.35, 0.735)))],
  },
  downBound: {
    length: 26,
    keys: [
      key(
        0,
        mix(ground(1.8, 0.55), roll(-54), fx('fx1', -7.2, -0.4, 0.6), fx('fx2', 7.2, -0.4, -0.6, 0, 0.6)),
        {
          swaps: { ...HURT, ...BUN, fx1: 'dust', fx2: 'dust' },
          ease: 'out',
        },
      ),
      key(3, undefined, { swaps: { ...HURT, fx1: 'dustThin', fx2: 'dustThin' } }),
      key(
        6,
        mix(
          ground(0.86, 1.15, 0, 1.8),
          roll(-62),
          drag(-0.2),
          fx('fx1', -9, -0.7, 0.8),
          fx('fx2', 9, -0.7, -0.8, 0, 0.8),
        ),
        {
          ease: 'in',
          swaps: HURT,
        },
      ),
      key(11, undefined, { swaps: { ...HURT, ...BUN } }),
      key(12, mix(ground(1.55, 0.64), roll(-68), look(0, 0, 0.95))),
      key(18, mix(ground(1.32, 0.75), roll(-68), look(0, 0, 0.92)), { swaps: { ...DIZZY, ...BUN } }),
      key(26, DOWN),
    ],
  },
  /** Shakes it off: a deep squash, a hop, and his brow comes back down. */
  getupStand: {
    length: 29,
    keys: [
      key(0, DOWN, { swaps: { ...DAZED, ...BUN } }),
      key(6, mix(ground(1.55, 0.63), roll(-54), drag(0.3)), { ease: 'out', swaps: { ...FLINCH, ...BUN } }),
      key(9, undefined, { swaps: GRIT }),
      key(12, mix(ground(0.8, 1.24, 0, 1.8), roll(-12), drag(0.2, 0.2)), { ease: 'in' }),
      key(17, undefined, { swaps: { ...DETERMINED, ...BUN } }),
      key(18, mix(ground(1.28, 0.78), roll(0), drag(0.3))),
      key(20, undefined, { swaps: DETERMINED }),
      key(23, mix(ground(0.94, 1.06), drag(-0.2))),
      key(29, ground()),
    ],
  },
  /** Catches the floor on purpose: a hard squash, a burst, and he is up. */
  techInPlace: {
    length: 26,
    swaps: { ...GRIT, fxBack: 'crown' },
    keys: [
      key(0, mix(ground(1.55, 0.65), roll(-16), drag(0.3), fx('fx3', 0, -1.2, 1.9)), {
        ease: 'out',
        swaps: { ...GRIT, ...BUN, fxBack: 'crown' },
      }),
      key(2, undefined, { swaps: {} }),
      key(4, mix(ground(0.84, 1.18, 0, 0.8), roll(0), drag(0.1, 0.1), fx('fx3', 0, -1.2, 2.7))),
      key(6, undefined, { swaps: { ...DETERMINED, fxBack: null } }),
      key(10, mix(ground(1.1, 0.91), drag(-0.1), fx('fx3', 0, -1.2, 3.2))),
      key(16, ground(0.98, 1.02)),
      key(26, ground()),
    ],
  },
  /** Rolls one turn over the sim's travel (TECH_ROLL.move, frames 4 to 30), then settles. */
  techRoll: {
    length: 40,
    swaps: GRIT,
    keys: [
      key(0, mix(ground(1.45, 0.69), roll(-10), drag(0.3)), { swaps: { ...GRIT, ...BUN } }),
      key(3, undefined, { swaps: {} }),
      key(4, mix(ground(1.1, 0.92), roll(0))),
      key(30, mix(ground(1.05, 0.96), roll(360))),
      key(34, mix(ground(0.94, 1.06), roll(366), drag(-0.2)), { swaps: DETERMINED }),
      key(40, mix(ground(), roll(360))),
    ],
  },
  /** Back in the game, and not worried about it. */
  respawn: {
    length: 60,
    loop: true,
    swaps: COCKY,
    keys: [
      key(0, mix(ground(1.03, 0.975), drag(0.06))),
      key(30, mix(ground(0.97, 1.03), roll(-5), drag(-0.14))),
      key(42, undefined, { swaps: { ...COCKY, ...BLINK } }),
      key(46, undefined, { swaps: {} }),
    ],
  },

  /** Holding someone with his tongue stuck to them, leaning back against their weight. */
  grabHold: {
    length: 40,
    loop: true,
    swaps: LICK_AIM,
    keys: [
      key(0, lick(mix(body(1.05, 0.955, 0.5), roll(4)), [7.2, -5.4])),
      key(20, lick(mix(body(1.0, 1.0, 0.1), roll(-2), drag(-0.1)), [7.0, -5.7])),
    ],
  },
  /** Caught: squeezed thin and worried, wriggling. */
  grabbed: {
    length: 30,
    loop: true,
    swaps: { ...WORRY, fx4: 'sweat' },
    keys: [
      key(0, mix(body(0.86, 1.15), roll(-7), drag(0.1), fx('fx4', -4.6, -10.6, 0.8, -20))),
      key(8, mix(body(0.92, 1.08), roll(0), drag(-0.15), fx('fx4', -5.0, -10.0, 0.8, -24))),
      key(15, mix(body(0.86, 1.15), roll(7), drag(0.1), fx('fx4', -4.6, -10.6, 0.8, -20))),
      key(23, mix(body(0.92, 1.08), roll(0), drag(-0.15), fx('fx4', -5.0, -10.0, 0.8, -24))),
    ],
  },
  /**
   * Pushed apart after a grab ends without a throw (either side): the tongue snaps in, he skids back
   * squashed and wide-eyed with dust ahead of the slide, then settles. As long as GRAB.releaseLag.
   */
  grabRelease: {
    length: 29,
    swaps: { ...SHOCK, fx1: 'dust' },
    keys: [
      key(0, mix(ground(0.84, 1.18, -0.3), roll(-18), look(-0.2), drag(-0.2), fx('fx1', -4.8, -0.3, 0.5)), {
        ease: 'out',
      }),
      key(6, mix(ground(1.24, 0.82, 0.2), roll(-12), look(-0.2), drag(0.2), fx('fx1', -6.8, -0.5, 0.8))),
      key(8, undefined, { swaps: { ...WORRY, fx1: 'dustThin' } }),
      key(12, mix(ground(0.95, 1.05), roll(-5), drag(-0.15), fx('fx1', -7.6, -0.7, 0.95)), {
        swaps: { ...WORRY, fx1: null },
      }),
      key(20, ground(1.03, 0.97), { swaps: { ...DETERMINED, fx1: null } }),
      key(29, ground()),
    ],
  },
};

/** Engine actions that draw another clip. */
Object.assign(clips, {
  shieldStun: clips.shield,
  /** The tech roll on the getup roll's timeline: the sim's travel ends on frame 28 instead of 30, and 35 frames in all. */
  getupRoll: retimeClip(clips.techRoll!, 35, [
    [4, 4],
    [30, 28],
  ]),
  /** Tech and getup rolls away from the facing: the back roll with its frames moved onto each action's travel. */
  techRollBack: retimeClip(clips.rollBack!, 40, [
    [4, 4],
    [20, 30],
  ]),
  getupRollBack: retimeClip(clips.rollBack!, 35, [
    [4, 4],
    [20, 28],
  ]),
});
