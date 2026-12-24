import type { Pose } from '../../../render/rig/author';
import type { AnimClip, Key } from '../../../render/rig/types';
import { FAF, STOMP, WAVE } from '../finalSmashData';
import { strike } from './attacks';
import type { Take } from './finish';
import { STAND, air, fx, key, leg, mix, wings } from './poses';
import { Z } from './rig';

/**
 * Evolved Stomp, the Final Smash (src/fighters/duck/finalSmash.ts), on Ganon's timeline. Through the activation freeze
 * the Duck grows in a gold glow, in pulses, flickering between duckling and drake, to three times his height (Ganondorf's
 * x3 scale while he turns). He roars with his wings up, stamps a clawed foot down on frame 54 (the slam) and again on
 * 128 (the charge), watches the shockwave go, then shrinks back the same way and stands on frame 225. The burst and the
 * shockwave are the entities' props (art index, `projectiles`). Grounded he plants his feet; in the air his legs hang and
 * he stamps on nothing.
 */

/** The whole Duck scaled `s` times about his feet: the base bone carries every part but the effect bones. */
const grown = (pose: Pose, s: number): Pose => mix(pose, { base: { sx: s, sy: s } });

/** Fully grown: every part of him that changes. */
const EVOLVED = {
  tail: 'evoTail',
  plume: 'plume',
  ruff: 'ruff',
  tuft: null,
  crest: null,
  head: 'evoHead',
  face: 'evoFace',
  footF: 'evoFoot',
  footB: 'evoFoot',
  wingF: 'evoWing',
  wingB: 'evoWing',
};
const ROAR = { ...EVOLVED, face: 'evoRoar' };
/** Both wings raised behind him, the near one behind the belly too, so it never covers his face. */
const RAISED = { wingF: Z.wingB! + 0.5 };

/** The gold glow behind him while he grows or shrinks, sized to `s`, radius `r` times his size. */
const glow = (s: number, r: number): Pose => ({ fx3: fx(0, -5.5 * s, r * s) });
/** The glow's radius at his own size; it grows with him. */
const GLOW_R = 9;
const GLOW = { fxBack: 'fxGlow3' };
/** Still a duckling, straining to grow. */
const YOUNG = { ...GLOW, face: 'faceStrain', wingF: 'wingOpen', wingB: 'wingOpen' };

