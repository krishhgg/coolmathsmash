import type { AnimClip, Key } from '../../../render/rig/types';
import { FULL_THROTTLE, THROTTLE_BOXES } from '../finalSmashData';
import { BOOM } from './fx';
import {
  AIR,
  ANGRY,
  BACK,
  BLUR,
  CALM,
  FOCUS,
  HAPPY,
  PARK,
  SHOUT,
  SHUT,
  SLY,
  SURPRISED,
  at,
  bend,
  face,
  hang,
  holdEffects,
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
  type Pose,
} from './poses';
import { rev } from './revUp';

/**
 * Full Throttle, the Final Smash (src/fighters/wheely/finalSmash.ts, Blue Falcon's timeline). Three clips:
 *
 * - `finalSmash` / `finalSmashAir`: through the activation freeze he revs with the brake on, the way Rev Up revs. On frame
 *   26 he pops the clutch, and on 27-30 he crosses the Blue Falcon's boxes, stretched long behind a turbo jet with a bow
 *   wave of air shoved ahead of his bumper out to the front edge of that frame's box. Caught nobody: he stamps on the
 *   brakes, skids, and honks twice in annoyance before he settles.
 * - `finalSmashCinematic`, from the catch, with the caught fighter held just off his front bumper: the crash, then he
 *   looks back and reverses ten units for a run-up, turns to the viewer with a grin, revs, floors it and rams them
 *   (FULL_THROTTLE.ram), rears back and lets go a blast on the horn that is the final launch (FULL_THROTTLE.launch).
 */

const LAST = FULL_THROTTLE.hit[1];
const RAM = FULL_THROTTLE.ram.frame;
const LAUNCH = FULL_THROTTLE.launch.frame;
/** The clutch pops on this frame; the bow wave is out from the next, a frame before the first box. */
const POP = FULL_THROTTLE.hit[0] - 2;
/** The run-up in the cinematic: how far back he reverses (rig units). */
const RUN_UP = -10;
/** The caught fighter's near side, from his feet: half his length plus the hold gap (sim/actions/grab.ts hold). */
const CONTACT: [number, number] = [10.4, -5.6];
/** The front of his bumper at a dash, where the bow wave starts. */
const PROW = 10.2;

const jet = (pose: Pose, s: number, y = 0): Pose => pinned(pose, 'fx4', 'pipe', [-0.2, y], s);
const flame = (pose: Pose, s: number, fx = 'fx1'): Pose => pinned(pose, fx, 'pipe', [-0.2, 0], s);
/** Speed lines (fx3) streaming off the tail. */
const lines = (pose: Pose, s: number): Pose => pinned(pose, 'fx3', 'car', [-8.5, 0], s);
/** Horn waves opening forward from the nose. */
const horn = (pose: Pose, s: number, fx = 'fx2'): Pose => pinned(pose, fx, 'nose', [1.2, -1.2], s);
/** The box out on move frame `frame` (THROTTLE_BOXES); before the window, the first one. */
const boxOn = (frame: number) => THROTTLE_BOXES.find((b) => b.frame === frame) ?? THROTTLE_BOXES[0]!;
/** The bow wave (fx2), stretched from his bumper out to the front edge of the box out on `frame`. */
const wave = (frame: number): Pose => {
  const box = boxOn(frame);
  return { fx2: { x: PROW, y: 0, sx: (box.x + box.radius - PROW) / BOOM.length, sy: 1, rot: 0 } };
};

