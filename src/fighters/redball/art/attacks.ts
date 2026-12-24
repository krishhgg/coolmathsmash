import type { AnimClip, Key } from '../../../render/rig/types';
import { R } from './parts';
import {
  BUN,
  DAZED,
  DETERMINED,
  DETERMINED_DOWN,
  DIZZY,
  FURY,
  GRIT,
  GRIT_DOWN,
  GRIT_UP,
  LICK,
  LICK_AIM,
  MOUTH_OPEN,
  PUFF,
  ROAR,
  ROAR_UP,
  SPIT,
  STRAIN,
  TONGUE_IN,
  WHEE,
  along,
  body,
  drag,
  fx,
  ground,
  stood,
  key,
  lick,
  lickAt,
  look,
  mix,
  puffed,
  roll,
  type Pose,
} from './poses';

/**
 * Red Ball's move clips, one per move in moves.ts and specials.ts and named after it. Smash numbering: frame 1 is
 * the move's first frame and the clip is FAF - 1 long. `active` lists the hit windows each clip is keyed on, so
 * the renderer can stretch a clip onto changed frame data; from the frame before each window to its end the ball
 * or the tongue covers every hitbox centre (the coverage test in index.test.ts). Effects are switched on by the
 * key that places them and off with `swaps: {}`, which returns the slots to the clip's face.
 *
 * Every strike goes the same way: he gathers the other way first, his brow and mouth lagging, strikes in one frame
 * stretched along the blow with a wake torn out behind him, then wobbles back to round.
 */
export type MoveClip = AnimClip & { active: [number, number][] };

/** Holding a grabbed fighter (held just in front of him): the tongue stuck to them. */
const HOLD: Pose = lick(mix(body(1.05, 0.955, 0.5), roll(4)), [7.2, -5.4]);

/** A tongue lash at rig point `to` from a lean `dx` forward. */
const lash = (dx: number, to: readonly [number, number], sx = 1.1, sy = 0.92): Pose =>
  lick(mix(body(sx, sy, dx), roll(4)), to);

/**
 * Tongue Lash: leaning into the lash, with the tongue's tip centre at `LASH_TIP`, so the drawn tip reaches the
 * tether's 28 units and the tongue runs over every hitbox centre (specials.ts TONGUE_LASH.along).
 */
const LASH_LEAN: Pose = mix(body(1.16, 0.88, 1.5), roll(0));
const LASH_TIP = [27.5, -6.6] as const;
/** Speed ribbons trailing back along the outgoing tongue from `x` (rig units), tilted with it. */
const lashLines = (x: number, s = 1): Pose => fx('fx3', x, -3.46 - (x - 4.58) * 0.137, s, -8);

/** Blades swept round the ball, and speed ribbons behind it. */
const swirl = (x: number, y = -R, s = 1, rot = 0): Pose => fx('fx4', x, y, s, rot);
const speed = (x: number, y = -R, s = 1, rot = 0): Pose => fx('fx3', x, y, s, rot);
/** The wake torn out behind a ball at (x, y) flying along `deg`, `k` long and `w` wide. */
const wake = (x: number, y: number, deg = 0, k = 1, w = k): Pose => fx('smear', x, y, k, deg, w);
/** The heat packed up in front of a ball at (x, y) flying along `deg`. */
const bow = (x: number, y: number, deg = 0, k = 1, w = k): Pose => fx('fx2', x, y, k, deg, w);
const CUBE = { ballLine: 'cubeLine', ballFill: 'cubeFill', ballShade: 'cubeShade' };
const BACK_FX2 = { fx2: 0.5 };
const REV_START = 8;
const REV_FRAMES = 60;
const REV_CLIP_LENGTH = 77;

/** Revving on the spot, spinning faster and faster: the blades close in, the dust thickens and the heat comes up. */
function rev(): Key[] {
  let deg = -5;
  let blades = 0;
  return Array.from({ length: REV_CLIP_LENGTH - REV_START + 1 }, (_, i) => {
    const f = REV_START + i;
    const pulse = (i >= 19 && i < 22) || (i >= 44 && i < 47);
    const flash = i >= REV_FRAMES - 3 && i < REV_FRAMES;
    const heat = i >= 44;
    const build = Math.min(1, i / (REV_FRAMES - 1));
    const x = -0.6 + (0.1 + 0.16 * build) * Math.sin((i * Math.PI) / 3);
    const dust = (i % 6) / 5;
    const wide = 1.14 + 0.1 * build + 0.03 * Math.sin((i * Math.PI) / 2);
    const cy = -R / Math.sqrt(wide * (1 / 0.89));
    const pose = mix(
      ground(wide, 0.89, x),
      roll(Math.round(deg)),
      fx('fx1', -5.4 - dust * 2.6, -0.35 - dust * 0.5, 0.45 + dust * (0.3 + 0.3 * build)),
      fx('fx2', x, cy, flash ? 1.02 + 0.06 * (i % 3) : 0.96),
      pulse ? swirl(x, cy, 1.72 + 0.2 * (i % 3), blades) : swirl(x, cy, 1.02, blades),
      wake(x + 0.6, cy, 0, 0.62 + 0.12 * build, 0.86),
    );
    deg += 20 + 42 * build;
    blades += pulse ? 0 : 20 + 32 * build;
    return key(f, pose, {
      ease: 'linear',
      swaps: {
        fx1: i % 6 < 3 ? 'dust' : 'dustThin',
        fx2: flash ? 'flash' : null,
        fx4: pulse ? 'pop' : 'swirl',
        smear: heat ? 'comet' : null,
        heat: flash ? 'heat' : null,
      },
      z: flash ? { fx2: 0.5 } : pulse ? { fx4: 0.6 } : {},
    });
  });
}

/**
 * A Charge Roll tier: rolling at `rate` degrees per frame for `frames`, then slowing to an upright stop. Each tier
 * rolls faster and reads faster: tier 1 trails ribbons, tier 2 adds the blades round him and a short wake, tier 3
 * stretches into the roll with a full wake and afterimages.
 */
