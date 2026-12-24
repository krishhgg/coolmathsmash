import type { AnimClip } from '../../../render/rig/types';
import {
  LIE,
  STAND,
  bake,
  centre,
  chips,
  edge,
  ground,
  landing,
  light,
  puff,
  rest,
  rock,
  settle,
  spin,
  tipFrame,
  tipOffset,
  tipTrail,
  tl,
  type Form,
  type Frame,
  type Fx,
  type Light,
  type Opts,
  type Place,
} from './bake';
import { FIERCE, clank, flare, turnIn } from './clips';

/**
 * Bloxorz block's move clips (src/fighters/bloxorz/moves.ts, specials.ts): every attack is a tip, a rock, a slam or
 * a stand-up, thrown with one cube or both. The top cube punches out over the edge (jab), the bottom one kicks out
 * along the floor (dtilt), the pair fly apart in a slam (dsmash) or stretch out on their rods to strike. Frame 1 is the move's frame 1 and each clip lasts FAF - 1 frames; on every active frame the block
 * (or the dust and rubble it throws up) covers each hitbox centre, which index.test.ts checks against the
 * simulation. Moves that flip the form mid-move (utilt and downB from Lying, the tipping dash attack and Roll) are
 * drawn by whichever form is current, so each form's clip shows its own half of every tip.
 */

/** A move clip with `active`: the hit windows (or the throw or pummel frame) its strikes are keyed on. */
export type MoveClip = AnimClip & { active: [number, number][] };

/**
 * Each move's hit windows from moves.ts and specials.ts, or its throw or pummel frame, which the clips below are
 * drawn on. With them the renderer plays every clip frame for frame (src/render/rig/timing.ts); index.test.ts
 * checks them against the move table.
 */
const ACTIVE: Record<string, [number, number][]> = {
  jab: [[5, 6]],
  jab2: [[6, 7]],
  ftilt: [[12, 14]],
  utilt: [[9, 12]],
  dtilt: [[8, 10]],
  dashAttack: [
    [10, 12],
    [20, 22],
    [30, 32],
  ],
  fsmash: [[20, 22]],
  usmash: [[14, 17]],
  dsmash: [
    [13, 15],
    [16, 19],
  ],
  getupAttack: [
    [17, 18],
    [25, 26],
  ],
  nair: [
    [8, 12],
    [13, 22],
  ],
  fair: [[11, 13]],
  bair: [[10, 12]],
  uair: [[9, 12]],
  dair: [
    [16, 18],
    [19, 26],
  ],
  grab: [[9, 10]],
  dashGrab: [[11, 12]],
  pivotGrab: [[12, 13]],
  pummel: [[1, 1]],
  fthrow: [[16, 16]],
  bthrow: [[30, 30]],
  uthrow: [[20, 20]],
  dthrow: [[22, 22]],
  sideB: [
    [12, 13],
    [22, 23],
    [32, 33],
    [42, 43],
  ],
  upB: [[34, 57]],
  downB: [[14, 16]],
};

/** Lying's own Tip Over (lyingMoves in moves.ts) hits earlier. */
const LYING_ACTIVE: Record<string, [number, number][]> = { ...ACTIVE, ftilt: [[8, 10]] };

/** The dash attack's three tips and Roll's four: `count` tips of `frames` frames from frame `start`. */
const TUMBLE = { start: 1, frames: 10, count: 3 };
const ROLL = { start: 3, frames: 10, count: 4 };

/** Winding up: the light climbs from stirred to white hot as frame `f` nears `at`. */
const winding = (f: number, at: number): Light =>
  light('fierce', f < at * 0.45 ? 2 : 3, { size: 0.9 + 0.3 * Math.min(1, f / at), look: [0.4, 0] });
/** Winding up until frame `at`, flaring on it, then burning down to calm by `end`. */
const strike = (f: number, at: number, end: number, rays = 1): Light =>
  f < at ? winding(f, at) : flare(f - at, f < end ? FIERCE : light('calm', 1), rays);

/** In between two places with the block's lowest corner kept `lift` above the floor (a stand-up or flop in place). */
function groundBlend(a: Place, b: Place, u: number, lift = 0): Place {
  const [ax] = centre(a);
  const [bx] = centre(b);
  const turn = a.rot + a.base + (b.rot + b.base - a.rot - a.base) * u;
  const form = a.base === 0 ? STAND : LIE;
  return ground(form, turn - form.base, { gap: a.gap + (b.gap - a.gap) * u, x: ax + (bx - ax) * u, lift });
}

/** A rubble wave rolling out along the floor, centred at `x`, popped up by `s`. */
const wave = (x: number, s: number, dir: 1 | -1): Fx | undefined =>
  s > 0.02 ? { sym: 'wave', x, y: 0, sx: dir * (0.7 + 0.3 * s), sy: s } : undefined;
/** A shock running out over the floor from `x`, `age` frames after the blow that sent it. */
const shock = (x: number, age: number, size = 1): Fx | undefined =>
  age >= 0 && age < 7
    ? { sym: 'ring', x, y: 0, sx: size * (0.7 + age * 0.22), sy: 0.3 * (1 - age / 8) }
    : undefined;
/** A hard spark struck off a corner at (x, y), the first frames after a blow. */
const glance = (x: number, y: number, age: number, size = 0.7): Fx | undefined =>
  age >= 0 && age < 4
    ? { sym: 'burst', x, y, rot: 15 * age, sx: size * (1 - age * 0.2), sy: size * (1 - age * 0.2) }
    : undefined;

/**
 * A tipping attack: `count` tips of `frames` frames from frame `start`, each landing with a slam of dust in front
 * of the block (it carries the hit when the block lands standing and too narrow to reach the hitbox).
 */