function activation(air: boolean): AnimClip {
  const length = FULL_THROTTLE.faf - 1;
  const settle = air ? AIR : PARK;
  const nose = (rot: number, dx = 0, dy = 0): Pose =>
    air ? mix(hang(0.6), tilt(rot, dx, dy)) : tilt(rot, dx, dy);
  const low = (dy: number): Pose => (air ? {} : sag(dy));
  /** Settled back on his haunches with the brake on. */
  const braced = mix(nose(-6, -0.4), squash(0.93), low(0.4), lean(-4, 0.96));
  const keys: Key[] = [
    key(0, settle, { ease: 'out', swaps: FOCUS }),
    key(3, mix(nose(3, 0.2), squash(0.9), low(0.5), lean(6, 0.93)), { ease: 'inOut', swaps: SLY }),
  ];
  // Revving through the freeze, a key every other frame.
  const from = 5;
  for (let f = from; f < POP; f += 2) {
    const t = (f - from) / (POP - 1 - from);
    const { pose, swaps } = rev(
      mix(braced, air ? spin(f * 30) : {}),
      t,
      Math.floor(f / 2) % 2 ? 1 : -1,
      f - from,
      10,
      0.4,
      Math.max(0, (f - POP + 7) / 7),
    );
    keys.push(key(f, pose, { ease: 'linear', swaps }));
  }
  /** The dash: stretched long and level, the turbo jet behind, the bow wave ahead and speed lines off the tail. */
  const dash = (frame: number, rot: number, dx: number, deg: number, s: number, tip: number) =>
    mix(
      lines(
        jet(mix(nose(rot, dx), squash(0.95, 1.2), lean(tip, 0.96), jaw(0.5), spin(deg)), 1.35 * s),
        1.2 * s,
      ),
      wave(frame),
    );
  const dashSwaps = {
    ...SHOUT,
    ...BLUR,
    fxBack: 'fxTurbo',
    fx1: null,
    fx2: 'fxBoom',
    fx3: 'fxSpeed',
    prop: null,
  };
  /** Stamping on the brakes: the nose dips, the tail light glows and the tyres lay rubber (on the ground). */
  const brake = (rot: number, dx: number, s: number, tip: number): Pose =>
    smoke(
      mix(nose(rot, dx), low(0.35), lean(tip, 0.96), steer(18), spin(1900 - (rot > 8 ? 60 : 0)), {
        fx1: air ? at(-6, -1.2, 0.8 * s) : at(5.4, -0.1, s),
        fx2: at(8 + s, -1 - 0.4 * s, 0.8 * s),
      }),
      0.6 * s,
    );
  /** A honk in annoyance: up on his haunches, waves from the horn. */
  const annoyed = (rot: number, s: number, hop: number, tip: number) =>
    horn(mix(nose(rot), squash(1 + hop * 0.05), lean(tip), jaw(0.5 + hop * 0.3)), s, 'fx3');
  keys.push(
    key(POP, flame(jet(mix(nose(-18, -0.8), squash(0.9), low(0.45), lean(-11, 0.92), spin(200)), 0.8), 1.5), {
      ease: 'linear',
      swaps: {
        ...SHOUT,
        eyes: 'angry',
        ...BLUR,
        fxBack: 'fxTurbo',
        fx1: 'fxFlame',
        fx2: null,
        fx3: null,
        prop: null,
      },
    }),
    key(POP + 1, dash(POP + 1, -5, 1.4, 500, 1, -9), { ease: 'linear', swaps: dashSwaps }),
    key(POP + 2, dash(POP + 2, 3, 1.8, 900, 1.1, 5), { ease: 'linear' }),
    key(POP + 3, dash(POP + 3, 5, 2, 1300, 1.15, 8), { ease: 'linear' }),
    key(LAST, dash(LAST, 5, 2, 1700, 1.2, 8), { ease: 'linear' }),
    key(LAST + 1, brake(13, 1.0, 1.1, 11), {
      ease: 'out',
      swaps: {
        ...SURPRISED,
        brake: 'brakeGlow',
        fxBack: 'fxSmoke',
        fx1: air ? 'fxPuff2' : 'fxSkid',
        fx2: 'fxPuffDust2',
        fx3: null,
      },
    }),
    key(38, brake(6, 0.5, 1.6, 2), {
      ease: 'inOut',
      swaps: {
        ...ANGRY,
        brake: 'brakeGlow',
        fxBack: 'fxSmoke',
        fx1: air ? 'fxPuff3' : 'fxSkid',
        fx2: 'fxPuffDust4',
      },
    }),
    key(44, mix(nose(-4, 0.1), low(0.1), lean(-4, 1.02), spin(1840)), {
      ease: 'inOut',
      swaps: { ...ANGRY, brake: null, fxBack: null, fx1: null, fx2: null },
    }),
    key(48, annoyed(-14, 0.7, 0.5, -5), { ease: 'outBack', swaps: { ...SHOUT, fx3: 'fxHonk' } }),
    key(53, annoyed(-6, 1.15, 0, 4), { ease: 'inOut' }),
    key(55, undefined, { swaps: { ...ANGRY, fx3: null } }),
    key(58, annoyed(-16, 0.7, 0.6, -6), { ease: 'outBack', swaps: { ...SHOUT, fx3: 'fxHonk' } }),
    key(63, annoyed(-7, 1.2, 0, 4), { ease: 'inOut' }),
    key(66, mix(nose(3), squash(0.9), low(0.45), lean(5, 0.93)), {
      ease: 'inOut',
      swaps: { ...ANGRY, fx3: null },
    }),
    key(76, mix(nose(-1.5), low(0.05), lean(-2, 1.01)), { ease: 'inOut', swaps: CALM }),
    key(length, settle),
  );
  return holdEffects({ length, active: [FULL_THROTTLE.hit], swaps: FOCUS, keys });
}