function chargeRoll(
  frames: number,
  rate: number,
  face: Record<string, string | null>,
  tier: number,
): MoveClip {
  const length = frames + 15;
  const end = Math.ceil((rate * (frames + 6)) / 360) * 360;
  const lean: Pose = tier >= 3 ? ground(1.3, 0.8, 1.0) : ground(1.1 + tier * 0.05, 0.93 - tier * 0.02, 0.6);
  const cy = -R * (tier >= 3 ? 0.785 : 0.9);
  const fxOn = {
    ...face,
    fxBack: tier < 3 ? 'speed' : null,
    smear: tier >= 2 ? 'comet' : null,
    fx4: tier >= 2 ? 'swirl' : null,
    fx2: tier >= 3 ? 'after' : null,
    fx1: 'dust',
  };
  const trail = mix(speed(-3.4, cy), wake(0.8, cy, 0, tier >= 3 ? 1.12 : 0.8, tier >= 3 ? 0.78 : 0.74));
  return {
    length,
    active: [[2, frames]],
    swaps: face,
    keys: [
      key(
        0,
        mix(
          lean,
          roll(0),
          trail,
          swirl(0.8, cy, 0.96),
          fx('fx1', -5, -0.4, 0.55),
          fx('fx2', 0, cy, 1.2, 0, 0.8),
        ),
        { swaps: fxOn, ease: 'linear', z: BACK_FX2 },
      ),
      key(
        frames,
        mix(
          lean,
          roll(rate * frames),
          trail,
          swirl(0.8, cy, 0.96, rate * frames),
          fx('fx1', -7.5, -0.7, 0.95),
          fx('fx2', 0, cy, 1.2, 0, 0.8),
        ),
        { ease: 'out' },
      ),
      key(frames + 1, undefined, { swaps: {} }),
      // The effects, hidden from frames + 1, stay where they were drawn rather than easing back to the origin.
      key(
        frames + 8,
        mix(
          ground(0.95, 1.06, 0.4),
          roll(end + 8),
          drag(-0.2),
          trail,
          swirl(0.8, cy, 0.96, rate * frames),
          fx('fx1', -7.5, -0.7, 0.95),
          fx('fx2', 0, cy, 1.2, 0, 0.8),
        ),
      ),
      key(length, mix(ground(), roll(end)), { swaps: DETERMINED }),
    ],
  };
}

/** Frames a smash can charge for (SMASH_CHARGE_FRAMES in src/sim/actions/charge.ts). */
const CHARGE = 60;

/**
 * A smash held on its charge frame (the engine plays `<move>Charge` one frame per frame charged): he strains in `pose`,
 * trembling harder as it fills, while the heat comes up through the rubber; near the end he
 * can hardly hold it and glows.
 */
function charging(
  pose: (tremble: number, build: number) => Pose,
  swaps: Record<string, string | null>,
): AnimClip {
  return {
    length: CHARGE,
    swaps,
    keys: Array.from({ length: CHARGE / 2 + 1 }, (_, i) => {
      const f = i * 2;
      const build = f / CHARGE;
      const hot = f >= 52 || (f >= 40 && f % 8 < 3) || (f >= 20 && f % 12 < 2);
      return key(f, pose((i % 2 ? 1 : -1) * build, build), {
        ease: 'linear',
        swaps: { ...(f >= 36 ? STRAIN : {}), heat: hot ? 'heat' : null },
      });
    }),
  };
}

