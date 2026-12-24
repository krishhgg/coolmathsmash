import type { AnimClip, Key } from '../../../render/rig/types';
import { REV_UP } from '../revUp';
import {
  AIR,
  ANGRY,
  BLUR,
  CALM,
  FOCUS,
  PARK,
  READY,
  SHOUT,
  at,
  bend,
  hang,
  jaw,
  key,
  lean,
  mix,
  pinned,
  roll,
  sag,
  shake,
  smoke,
  spin,
  squash,
  steer,
  tilt,
  type Pose,
} from './poses';

/**
 * Rev Up (neutral special, src/fighters/wheely/moves.ts REV_UP). Two clips per version:
 *
 * - `neutralB` / `neutralBAir` on the move's timeline: he settles onto his haunches (the charge holds on frame 6), then
 *   pops the clutch. The tyres burn with the nose lifting, the exhaust bangs a flame, and he blasts off on frame 17,
 *   stretched long behind speed lines, through the hit window (19-26). Then he stamps on the brakes and skids to a stop.
 * - `neutralBCharge` / `neutralBAirCharge`, drawn at the revs so far (0 to 110 frames) while the move revs: the body
 *   shakes harder on its springs and swells, the exhaust puffs grow, his face goes from sure to strained to a roar, a
 *   flame licks from the pipe from two thirds, and the charge flashes behind him as the revs top out.
 */

const { chargeFrames: FULL } = REV_UP;
/** Degrees the tyres spin in the burnout before they bite, then on through the drive and the skid. */
const SPUN = 1700;
const DRIVEN = SPUN + roll(45);
const STOPPED = SPUN + roll(55);

/** Settled back on his haunches, ready to go: the pose the charge holds on. */
const REV: Pose = mix(tilt(-5, -0.4), squash(0.94), sag(0.4), lean(-3, 0.96));
/** In the air: nose up, wheels hanging. */
const REV_AIR: Pose = mix(hang(0.6), tilt(-7), lean(-3));

/**
 * The rev at `t` (0 to 1) on `base`: he shakes on his springs every other frame (`side`), harder as the revs build, and
 * rears back as if held by the brake. Two streams of puffs (fx2, fx3) leave the pipe `cycle / 2` frames apart, drift
 * back and up and break up, bigger the higher the revs, over the exhaust smoke (fxBack). A flame (fx1) licks from the
 * pipe past `flame`, and the flash (prop) bursts out behind him by `flash` (0 to 1).
 */
export function rev(
  base: Pose,
  t: number,
  side: number,
  age: number,
  cycle: number,
  flame: number,
  flash: number,
): { pose: Pose; swaps: Record<string, string | null> } {
  const go = base.go ?? {};
  let pose = mix(
    base,
    shake(side * (0.05 + 0.17 * t), side * (0.3 + 1.2 * t)),
    lean((base.cab?.rot ?? 0) - side * (0.6 + 3 * t) - 3 * t, 0.96 + 0.05 * t + side * 0.02 * t),
    jaw(0.1 * t + side * 0.12 * t, side * 2 * t),
    {
      go: { ...go, rot: (go.rot ?? 0) - 5 * t },
    },
  );
  const swaps: Record<string, string | null> = {
    ...(t < 0.3 ? READY : t < 0.75 ? ANGRY : SHOUT),
    fxBack: 'fxSmoke',
    fx1: null,
    prop: null,
  };
  pose = smoke(pose, 0.45 + 0.85 * t);
  for (const [fx, lag] of [
    ['fx2', 0],
    ['fx3', cycle / 2],
  ] as const) {
    const n = (age + lag) % cycle;
    const u = n / (cycle - 1);
    const grow = 0.7 + 0.9 * t;
    pose = pinned(pose, fx, 'pipe', [-0.6 - 4.2 * u * grow, -0.2 - 2.6 * u * grow], (0.35 + 0.75 * u) * grow);
    swaps[fx] = u < 0.34 ? 'fxPuff1' : u < 0.7 ? 'fxPuff2' : 'fxPuff3';
  }
  if (t >= flame) {
    pose = pinned(pose, 'fx1', 'pipe', [-0.2, 0], 0.5 + 0.9 * ((t - flame) / (1 - flame)));
    swaps.fx1 = 'fxFlame';
  }
  if (flash > 0) {
    pose = mix(pose, { prop: at(0, -6.6, 0.45 + 0.95 * flash, 9 * flash, 0.36 + 0.4 * flash) });
    swaps.prop = 'fxFlash';
    Object.assign(swaps, SHOUT);
  }
  return { pose, swaps };
}

function revClip(air: boolean): AnimClip {
  const base = air ? REV_AIR : REV;
  return {
    length: FULL,
    keys: Array.from({ length: FULL + 1 }, (_, revs): Key => {
      const t = revs / FULL;
      const { pose, swaps } = rev(
        base,
        t,
        Math.floor(revs / 2) % 2 ? 1 : -1,
        revs,
        12,
        0.6,
        Math.max(0, (revs - FULL + 7) / 7),
      );
      return key(revs, mix(pose, spin(revs * (air ? 8 + 30 * t : 0), 0)), {
        ease: 'linear',
        swaps: { ...swaps, ...(air && t > 0.5 ? BLUR : {}) },
      });
    }),
  };
}

