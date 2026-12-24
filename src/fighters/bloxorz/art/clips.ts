import type { AnimClip } from '../../../render/rig/types';
import {
  AIR_DODGE_NEUTRAL,
  DOUBLE_JUMP_FRAMES,
  GETUP_ROLL,
  GETUP_STAND,
  GRAB,
  LEDGE_ATTACK,
  LEDGE_CATCH_FRAMES,
  LEDGE_CLIMB,
  LEDGE_JUMP,
  LEDGE_ROLL,
  ROLL_BACK,
  ROLL_FORWARD,
  RUN_BRAKE_FRAMES,
  RUN_TURN_FRAMES,
  SHIELD_DROP_FRAMES,
  SPOT_DODGE,
  TECH_IN_PLACE,
  TECH_ROLL,
} from '../../../sim/constants';
import { DASH, RUN, WALK } from '../tipping';
import {
  LIE,
  STAND,
  about,
  bake,
  centre,
  chips,
  edge,
  ground,
  half,
  landing,
  light,
  other,
  puff,
  rest,
  rock,
  settle,
  shift,
  spin,
  tipFrame,
  tipTrail,
  tl,
  type Cube,
  type Form,
  type Frame,
  type Fx,
  type Knock,
  type Light,
  type Opts,
  type Place,
} from './bake';
import { BURST, HALF_H, HALF_W } from './symbols';

/** Smooth step, as the engine eases ledge getups. */
const smooth = (t: number) => t * t * (3 - 2 * t);
/** A wave of `period` frames, -1 to 1. */
const wave = (f: number, period: number, phase = 0) => Math.sin((2 * Math.PI * (f + phase)) / period);

/** How far a braced block pulls its cubes together. */
const CLOSED_TIGHT = -1.1;

/** Share of a dodge's distance covered by the end of each frame of its movement window (the engine's rollWeights). */
function travelled([from, to]: readonly [number, number], frame: number): number {
  const n = to - from + 1;
  const w = Array.from({ length: n }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / n));
  const sum = w.reduce((a, b) => a + b, 0);
  let x = 0;
  for (let i = 0; i <= Math.min(frame - from, n - 1); i++) x += w[i]!;
  return x / sum;
}

/** In the air: turned `deg` about its middle, which is at the height it has standing or lying at rest. */
const air = (form: Form, deg: number, o: Opts = {}): Place =>
  spin(form, o.x ?? 0, -form.hh - (o.lift ?? 0), deg, o);

/** A turn in place about the block's middle with its lowest corner kept on the floor. */
export const turnIn = ground;

/**
 * How the gap between the cubes answers a landing on their ends, `k` frames after it: shut, a rebound, shut again.
 * A block that lands on its side rattles instead (settle in bake.ts).
 */
export const clank = (k: number, amount = 1) =>
  k < 0 || k >= 9
    ? 0
    : amount *
      tl(k, [
        [0, -1.2, 'out'],
        [3, 1, 'in'],
        [6, -0.3, 'out'],
        [9, 0],
      ]);

/** The ember of a block that has just been hit, or has just hit: rays for the first frames, then back to `after`. */
export const flare = (k: number, after: Light, rays = 1): Light =>
  k < 0 || k > 5
    ? after
    : {
        ...after,
        ember: after.ember ?? 'fierce',
        power: 4,
        size: 1.25 - k * 0.04,
        ...(k < 4 ? { rays: rays * (1 - k * 0.2) } : {}),
      };

export const FIERCE = light('fierce', 2, { look: [0.4, 0] });
const HURT = light('hurt', 2);

/** Sparks where the block's leading edge bites the floor. */
const grind = (x: number, s = 0.8, dir: 1 | -1 = 1): Fx => ({ sym: 'skid', x, y: 0, sx: dir * s, sy: s });

/**
 * One period of a tip gait (walk, run): `t` frames into the period the block is tipping (form flipped at the
 * balance point by the simulation) or settling after the landing, with dust puffing out of both ends.
 */
function gait(form: Form, t: number, { tip, period }: { tip: number; period: number }): Frame {
  const running = tip === RUN.tip;
  const glow = running
    ? light('fierce', 3, { look: [0.45, 0], halo: 6.5 })
    : light('calm', 1, { look: [0.5, 0] });
  if (t < tip - 1) {
    return {
      block: tipFrame(form, t, tip),
      light: glow,
      trail: tipTrail(form, t, tip),
      fx: running && t >= 1 && t <= 6 ? { dustB: puff(-form.hw * 0.6, 0, t - 1, -1, 0.8, 6) } : undefined,
    };
  }
  const k = t - tip + 1;
  const life = period - tip + 1;
  if (!k) return { block: tipFrame(form, t, tip), light: glow, trail: tipTrail(form, t, tip) };
  return {
    block: settleRebound(form, k - 1, running ? 1.15 : 0.7),
    light: k < 3 && running ? { ...glow, power: 4 } : glow,
    trail: false,
    fx: life > 1 ? landing(0, form.hw, k, running ? 1.1 : 0.7, Math.max(life, 7)) : {},
  };
}