export const attacks = {
  /** Bump: a quick body bump. */
  jab: {
    length: 19,
    active: [[3, 4]],
    keys: [
      key(0, body()),
      key(1, mix(stood(0.84, 1.18, -1.0), roll(-10), drag(0.1)), { swaps: GRIT, ease: 'out' }),
      key(2, mix(body(1.32, 0.8, 2.7), roll(9), drag(0.15), speed(-1.2, -R, 0.8)), {
        swaps: { ...GRIT, fxBack: 'speed' },
      }),
      key(4, mix(body(1.24, 0.84, 3.0), roll(9), speed(-0.8, -R, 0.7))),
      key(5, undefined, { swaps: GRIT }),
      key(8, mix(stood(0.93, 1.07, 0.4), roll(-2), drag(-0.15))),
      key(12, body(1.05, 0.96), { swaps: DETERMINED }),
      key(19, body()),
    ],
  },
  /** Second bump, a bit further. */
  jab2: {
    length: 20,
    active: [[3, 4]],
    keys: [
      key(0, body(1, 1, 0.3)),
      key(1, mix(stood(0.86, 1.15, -0.6), roll(-8), drag(0.1)), { swaps: GRIT, ease: 'out' }),
      key(2, mix(body(1.38, 0.78, 3.1), roll(14), drag(0.15), speed(-1.0, -R, 0.95)), {
        swaps: { ...GRIT, fxBack: 'speed' },
      }),
      key(4, mix(body(1.3, 0.81, 3.4), roll(14), speed(-0.6, -R, 0.8))),
      key(5, undefined, { swaps: GRIT }),
      key(9, mix(stood(0.92, 1.08, 0.5), roll(-2), drag(-0.15))),
      key(13, body(1.05, 0.96), { swaps: DETERMINED }),
      key(20, body()),
    ],
  },
  /** Lick: the tongue shoots out and shoves them away. */
  jab3: {
    length: 31,
    active: [[4, 6]],
    keys: [
      key(0, body()),
      key(2, mix(stood(0.84, 1.18, -1.0), roll(-13), drag(0.1)), { swaps: MOUTH_OPEN, ease: 'out' }),
      key(3, lash(1.6, [10.6, -5.0], 1.2, 0.86), { swaps: LICK }),
      key(6, lash(1.8, [11.0, -5.2], 1.16, 0.88)),
      key(10, lash(1.0, [6.5, -5.0], 1.02, 0.98)),
      key(13, mix(stood(0.95, 1.05, 0.2), drag(-0.15), TONGUE_IN), { swaps: MOUTH_OPEN }),
      key(17, body(1.04, 0.97), { swaps: DETERMINED }),
      key(31, body()),
    ],
  },
  /** Lean Bump: rocks back, then throws his whole body forwards. */
  ftilt: {
    length: 28,
    active: [[6, 8]],
    swaps: GRIT,
    keys: [
      key(0, body(), { swaps: DETERMINED }),
      key(3, mix(stood(0.8, 1.24, -1.7), roll(-20), drag(0.15)), { swaps: FURY, ease: 'in' }),
      key(5, mix(body(1.46, 0.74, 3.2), roll(12), drag(0.2), wake(3.0, -R, 0, 0.72, 0.66)), {
        swaps: { ...FURY, smear: 'comet' },
        ease: 'out',
      }),
      key(8, mix(body(1.36, 0.78, 3.6), roll(12), wake(3.4, -R, 0, 0.5, 0.6))),
      key(9, undefined, { swaps: {} }),
      key(13, mix(stood(0.88, 1.12, 0.6), roll(-6), drag(-0.25))),
      key(16, undefined, { swaps: DETERMINED }),
      key(19, body(1.07, 0.94, 0.2)),
      key(28, body()),
    ],
  },
  /** Header: squashes and bounces straight up. */
  utilt: {
    length: 27,
    active: [[5, 10]],
    keys: [
      key(0, ground()),
      key(2, mix(ground(1.4, 0.71), look(0, 0.2), drag(0.3), fx('fx1', 0, 0, 0.5)), {
        swaps: { ...GRIT_UP, ...BUN },
        ease: 'out',
      }),
      key(3, undefined, { swaps: { ...GRIT_UP, fx1: 'crown' }, z: { fx1: 0.5 } }),
      key(4, mix(ground(0.74, 1.36, 0, 1.5), roll(-4), drag(0.35, 0.3), fx('fx1', 0, 0, 1.05)), {
        z: { fx1: 0.5 },
      }),
      key(7, mix(ground(0.8, 1.25, 0, 2.6), roll(-4), drag(0.1), fx('fx1', 0, 0, 1.45)), {
        swaps: GRIT_UP,
        z: {},
      }),
      key(10, mix(ground(0.88, 1.14, 0, 2.2), drag(-0.15)), { ease: 'in' }),
      key(15, ground(0.96, 1.04, 0, 0.3)),
      key(17, mix(ground(1.32, 0.76), drag(0.25)), { swaps: { ...DETERMINED, ...BUN } }),
      key(18, undefined, { swaps: DETERMINED }),
      key(21, mix(ground(0.94, 1.06), drag(-0.15))),
      key(27, ground()),
    ],
  },
  /** Squash Skid: flattens and skids along the floor, dust behind. */
  dtilt: {
    length: 23,
    active: [[5, 8]],
    swaps: GRIT_DOWN,
    keys: [
      key(0, ground(), { swaps: DETERMINED }),
      key(2, mix(ground(1.5, 0.67, -0.8), drag(0.3)), { swaps: { ...GRIT_DOWN, ...BUN }, ease: 'out' }),
      key(4, mix(ground(1.8, 0.56, 3.4), fx('fx1', -4.6, -0.3, 0.55), speed(-3.0, -2.2, 0.62)), {
        swaps: { ...FURY, ...BUN, fx1: 'dust', fxBack: 'speed' },
      }),
      key(8, mix(ground(1.7, 0.59, 4.0), fx('fx1', -6.4, -0.6, 0.85), speed(-2.0, -2.2, 0.55))),
      key(9, undefined, { swaps: { ...GRIT_DOWN, ...BUN, fx1: 'dustThin' } }),
      key(11, undefined, { swaps: {} }),
      key(13, mix(ground(1.1, 0.92, 1.5), drag(-0.1), fx('fx1', -7.4, -0.7, 0.9), speed(-2.0, -2.2, 0.55))),
      key(16, undefined, { swaps: DETERMINED }),
      key(18, mix(ground(0.95, 1.05, 0.3), drag(-0.15))),
      key(23, ground()),
    ],
  },
  /** Rolling Charge: barrels in at full roll, then skids to a stop. */
  dashAttack: {
    length: 37,
    active: [
      [6, 9],
      [10, 20],
    ],
    swaps: FURY,
    keys: [
      key(0, body()),
      key(3, mix(ground(1.3, 0.77, -1.0), roll(-18), drag(0.25)), { swaps: { ...FURY, ...BUN } }),
      key(4, undefined, { swaps: {} }),
      key(5, mix(body(1.22, 0.86, 1.8), roll(40), wake(1.6, -R, 0, 0.86, 0.82), swirl(1.8, -R, 1)), {
        swaps: { smear: 'comet', fx4: 'swirl' },
        ease: 'linear',
      }),
      key(10, mix(body(1.18, 0.89, 1.9), roll(200), wake(1.7, -R, 0, 0.8, 0.8), swirl(1.9, -R, 1, 130)), {
        ease: 'linear',
      }),
      key(
        20,
        mix(body(1.12, 0.92, 2.0), roll(520), wake(1.8, -R, 0, 0.55, 0.76), swirl(2.0, -R, 0.98, 390)),
        {
          ease: 'out',
        },
      ),
      key(21, undefined, { swaps: GRIT }),
      key(28, mix(ground(1.2, 0.85, 1.2), roll(704), drag(0.2))),
      key(31, undefined, { swaps: DETERMINED }),
      key(33, mix(ground(0.95, 1.05, 0.3), roll(722), drag(-0.15))),
      key(37, mix(ground(), roll(720))),
    ],
  },
  /** Wind-up Ram: revs in place, piles back, then launches himself like a cannonball. Charges on frame 10. */
  fsmash: {
    length: 51,
    active: [
      [15, 18],
      [19, 22],
    ],
    swaps: FURY,
    keys: [
      key(0, ground(), { swaps: GRIT }),
      key(3, mix(ground(1.2, 0.84, -1.0), roll(-15), drag(0.2), fx('fx1', -5.8, -0.4, 0.5), swirl(-1.0)), {
        swaps: { ...FURY, fx1: 'dust', fx4: 'swirl' },
        ease: 'linear',
      }),
      key(
        10,
        mix(ground(1.24, 0.82, -1.6), roll(340), fx('fx1', -7.6, -0.8, 0.9), swirl(-1.6, -4.4, 0.96, 300)),
        { ease: 'linear' },
      ),
      key(11, undefined, { swaps: { ...FURY, fx1: 'dustThin', fx4: 'swirl' } }),
      key(
        13,
        mix(
          ground(0.8, 1.26, -2.6),
          roll(540),
          drag(0.2, 0.2),
          fx('fx1', -8.4, -0.9, 0.95),
          swirl(-2.6, -6.4, 0.96, 480),
        ),
        { ease: 'out', swaps: { ...FURY, fx1: 'dustThin' } },
      ),
      key(
        14,
        mix(
          body(1.62, 0.66, 4.6, 0.3),
          roll(720),
          drag(0.1),
          wake(4.4, -4.95, 0, 1.3, 0.72),
          bow(5.2, -4.95, 0, 1.2, 0.66),
        ),
        { swaps: { ...ROAR, smear: 'comet', fx2: 'bow' }, ease: 'out' },
      ),
      key(
        18,
        mix(
          body(1.5, 0.7, 5.2, 0.2),
          roll(724),
          wake(4.8, -5.05, 0, 0.95, 0.7),
          bow(6.2, -5.05, 0, 1.18, 0.74),
        ),
      ),
      key(19, undefined, { swaps: { ...ROAR, smear: 'comet' } }),
      key(20, undefined, { swaps: ROAR }),
      key(22, mix(body(1.22, 0.85, 3.8), roll(734), drag(0.15), wake(3.8, -R, 0, 0.3, 0.6))),
      key(26, undefined, { swaps: GRIT }),
      key(29, mix(stood(0.86, 1.15, 1.0), roll(716), drag(-0.3, -0.1))),
      key(34, mix(ground(1.12, 0.9, 0.2), roll(724), drag(0.15)), { swaps: DETERMINED }),
      key(41, mix(ground(0.97, 1.03), roll(719), drag(-0.1))),
      key(51, mix(ground(), roll(720))),
    ],
  },
  /** Held: spinning on the spot under his own weight, hotter and hotter. */
  fsmashCharge: charging(
    (t, build) =>
      mix(
        ground(1.24 + 0.1 * build, 0.82 - 0.06 * build, -1.6 + 0.3 * t),
        roll(340),
        drag(0.1 * t),
        fx('fx1', -7.6 - 0.8 * t, -0.8, 0.9),
        swirl(-1.6, -4.4, 0.96, 300 + 600 * build),
      ),
    { ...FURY, fx1: 'dustThin', fx4: 'swirl' },
  ),
  /** Super Bounce: squashes flat, then springs straight up out of a splash of heat. Charges on frame 6. */
  usmash: {
    length: 45,
    active: [[11, 14]],
    swaps: GRIT_UP,
    keys: [
      key(0, ground()),
      key(2, undefined, { swaps: { ...GRIT_UP, ...BUN } }),
      key(3, mix(ground(1.4, 0.71), look(0, 0.2), drag(0.3))),
      key(6, mix(ground(1.62, 0.62), look(0, 0.2), drag(0.2))),
      key(9, mix(ground(1.78, 0.56), look(0, 0.2), drag(0.35)), { ease: 'out' }),
      key(10, mix(ground(0.66, 1.52, 0, 0.8), drag(0.4, 0.3), fx('smear', 0, 0, 1, 0, 1.0)), {
        swaps: { ...ROAR_UP, smear: 'launch' },
        ease: 'out',
      }),
      key(12, mix(ground(0.7, 1.42, 0, 2.0), drag(0.2, 0.1), fx('smear', 0, 0, 0.98, 0, 1.12))),
      key(
        14,
        mix(ground(0.76, 1.32, 0, 2.6), drag(0), fx('smear', 0, 0, 0.8, 0, 0.8), fx('fx1', 0, -0.1, 1.2)),
        {
          swaps: { ...ROAR_UP, fx1: 'ring' },
        },
      ),
      key(17, mix(ground(0.88, 1.14, 0, 2.5), drag(-0.2), fx('fx1', 0, -0.1, 1.75)), {
        swaps: ROAR_UP,
        ease: 'in',
      }),
      key(22, ground(0.94, 1.06, 0, 0.4)),
      key(24, undefined, { swaps: { ...GRIT, ...BUN } }),
      key(25, mix(ground(1.42, 0.7), drag(0.3)), { ease: 'out' }),
      key(27, undefined, { swaps: DETERMINED }),
      key(30, mix(ground(0.9, 1.1), drag(-0.2))),
      key(35, ground(1.05, 0.95)),
      key(45, ground()),
    ],
  },
  /** Held: a loaded spring, trembling flatter. */
  usmashCharge: charging(
    (t, build) =>
      mix(ground(1.62 + 0.12 * build + 0.04 * t, 0.62 - 0.05 * build), look(0, 0.2), drag(0.2 + 0.12 * t)),
    { ...GRIT_UP, ...BUN },
  ),
  /** Splat: hops, then flattens hard, heat splashing out both sides. Charges on frame 4. */
  dsmash: {
    length: 45,
    active: [[9, 11]],
    swaps: GRIT,
    keys: [
      key(0, ground()),
      key(1, undefined, { swaps: { ...GRIT, ...BUN } }),
      key(2, mix(ground(1.34, 0.74), drag(0.25)), { ease: 'out' }),
      key(3, undefined, { swaps: FURY }),
      key(4, mix(ground(0.8, 1.26, 0, 1.6), drag(0.2, 0.15))),
      key(7, mix(ground(0.84, 1.2, 0, 3.0), drag(-0.2)), { ease: 'in' }),
      key(
        8,
        mix(ground(1.98, 0.52), drag(0.3), fx('fx1', 7.6, 0, 0.72), fx('fx2', -7.6, 0, -0.72, 0, 0.72)),
        {
          swaps: { ...ROAR, ...BUN, fx1: 'wave', fx2: 'wave' },
          z: { fx1: 0.5, fx2: 0.6 },
          ease: 'out',
        },
      ),
      key(11, mix(ground(2.02, 0.51), fx('fx1', 9.6, 0, 1), fx('fx2', -9.6, 0, -1, 0, 1))),
      key(13, undefined, { swaps: { ...GRIT, ...BUN, fx1: 'dust', fx2: 'dust' } }),
      key(15, mix(ground(1.46, 0.69), fx('fx1', 12, -0.6, 0.9), fx('fx2', -12, -0.6, -0.9, 0, 0.9))),
      key(17, undefined, { swaps: {} }),
      key(
        20,
        mix(ground(0.82, 1.22), drag(0.1, 0.1), fx('fx1', 12, -0.6, 0.9), fx('fx2', -12, -0.6, -0.9, 0, 0.9)),
        {
          z: {},
        },
      ),
      key(25, mix(ground(1.14, 0.88), drag(-0.1)), { swaps: DETERMINED }),
      key(31, ground(0.96, 1.04)),
      key(45, ground()),
    ],
  },
  /** Held: up on tiptoe, straining to stay there. */
  dsmashCharge: charging(
    (t, build) =>
      mix(ground(0.8 - 0.06 * build, 1.26 + 0.1 * build, 0.22 * t, 1.6), drag(0.2 + 0.1 * t, 0.15)),
    FURY,
  ),
  /** Getting up rolling out to one side, then the other. */
  getupAttack: {
    length: 45,
    active: [
      [17, 18],
      [25, 26],
    ],
    keys: [
      key(0, mix(ground(1.42, 0.7), roll(-68), look(0, 0, 0.92)), { swaps: { ...DAZED, ...BUN } }),
      key(6, mix(ground(1.3, 0.77), roll(-20), drag(0.2)), { swaps: FURY }),
      key(12, mix(ground(0.95, 1.05, 1.0), roll(0)), { ease: 'in' }),
      key(16, mix(ground(1.2, 0.85, 4.8), roll(150), speed(1.4, -4.6, 0.9)), {
        swaps: { ...FURY, fxBack: 'speed' },
      }),
      key(18, mix(ground(1.12, 0.9, 5.0), roll(170), speed(1.8, -4.6, 0.8))),
      key(19, undefined, { swaps: FURY }),
      key(21, mix(ground(0.95, 1.05, 0.5), roll(40), speed(1.8, -4.6, 0.8))),
      key(23, mix(ground(1.1, 0.92, -3.2), roll(-60), fx('fx3', 0.4, -4.6, -0.9, 0, 0.9)), {
        swaps: { ...FURY, fxBack: 'speed' },
      }),
      key(24, mix(ground(1.2, 0.85, -4.8), roll(-110), fx('fx3', -1.4, -4.6, -0.9, 0, 0.9))),
      key(26, mix(ground(1.12, 0.9, -5.0), roll(-130), fx('fx3', -1.8, -4.6, -0.8, 0, 0.8))),
      key(27, undefined, { swaps: GRIT }),
      key(33, mix(ground(1.08, 0.93, -1), roll(-20))),
      key(34, undefined, { swaps: DETERMINED }),
      key(38, mix(ground(0.96, 1.04), roll(0), drag(-0.15))),
      key(45, ground()),
    ],
  },
  /** Spin: two fast turns in place, wrapped in blades of red. */
  nair: {
    length: 39,
    active: [
      [4, 7],
      [8, 24],
    ],
    swaps: FURY,
    keys: [
      key(0, body()),
      key(2, mix(body(0.86, 1.16), roll(-24), drag(0.2))),
      key(3, mix(body(1.18, 0.87), roll(0), swirl(0, -R, 1.1)), { swaps: { fx4: 'swirl' }, ease: 'linear' }),
      key(8, mix(body(1.1, 0.92), roll(200), swirl(0, -R, 1.12, 220)), { ease: 'linear' }),
      key(24, mix(body(1.05, 0.96), roll(690), swirl(0, -R, 0.98, 740)), { ease: 'out' }),
      key(25, undefined, { swaps: GRIT }),
      key(31, mix(body(0.95, 1.05), roll(726), drag(-0.2)), { swaps: DETERMINED }),
      key(39, mix(body(), roll(720))),
    ],
  },
  /** Roll Slam: a forward roll that slams down in front of him. */
  fair: {
    length: 37,
    active: [
      [8, 11],
      [12, 16],
    ],
    swaps: FURY,
    keys: [
      key(0, body()),
      key(3, mix(along(-60, 1.16, -1.3, -1.2), roll(-46), drag(0.15)), { ease: 'in' }),
      key(
        7,
        mix(
          along(24, 1.32, 3.0, 0.2),
          roll(30),
          wake(2.8, -5.2, 26, 0.74, 0.72),
          bow(3.4, -4.9, 24, 1.06, 0.84),
        ),
        {
          swaps: { ...ROAR, smear: 'comet', fx2: 'bow' },
          ease: 'out',
        },
      ),
      key(
        11,
        mix(
          along(34, 1.26, 3.6, 0.9),
          roll(66),
          wake(3.4, -4.6, 36, 0.52, 0.68),
          bow(4.0, -4.1, 34, 1.04, 0.84),
        ),
      ),
      key(12, undefined, { swaps: FURY }),
      key(16, mix(along(40, 1.1, 3.0, 1.4), roll(210))),
      key(22, mix(body(0.95, 1.05, 1.2, 0.6), roll(366), drag(-0.2)), { swaps: DETERMINED }),
      key(37, mix(body(), roll(360))),
    ],
  },
  /** Back Bump: looks over his shoulder and slams backwards. */
  bair: {
    length: 35,
    active: [
      [7, 9],
      [10, 14],
    ],
    swaps: FURY,
    keys: [
      key(0, mix(body(), look(-0.5, 0, -1))),
      key(3, mix(body(0.8, 1.24, 1.7), roll(10), look(-0.6, 0, -1), drag(0.2)), { ease: 'in' }),
      key(
        6,
        mix(
          body(1.5, 0.72, -3.3),
          roll(-8),
          look(-0.9, 0, -1),
          fx('smear', -3.2, -R, -1.0, 0, 0.74),
          fx('fx2', -4.0, -R, -1.14, 0, 0.76),
        ),
        { swaps: { ...ROAR, smear: 'comet', fx2: 'bow' }, ease: 'out' },
      ),
      key(
        9,
        mix(
          body(1.42, 0.74, -3.8),
          roll(-8),
          look(-0.9, 0, -1),
          fx('smear', -3.6, -R, -0.7, 0, 0.7),
          fx('fx2', -4.7, -R, -1.12, 0, 0.8),
        ),
      ),
      key(10, undefined, { swaps: FURY }),
      key(14, mix(body(1.2, 0.86, -2.7), roll(-6), look(-0.8, 0, -1))),
      key(20, mix(body(0.92, 1.08, -0.5), look(-0.4, 0, -1), drag(-0.2)), { swaps: GRIT }),
      key(26, mix(body(1.04, 0.97), look(0, 0, 1)), { swaps: DETERMINED }),
      key(35, body()),
    ],
  },
  /** Bounce Header: stretches up into a header. */
  uair: {
    length: 31,
    active: [[5, 9]],
    keys: [
      key(0, body(), { swaps: GRIT_UP }),
      key(2, mix(body(1.36, 0.74, 0, 1.4), drag(0.3)), { ease: 'out' }),
      key(4, mix(body(0.7, 1.42, 0, -2.6), roll(-5), drag(0.35, 0.3), wake(0, -5.6, -90, 0.95, 0.72)), {
        swaps: { ...ROAR_UP, smear: 'comet' },
      }),
      key(9, mix(body(0.76, 1.31, 0, -3.0), roll(-5), wake(0, -5.6, -90, 0.6, 0.72))),
      key(10, undefined, { swaps: GRIT_UP }),
      key(14, mix(body(0.92, 1.08, 0, -0.8), drag(-0.25))),
      key(16, undefined, { swaps: DETERMINED }),
      key(20, body(1.05, 0.96)),
      key(31, body()),
    ],
  },
  /** Cube Squash: hovers winding up, then drops as a rounded cube and flattens into the hit. */
  dair: {
    length: 41,
    active: [
      [12, 14],
      [15, 24],
    ],
    swaps: { ...FURY, eyes: 'eyesDeterminedDown' },
    keys: [
      key(0, body()),
      key(3, mix(body(1.2, 0.84, 0, -0.5), roll(-10), drag(0.2))),
      key(9, mix(body(1.3, 0.78, 0, -1.2), roll(-4), drag(0.1)), {
        ease: 'out',
        swaps: CUBE,
      }),
      key(11, mix(body(0.84, 1.2, 0, 0.6), drag(-0.2), wake(0, -4.6, 90, 0.8, 0.82)), {
        swaps: { ...CUBE, smear: 'comet' },
      }),
      key(13, mix(body(1.08, 0.94, 0, 3.0), wake(0, -3.4, 90, 0.98, 0.96)), {
        ease: 'out',
        swaps: { ...ROAR, ...CUBE, smear: 'comet' },
      }),
      key(16, mix(body(1.34, 0.76, 0, 2.2), drag(0.3), wake(0, -4.0, 90, 0.8, 1.05))),
      key(24, mix(body(1.18, 0.86, 0, 1.0), wake(0, -4.6, 90, 0.5, 0.92))),
      key(25, undefined, { swaps: {} }),
      key(28, mix(body(0.88, 1.14), drag(-0.2))),
      key(30, undefined, { swaps: DETERMINED_DOWN }),
      key(34, body(1.04, 0.97)),
      key(41, body()),
    ],
  },
  /** Tongue Grab: rocks back, then lashes the tongue out. */
  grab: {
    length: 37,
    active: [[10, 11]],
    keys: [
      key(0, body()),
      key(4, mix(stood(0.85, 1.17, -1.1), roll(-14), drag(0.1)), { swaps: MOUTH_OPEN }),
      key(8, mix(stood(0.9, 1.1, -0.6), roll(-8)), { ease: 'out' }),
      key(9, lash(1.0, [9.6, -5.5], 1.18, 0.87), { swaps: LICK_AIM }),
      key(11, lash(1.1, [10.0, -5.6], 1.14, 0.89)),
      key(16, lash(0.6, [5.0, -4.4], 1, 1)),
      key(19, mix(stood(0.95, 1.05, 0.1), drag(-0.15), TONGUE_IN), { swaps: MOUTH_OPEN }),
      key(24, body(1.04, 0.97), { swaps: DETERMINED }),
      key(37, body()),
    ],
  },
  /** Out of a dash: skids, then lashes the tongue further. */
  dashGrab: {
    length: 45,
    active: [[12, 13]],
    swaps: MOUTH_OPEN,
    keys: [
      key(0, mix(ground(1.18, 0.86), roll(-25), fx('fx1', 5.4, -0.3, 0.5)), { swaps: { fx1: 'dust' } }),
      key(6, undefined, { swaps: { fx1: 'dustThin' } }),
      key(8, mix(ground(0.9, 1.1, 0.4), roll(-12), drag(0.1), fx('fx1', 7.6, -0.7, 0.9)), { ease: 'out' }),
      key(9, undefined, { swaps: {} }),
      key(11, lash(1.4, [10.6, -5.5], 1.2, 0.86), { swaps: LICK_AIM }),
      key(13, lash(1.5, [11.0, -5.6], 1.16, 0.88)),
      key(19, lash(0.6, [5.2, -4.5], 1, 1)),
      key(22, mix(stood(0.95, 1.05, 0.1), drag(-0.15), TONGUE_IN), { swaps: {} }),
      key(28, body(1.04, 0.97), { swaps: DETERMINED }),
      key(45, body()),
    ],
  },
  /** Turns round out of a run (the face swings across) and lashes the tongue the new way. */
  pivotGrab: {
    length: 41,
    active: [[13, 14]],
    keys: [
      key(0, mix(ground(1.18, 0.86), look(-2.4, 0, 0.5), roll(-20)), { swaps: MOUTH_OPEN }),
      key(6, mix(ground(0.9, 1.1), look(0), roll(-14), drag(0.1)), { ease: 'out' }),
      key(12, lash(1.4, [11.1, -5.5], 1.2, 0.86), { swaps: LICK_AIM }),
      key(14, lash(1.5, [11.4, -5.6], 1.16, 0.88)),
      key(20, lash(0.6, [5.2, -4.5], 1, 1)),
      key(23, mix(stood(0.95, 1.05, 0.1), drag(-0.15), TONGUE_IN), { swaps: MOUTH_OPEN }),
      key(29, body(1.04, 0.97), { swaps: DETERMINED }),
      key(41, body()),
    ],
  },
  /** Lick: the stuck tongue slurps up over them, peaking on the pummel's damage frame (1). */
  pummel: {
    length: 6,
    active: [],
    swaps: LICK,
    keys: [
      key(0, HOLD),
      key(1, lick(mix(body(1.14, 0.9, 0.9), roll(1), drag(0.2)), [7.8, -7.4])),
      key(4, lick(mix(stood(0.96, 1.04, 0.4), roll(4), drag(-0.1)), [7.4, -5.9])),
      key(6, HOLD),
    ],
  },
  /** Spit: reels them in, puffs up like a balloon and spits them out. */
  fthrow: {
    length: 29,
    active: [],
    keys: [
      key(0, HOLD, { swaps: LICK_AIM }),
      key(4, lick(mix(stood(0.92, 1.08, -0.7), roll(-12)), [4.2, -4.8])),
      key(7, mix(puffed(1.13, -0.6), roll(-14), TONGUE_IN), { swaps: PUFF }),
      key(10, mix(puffed(1.17, -0.8), roll(-17), drag(-0.1)), { ease: 'out' }),
      key(11, mix(body(1.36, 0.79, 2.0), roll(8), drag(0.15), fx('fx1', 7.6, -5.4, 0.5)), {
        swaps: { ...SPIT, fx1: 'pop' },
      }),
      key(14, mix(body(1.24, 0.85, 1.9), roll(8), fx('fx1', 8.8, -5.6, 0.95))),
      key(15, undefined, { swaps: SPIT }),
      key(20, mix(stood(0.93, 1.07, 0.3), roll(-3), drag(-0.2))),
      key(22, undefined, { swaps: DETERMINED }),
      key(29, body()),
    ],
  },
  /** Roll-Over: a back flip that flings them behind him. */
  bthrow: {
    length: 41,
    active: [],
    keys: [
      key(0, HOLD, { swaps: LICK_AIM }),
      key(6, lick(mix(ground(1.24, 0.82), roll(-5)), [6.8, -5.0])),
      key(10, mix(ground(1.36, 0.74), drag(0.25), TONGUE_IN, fx('fx4', -0.3, -6.4, -0.9, 0, 0.9)), {
        swaps: { ...FURY, ...BUN },
        ease: 'out',
      }),
      key(11, undefined, { swaps: { ...FURY, fx4: 'swirl' } }),
      key(12, mix(ground(0.84, 1.18, -0.6, 1.6), roll(-40), fx('fx4', -0.6, -7.2, -0.9, 0, 0.9))),
      key(
        17,
        mix(
          ground(0.95, 1.05, -1.5, 5),
          roll(-180),
          fx('fx4', -1.5, -10.4, -1, -140, 1),
          fx('fx1', -7.4, -0.4, 0.4),
          fx('fx2', 1.4, -0.4, -0.4, 0, 0.4),
        ),
        { ease: 'in' },
      ),
      key(22, undefined, { swaps: ROAR }),
      key(23, undefined, { swaps: { ...ROAR, ...BUN, fx1: 'dust', fx2: 'dust' } }),
      key(
        24,
        mix(
          ground(1.5, 0.67, -3.0),
          roll(-360),
          drag(0.3),
          fx('fx1', -9.6, -0.4, 0.7),
          fx('fx2', 3.6, -0.4, -0.7, 0, 0.7),
          fx('fx4', -3, -6, -1, -300, 1),
        ),
        { ease: 'out' },
      ),
      key(27, undefined, { swaps: GRIT }),
      key(
        30,
        mix(
          ground(0.9, 1.1, -1.5),
          roll(-360),
          drag(-0.2),
          fx('fx1', -12, -0.7, 1),
          fx('fx2', 6, -0.7, -1, 0, 1),
        ),
        { swaps: DETERMINED },
      ),
      key(41, mix(ground(), roll(-360))),
    ],
  },
  /** Bounce Launch: squashes under them and springs them upwards. */
  uthrow: {
    length: 41,
    active: [],
    keys: [
      key(0, HOLD, { swaps: LICK_AIM }),
      key(6, lick(ground(1.26, 0.81), [6.8, -4.8])),
      key(12, mix(ground(1.62, 0.62), look(0, 0.2), drag(0.3), TONGUE_IN, fx('smear', 0, 0, 0.94, 0, 0.6)), {
        swaps: { ...GRIT_UP, ...BUN },
        ease: 'out',
      }),
      key(14, undefined, { swaps: GRIT_UP }),
      key(15, undefined, { swaps: { ...ROAR_UP, smear: 'launch' } }),
      key(16, mix(ground(0.7, 1.42, 0, 1.6), drag(0.3, 0.25), fx('smear', 0, 0, 0.94, 0, 0.98))),
      key(
        20,
        mix(ground(0.8, 1.25, 0, 3.0), drag(-0.1), fx('smear', 0, 0, 0.8, 0, 0.7), fx('fx1', 0, -0.1, 1.3)),
        {
          ease: 'in',
          swaps: { ...ROAR_UP, fx1: 'ring' },
        },
      ),
      key(23, undefined, { swaps: ROAR_UP }),
      key(26, mix(ground(0.95, 1.05, 0, 0.6), fx('fx1', 0, -0.1, 1.8))),
      key(28, undefined, { swaps: { ...DETERMINED, ...BUN } }),
      key(29, mix(ground(1.36, 0.73), drag(0.25))),
      key(31, undefined, { swaps: DETERMINED }),
      key(34, mix(ground(0.93, 1.07), drag(-0.15))),
      key(41, ground()),
    ],
  },
  /** Sit-Squash: hops up and squashes down on them. */
  dthrow: {
    length: 37,
    active: [],
    keys: [
      key(0, HOLD, { swaps: LICK_AIM }),
      key(4, lick(ground(1.24, 0.82), [6.8, -4.8])),
      key(7, mix(ground(1.4, 0.71), drag(0.25), TONGUE_IN), { swaps: { ...GRIT_DOWN, ...BUN }, ease: 'out' }),
      key(8, undefined, { swaps: GRIT_DOWN }),
      key(11, mix(ground(0.8, 1.26, 4.5, 4.5), drag(0.2, 0.2))),
      key(15, mix(ground(0.9, 1.1, 7.0, 4.0), drag(-0.2)), { ease: 'in' }),
      key(
        18,
        mix(
          ground(1.42, 0.7, 8.0, 1.2),
          drag(0.3),
          fx('fx1', 0.4, -0.4, 0.6),
          fx('fx2', 15.6, -0.4, -0.6, 0, 0.6),
        ),
        {
          swaps: { ...ROAR, ...BUN, fx1: 'dust', fx2: 'dust' },
        },
      ),
      key(
        20,
        mix(
          ground(1.66, 0.6, 8.0, 0.8),
          drag(0.2),
          fx('fx1', -1.4, -0.6, 0.85),
          fx('fx2', 17.4, -0.6, -0.85, 0, 0.85),
        ),
        { ease: 'out' },
      ),
      key(22, undefined, { swaps: { ...GRIT, fx1: 'dustThin', fx2: 'dustThin' } }),
      key(
        24,
        mix(ground(0.84, 1.2, 4.0, 3.0), fx('fx1', -3.0, -0.9, 0.95), fx('fx2', 19.0, -0.9, -0.95, 0, 0.95)),
        { swaps: GRIT, ease: 'in' },
      ),
      key(28, undefined, { swaps: { ...DETERMINED, ...BUN } }),
      key(29, mix(ground(1.32, 0.76), drag(0.25))),
      key(31, undefined, { swaps: DETERMINED }),
      key(33, mix(ground(0.94, 1.06), drag(-0.15))),
      key(37, ground()),
    ],
  },

  /** Charge Roll's rev: leans in and spins on the spot faster and faster, kicking up dust. */
  neutralB: {
    length: REV_CLIP_LENGTH,
    active: [],
    swaps: FURY,
    keys: [
      key(0, ground(), { swaps: GRIT }),
      key(4, mix(ground(1.24, 0.82, -0.8), roll(-18), drag(0.2)), { ease: 'out' }),
      ...rev(),
    ],
  },
  chargeRoll1: chargeRoll(30, 26, GRIT, 1),
  chargeRoll2: chargeRoll(40, 36, FURY, 2),
  chargeRoll3: chargeRoll(50, 48, FURY, 3),
  /**
   * Tongue Lash: rears back with his mouth wide, then lunges and the tongue whips straight out to its full 28
   * units (half way on frame 13, full on 14, as the tether line travels), lashes on 15-17 and snaps back in.
   */
  sideB: {
    length: 47,
    active: [[15, 17]],
    keys: [
      key(0, body()),
      key(4, mix(stood(0.9, 1.1, -0.7), roll(-10), drag(0.1)), { swaps: MOUTH_OPEN }),
      key(10, mix(stood(0.78, 1.27, -1.9), roll(-20), drag(0.2, 0.1)), { ease: 'out' }),
      key(12, mix(body(1.1, 0.92, 0.6), roll(-3), TONGUE_IN), { swaps: LICK_AIM }),
      key(13, mix(lickAt(LASH_LEAN, [16, -5.1]), lashLines(14, 0.8)), {
        swaps: { ...LICK_AIM, eyes: 'eyesFurious', brow: 'browFurious', fxBack: 'speed' },
      }),
      key(14, mix(lickAt(LASH_LEAN, LASH_TIP), lashLines(25, 1.1))),
      // The speed ribbons, hidden from 15, stay where they were drawn rather than easing back to the origin.
      key(15, mix(lickAt(mix(body(1.22, 0.85, 1.6), roll(1)), LASH_TIP), lashLines(25, 1.1)), {
        swaps: { ...LICK_AIM, eyes: 'eyesFurious', brow: 'browFurious' },
      }),
      key(17, lickAt(LASH_LEAN, LASH_TIP)),
      key(19, undefined, { swaps: LICK_AIM }),
      key(21, lash(1.0, [15.5, -5.2])),
      key(25, lash(0.7, [7.5, -4.6], 1.02, 0.98)),
      key(28, mix(stood(0.93, 1.07, -0.2), roll(-6), drag(-0.2), TONGUE_IN), { swaps: MOUTH_OPEN }),
      key(33, body(1.05, 0.96, 0.2), { swaps: DETERMINED }),
      key(47, body()),
    ],
  },
  /** Mega Bounce: squashes flat, then springs up stretched out of a splash of heat, flipping as he goes. */
  upB: {
    length: 45,
    active: [[8, 11]],
    swaps: GRIT_UP,
    keys: [
      key(0, ground()),
      key(2, undefined, { swaps: { ...GRIT_UP, ...BUN } }),
      key(3, mix(ground(1.46, 0.69), look(0, 0.2), drag(0.3))),
      key(7, mix(ground(1.66, 0.6), look(0, 0.2), drag(0.2)), { ease: 'out' }),
      key(8, mix(ground(0.6, 1.68, 0, 0.4), drag(0.45, 0.35), fx('smear', 0, 0, 1.08, 0, 1.15)), {
        swaps: { ...ROAR_UP, smear: 'launch' },
        ease: 'out',
      }),
      key(
        9,
        mix(
          ground(0.62, 1.62, 0, 0.3),
          roll(1.5),
          drag(0.4, 0.3),
          fx('smear', 0, 0, 1.04, 0, 1.15),
          fx('fx1', 0, 1.6, 1.0),
        ),
      ),
      key(
        10,
        mix(
          body(0.64, 1.56),
          roll(3),
          drag(0.36, 0.26),
          wake(0, -3.2, -90, 1.05, 0.68),
          fx('fx1', 0, 2.6, 1.25),
        ),
        { swaps: { ...ROAR_UP, smear: 'comet', fx1: 'ring' }, z: { fx1: 0.5 } },
      ),
      key(
        12,
        mix(body(0.68, 1.46), roll(6), drag(0.3, 0.2), wake(0, -3.4, -90, 1.0, 0.68), fx('fx1', 0, 4.4, 1.7)),
        { swaps: { ...ROAR_UP, smear: 'comet' }, z: {} },
      ),
      key(17, mix(body(0.8, 1.24), roll(26), wake(0, -4.4, -90, 0.66, 0.72)), { swaps: WHEE }),
      key(22, mix(body(0.92, 1.08), roll(80))),
      key(30, mix(body(1.04, 0.97), roll(220))),
      key(34, undefined, { swaps: DIZZY }),
      key(45, mix(body(), roll(360))),
    ],
  },
} satisfies Record<string, MoveClip | AnimClip>;