function poses(inAir: boolean) {
  /** Feet planted at the near and far offsets on the ground, or hanging in the air. */
  const planted = (near: number, far: number): [number, number] | null => (inAir ? null : [near, far]);
  /** Standing tall, head up, wings held back: the evolved Duck between stomps, heaving for breath. */
  const stance = (breath = 0): Pose =>
    wings(
      strike({
        lean: -7 - breath,
        squash: [1.02 + breath * 0.03, 1.02 - breath * 0.03],
        head: [0.75, -8.35 + breath * 0.16],
        aim: 4,
        feet: planted(-1.5, 1.35),
      }),
      [196 + breath * 7, 1.05],
      [216 + breath * 7, 1.05],
    );
  /** The roar: head thrown back, beak open, both wings raised high. */
  const roar = (k: number): Pose =>
    wings(
      strike({
        lean: -14 - k * 2,
        squash: [1.05, 1.03],
        head: [-0.1 - k * 0.1, -8.75],
        aim: -30 - k * 4,
        feet: planted(-1.6, 1.4),
      }),
      [214 + k * 5, 1.5, 1.2],
      [318 - k * 5, 1.45, 1.2],
    );
  /** Winding up a stamp: leaning back, the near foot hauled up high, wings up behind him. */
  const haul = (high: number): Pose => {
    const base = strike({
      lean: -14 - high * 2,
      shift: -0.4,
      head: [-0.3, -8.35],
      aim: -8,
      feet: planted(-1.0, -0.6),
    });
    return wings(
      leg(base, 'F', [1.55 + high * 0.2, -2.1 - high * 0.55], -18 - high * 4),
      [218 + high * 5, 1.4, 1.15],
      [312 - high * 5, 1.35, 1.15],
    );
  };
  /** The stamp: thrown forward onto the near foot, belly squashed, wings flung back and up. */
  const stamp = (squash: number): Pose => {
    const base = strike({
      lean: 16,
      shift: 0.3,
      drop: 0.35 * squash,
      squash: [1 + 0.09 * squash, 1 - 0.08 * squash],
      head: [3.0, -6.8 + squash * 0.35],
      aim: 14,
      feet: planted(2.3, -1.5),
      toes: [0, 34],
    });
    return wings(inAir ? leg(base, 'F', [1.9, 0.5], 12) : base, [212, 1.35, 1.1], [236, 1.3, 1.1]);
  };
  /** Leaning after the shockwave, beak open, wings swept back. */
  const follow = (k: number): Pose =>
    wings(
      strike({
        lean: 18 - k * 2,
        shift: 0.6,
        head: [3.5 - k * 0.2, -7.0],
        aim: 0,
        feet: planted(-1.9, 1.9),
        toes: [24, 0],
      }),
      [200 + k * 5, 1.15],
      [220 + k * 5, 1.1],
    );
  /** The duckling hunched over what's coming. */
  const hunch = (k: number): Pose =>
    wings(
      strike({
        lean: 8 - k * 4,
        drop: 0.7 - k * 0.4,
        squash: [1.08, 0.91 + k * 0.05],
        head: [1.0, -6.7 - k * 0.5],
        aim: 14 - k * 10,
        feet: planted(-1.4, 1.1),
      }),
      [142 + k * 50, 0.95],
      [122 + k * 70, 0.92],
    );
  const still = inAir
    ? wings(air({ body: { rot: 2 }, head: { rot: 4 } }, 34, 20), [184, 1], [184, 1])
    : STAND;
  return { stance, roar, haul, stamp, follow, hunch, still };
}

/** Water and dust thrown up round the stamping foot (fx1, fx2), at full size, resting on the floor. */
const spray = (k: number): Pose => ({
  fx1: fx(13.5 + k * 4, -1.25 * (2.6 + k * 1.5), 2.6 + k * 1.5),
  fx2: fx(-4 - k * 3, -0.98 * (2.6 + k), 2.6 + k),
});

const S = 3;