function tumbling(form: Form, a: number, { start, frames, count }: typeof TUMBLE): Frame {
  const t = a - start;
  const rolling = start === ROLL.start;
  if (t < 0) {
    const brace = a / start;
    return {
      block: ground(form, -15 * brace, { gap: -1.2 * brace }),
      light: light('fierce', 3),
      fx: rolling ? { hitB: { sym: 'skid', x: -form.hw, y: 0, sx: -0.7 - brace * 0.4, sy: 1 } } : undefined,
    };
  }
  const total = count * frames;
  const u = t % frames;
  const done = t >= total;
  const block = done ? settle(form, t - total, {}, rolling ? 2 : 1.4) : tipFrame(form, u, frames);
  const age = done ? t - total + 1 : u >= frames - 2 ? u - frames + 1 : t >= frames && u < 2 ? u + 1 : -9;
  const moved = done ? 0 : u >= frames - 2 ? tipOffset(u, frames) - 18 : tipOffset(u, frames);
  const finishing = done || t >= total - frames;
  const since = done ? t - total : t < frames ? -1 : u;
  const glow = done
    ? flare(since, light('fierce', since < 14 ? 2 : 1), 1.2)
    : flare(since, light('fierce', 3), 0.9);
  const frame: Frame = {
    block,
    light: glow,
    trail: done ? false : tipTrail(form, u, frames),
    fx: {
      back:
        !done && u > 1 && u < 8 && !rolling
          ? { sym: 'streak', x: -form.hw, y: -9, sx: 0.8, sy: 0.9 }
          : undefined,
    },
  };
  if (age < -1 || age > 2) {
    // The dust of the last slam hangs behind it.
    const old = done ? t - total + 1 : u + 1;
    if (t >= frames && old < 9)
      frame.fx = { ...frame.fx, ...landing(-moved, form.hw, old, rolling && finishing ? 1.4 : 0.9, 9) };
    return frame;
  }
  const strikeX = form.hw + 2.2 - moved;
  return {
    ...frame,
    fx: {
      ...landing(-moved, form.hw, Math.max(0, age), rolling && finishing ? 1.4 : 0.9, 9),
      back: frame.fx?.back,
      hitB: rolling && age >= 0 ? wave(strikeX + age * 2.1, finishing ? 1.4 : 0.8, 1) : undefined,
      hitA: { sym: 'slam', x: strikeX, y: 0, sx: 0.95, sy: age < 0 ? 0.8 : 1 },
      chips: age >= 0 ? chips(strikeX, 0, age, finishing ? 1.2 : 0.8) : undefined,
      starA: age >= 0 ? shock(strikeX, age + 1, finishing ? 1.2 : 0.8) : undefined,
    },
  };
}