function cinematic(): AnimClip {
  const length = FULL_THROTTLE.cinematicFaf - 1;
  /** A crash star (fx1) at the contact point, `s` across. */
  const crash = (pose: Pose, s: number, rot = 0) => mix(pose, { fx1: at(CONTACT[0], CONTACT[1], s, rot) });
  const BURN_FROM = 38;
  const BURN_TO = 56;
  const keys: Key[] = [
    key(0, smoke(crash(mix(tilt(9, -1.2), squash(1.03, 0.9), sag(0.3), lean(14, 0.95), bend(-12)), 3), 0.8), {
      ease: 'out',
      swaps: { ...SHOUT, fx1: 'fxCrash', fxBack: 'fxSmoke' },
    }),
    key(3, smoke(crash(mix(tilt(-8, -1.0), squash(0.95, 1.03), lean(-9), jaw(0.4)), 4.6, 10), 0.6), {
      ease: 'out',
    }),
    key(7, smoke(crash(mix(tilt(-3, -0.5), lean(4), jaw(0.1)), 3.4, 16), 0.4), { ease: 'in' }),
    key(9, mix(tilt(2), sag(0.2), lean(3)), { ease: 'inOut', swaps: { ...SLY, fx1: null, fxBack: null } }),
    // Reverse for a run-up, looking back over his tail.
    key(13, mix(tilt(5, -0.8), sag(0.2), lean(7), look(36), spin(-roll(0.8))), { ease: 'in', swaps: BACK }),
    key(27, smoke(mix(tilt(3, RUN_UP + 0.3), lean(4), look(36), spin(-roll(10))), 0.5), {
      ease: 'out',
      swaps: { ...BACK, brake: 'brakeGlow', fxBack: 'fxSmoke' },
    }),
    key(30, smoke(mix(tilt(-7, RUN_UP - 0.3), sag(0.35), lean(-8, 0.95), look(18), spin(-roll(10))), 0.5), {
      ease: 'inOut',
      swaps: { ...SLY, brake: 'brakeGlow', fxBack: 'fxSmoke' },
    }),
    // A look at the viewer: watch this.
    key(34, mix(tilt(0, RUN_UP), sag(0.15), face(18, 18), lean(2)), {
      ease: 'inOut',
      swaps: { ...HAPPY, brake: null, fxBack: null },
    }),
  ];
  // The burnout: the tyres spin on the spot and the revs climb.
  for (let f = BURN_FROM; f <= BURN_TO; f += 2) {
    const t = (f - BURN_FROM) / (BURN_TO - BURN_FROM);
    const base = mix(tilt(-7, RUN_UP - 0.5), squash(0.93), sag(0.45), lean(-5, 0.95), spin(400 + f * 90, 0));
    const { pose, swaps } = rev(
      base,
      t,
      Math.floor(f / 2) % 2 ? 1 : -1,
      f,
      10,
      0.35,
      Math.max(0, (f - BURN_TO + 6) / 6),
    );
    keys.push(
      key(f, mix(pose, { prop: { ...pose.prop, x: RUN_UP } }), {
        ease: 'linear',
        swaps: { ...swaps, wheelB: 'wheelBlur' },
      }),
    );
  }
  /** Flooring it: stretched long, the turbo jet behind, speed lines off the tail. */
  const floor = (rot: number, dx: number, deg: number, s: number, tip: number) =>
    lines(
      jet(mix(tilt(rot, dx), squash(0.95, 1.18), lean(tip, 0.96), jaw(0.5), spin(deg)), 1.35 * s),
      1.15 * s,
    );
  keys.push(
    key(
      58,
      flame(jet(mix(tilt(-20, RUN_UP - 0.6), squash(0.9), sag(0.45), lean(-12, 0.92), spin(6000)), 0.8), 1.6),
      {
        ease: 'linear',
        swaps: {
          ...SHOUT,
          eyes: 'angry',
          ...BLUR,
          fxBack: 'fxTurbo',
          fx1: 'fxFlame',
          fx2: null,
          fx3: null,
          prop: null,
        },
      },
    ),
    key(60, floor(-7, RUN_UP + 0.6, 6200, 0.85, -10), {
      ease: 'in',
      swaps: { ...SHOUT, ...BLUR, fxBack: 'fxTurbo', fx1: null, fx2: null, fx3: 'fxSpeed', prop: null },
    }),
    key(RAM - 1, floor(6, 0.8, 6800, 1.2, 9), { ease: 'linear' }),
    // The ram: crumpled against them, a crash star on the bumper.
    key(
      RAM,
      crash(mix(tilt(14, 1.5), bend(-12), squash(1.05, 0.92), sag(0.2), lean(17, 0.94), spin(6850)), 3.6),
      { ease: 'out', swaps: { ...SHOUT, fx1: 'fxCrash', fxBack: 'fxSmoke', fx3: null } },
    ),
    key(
      RAM + 3,
      smoke(crash(mix(tilt(-9, -0.6), squash(0.95, 1.04), lean(-10), jaw(0.6), spin(6820)), 5.4, 12), 0.7),
      { ease: 'out' },
    ),
    key(RAM + 7, smoke(crash(mix(tilt(-3, -0.9), lean(5), jaw(0.2), spin(6800)), 4.2, 20), 0.5), {
      ease: 'inOut',
    }),
    key(RAM + 10, mix(tilt(2, -0.2), sag(0.2), lean(2), spin(6820)), {
      ease: 'inOut',
      swaps: { ...SLY, fx1: null, fxBack: null },
    }),
    // Draws a breath, swelling up on his haunches, and lets go on the horn: the final launch.
    key(88, mix(tilt(4, -0.5), squash(0.88), sag(0.5), lean(6, 0.9), spin(6820)), {
      ease: 'inOut',
      swaps: SHUT,
    }),
    key(98, mix(tilt(-16, -0.8), squash(1.02, 0.98), lean(-10, 1.04), spin(6820, 6950)), { ease: 'inOut' }),
    key(LAUNCH - 2, mix(tilt(-24, -1.0), bend(6), squash(1.05, 0.98), lean(-14, 1.08), spin(6820, 7000)), {
      ease: 'in',
    }),
    key(
      LAUNCH,
      horn(
        mix(tilt(7, 1.2), bend(-6), squash(1.0, 1.05), lean(13, 1.02), jaw(1.1), spin(6820, 7020), {
          fx1: at(CONTACT[0] + 4, CONTACT[1], 3),
        }),
        1.2,
      ),
      { ease: 'out', swaps: { ...SHOUT, fx1: 'fxHonkBlast', fx2: 'fxHonk' } },
    ),
    key(
      LAUNCH + 4,
      horn(
        mix(tilt(3, 1.0), lean(6), jaw(1.0), spin(6820, 7020), { fx1: at(CONTACT[0] + 5, CONTACT[1], 5.6) }),
        1.6,
      ),
      { ease: 'inOut' },
    ),
    key(
      LAUNCH + 10,
      horn(
        mix(tilt(-3, 0.5), lean(-4), jaw(0.8), spin(6820, 7020), { fx1: at(CONTACT[0] + 6, CONTACT[1], 7) }),
        1.9,
      ),
      { ease: 'inOut' },
    ),
    key(LAUNCH + 13, undefined, { swaps: { ...HAPPY, fx1: null, fx2: null } }),
    key(LAUNCH + 17, mix(tilt(-13), lean(-5, 1.03), spin(6820, 7080)), { ease: 'outBack', swaps: HAPPY }),
    key(LAUNCH + 23, mix(squash(0.92), sag(0.35), lean(4, 0.94), spin(6820, 7080)), {
      ease: 'inOut',
      swaps: HAPPY,
    }),
    key(length - 3, undefined, { swaps: CALM }),
    key(length, spin(6820, 7080)),
  );
  return holdEffects({ length, active: [[LAUNCH, LAUNCH]], swaps: ANGRY, keys });
}

export const fullThrottle: Record<string, AnimClip> = {
  finalSmash: activation(false),
  finalSmashAir: activation(true),
  finalSmashCinematic: cinematic(),
};