function evolvedStomp(inAir: boolean): AnimClip {
  const { stance, roar, haul, stamp, follow, hunch, still } = poses(inAir);
  // Water and dust only where there is a floor to throw them up from.
  const wet = (first: string, second: string): Record<string, string> =>
    inAir ? {} : { fx1: first, fx2: second };
  const IMPACT = { ...ROAR, ...wet('fxSplash', 'fxPuff') };
  const AFTER = { ...EVOLVED, ...wet('fxSplashEnd', 'fxPuff') };
  const growth: [number, number][] = [
    [10, 1.55],
    [14, 1.4],
    [20, 2.2],
    [24, 2.05],
    [30, 2.85],
    [34, 2.65],
  ];
  const shrink: [number, number][] = [
    [172, 2.3],
    [176, 2.45],
    [182, 1.7],
    [186, 1.8],
    [194, 1],
  ];
  /** Flickering between the two of him as he changes: grown on some frames, a duckling on the others. */
  const flicker = (grownOn: number[], youngOn: number[]): Key[] => [
    ...grownOn.map((f) => key(f, undefined, { swaps: { ...EVOLVED, ...GLOW } })),
    ...youngOn.map((f) => key(f, undefined, { swaps: YOUNG })),
  ];
  const keys: Key[] = [
    key(0, still, { ease: 'out' }),
    key(4, mix(hunch(0), glow(1, GLOW_R)), { ease: 'out', swaps: YOUNG }),
    ...growth.map(([f, s], i) =>
      key(
        f,
        mix(grown(i < 2 ? hunch(0.5 + i * 0.3) : stance(i % 2), s), glow(s, GLOW_R * (1 + (i % 2) * 0.15))),
        {
          ease: i % 2 ? 'in' : 'out',
        },
      ),
    ),
    ...flicker([13, 19, 24], [16, 22]),
    key(40, grown(roar(0), S), { ease: 'out', swaps: ROAR, z: RAISED }),
    key(43, grown(roar(1), S)),
    // The first stamp: the slam on frame 54.
    key(STOMP.frame - 6, grown(haul(1), S), { ease: 'in', swaps: EVOLVED }),
    key(STOMP.frame, mix(grown(stamp(1), S), spray(0)), { ease: 'out', swaps: IMPACT }),
    key(STOMP.frame + 4, mix(grown(stamp(0.6), S), spray(0.6)), { ease: 'out' }),
    key(STOMP.frame + 6, undefined, { swaps: AFTER, z: {} }),
    key(STOMP.frame + 14, mix(grown(stance(), S), { fx1: fx(19, -7, 4.4), fx2: fx(-9, -2.4, 1.2) }), {
      ease: 'inOut',
    }),
    key(STOMP.frame + 16, undefined, { swaps: EVOLVED }),
  ];
  // Standing over the pinned: a slow heaving breath.
  for (let f = 80, i = 0; f < 108; f += 14, i++) keys.push(key(f, grown(stance(i % 2 ? 0 : 1), S)));
  keys.push(
    key(108, grown(stance(), S), { ease: 'inOut' }),
    // The second stamp, wound up higher: the charge on frame 128.
    key(WAVE.frame - 10, grown(haul(2), S), { ease: 'out', z: RAISED }),
    key(WAVE.frame - 5, grown(haul(2.4), S), { ease: 'in', swaps: ROAR }),
    key(WAVE.frame, mix(grown(stamp(1.2), S), spray(0.2)), { ease: 'out', swaps: IMPACT }),
    key(WAVE.frame + 4, mix(grown(stamp(0.7), S), spray(0.8)), { ease: 'out' }),
    key(WAVE.frame + 6, undefined, { swaps: { ...AFTER, face: 'evoRoar' }, z: {} }),
    key(WAVE.frame + 14, mix(grown(follow(0), S), { fx1: fx(20, -7, 4.4), fx2: fx(-10, -2.4, 1.2) }), {
      ease: 'inOut',
    }),
    key(WAVE.frame + 16, undefined, { swaps: ROAR }),
    key(150, grown(follow(1), S), { ease: 'inOut', swaps: EVOLVED }),
    key(162, grown(stance(), S), { ease: 'out' }),
    key(166, mix(grown(stance(1), S), glow(S, GLOW_R)), { ease: 'out', swaps: { ...EVOLVED, ...GLOW } }),
    // Shrinking back the way he grew.
    ...shrink.map(([f, s], i) =>
      key(
        f,
        mix(
          grown(i < 3 ? stance(i % 2) : hunch(0.8 - (i - 3) * 0.4), s),
          glow(s, GLOW_R * (1 + (i % 2) * 0.15)),
        ),
        {
          ease: i % 2 ? 'in' : 'out',
        },
      ),
    ),
    ...flicker([181, 187], [178, 184, 190]),
    key(204, mix(inAir ? still : wings(mix(STAND, { body: { rot: -9 } }), [196, 1], [206, 1]), glow(1, 2)), {
      ease: 'inOut',
      swaps: { wingF: 'wingOpen', wingB: 'wingOpen', ...GLOW },
    }),
    key(208, undefined, { swaps: { wingF: 'wingOpen', wingB: 'wingOpen' } }),
    key(214, undefined, { swaps: {} }),
    key(FAF - 1, still),
  );
  return {
    length: FAF - 1,
    active: [
      [STOMP.frame, STOMP.frame],
      [WAVE.frame, WAVE.frame],
    ],
    keys: keys.sort((a, b) => a.frame - b.frame),
  };
}

export const finalSmash: Record<string, Take> = {
  /** Grounded: FAF 226. */
  finalSmash: () => [evolvedStomp(false), { floor: 'feet' }],
  /** In the air: the same frames, legs hanging. */
  finalSmashAir: () => [evolvedStomp(true), {}],
};