/** The blast, timed to REV_UP: frame 6 is the rev pose, frame 17 the launch, 19-26 the hit, then the skid. */
function blastClip(air: boolean): AnimClip {
  const length = REV_UP.faf - 1;
  const [go, end] = REV_UP.drive;
  const ground = (p: Pose): Pose => (air ? {} : p);
  const settle = air ? AIR : PARK;
  const nose = (rot: number, dx = 0) => (air ? mix(hang(0.6), tilt(rot, dx)) : tilt(rot, dx));
  const burn = (rot: number, deg: number, s: number) =>
    mix(
      nose(rot, -0.6),
      ground(sag(0.45)),
      squash(0.91),
      lean(-10, 0.93),
      spin(deg, air ? deg : 0),
      ground({ fx1: at(-6.8, -0.05, -s, 0, s) }),
      { fx4: at(-8.3, air ? -3 : -0.7 - 0.7 * s, s) },
    );
  const burnSwaps = {
    ...SHOUT,
    eyes: 'angry',
    ...(air ? BLUR : { wheelB: 'wheelBlur' }),
    fxBack: air ? 'fxSmoke' : 'fxDust',
    ...(air ? {} : { fx1: 'fxGravel' }),
  };
  const bang = (pose: Pose, s: number) => pinned(pose, 'fx2', 'pipe', [-0.2, 0], s);
  const drive = (rot: number, dx: number, deg: number, flame: number, lines: number, tip: number) =>
    pinned(
      bang(mix(nose(rot, dx), squash(0.95, 1.15), lean(tip, 0.97), jaw(0.4), spin(deg)), flame),
      'fx3',
      'car',
      [-8.5, 0],
      lines,
    );
  const skid = (rot: number, dx: number, s: number, tip: number) =>
    mix(
      nose(rot, dx),
      ground(sag(0.3)),
      lean(tip, 0.96),
      steer(18),
      spin(STOPPED - (rot > 8 ? 120 : 0)),
      ground({ fx1: at(5.4, -0.1, s), fx2: at(7.6 + 2 * s, -0.6 - 0.8 * s, 0.7 * s) }),
    );
  const skidSwaps = (stage: number) => ({
    ...ANGRY,
    brake: 'brakeGlow',
    ...(air ? {} : { fx1: 'fxSkid', fx2: `fxPuffDust${stage}` }),
  });
  return {
    length,
    swaps: ANGRY,
    keys: [
      key(0, settle, { ease: 'out', swaps: FOCUS }),
      key(
        3,
        air ? mix(hang(0.3), tilt(3), lean(4, 0.96)) : mix(squash(0.86), sag(0.55), tilt(3), lean(5, 0.92)),
        { ease: 'inOut' },
      ),
      key(REV_UP.charge - 1, smoke(air ? REV_AIR : REV, 0.45), {
        ease: 'in',
        swaps: { ...ANGRY, fxBack: 'fxSmoke' },
      }),
      key(REV_UP.charge, burn(-6, 120, 0.7), { ease: 'out', swaps: burnSwaps }),
      key(11, burn(-12, 900, 1.2), { ease: 'inOut' }),
      key(14, burn(-16, 1400, 1.4), { ease: 'in' }),
      key(15, bang(burn(-17, 1550, 1.4), 1.2), { ease: 'in', swaps: { ...burnSwaps, fx2: 'fxFlame' } }),
      key(go - 1, bang(burn(-14, SPUN, 1.3), 1.7), { ease: 'linear' }),
      key(go, drive(-4, 1.8, SPUN + 150, 2.3, 1.15, -9), {
        ease: 'linear',
        swaps: { ...SHOUT, ...BLUR, fx2: 'fxFlame', fx3: 'fxSpeed' },
      }),
      key(REV_UP.hit[0] + 1, drive(6, 2.6, SPUN + 500, 2.1, 1.4, 8), { ease: 'linear' }),
      key(REV_UP.hit[0] + 4, drive(3, 2.4, SPUN + 900, 1.7, 1.25, 3), { ease: 'linear' }),
      key(end, drive(5, 2.4, DRIVEN, 1.2, 1.25, 5), { ease: 'out' }),
      key(end + 2, skid(12, 1.5, 1.1, 10), { ease: 'out', swaps: skidSwaps(2) }),
      key(34, skid(5, 0.6, 1.5, 2), { ease: 'inOut', swaps: skidSwaps(4) }),
      key(37, undefined, { swaps: CALM }),
      key(40, air ? AIR : mix(tilt(-3, 0.2), sag(-0.05), lean(-4, 1.02), spin(STOPPED)), { ease: 'inOut' }),
      key(length, air ? AIR : spin(STOPPED)),
    ],
  };
}
void bend;

export const revUp: Record<string, AnimClip> = {
  neutralB: blastClip(false),
  neutralBAir: blastClip(true),
  neutralBCharge: revClip(false),
  neutralBAirCharge: revClip(true),
};