/** The settle after a landing, swinging 2.5 degrees onto the face that just landed before it comes to rest. */
function settleRebound(form: Form, k: number, amount: number): Place {
  const p = settle(form, k, {}, amount);
  return rock(
    form,
    Math.min(2.3, 2.8 * amount) *
      tl(k, [
        [0, 1, 'out'],
        [4, -0.45, 'inOut'],
        [8, 0],
      ]),
    { gap: p.gap, head: p.head, foot: p.foot },
  );
}

/** Where the ledge's corner is in rig space while hanging: the engine's hang position, and the art's ledge grip. */
export const grip = (form: Form): [number, number] => [form.hw + 0.5, -0.85 * 2 * form.hh];

/** Hanging by the top front corner, swung `deg` away from the wall, its lower cube dragged `gap` down. */
function hang(form: Form, deg: number, gap = 0): Place {
  const [gx, gy] = grip(form);
  const p = rest(form, { gap });
  const [w, h] = form === STAND ? [form.hw, 2 * form.hh + gap] : [form.hw + gap / 2, 2 * form.hh];
  return about(shift(p, gx - w, gy + h), gx, gy, deg);
}

/** How far the block hangs over from the ledge corner, in degrees. Every getup starts from there. */
const TILT = 34;

/**
 * A ledge getup: `place` is drawn in the hanging rig space (ledge corner at the grip), and the engine meanwhile
 * lifts the origin from the hang position to `to` (same space), x along a smooth step and y `rise` times faster.
 */
function getup(place: Place, frame: number, moveEnd: number, to: [number, number], rise: number): Place {
  const s = smooth(Math.min(1, frame / moveEnd));
  return shift(place, -to[0] * s, -to[1] * Math.min(1, rise * s));
}

/**
 * Flipping up over the ledge corner: `deg` from 0 (hanging straight) to 180 (on the stage, the corner under its back edge).
 * The getups draw the block on the stage after it with `half`, so its turn carries on from 180.
 */
const flipUp = (form: Form, deg: number) => {
  const [gx, gy] = grip(form);
  return about(hang(form, 0), gx, gy, deg);
};

/** On the stage in the hanging rig space, centred `dx` past the corner, settling `k` frames after it landed. */
const onStage = (form: Form, dx: number, k: number, amount = 1) => {
  const [gx, gy] = grip(form);
  return shift(settle(form, k, {}, amount), gx + dx, gy);
};

/** The highest point of a block at `p`, however it is turned. */
function peak(p: Place): number {
  const r = ((p.base + p.rot) * Math.PI) / 180;
  return centre(p)[1] - HALF_W * Math.abs(Math.sin(r)) - (HALF_H + p.gap / 2) * Math.abs(Math.cos(r));
}

/**
 * Two small stars circling above the block (dizzy, knocked down), each turning once a lap. A looping clip lasts a
 * whole number of laps, so its last frame leads into its first.
 */
function stars(f: number, top: number, period = 40, r = 5): Frame['fx'] {
  const a = (2 * Math.PI * f) / period;
  const spin = (360 * f) / period;
  return {
    starA: { sym: 'star', x: Math.cos(a) * r, y: top + Math.sin(a) * r * 0.3, rot: spin },
    starB: {
      sym: 'star',
      x: -Math.cos(a) * r,
      y: top - Math.sin(a) * r * 0.3,
      rot: -spin,
      sx: 0.8,
      sy: 0.8,
    },
  };
}