export function moveClips(form: Form): Record<string, MoveClip> {
  const F = form;
  const S = F === STAND;

  /** Slam frames: dust out of both ends of the toppled block, and chips off the one that hit. */
  const slamDust = (f: number, at: number, far: number, near: number, size = 1.2): Frame['fx'] => ({
    dustA: puff(far, 0, f - at, 1, size, 14),
    dustB: puff(near, 0, f - at, -1, size * 0.7, 12),
    chips: chips(far - 2, 0, f - at, size),
  });

  /** A lying block's slam: it lands on its far end, which bounces, and then on its near one. */
  const flopped = (f: number, at: number, amount = 1): Opts => {
    const gap = tl(f, [
      [at - 5, 0, 'in'],
      [at - 1, 3.4 * amount],
      [at + 1, 3.8 * amount, 'inOut'],
      [at + 6, -1.2, 'out'],
      [at + 9, 0],
    ]);
    const hop =
      f < at
        ? 0
        : amount *
          tl(f, [
            [at, 0, 'out'],
            [at + 3, 1.3, 'in'],
            [at + 7, 0, 'out'],
            [at + 8, 0.3, 'in'],
            [at + 10, 0],
          ]);
    return { gap, foot: { x: -hop, rot: hop * 2 } };
  };

  const sFsmash = (f: number): Place => {
    const deg = tl(f, [
      [0, 0],
      [5, -15, 'inOut'],
      [12, -19, 'inOut'],
      [14, -12, 'in'],
      [17, 29, 'in'],
      [19, 90],
      [34, 90, 'inOut'],
      [48, -4, 'inOut'],
      [53, 2],
      [60, 0],
    ]);
    // Winding up it screws its cubes tight together; falling, they fly out along the rods.
    const tight = tl(f, [
      [0, 0],
      [6, -1.2],
      [12, -1.2, 'out'],
      [15, 0],
    ]);
    const o = flopped(f, 20, 1.2);
    return rock(STAND, deg, f < 15 ? { gap: tight } : { ...o, foot: f < 20 ? undefined : o.foot });
  };

  const lFsmash = (f: number): Place => {
    const deg = tl(f, [
      [0, 0, 'inOut'],
      [8, 39, 'out'],
      [13, 54, 'in'],
      [19, 90, 'out'],
      [25, 90],
      [29, 87, 'inOut'],
      [35, 90, 'in'],
      [51, 0],
    ]);
    // Rearing up hauls the rear cube off the front one; it comes down on top with a clang.
    const gap =
      f < 19
        ? tl(f, [
            [4, 0],
            [13, 5, 'in'],
            [19, 0],
          ])
        : clank(f - 19, 1);
    return edge(LIE, 1, deg, { gap, x: -gap / 2 - 0.04 });
  };

  /** Standing on its toe and stretched to its full height, ready to ram something overhead. */
  const sUtilt = (f: number): Place => {
    const deg = tl(f, [
      [0, 0],
      [5, -12, 'inOut'],
      [8, 13, 'out'],
      [12, 14, 'inOut'],
      [18, -3],
      [24, 1],
      [30, 0],
    ]);
    const gap = tl(f, [
      [0, 0],
      [5, -1.2],
      [8, 5, 'out'],
      [12, 4.7, 'inOut'],
      [17, -1, 'out'],
      [20, 0.5],
      [24, 0],
    ]);
    return rock(STAND, deg, { gap });
  };

  /** Uprise's top: up on its toe with the top cube shot off its rods. */
  const springPose = (lift: number, gap: number) => ground(STAND, 8, { gap, x: 2, lift });

  const sDownB = (f: number): Frame => {
    const gap = tl(f, [
      [0, 0],
      [3, -1.2, 'out'],
      [9, 3, 'out'],
      [12, 3.6, 'in'],
      [13, -1.3, 'out'],
      [17, 1.6, 'in'],
      [21, -0.5, 'out'],
      [25, 0],
    ]);
    const lift = tl(f, [
      [3, 0],
      [9, 6, 'out'],
      [11, 6.6, 'in'],
      [13, 0],
    ]);
    const quake = tl(f, [
      [12, 0],
      [13, 1, 'out'],
      [18, 1, 'in'],
      [24, 0],
    ]);
    return {
      block: rest(STAND, { gap, lift }),
      light: strike(f, 13, 34, 1.4),
      fx: {
        hitA: f >= 13 && quake > 0.02 ? { sym: 'quake', x: 0, y: 0, sx: 1, sy: quake } : undefined,
        ...landing(0, STAND.hw, f - 13, 1.5, 14),
        chips: chips(0, 0, f - 13, 1.3),
        starA: shock(0, f - 13, 1.6),
      },
    };
  };

  /**
   * Switch Bridge (up special): the block bears down on the switch for 33 frames, its light climbing, springs up as the
   * stone bridge tile behind it flips up on its hinge (frame 34), and flies up with its top cube out in front. The
   * simulation lifts the fighter 3 units a frame, so the tile, kept on the floor, is drawn that far below.
   */
  const sUpB = (f: number): Frame => {
    const gap = tl(f, [
      [0, 0],
      [8, -0.8, 'out'],
      [29, -1.3],
      [33, 4, 'out'],
      [36, 5.4],
      [54, 4.4, 'in'],
      [59, 0],
    ]);
    const below = Math.max(0, f - 33) * 3;
    const flip = tl(f, [
      [30, 0],
      [34, 1, 'out'],
      [40, 1, 'in'],
      [50, 0],
    ]);
    const hinge = -9;
    const deg = -100 * flip;
    const r = (deg * Math.PI) / 180;
    const tileShown = f >= 4 && f <= 50;
    const shudder = f >= 14 && f <= 32 ? (f % 2 ? 1 : -1) * (0.1 + (f - 14) * 0.016) : 0;
    const press = f < 34 ? f / 33 : 0;
    return {
      block: rest(STAND, { gap, x: shudder }),
      light:
        f < 34
          ? light('fierce', f < 8 ? 2 : 3, {
              size: 0.8 + 0.4 * press,
              look: [0, 0.4],
              halo: 5.5 + 3.5 * press,
            })
          : f < 58
            ? flare(f - 34, light('fierce', 3, { look: [0, -0.5] }), 1.4)
            : light('calm', 1),
      fx: {
        back: tileShown
          ? { sym: 'tile', x: hinge + 9 * Math.cos(r), y: below + 9 * Math.sin(r), rot: deg }
          : undefined,
        hitB:
          f >= 33 && f <= 57
            ? { sym: 'lines', x: 0, y: 0, sx: 1.3, sy: 1 + Math.min(f - 33, 6) * 0.15 }
            : undefined,
        dustA: puff(STAND.hw + 2, below, f - 34, 1, 1.4, 14),
        dustB: puff(-STAND.hw - 2, below, f - 34, -1, 1.4, 14),
        chips: chips(0, below, f - 34, 1.2),
        starA: f >= 34 ? shockAt(0, below, f - 34, 1.2) : undefined,
      },
    };
  };
  const shockAt = (x: number, y: number, age: number, size: number) => {
    const s = shock(x, age, size);
    return s && { ...s, y };
  };

  /** A block rising onto its toe with its top cube out over the edge by `out`. */
  const leaning = (deg: number, out: number, o: Opts = {}) => rock(STAND, deg, { ...o, head: { x: out } });

  const clips: Record<string, AnimClip> = {
    /** Edge Rock: the top cube punches out over the edge while the bottom one stands its ground. */
    jab: bake(23, false, (f) => {
      const glow = strike(f, 5, 12, 0.7);
      if (S) {
        const deg = tl(f, [
          [0, 0],
          [2, -6, 'out'],
          [4, 14, 'out'],
          [5, 16],
          [7, 15, 'inOut'],
          [12, -3],
          [16, 1],
          [20, 0],
        ]);
        const out = tl(f, [
          [0, 0],
          [2, -1.6, 'out'],
          [4, 4.6, 'out'],
          [7, 4.2, 'in'],
          [11, 0],
        ]);
        return {
          block: leaning(deg, out),
          light: glow,
          fx: { dustB: puff(-F.hw, 0, f - 12, -1, 0.7), starA: glance(15.5, -14, f - 5, 0.55) },
        };
      }
      const x = tl(f, [
        [0, 0],
        [2, -1, 'out'],
        [4, 3, 'out'],
        [8, 3, 'inOut'],
        [14, 0],
      ]);
      const deg = tl(f, [
        [0, 0],
        [2, 3, 'out'],
        [4, -17, 'out'],
        [6, -18],
        [9, -15, 'inOut'],
        [14, 2],
        [18, -0.5],
        [22, 0],
      ]);
      const gap = tl(f, [
        [2, 0],
        [4, 3, 'out'],
        [8, 2.4, 'in'],
        [12, 0],
      ]);
      return {
        block: rock(F, deg, { x, gap }),
        light: glow,
        fx: { dustA: puff(F.hw + x, 0, f - 13, 1, 0.7), starA: glance(17, -9, f - 5, 0.55) },
      };
    }),
    jab2: bake(31, false, (f) => {
      const glow = strike(f, 6, 16, 0.9);
      if (S) {
        const deg = tl(f, [
          [0, 0],
          [3, -10, 'out'],
          [5, 26, 'out'],
          [6, 29],
          [8, 28, 'inOut'],
          [15, -5],
          [20, 2],
          [25, 0],
        ]);
        // The top cube swings round after the bottom one and cracks like a whip.
        const swing = tl(f, [
          [3, -10, 'out'],
          [6, 13, 'out'],
          [9, 9, 'inOut'],
          [14, 0],
        ]);
        return {
          block: rock(F, deg, {
            head: { rot: swing, x: swing * 0.14 },
            gap: tl(f, [
              [3, 0],
              [6, 2.4, 'out'],
              [9, 2, 'in'],
              [14, 0],
            ]),
          }),
          light: glow,
          fx: { dustB: puff(-F.hw, 0, f - 15, -1, 0.8), starA: glance(19, -14, f - 6, 0.7) },
        };
      }
      const x = tl(f, [
        [0, 0],
        [3, -1.5, 'out'],
        [5, 4, 'out'],
        [9, 4, 'inOut'],
        [16, 0],
      ]);
      const deg = tl(f, [
        [0, 0],
        [3, 4, 'out'],
        [5, -14, 'out'],
        [7, -15],
        [10, -13, 'inOut'],
        [16, 2],
        [21, -0.5],
        [25, 0],
      ]);
      return {
        block: rock(F, deg, {
          x,
          gap: tl(f, [
            [3, 0],
            [5, 4, 'out'],
            [10, 3.4, 'in'],
            [15, 0],
          ]),
        }),
        light: glow,
        fx: { dustA: puff(F.hw + x, 0, f - 15, 1, 0.8), starA: glance(20, -8.5, f - 6, 0.7) },
      };
    }),
    /** Tip Over: felled like a tree, its far cube running out along the rods to land first. */
    ftilt: S
      ? bake(43, false, (f) => {
          const deg = tl(f, [
            [0, 0],
            [6, -12, 'inOut'],
            [7, -10, 'in'],
            [11, 73, 'in'],
            [12, 75],
            [16, 73, 'inOut'],
            [21, 53, 'inOut'],
            [34, -5, 'inOut'],
            [38, 2],
            [43, 0],
          ]);
          const gap = tl(f, [
            [0, 0],
            [6, -1.2],
            [11, 3.4, 'out'],
            [15, 2.6, 'inOut'],
            [20, 0],
          ]);
          return {
            block: rock(F, deg, { gap }),
            light: strike(f, 12, 26),
            fx: { ...slamDust(f, 12, 31, 6, 1.1), starA: glance(30, -5.3, f - 12, 0.8) },
          };
        })
      : bake(29, false, (f) => {
          const x = tl(f, [
            [0, 0],
            [4, -1.5, 'inOut'],
            [7, 5, 'in'],
            [12, 5, 'inOut'],
            [24, 0],
          ]);
          const deg = tl(f, [
            [0, 0],
            [5, -32, 'out'],
            [7, 0, 'in'],
            [29, 0],
          ]);
          const o = flopped(f, 8, 0.8);
          return {
            block: rock(F, deg, { x, ...(f < 7 ? { gap: o.gap } : o) }),
            light: strike(f, 8, 20, 0.9),
            fx: {
              ...slamDust(f, 7, x + F.hw + 1, x - F.hw, 1),
              starA: glance(x + F.hw + 2, -4.7, f - 7, 0.7),
            },
          };
        }),
    /** Stand Up: rears onto its toe and rams its top cube up off the rods. */
    utilt: bake(35, false, (f) => {
      const glow = strike(f, 9, 20);
      if (S || f >= 8) return { block: sUtilt(f), light: glow, fx: { starA: glance(7, -30, f - 9, 0.75) } };
      const start = rest(F, {
        gap: tl(f, [
          [0, 0],
          [4, -1.2, 'out'],
        ]),
      });
      return {
        block:
          f < 4
            ? start
            : groundBlend(
                start,
                sUtilt(8),
                tl(f, [
                  [4, 0, 'in'],
                  [8, 1],
                ]),
              ),
        light: glow,
      };
    }),
    /** Scrape: the bottom cube kicks out along the floor from under the top one. */
    dtilt: bake(27, false, (f) => {
      if (S) {
        const kick = tl(f, [
          [0, 0],
          [4, -2.6, 'inOut'],
          [7, 10.6, 'in'],
          [10, 11, 'inOut'],
          [18, -0.8, 'out'],
          [21, 0],
        ]);
        // With nothing under it the top cube starts to drop, tipping back, and is caught.
        const drop = tl(f, [
          [6, 0, 'in'],
          [11, 3.6, 'out'],
          [17, 0],
        ]);
        const rot = tl(f, [
          [0, 0],
          [4, 5, 'inOut'],
          [8, -14, 'out'],
          [11, -16, 'inOut'],
          [18, 2],
          [21, 0],
        ]);
        return {
          block: rest(F, { foot: { x: kick, rot: 0 }, head: { y: drop, rot } }),
          light: {
            ...strike(f, 8, 17, 0.8),
            at: tl(f, [
              [2, 0],
              [5, 1],
              [13, 1],
              [17, 0],
            ]),
          },
          trail: false,
          fx: {
            back: f >= 7 && f <= 11 ? { sym: 'streak', x: kick - 7, y: -9.5, sx: 0.8, sy: 0.9 } : undefined,
            hitB: f >= 6 && f <= 12 ? { sym: 'skid', x: kick + 5, y: 0, sx: 0.9, sy: 0.9 } : undefined,
            dustB: puff(kick - 6, 0, f - 7, -1, 0.9),
            starA: glance(kick + 7, -4, f - 8, 0.6),
          },
        };
      }
      const x = tl(f, [
        [0, 0],
        [4, -2, 'inOut'],
        [7, 4, 'out'],
        [10, 4.5],
        [14, 4.5, 'inOut'],
        [24, 0],
      ]);
      const deg = tl(f, [
        [0, 0],
        [4, -4, 'inOut'],
        [7, 5, 'out'],
        [10, 5, 'inOut'],
        [14, 0],
      ]);
      const gap = tl(f, [
        [4, 0],
        [7, 4.4, 'out'],
        [11, 4, 'in'],
        [16, 0],
      ]);
      return {
        block: rock(F, deg, { x, gap }),
        light: strike(f, 8, 17, 0.8),
        fx: {
          hitB: f >= 6 && f <= 12 ? { sym: 'skid', x: x + F.hw + 1, y: 0, sx: 0.9, sy: 0.9 } : undefined,
          dustB: puff(x - F.hw, 0, f - 7, -1, 0.9),
          starA: glance(x + F.hw + 3, -4, f - 8, 0.6),
        },
      };
    }),
    dashAttack: bake(53, false, (a) => tumbling(F, a, TUMBLE)),
    /** Monolith Slam. */
    fsmash: bake(65, false, (f) => {
      const far = S ? 32 : 24;
      return {
        block: S ? sFsmash(f) : lFsmash(f),
        light: strike(f, 19, 40, 1.8),
        fx: {
          ...slamDust(f, 19, far, S ? 5 : 12, 1.7),
          back: f >= 19 && f < 34 ? { sym: 'crack', x: S ? 24 : 20, y: 0, ...cracking(f - 19) } : undefined,
          hitB:
            f >= 19 && f < 28
              ? wave(
                  far + (f - 19) * 0.55,
                  tl(f, [
                    [19, 1.1, 'out'],
                    [28, 0],
                  ]),
                  1,
                )
              : undefined,
          starB: shock(S ? 27 : 21, f - 19, 1.7),
          starA: glance(far - 1, -7.6, f - 19, 1.15),
        },
      };
    }),
    /** Uprise. */
    usmash: bake(53, false, (f) => {
      const squat = rest(F, {
        gap: tl(f, [
          [0, 0],
          [8, -1.3, 'out'],
        ]),
      });
      const lift = tl(f, [
        [9, 0],
        [13, 4, 'out'],
        [17, 4.5, 'inOut'],
        [22, 0, 'in'],
      ]);
      const gap = tl(f, [
        [9, -1.3, 'out'],
        [13, 8.5, 'out'],
        [17, 8, 'in'],
        [22, 0],
      ]);
      const spring = springPose(lift, gap);
      const glow = strike(f, 13, 26, 1.6);
      const s = tl(f, [
        [12, 0.6, 'out'],
        [14, 1.05],
        [19, 0.3],
      ]);
      const fx: Frame['fx'] = {
        hitA:
          f >= 12 && f <= 18
            ? {
                sym: 'slam',
                x: 9.5,
                y: 0,
                sx: 1,
                sy: tl(f, [
                  [12, 0.7, 'out'],
                  [14, 1],
                  [18, 0.6],
                ]),
              }
            : undefined,
        chips: chips(4, 0, f - 12, 1.1),
        starA:
          f >= 12 && f <= 18
            ? { sym: 'burst', x: 1, y: -(lift + gap + 27), sx: s, sy: s, rot: (f - 12) * 9 }
            : undefined,
      };
      if (f < 9) return { block: squat, light: glow };
      if (f < 13)
        return {
          block: groundBlend(
            squat,
            springPose(4, 8.5),
            tl(f, [
              [9, 0, 'out'],
              [13, 1],
            ]),
            lift,
          ),
          light: glow,
          fx,
        };
      if (f < 22) return { block: spring, light: glow, fx };
      if (S) {
        const k = f - 22;
        return {
          block:
            k < 3
              ? groundBlend(
                  springPose(0, 0),
                  rest(F),
                  tl(k, [
                    [0, 0, 'out'],
                    [3, 1],
                  ]),
                )
              : settle(F, k - 3, {}, 1.3),
          light: glow,
          fx: landing(0, F.hw, k - 1, 1.1),
        };
      }
      if (f < 32)
        return {
          block: groundBlend(
            springPose(0, 0),
            rest(F),
            tl(f, [
              [22, 0, 'in'],
              [32, 1],
            ]),
          ),
          light: glow,
        };
      return { block: settle(F, f - 32), light: glow, fx: landing(0, F.hw, f - 32, 1.1) };
    }),
    /** Ground Shake: slams down flat and its two cubes burst apart along the floor. */
    dsmash: bake(55, false, (f) => {
      const waveX = 21 + (f - 13) * 1.2;
      const ws = tl(f, [
        [11, 0],
        [12, 0.4, 'out'],
        [15, 1],
        [19, 1, 'in'],
        [24, 0],
      ]);
      const fx: Frame['fx'] = {
        hitA: f >= 12 ? wave(waveX, ws, 1) : undefined,
        hitB: f >= 12 ? wave(-waveX, ws, -1) : undefined,
        ...landing(0, LIE.hw + 3, f - 12, 1.6, 14),
        chips: chips(0, 0, f - 12, 1.4),
        starA: shock(0, f - 12, 2.2),
      };
      const glow = strike(f, 12, 30, 1.8);
      const lift = tl(f, [
        [7, 0],
        [9, 7, 'out'],
        [12, 0, 'in'],
      ]);
      const apart = tl(f, [
        [0, 0],
        [7, -1.3, 'out'],
        [10, 0, 'in'],
        [12, 9, 'out'],
        [16, 8, 'inOut'],
        [23, -1.3, 'out'],
        [26, 0.8],
        [30, 0],
      ]);
      if (!S) return { block: rest(F, { gap: apart, lift }), light: glow, fx };
      if (f < 7) return { block: rest(F, { gap: apart }), light: glow };
      if (f < 34)
        return {
          block: turnIn(
            F,
            tl(f, [
              [7, 0, 'inOut'],
              [11, 90],
            ]),
            { gap: apart, lift },
          ),
          light: glow,
          fx,
        };
      const k = f - 34;
      return {
        block: turnIn(
          F,
          tl(k, [
            [0, 90, 'inOut'],
            [10, 180],
          ]),
          { gap: clank(k - 11, 0.9) },
        ),
        light: light('calm', 1),
        fx: landing(0, F.hw, k - 11, 0.9),
      };
    }),
    getupAttack: bake(49, false, (f) => {
      const deg = tl(f, [
        [0, 0],
        [12, 0, 'in'],
        [16, 15, 'out'],
        [19, 12, 'inOut'],
        [21, 0, 'in'],
        [24, -15, 'out'],
        [27, -12, 'inOut'],
        [30, 0],
      ]);
      const gap = tl(f, [
        [12, 0],
        [16, 3.4, 'out'],
        [20, 1.4, 'inOut'],
        [24, 3.4, 'out'],
        [27, 3, 'in'],
        [30, 0],
      ]);
      const glow = f < 21 ? strike(f, 16, 40, 0.8) : flare(f - 24, light('fierce', f < 34 ? 2 : 1), 0.8);
      const fx = { dustA: puff(13, 0, f - 16, 1, 0.9), dustB: puff(-13, 0, f - 24, -1, 0.9) };
      // The light runs to the end that strikes. Standing up, that end comes out on top and keeps it.
      const at = tl(f, [
        [18, 0],
        [22, 1],
        [30, 1],
        [36, S ? 1 : 0],
      ]);
      if (f < 30) return { block: rock(LIE, deg, { gap }), light: { ...glow, at }, fx };
      if (!S) return { block: settle(LIE, f - 30, {}, 0.6), light: { ...glow, at }, fx };
      const k = f - 30;
      return {
        block: turnIn(
          F,
          tl(k, [
            [0, 90, 'inOut'],
            [10, 180],
          ]),
          { gap: clank(k - 11, 0.9) },
        ),
        light: { ...glow, at },
        fx: landing(0, F.hw, k - 11, 0.9),
      };
    }),
    /** Spin: its cubes fly out to the ends of their rods as it whirls. */
    nair: bake(43, false, (f) => {
      const deg = tl(f, [
        [0, 0],
        [4, -10, 'inOut'],
        [7, 14, 'linear'],
        [24, 360, 'out'],
        [43, 360],
      ]);
      const y = S
        ? -12
        : tl(f, [
            [0, -6, 'out'],
            [5, -12],
            [26, -12, 'inOut'],
            [36, -6],
          ]);
      const gap = tl(f, [
        [3, 0],
        [8, 3.6, 'out'],
        [20, 3, 'in'],
        [25, 0, 'out'],
        [28, 0.8, 'in'],
        [31, 0],
      ]);
      return { block: spin(F, 0, y, deg, { gap }), light: strike(f, 8, 26, 0.8) };
    }),
    /** Air Tip: the top cube is thrown over the front like the head of a hammer. */
    fair: bake(45, false, (f) => {
      // It winds up past level, but never far enough for the light to change cubes.
      const glow: Light = { ...strike(f, 11, 24), at: 0 };
      if (S) {
        const deg = tl(f, [
          [0, 0],
          [6, -20, 'inOut'],
          [10, 48, 'in'],
          [13, 52],
          [16, 50, 'inOut'],
          [30, 0],
        ]);
        const whip = tl(f, [
          [0, 0],
          [6, -8, 'inOut'],
          [11, 14, 'out'],
          [16, 8, 'inOut'],
          [24, 0],
        ]);
        const gap = tl(f, [
          [6, 0],
          [11, 4, 'out'],
          [16, 3, 'inOut'],
          [23, 0],
        ]);
        return {
          block: rock(F, deg, { gap, head: { rot: whip } }),
          light: glow,
          fx: { starA: glance(25, -10, f - 11, 0.8) },
        };
      }
      const deg = tl(f, [
        [0, 0],
        [6, 14, 'inOut'],
        [10, -42, 'in'],
        [13, -46],
        [16, -44, 'inOut'],
        [30, 0],
      ]);
      const x = tl(f, [
        [0, 0],
        [6, -1],
        [10, 4, 'in'],
        [16, 4, 'inOut'],
        [30, 0],
      ]);
      const gap = tl(f, [
        [6, 0],
        [11, 4, 'out'],
        [16, 3, 'inOut'],
        [23, 0],
      ]);
      return {
        block: spin(F, x, -6, deg, { gap }),
        light: glow,
        fx: { starA: glance(14, -19, f - 11, 0.8) },
      };
    }),
    /** Back Tip: the same thrown over behind it, harder. */
    bair: bake(39, false, (f) => {
      // Struck with the upper cube standing and the rear one lying, so the ember rides in that one throughout.
      const glow: Light = {
        ...strike(f, 10, 22, 1.2),
        look: [-0.4, 0],
        at: S
          ? 0
          : tl(f, [
              [3, 0],
              [7, 1],
              [22, 1],
              [28, 0],
            ]),
      };
      if (S) {
        const deg = tl(f, [
          [0, 0],
          [6, 15, 'inOut'],
          [9, -56, 'in'],
          [12, -60],
          [15, -57, 'inOut'],
          [28, 0],
        ]);
        const whip = tl(f, [
          [0, 0],
          [6, 8, 'inOut'],
          [10, -14, 'out'],
          [15, -8, 'inOut'],
          [23, 0],
        ]);
        const gap = tl(f, [
          [6, 0],
          [10, 4.4, 'out'],
          [15, 3, 'inOut'],
          [22, 0],
        ]);
        return {
          block: rock(F, deg, { gap, head: { rot: whip } }),
          light: glow,
          fx: { starA: glance(-25, -10, f - 10, 0.95) },
        };
      }
      const deg = tl(f, [
        [0, 0],
        [6, -14, 'inOut'],
        [9, 42, 'in'],
        [12, 46],
        [15, 44, 'inOut'],
        [28, 0],
      ]);
      const x = tl(f, [
        [0, 0],
        [6, 1],
        [9, -4, 'in'],
        [15, -4, 'inOut'],
        [28, 0],
      ]);
      const gap = tl(f, [
        [6, 0],
        [10, 4, 'out'],
        [15, 3, 'inOut'],
        [22, 0],
      ]);
      return {
        block: spin(F, x, -6, deg, { gap }),
        light: glow,
        fx: { starA: glance(-14, -19, f - 10, 0.95) },
      };
    }),
    /** Upright Thrust: the top cube fires up off its rods. */
    uair: bake(41, false, (f) => {
      const lift = tl(f, [
        [0, 0],
        [5, -2, 'inOut'],
        [8, 4, 'out'],
        [12, 4.5, 'inOut'],
        [18, 0],
      ]);
      const gap = tl(f, [
        [0, 0],
        [5, -1.3],
        [8, 7, 'out'],
        [12, 6.4, 'in'],
        [18, 0],
      ]);
      const pitch = tl(f, [
        [0, 0],
        [5, 8, 'out'],
        [9, -12],
        [13, -11],
        [22, 0],
      ]);
      const up = spin(STAND, 2 * (pitch / 16), -(lift + 12 + gap / 2), pitch, { gap });
      const glow = strike(f, 9, 20);
      const fx = { starA: glance(-5, -(lift + gap + 27), f - 9, 0.85) };
      if (S) return { block: up, light: glow, fx };
      const u = tl(f, [
        [0, 0, 'inOut'],
        [6, 1],
        [22, 1, 'inOut'],
        [32, 0],
      ]);
      const [cx, cy] = centre(up);
      return {
        block: spin(F, cx * u, -6 + (cy + 6) * u, (pitch - 90) * u, { gap: gap * u }),
        light: glow,
        fx,
      };
    }),
    /** Pillar Drop: the bottom cube is rammed down out of the block like a pile driver. */
    dair: bake(57, false, (f) => {
      const drop = tl(f, [
        [0, 0],
        [8, -3, 'inOut'],
        [15, 2, 'in'],
        [18, 2.4, 'out'],
        [26, 2, 'inOut'],
        [34, 0],
      ]);
      const gap = tl(f, [
        [0, 0],
        [8, -1.3],
        [12, -1.3, 'in'],
        [15, 6.4, 'out'],
        [20, 5.6],
        [26, 5, 'in'],
        [33, 0],
      ]);
      const pitch = tl(f, [
        [0, 0],
        [8, 13, 'in'],
        [16, 6],
        [22, 5],
        [34, 0],
      ]);
      const down = spin(STAND, 3 * (pitch / 19), drop - 12 + gap / 2, pitch, { gap });
      const glow: Light = { ...strike(f, 16, 32, 1.3), look: [0.1, 0.5] };
      const fx = {
        back:
          f >= 13 && f <= 26 ? { sym: 'lines', x: 0, y: -26 + drop, rot: 180, sx: 1.1, sy: 0.9 } : undefined,
        starA: glance(0.5, drop + gap / 2 + 3.5, f - 16, 0.95),
      };
      if (S) return { block: down, light: glow, fx };
      const u = tl(f, [
        [0, 0, 'inOut'],
        [8, 1],
        [34, 1, 'inOut'],
        [46, 0],
      ]);
      const [cx, cy] = centre(down);
      return {
        block: spin(F, cx * u, -6 + (cy + 6) * u, (pitch - 90) * u, { gap: gap * u }),
        light: glow,
        fx,
      };
    }),
    /** Pin: opens on its rods like a jaw, tips onto them and bites shut. */
    grab: bake(39, false, (f) => (S ? pin(f, 8, 24, 34) : clamp(f, 8, 0))),
    dashGrab: bake(47, false, (f) => (S ? pin(f, 10, 34, 40) : clamp(f, 10, 2))),
    pivotGrab: bake(43, false, (f) => (S ? pin(f, 11, 38, 42) : clamp(f, 11, 2))),
    pummel: bake(8, false, (f) => {
      const press = tl(f, [
        [0, 0, 'out'],
        [2, 1, 'inOut'],
        [8, 0],
      ]);
      return {
        block: rock(
          F,
          (S ? 22 : -10) + (S ? 7 : 5) * press,
          S ? { head: { x: 1.8 + 2.2 * press } } : { gap: 0.6 + 2 * press },
        ),
        light: flare(f - 1, light('fierce', 2), 0.7),
      };
    }),
    fthrow: bake(35, false, (f) => {
      const deg = S
        ? tl(f, [
            [0, 22, 'inOut'],
            [10, -12, 'inOut'],
            [16, 60, 'in'],
            [18, 64],
            [30, 0, 'inOut'],
          ])
        : tl(f, [
            [0, -10, 'inOut'],
            [10, -20, 'inOut'],
            [16, 18, 'in'],
            [18, 20],
            [30, 0, 'inOut'],
          ]);
      const gap = tl(f, [
        [0, 0],
        [10, -1.2],
        [16, 4, 'out'],
        [20, 3, 'inOut'],
        [27, 0],
      ]);
      return {
        block: rock(F, deg, { gap }),
        light: { ...strike(f, 16, 26), at: 0 },
        fx: {
          dustA: puff(S ? 24 : 13, 0, f - 16, 1, 1),
          starA: glance(S ? 27 : 14, S ? -8 : -7, f - 16, 0.8),
        },
      };
    }),
    bthrow: bake(51, false, (f) => {
      const deg = S
        ? tl(f, [
            [0, 22, 'inOut'],
            [8, 0, 'in'],
            [24, -88, 'in'],
            [26, -90],
            [32, -90, 'inOut'],
            [44, 3, 'inOut'],
            [51, 0],
          ])
        : tl(f, [
            [0, -10, 'inOut'],
            [8, 0, 'in'],
            [22, -88, 'in'],
            [26, -90],
            [32, -90, 'inOut'],
            [44, 3, 'inOut'],
            [51, 0],
          ]);
      // It lands flat on its back (standing) or up on its end (lying), and clanks.
      const gap = tl(f, [
        [10, 0, 'in'],
        [23, 2.6, 'in'],
        [26, -1.2, 'out'],
        [29, 1.2],
        [32, 0],
      ]);
      const reach = S ? -6 - 24 : -12 - 12;
      return {
        block: rock(F, deg, { gap }),
        light: strike(f, 26, 40, 1.3),
        fx: {
          ...slamDust(f, 26, reach - 1, -F.hw, 1.3),
          dustA: puff(reach - 1, 0, f - 26, -1, 1.3, 14),
          starB: shock(reach + 4, f - 26, 1.2),
        },
      };
    }),
    uthrow: bake(43, false, (f) => {
      const glow = strike(f, 18, 30, 1.3);
      if (S) {
        const gap = tl(f, [
          [0, 0],
          [12, -1.3, 'out'],
          [18, 7, 'out'],
          [21, 6.6, 'in'],
          [26, -1.2, 'out'],
          [29, 1],
          [33, 0],
        ]);
        const lift = tl(f, [
          [12, 0],
          [18, 2, 'out'],
          [22, 2, 'in'],
          [26, 0],
        ]);
        return {
          block: rest(F, { gap, lift }),
          light: glow,
          fx: { ...landing(0, F.hw, f - 26, 1), starA: glance(0, -(lift + gap + 27), f - 18, 0.9) },
        };
      }
      const turn = tl(f, [
        [0, 0],
        [10, 6, 'inOut'],
        [18, -90, 'out'],
        [26, -90, 'inOut'],
        [36, -180, 'in'],
      ]);
      const gap = tl(f, [
        [10, 0],
        [18, 6, 'out'],
        [21, 5, 'in'],
        [26, 0],
      ]);
      return {
        block: turnIn(F, turn, { gap }),
        light: glow,
        fx: { ...landing(0, F.hw, f - 36, 1), starA: glance(0, -31, f - 18, 0.9) },
      };
    }),
    dthrow: bake(43, false, (f) => {
      const glow = strike(f, 22, 32, 1.2);
      if (S) {
        const deg = tl(f, [
          [0, 22, 'inOut'],
          [10, -8, 'inOut'],
          [21, 86, 'in'],
          [22, 88],
          [28, 88, 'inOut'],
          [38, 0, 'inOut'],
        ]);
        const gap = tl(f, [
          [10, 0],
          [21, 2.4, 'out'],
          [27, -1, 'out'],
          [30, 0],
        ]);
        return { block: rock(F, deg, { gap }), light: glow, fx: slamDust(f, 22, 31, 6, 1.1) };
      }
      const lift = tl(f, [
        [10, 0],
        [15, 6.5, 'out'],
        [22, 0, 'in'],
      ]);
      return {
        block: f < 22 ? rest(F, { lift }) : settle(F, f - 22, {}, 1.4),
        light: glow,
        fx: { ...landing(0, F.hw, f - 22, 1.2), chips: chips(0, 0, f - 22, 1) },
      };
    }),
    sideB: bake(58, false, (a) => tumbling(F, a, ROLL)),
    upB: bake(62, false, (f) => (S || f >= 4 ? sUpB(f) : { block: rearUp(f), light: light('fierce', 2) })),
    downB: bake(47, false, (f) =>
      S || f >= 4 ? sDownB(f) : { block: rearUp(f), light: light('fierce', 2) },
    ),
  };

  /** Lying, up onto its end over frames 0 to 3. */
  function rearUp(f: number): Place {
    return turnIn(
      F,
      tl(f, [
        [0, 0, 'in'],
        [3, -90],
      ]),
    );
  }

  /** Standing grabs: the top cube gapes open, then bites down over them as the block tips to `deg` on frame `at`. */
  function pin(f: number, at: number, deg: number, end: number): Frame {
    const lean = tl(f, [
      [0, 0],
      [at - 3, -8, 'inOut'],
      [at, deg, 'out'],
      [at + 2, deg + 2],
      [at + 8, deg, 'inOut'],
      [at + 16, 6],
      [end, 0],
    ]);
    const gape = tl(f, [
      [0, 0],
      [at - 3, 3.4, 'inOut'],
      [at, 4.4, 'in'],
      [at + 2, 0],
    ]);
    const jaw = tl(f, [
      [0, 0],
      [at - 3, -9, 'inOut'],
      [at, -4, 'in'],
      [at + 2, 0],
    ]);
    const out = tl(f, [
      [at - 3, 0],
      [at + 1, 2.4, 'inOut'],
      [at + 10, 1.8],
      [at + 18, 0],
    ]);
    return {
      block: rock(F, lean, { gap: gape, head: { rot: jaw, x: out } }),
      light: f < at ? winding(f, at) : light('fierce', f < at + 4 ? 3 : 2),
      fx: { dustB: puff(-F.hw, 0, f - at - 16, -1, 0.6) },
    };
  }

  /** Lying grabs: the block gapes along its length, drops its front cube over them and snaps shut. */
  function clamp(f: number, at: number, reach: number): Frame {
    const deg = tl(f, [
      [0, 0],
      [at - 3, -15, 'out'],
      [at, 4, 'in'],
      [at + 2, 4],
      [at + 8, 2, 'inOut'],
      [at + 20, 0],
    ]);
    const gap = tl(f, [
      [0, 0],
      [at - 3, 3.4, 'out'],
      [at, 5, 'in'],
      [at + 3, -1, 'out'],
      [at + 6, 0],
    ]);
    const x = tl(f, [
      [at - 4, 0],
      [at, reach, 'out'],
      [at + 8, reach, 'inOut'],
      [at + 21, 0],
    ]);
    return {
      block: rock(F, deg, { gap, x }),
      light: f < at ? winding(f, at) : light('fierce', f < at + 4 ? 3 : 2),
    };
  }

  const windows = S ? ACTIVE : LYING_ACTIVE;
  return Object.fromEntries(
    Object.entries(clips).map(([name, clip]) => [name, Object.assign(clip, { active: windows[name]! })]),
  );
}

/** How a floor crack opens under a slam and closes, `k` frames after it. */
const cracking = (k: number) => {
  const s = tl(k, [
    [0, 0.6, 'out'],
    [2, 1],
    [9, 1, 'in'],
    [15, 0.2],
  ]);
  return { sx: s, sy: s };
};