/** The canonical action clips for one form (src/fighters/bloxorz/art/index.ts puts both forms together). */
export function actionClips(form: Form): Record<string, AnimClip> {
  const F = form;
  const S = F === STAND;
  const O = other(F);
  const top = -2 * F.hh;

  /** The cubes' slow breath: they ease a hair apart and the light between them shows. */
  const breath = (f: number, period: number) => 0.32 * (0.5 - 0.5 * Math.cos((2 * Math.PI * f) / period));
  /** The top cube swaying on the other, or, lying, the two wobbling in turn, each on its own bottom corner. */
  const sway = (deg: number, slip = 0): { head: Knock; foot?: Knock } => {
    if (S) return { head: { rot: deg, x: slip } };
    const wobble = (rot: number): Knock => {
      const t = (Math.abs(rot) * Math.PI) / 180;
      return { rot, x: -HALF_W * (Math.cos(t) + Math.sin(t) - 1) };
    };
    return { head: wobble(deg), foot: wobble(-deg * 0.6) };
  };

  /** Out cold: the ember is gone but for a spit of light now and then. */
  const down = (f: number): Frame => ({
    block: turnIn(F, S ? 90 : 0),
    light: f % 40 >= 26 && f % 40 <= 30 ? light('shut', 1, { size: 0.7, halo: 2.6 }) : light(null, 0),
    fx: stars(f, -2 * HALF_W - 5.4, 40, 6),
    trail: false,
  });

  const clips: Record<string, AnimClip> = {
    idle: bake(120, true, (f) => ({
      block: rock(
        F,
        tl(f, [
          [0, 0],
          [84, 0, 'out'],
          [90, 3],
          [97, -1.2],
          [103, 0.4],
          [110, 0],
        ]),
        { gap: f > 82 ? clank(f - 95, 0.35) : breath(f, 60) * (f > 60 ? 0.7 : 1) },
      ),
      light: light(f >= 36 && f <= 40 ? 'blink' : 'calm', 1, {
        // It looks about: ahead, up at the far ledge, then down at its own edge as it shifts its weight.
        look: [
          tl(f, [
            [0, 0.25],
            [42, 0.25],
            [48, -0.5],
            [66, -0.5],
            [72, 0.45],
            [112, 0.45],
            [119, 0.25],
          ]),
          tl(f, [
            [42, 0],
            [48, -0.25],
            [66, -0.25],
            [72, 0],
            [86, 0.3],
            [100, 0.3],
            [108, 0],
          ]),
        ],
        halo: 4.6 + 0.9 * wave(f, 60, -15),
      }),
      fx: { dustA: f >= 97 ? puff(F.hw, 0, f - 97, 1, 0.42, 14) : undefined },
    })),
    walk: bake(WALK.period, true, (c) => gait(F, (c + WALK.period - 1) % WALK.period, WALK)),
    run: bake(RUN.period, true, (c) => gait(F, (c + RUN.period - 1) % RUN.period, RUN)),
    dash: bake(DASH.period, false, (a) => gait(F, a - 1, DASH)),
    runBrake: bake(RUN_BRAKE_FRAMES, false, (f) => ({
      // Heels dug in: it leans back on its rear edge while the top cube tries to carry on.
      block: rock(
        F,
        tl(f, [
          [0, 0, 'out'],
          [4, S ? -13 : -8, 'inOut'],
          [8, S ? -11 : -6, 'in'],
          [11, 2],
          [14, 0],
        ]),
        S
          ? {
              head: {
                x: tl(f, [
                  [0, 0, 'out'],
                  [5, 1.9, 'inOut'],
                  [8, 1.4, 'in'],
                  [11, 0],
                ]),
              },
            }
          : {},
      ),
      light: light('wide', 2, { look: [0.5, 0] }),
      fx: {
        dustB: puff(-F.hw - 1, 0, f - 1, -1, 1),
        hitB: f >= 1 && f <= 9 ? grind(-F.hw, 1 - f * 0.05, -1) : undefined,
        dustA: puff(F.hw, 0, f - 11, 1, 0.6),
      },
    })),
    turn: bake(RUN_TURN_FRAMES, false, (f) => {
      const lift = tl(f, [
        [0, 0, 'out'],
        [4, 3.2, 'in'],
        [8, 0],
      ]);
      const tilt = tl(f, [
        [0, -4, 'out'],
        [4, 7, 'inOut'],
        [8, 0],
      ]);
      return {
        block: f < 8 ? ground(F, tilt, { lift }) : settle(F, f - 8),
        light: light('fierce', 2, { at: 0 }),
        fx: {
          ...landing(0, F.hw, f - 8, 0.8),
          dustB: f < 8 ? puff(-F.hw, 0, f, -1, 0.7) : puff(-F.hw, 0, f - 8, -1, 0.8),
        },
      };
    }),
    crouch: S
      ? bake(10, false, (f) => ({
          block:
            f < 5
              ? turnIn(
                  F,
                  tl(f, [
                    [0, 0, 'in'],
                    [5, 90],
                  ]),
                )
              : settle(LIE, f - 5, {}, 0.9),
          light: light(f < 5 ? 'calm' : 'shut', 1, { look: [0.4, 0.2] }),
          fx: landing(0, LIE.hw, f - 5, 0.9),
        }))
      : bake(10, false, (f) => ({
          block: settle(F, f, {}, 0.8),
          light: light('shut', 1, { look: [0.4, 0.2] }),
          fx: landing(0, F.hw, f, 0.8),
        })),
    jumpSquat: bake(3, false, (f) => {
      const u = f / 3;
      return {
        block: rock(F, -5 * u, { gap: -1.3 * u }),
        light: light('fierce', 3, { look: [0.2, 0.3 * u] }),
        fx: landing(0, F.hw, f, 0.5),
      };
    }),
    jump: bake(40, false, (f) => {
      // The top cube leaves first and hauls the other up after it.
      const gap = tl(f, [
        [0, S ? 4.6 : 3, 'out'],
        [3, S ? 5.4 : 3.6, 'inOut'],
        [9, 0, 'out'],
        [11, 0.9, 'in'],
        [14, 0],
      ]);
      const pitch = tl(f, [
        [0, -5],
        [6, -13, 'inOut'],
        [12, -8, 'inOut'],
        [21, 20, 'out'],
        [27, 25, 'inOut'],
        [33, 12],
        [37, 4],
        [40, 2],
      ]);
      return {
        block: spin(F, 0, -F.hh - 1.5 - (S ? gap / 2 : 0), pitch, { gap }),
        light:
          f < 9
            ? light('fierce', 3, { look: [0.2, -0.5], at: 0 })
            : light('calm', 2, { look: [0.4, f < 24 ? -0.3 : 0.3], at: 0 }),
        fx: {
          back: f < 9 ? { sym: 'lines', x: 0, y: 0, sx: F.hw / 6, sy: 1.1 - f / 9 } : undefined,
          ...(f < 12 ? landing(0, F.hw * 0.8, f, 1) : {}),
        },
      };
    }),
    doubleJump: bake(DOUBLE_JUMP_FRAMES, false, (f) => {
      const deg = tl(f, [
        [0, 0, 'out'],
        [20, 360],
        [30, 360],
      ]);
      const y = S
        ? -12
        : tl(f, [
            [0, -6, 'out'],
            [4, -12],
            [20, -12, 'inOut'],
            [30, -6],
          ]);
      // Flung apart by the spin, then hauled back together.
      const gap = tl(f, [
        [0, 0, 'out'],
        [5, 3.4, 'inOut'],
        [15, 2.4, 'in'],
        [20, 0, 'out'],
        [23, 0.8, 'in'],
        [26, 0],
      ]);
      return { block: spin(F, 0, y, deg, { gap }), light: light('fierce', f < 18 ? 3 : 2) };
    }),
    fall: bake(40, true, (f) => ({
      block: ground(F, (S ? 15 : 13) + 6 * wave(f, 40), {
        gap: 0.7 + 0.35 * wave(f, 20),
        ...sway(1.6 * wave(f, 40, 8)),
      }),
      light: light('calm', 1, { look: [0.35, 0.6], at: 0 }),
    })),
    helpless: bake(48, true, (f) => ({
      // Spent: the cubes hang slack on their rods, and the light gutters.
      block: air(F, 10 * wave(f, 48), {
        gap: 2.6 + 0.5 * wave(f, 24),
        ...sway(-9 * wave(f, 48, -8), 0.5 * wave(f, 48)),
      }),
      light: light('shut', f % 16 < 3 ? 0 : 1, { look: [0, 0.6], size: 0.85, halo: 3.2, at: 0 }),
      fx: stars(f, top - 5, 48, 4),
    })),
    land: bake(7, false, (f) => {
      const glow = light('shut', 2, { look: [0.3, 0.4], at: 0 });
      if (f < 3) {
        return {
          block: edge(
            F,
            1,
            tl(f, [
              [0, 15, 'in'],
              [3, 0],
            ]),
          ),
          light: glow,
          fx: { dustA: puff(F.hw, 0, f, 1, 0.72, 5) },
        };
      }
      return {
        block: settle(F, f - 3, {}, 1.2),
        light: glow,
        fx: { ...landing(0, F.hw, f - 3, 1.2), chips: chips(F.hw, 0, f - 3, 0.7) },
      };
    }),
    shield: bake(8, false, (f) => {
      // Braced: shut tight, tucked back on its heels, watching over the rim.
      const u = tl(f, [
        [0, 0, 'out'],
        [5, 1],
      ]);
      return {
        block: rock(F, (S ? -5 : -3) * u, { gap: CLOSED_TIGHT * u }),
        light: light('shut', 2, { look: [0.5, -0.1], halo: 4 }),
      };
    }),
    shieldDrop: bake(SHIELD_DROP_FRAMES, false, (f) => ({
      block:
        f < 3
          ? rock(F, (S ? -5 : -3) * (1 - f / 3), { gap: CLOSED_TIGHT * (1 - f / 3) })
          : rest(F, { gap: clank(f, 0.6) }),
      light: light(f < 3 ? 'shut' : 'calm', 1),
    })),
    shieldBreak: bake(40, false, (f) => {
      const block = air(
        F,
        tl(f, [
          [0, 0, 'out'],
          [40, -180],
        ]),
        {
          gap: tl(f, [
            [0, 5.5, 'out'],
            [6, 6.5, 'inOut'],
            [30, 2.4],
            [40, 1.4],
          ]),
          ...sway(
            tl(f, [
              [0, 10],
              [10, -12],
              [24, 8],
              [40, 0],
            ]),
          ),
        },
      );
      return {
        block,
        light: f < 10 ? light('hurt', 4, { rays: f < 5 ? 1.2 - f * 0.15 : undefined }) : light('dizzy', 2),
        fx: { chips: chips(0, top / 2, f, 1.3), ...stars(f, peak(block) - 5, 40, 5) },
      };
    }),
    dizzy: bake(60, true, (f) => ({
      block: rock(F, (S ? 7 : 4) * wave(f, 60), {
        gap: 0.8,
        ...sway(5 * wave(f, 60, -10), 0.7 * wave(f, 60, -10)),
      }),
      light: light('dizzy', 2, { size: 1.05 }),
      fx: stars(f, top - 5, 60, 5),
    })),
    /** Flops onto its side as the intangibility starts, holds there through it, and stands back up. */
    spotDodge: bake(SPOT_DODGE.faf - 1, false, (f) => {
      const [, safe] = SPOT_DODGE.intangible;
      const up = safe + 5;
      const deg = tl(f, [
        [0, 0],
        [2, -6, 'in'],
        [7, 90, 'out'],
        [safe, 90, 'in'],
        [up, 180, 'out'],
        [SPOT_DODGE.faf - 1, 180],
      ]);
      return {
        block: turnIn(F, deg, { gap: S && f >= up ? clank(f - up, 0.9) : 0 }),
        light: light(f < up ? 'shut' : 'calm', f < up ? 1 : 2),
        fx: f < safe + 3 ? landing(0, O.hw, f - 7, 0.9) : landing(0, F.hw, f - up, 0.9),
      };
    }),
    rollForward: bake(ROLL_FORWARD.faf - 1, false, (f) => roll(f, 1, ROLL_FORWARD.move)),
    rollBack: bake(ROLL_BACK.faf - 1, false, (f) => roll(f, -1, ROLL_BACK.move)),
    airDodge: bake(AIR_DODGE_NEUTRAL.faf - 1, false, (f) => ({
      block: air(
        F,
        tl(f, [
          [0, 0],
          [3, -8, 'out'],
          [24, 180],
          [AIR_DODGE_NEUTRAL.faf - 1, 180],
        ]),
      ),
      light: light(f < 26 ? 'shut' : 'calm', f < 26 ? 3 : 1),
    })),

    ledgeCatch: bake(LEDGE_CATCH_FRAMES, false, (f) => ({
      block: hang(
        F,
        tl(f, [
          [0, 52, 'in'],
          [4, 30, 'out'],
          [6, 37],
          [LEDGE_CATCH_FRAMES, TILT],
        ]),
        S
          ? tl(f, [
              [3, 0],
              [4, 2.4, 'out'],
              [8, 0.6],
              [LEDGE_CATCH_FRAMES, 0.6],
            ])
          : 0,
      ),
      light: light('wide', f < 6 ? 3 : 2, { look: [0.4, -0.4] }),
    })),
    ledgeHang: bake(60, true, (f) => ({
      block: hang(F, TILT + 1.6 * wave(f, 60), S ? 0.6 + 0.25 * wave(f, 30) : 0),
      light: light(f >= 44 && f <= 47 ? 'blink' : 'wide', 1, { look: [0.4, -0.45] }),
    })),
    ledgeClimb: bake(LEDGE_CLIMB.faf - 1, false, (f) => {
      const { moveEnd } = LEDGE_CLIMB;
      const target: [number, number] = [grip(F)[0] + F.hw + 2, grip(F)[1]];
      const deg = tl(f, [
        [0, TILT],
        [3, TILT - 4, 'inOut'],
        [12, 90, 'inOut'],
        [20, 180, 'in'],
      ]);
      const land = f - 20;
      const place =
        land < 0
          ? flipUp(F, deg)
          : half(
              onStage(
                F,
                tl(f, [
                  [20, F.hw],
                  [30, F.hw + 2, 'inOut'],
                ]),
                land,
                0.8,
              ),
            );
      return {
        block: getup(place, f, moveEnd, target, 1.6),
        light: light(land < 0 ? 'fierce' : 'calm', land < 0 ? 2 : 1),
        fx: land >= 0 ? landingAt(place, f, moveEnd, target, land) : undefined,
      };
    }),
    ledgeRoll: bake(LEDGE_ROLL.faf - 1, false, (f) => {
      const { moveEnd, distance } = LEDGE_ROLL;
      const [gx, gy] = grip(F);
      const target: [number, number] = [gx + distance, gy];
      let place: Place;
      if (f < 18)
        place = flipUp(
          F,
          tl(f, [
            [0, TILT],
            [3, TILT - 4, 'inOut'],
            [11, 90, 'inOut'],
            [18, 180, 'in'],
          ]),
        );
      else if (f < 30) {
        const t = tl(f, [
          [19, 0, 'in'],
          [29, 90],
        ]);
        place = half(shift(edge(F, 1, t), gx + F.hw, gy));
      } else if (f < 42) {
        const end = gx + distance;
        const from = gx + 2 * F.hw + O.hw;
        place = half(
          shift(
            turnIn(
              F,
              tl(f, [
                [30, 90, 'inOut'],
                [41, 0],
              ]),
              {
                x: tl(f, [
                  [30, from],
                  [41, end],
                ]),
              },
            ),
            0,
            gy,
          ),
        );
      } else place = half(shift(settle(F, f - 42, {}, 0.9), target[0], gy));
      return {
        block: getup(place, f, moveEnd, target, 1.6),
        light: light(f < 42 ? 'shut' : 'calm', f < 42 ? 2 : 1),
      };
    }),
    ledgeJump: bake(20, false, (f) => {
      const [gx, gy] = grip(F);
      const target: [number, number] = [gx + F.hw, gy - 1];
      const u = tl(f, [
        [0, 0, 'out'],
        [LEDGE_JUMP.rise, 1],
      ]);
      const gap = tl(f, [
        [0, 0],
        [4, S ? 4.4 : 2.6, 'out'],
        [12, 1],
        [20, 0],
      ]);
      const [x, y] = centre(hang(F, TILT));
      const to = shift(air(F, 0, { gap, lift: S ? gap / 2 : 0 }), target[0], target[1]);
      const place = {
        ...to,
        rot: TILT * (1 - u),
        px: x + (to.px - x) * u,
        py: y + (to.py - y) * Math.min(1, u * 1.3),
      };
      return {
        block: getup(place, f, LEDGE_JUMP.rise, target, 1),
        light: light('fierce', 3, { look: [0.2, -0.5] }),
        trail: false,
        fx: { back: f > 3 && f < 12 ? { sym: 'lines', x: 0, y: 0, sx: F.hw / 6 } : undefined },
      };
    }),
    ledgeAttack: bake(LEDGE_ATTACK.faf - 1, false, (f) => {
      const { moveEnd } = LEDGE_ATTACK;
      const [gx, gy] = grip(F);
      const target: [number, number] = [gx + F.hw + 2, gy];
      let place: Place;
      if (f < 14)
        place = flipUp(
          F,
          tl(f, [
            [0, TILT],
            [2, TILT - 4, 'inOut'],
            [8, 90, 'inOut'],
            [14, 180, 'in'],
          ]),
        );
      else {
        const x =
          gx +
          tl(f, [
            [14, F.hw],
            [20, F.hw + 2],
          ]);
        const deg = S
          ? tl(f, [
              [14, 0],
              [19, -8, 'inOut'],
              [23, 34, 'out'],
              [27, 36, 'inOut'],
              [36, -3],
              [42, 0],
            ])
          : tl(f, [
              [14, 0],
              [19, -24, 'out'],
              [23, 0, 'in'],
              [42, 0],
            ]);
        const gap = S
          ? tl(f, [
              [19, 0, 'out'],
              [23, 2.6],
              [27, 2.2, 'in'],
              [31, 0],
            ])
          : 0;
        place = half(shift(rock(F, deg, { gap }), x, gy));
      }
      return {
        block: getup(place, f, moveEnd, target, 1.6),
        light: flare(f - 22, light('fierce', f < 30 ? 3 : 1)),
      };
    }),

    /** Knocked back on its heels, the top cube snapping back furthest, its light broken into a cross. */
    hitstun: bake(20, false, (f) => {
      const deg = tl(f, [
        [0, -15, 'out'],
        [4, -24, 'inOut'],
        [20, -7],
      ]);
      const jolt = tl(f, [
        [0, 1, 'out'],
        [5, 0.7, 'inOut'],
        [16, 0],
      ]);
      return {
        block: turnIn(F, deg, {
          gap: 3.4 * jolt,
          head: { rot: -13 * jolt, x: -1.6 * jolt },
          foot: { rot: 5 * jolt },
        }),
        light: light('hurt', f < 6 ? 4 : 2, { size: 1.1, rays: f < 4 ? 1.1 - f * 0.2 : undefined }),
        fx: { chips: chips(F.hw * 0.4, top * 0.72, f, 0.9) },
        trail: false,
      };
    }),
    tumble: bake(30, true, (f) => ({
      block: air(F, -12 * f, {
        gap: 2.2 + 0.6 * wave(f, 15),
        ...sway(6 * wave(f, 30), 0.6 * wave(f, 30, 6)),
      }),
      light: HURT,
      fx: { back: { sym: 'wake', x: 0, y: -F.hh, rot: -f * 12 } },
      trail: false,
    })),
    down: bake(40, true, down),
    getupStand: bake(GETUP_STAND.faf - 1, false, (f) => {
      const glow = light(f < 5 ? 'shut' : f < 16 ? 'fierce' : 'calm', f < 3 ? 1 : f < 16 ? 2 : 1);
      if (S) {
        const deg = tl(f, [
          [0, 90],
          [5, 90, 'in'],
          [16, 180, 'out'],
          [GETUP_STAND.faf - 1, 180],
        ]);
        return {
          block: turnIn(F, deg, { gap: clank(f - 16) }),
          light: glow,
          fx: {
            ...landing(0, F.hw, f - 16, 0.9),
            ...(f < 12 ? { dustB: puff(-LIE.hw, 0, f - 5, -1, 0.7) } : {}),
          },
        };
      }
      const lift = tl(f, [
        [0, 0],
        [6, 0, 'out'],
        [11, 4.6, 'in'],
        [16, 0],
      ]);
      return {
        block:
          f < 16
            ? ground(F, -9 * Math.sin((Math.PI * Math.max(0, f - 5)) / 11), { lift })
            : settle(F, f - 16),
        light: glow,
        fx: landing(0, F.hw, f - 16, 0.9),
      };
    }),
    techInPlace: bake(TECH_IN_PLACE.faf - 1, false, (f) => {
      const deg = S
        ? tl(f, [
            [0, 90, 'out'],
            [10, 180],
          ])
        : tl(f, [
            [0, -20, 'out'],
            [10, 0],
          ]);
      const lift = tl(f, [
        [0, 0, 'out'],
        [5, 3.6, 'in'],
        [10, 0],
      ]);
      return {
        block: f < 10 || S ? turnIn(F, deg, { lift, gap: S ? clank(f - 10) : 0 }) : settle(F, f - 10),
        light: light('fierce', f < 12 ? 3 : 2),
        fx: landing(0, F.hw, f - 10, 0.9),
      };
    }),
    techRoll: bake(TECH_ROLL.faf - 1, false, (f) => rollOut(f, TECH_ROLL.move)),
    getupRoll: bake(GETUP_ROLL.faf - 1, false, (f) => rollOut(f, GETUP_ROLL.move)),
    /** Tech and getup rolls away from the facing (the renderer's back roll for those actions). */
    techRollBack: bake(TECH_ROLL.faf - 1, false, (f) => rollOut(f, TECH_ROLL.move, -1)),
    getupRollBack: bake(GETUP_ROLL.faf - 1, false, (f) => rollOut(f, GETUP_ROLL.move, -1)),
    respawn: bake(60, true, (f) => ({
      block: rest(F, { gap: 0.5 + 2 * breath(f, 60) }),
      light: light('calm', 2, { halo: 6 + wave(f, 60) }),
    })),
    /** Pinning them: leaning its weight on, the top cube slid out over the edge like a jaw. */
    grabHold: bake(30, true, (f) => ({
      block: rock(
        F,
        (S ? 22 : -10) + 1.2 * wave(f, 30),
        S ? { head: { x: 1.8 + 0.3 * wave(f, 30, 4) } } : { gap: 0.6 },
      ),
      light: light('fierce', 2, { look: [0.5, 0.3] }),
    })),
    grabbed: bake(20, true, (f) => ({
      block: turnIn(F, -10 + 1.8 * wave(f, 10), {
        lift: 1,
        gap: 1 + 0.4 * wave(f, 10),
        ...sway(3 * wave(f, 10, 3)),
      }),
      light: light('wide', 2, { look: [0.3 * wave(f, 10), 0] }),
      trail: false,
    })),
    /** Rocks back off the grip and settles while the release pushes the two apart. */
    grabRelease: bake(GRAB.releaseLag, false, (f) => {
      const deg = tl(f, [
        [0, -14, 'out'],
        [5, -17, 'inOut'],
        [13, 3],
        [18, -1],
        [22, 0],
      ]);
      return {
        block: rock(F, deg, { gap: S ? clank(f - 13, 0.8) : 0 }),
        light: light(f < 10 ? 'shut' : 'calm', 2),
        fx: { dustB: puff(-F.hw, 0, f - 1, -1, 0.9), ...(f >= 13 ? landing(0, F.hw, f - 13, 0.7, 10) : {}) },
      };
    }),
    taunt: bake(60, false, (f) => taunt(f)),
  };

  /** A roll is half a turn of tumbling in place while the engine slides the block 27 units over `move`. */
  function roll(f: number, dir: 1 | -1, move: readonly [number, number]): Frame {
    const u = travelled(move, f);
    return {
      block: turnIn(F, dir * 180 * u, { gap: S ? clank(f - 21, 0.9) : 0 }),
      light: light(f < 21 ? 'shut' : 'calm', f < 21 ? 2 : 1),
      fx: {
        ...landing(0, F.hw, f - 21, 0.9),
        ...(f < 8 ? { dustB: puff(-dir * F.hw, 0, f, -dir as 1 | -1, 0.9) } : {}),
      },
    };
  }

  /**
   * Rolling out of a tech or a knockdown: the block turns over in place while the engine slides it over `move`,
   * and clanks shut as it lands on the frame the slide ends. `dir` 1 rolls along the facing, -1 away from it. Both
   * start from the knocked-down pose (a Standing block on its side), so a backward roll turns the other way from
   * there rather than replaying the dodge back roll, which starts upright.
   */
  function rollOut(f: number, move: readonly [number, number], dir: 1 | -1 = 1): Frame {
    const u = travelled(move, f);
    const turn = S ? 90 + dir * 270 * u : dir * 180 * u;
    const end = move[1];
    return {
      block: turnIn(F, turn, { gap: S ? clank(f - end - 1, 0.9) : 0 }),
      light: light(f < end ? 'shut' : 'calm', f < end ? 2 : 1),
      fx: landing(0, F.hw, f - end, 0.9),
    };
  }

  function landingAt(
    place: Place,
    f: number,
    moveEnd: number,
    target: [number, number],
    k: number,
  ): Frame['fx'] {
    const [x] = centre(getup(place, f, moveEnd, target, 1.6));
    return landing(x, F.hw, k, 0.9);
  }

  /**
   * Taunt: the block splits into its two cubes, as on the game's split switch. One hops off, the two look each other
   * over, pleased with themselves, and it hops back on.
   */
  function taunt(f: number): Frame {
    /** How far the cubes shake apart in a frame before they split. */
    const SHAKE = 0.16;
    if (f < 9 || f >= 50) {
      const shake = f < 9 ? 2 * Math.sin(f * 2.4) * (f / 9) : 0;
      const p = f < 9 ? rock(F, shake, { gap: f * SHAKE }) : settle(F, f - 50, {}, 1.2);
      // The rejoin's flash on the block's middle: once it would reach the floor it only grows wider.
      const s = 0.5 + (f - 50) * 0.22;
      return {
        block: p,
        light: f < 9 ? light('fierce', f < 4 ? 2 : 3) : flare(f - 50, light('glad', 3), 1.1),
        trail: false,
        fx:
          f >= 50
            ? {
                back:
                  f < 54
                    ? { sym: 'burst', x: 0, y: top / 2, sx: s * 1.6, sy: Math.min(s * 1.6, F.hh / BURST) }
                    : undefined,
                ...landing(0, F.hw, f - 50, 0.9),
              }
            : {},
      };
    }
    // The gap they have shaken open by the split closes while the first is in the air.
    const gap = tl(f, [
      [8, 8 * SHAKE],
      [20, 0],
    ]);
    const home: [number, number] = S ? [0, -18 - gap] : [6 + gap / 2, -6];
    const base: [number, number] = S ? [0, -6] : [-6 - gap / 2, -6];
    const spot: [number, number] = S ? [-15.5, -6] : [20, -6];
    const turn0 = S ? 0 : 90;
    const turned = S ? -90 : 90;
    const out = (u: number): [number, number] => [
      home[0] + (spot[0] - home[0]) * u,
      home[1] + (spot[1] - home[1]) * u - 9 * Math.sin(Math.PI * u),
    ];
    const hopping = f < 24 || f >= 34;
    const u =
      f < 24
        ? tl(f, [
            [9, 0, 'linear'],
            [24, 1],
          ])
        : tl(f, [
            [34, 1, 'linear'],
            [50, 0],
          ]);
    // Between the hops it rocks on its corners, chuckling.
    const chuckle = hopping
      ? 0
      : 7 * Math.abs(Math.sin(((f - 24) * Math.PI) / 5)) * ((f - 24) % 10 < 5 ? 1 : -1);
    const r = (Math.abs(chuckle) * Math.PI) / 180;
    const [ax, ay] = hopping ? out(u) : [spot[0], spot[1] + 6 - 6 * (Math.sin(r) + Math.cos(r))];
    const nod = f >= 24 && f < 36 ? 5 * Math.abs(Math.sin(((f - 24) * Math.PI) / 6)) : 0;
    const nr = (nod * Math.PI) / 180;
    // They look at each other.
    const across = S ? -0.55 : 0.55;
    const other = (l: Light, s: number): Light => ({ ...l, look: [s * across, hopping ? -0.2 : 0] });
    const mood = light(hopping ? 'calm' : 'glad', hopping ? 2 : 3);
    const cube = (x: number, y: number, rot: number, l: Light): Cube => ({ x, y, rot, light: l });
    return {
      block: rest(F),
      cubes: [
        cube(ax, ay, turn0 + turned * u + chuckle, other(mood, -1)),
        cube(
          base[0],
          base[1] + 6 - 6 * (Math.sin(nr) + Math.cos(nr)),
          turn0 + (S ? -nod : nod),
          other(mood, 1),
        ),
      ],
      fx:
        f >= 24 && f < 36
          ? landing(spot[0], HALF_W, f - 24, 0.8)
          : f < 20
            ? landing(base[0], HALF_W, f - 9, 0.6)
            : {},
    };
  }

  return clips;
}
