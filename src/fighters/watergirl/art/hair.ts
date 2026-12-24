import type { Pose } from '../../../render/rig/author';
import type { AnimClip, BonePose, Key, PathShape } from '../../../render/rig/types';

/**
 * Watergirl's ponytail: a stream of water poured back from her hair tie, drawn as ribbons along a curved spine with
 * a wave running down it. It hangs from its own bone behind the rest of her, so it can trail her moves (withHair).
 */

type Knot = readonly [x: number, y: number, width: number];
type Sample = { x: number; y: number; nx: number; ny: number; w: number; u: number };

/** Drawings in one wave down the ponytail. */
export const WAVES = 8;
const SAMPLES = 48;

const r = (v: number) => String(Math.round(v * 100) / 100);
/** A cubic B-spline between knots `b` and `c`. Its bends are even all the way, so a wide ribbon doesn't pinch. */
const mixed = (a: number, b: number, c: number, d: number, t: number) =>
  (a + 4 * b + c + 3 * t * (c - a) + 3 * t * t * (a - 2 * b + c) + t * t * t * (3 * b - a - 3 * c + d)) / 6;

/**
 * Points along a smooth curve from the first of `knots` to the last, drawn towards the ones between. A wave that grows
 * towards the tip pushes each one sideways.
 */
function spine(knots: readonly Knot[], phase: number, sway: number): Sample[] {
  const last = knots.length - 1;
  // A made-up knot past each end makes the curve start and stop on the real ones.
  const at = (i: number, k: 0 | 1 | 2): number =>
    i < 0
      ? 2 * knots[0]![k] - knots[1]![k]
      : i > last
        ? 2 * knots[last]![k] - knots[last - 1]![k]
        : knots[i]![k];
  const curve = (u: number): Knot => {
    const s = u * last;
    const i = Math.min(Math.floor(s), last - 1);
    const on = (k: 0 | 1 | 2) => mixed(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), s - i);
    return [on(0), on(1), Math.max(0, on(2))];
  };
  return Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const u = i / SAMPLES;
    const [x, y, w] = curve(u);
    const [x0, y0] = curve(Math.max(0, u - 0.02));
    const [x1, y1] = curve(Math.min(1, u + 0.02));
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [nx, ny] = [(y1 - y0) / len, -(x1 - x0) / len];
    const push = sway * u ** 1.4 * Math.sin(2 * Math.PI * (phase - 0.8 * u));
    return { x: x + nx * push, y: y + ny * push, nx, ny, w, u };
  });
}

/** A band of the ribbon between two sides (-1 to 1 across its width), from `from` to `to` along it, tapered at both ends. */
function band(line: Sample[], lo: number, hi: number, from = 0, to = 1): string {
  const part = line.filter((s) => s.u >= from && s.u <= to);
  const edge = (s: Sample, side: number) => {
    const ends = from > 0 || to < 1 ? Math.sin((Math.PI * (s.u - from)) / (to - from)) : 1;
    const mid = (lo + hi) / 2;
    const off = (mid + (side - mid) * ends) * s.w;
    return `${r(s.x + s.nx * off)} ${r(s.y + s.ny * off)}`;
  };
  return `M${[...part.map((s) => edge(s, hi)), ...part.reverse().map((s) => edge(s, lo))].join('L')}Z`;
}

const drop = (x: number, y: number, size: number): PathShape => ({
  d: `M${r(x)} ${r(y - 1.5 * size)}L${r(x + 0.62 * size)} ${r(y - 0.35 * size)}L${r(x + 0.8 * size)} ${r(y + 0.2 * size)}L${r(x + 0.55 * size)} ${r(y + 0.68 * size)}L${r(x)} ${r(y + 0.86 * size)}L${r(x - 0.55 * size)} ${r(y + 0.68 * size)}L${r(x - 0.8 * size)} ${r(y + 0.2 * size)}L${r(x - 0.62 * size)} ${r(y - 0.35 * size)}Z`,
  fill: 'hairHi',
  stroke: { color: 'line', width: 0.17 },
});

/** The long lock and the short one behind it, in head space. Both start where the hair tie or her head hides their cut ends. */
interface Tail {
  long: readonly Knot[];
  short: readonly Knot[];
  sway: number;
  /** Which way drops fly off the tip. */
  drip: readonly [number, number];
}

const TAILS: Record<string, Tail> = {
  hairFront: {
    long: [
      [-1.15, -5.2, 0.3],
      [-1.35, -6.3, 0.62],
      [-2.7, -6.45, 0.95],
      [-3.65, -5, 1.1],
      [-3.8, -3.2, 0.9],
      [-3.75, -1.6, 0.6],
      [-4.35, -0.35, 0],
    ],
    short: [
      [-1.15, -5.15, 0.3],
      [-1.9, -5.2, 0.7],
      [-2.7, -4.3, 0.8],
      [-3.1, -3.1, 0.6],
      [-3.4, -1.7, 0],
    ],
    sway: 0.4,
    drip: [0.1, 1],
  },
  hairSide: {
    long: [
      [-1.4, -5.15, 0.3],
      [-2.4, -6.1, 0.72],
      [-4, -5.9, 1.1],
      [-5.2, -4.7, 1.15],
      [-6, -3.3, 0.9],
      [-6.9, -2.2, 0.5],
      [-8.1, -1.9, 0],
    ],
    short: [
      [-1.2, -4.7, 0.4],
      [-3, -5, 0.85],
      [-4.2, -4.1, 0.95],
      [-4.8, -2.8, 0.65],
      [-5.9, -1.7, 0],
    ],
    sway: 0.45,
    drip: [-0.6, 0.8],
  },
  /** Blown up and back as she falls. */
  hairFloat: {
    long: [
      [-0.6, -5, 0.5],
      [-1.5, -6.2, 0.9],
      [-2.8, -7, 1.15],
      [-4.2, -7.1, 1.05],
      [-5.4, -7.5, 0.75],
      [-6.4, -8.6, 0],
    ],
    short: [
      [-0.8, -5, 0.5],
      [-2.1, -5.6, 0.9],
      [-3.5, -5.7, 0.9],
      [-4.8, -5.6, 0.6],
      [-6, -6.3, 0],
    ],
    sway: 0.42,
    drip: [-0.8, -0.5],
  },
  /** Straighter, to lie along the floor once LIFT turns it past the top of her head. */
  hairDown: {
    long: [
      [-1.75, -5.6, 0.2],
      [-2.04, -4.18, 0.85],
      [-2.91, -3.07, 1],
      [-3.63, -1.92, 0.85],
      [-3.85, -0.73, 0.5],
      [-4.68, 0.08, 0],
    ],
    short: [
      [-1.75, -5.6, 0.2],
      [-3.2, -4.7, 0.8],
      [-4.23, -3.94, 0.8],
      [-4.83, -2.86, 0.5],
      [-5.81, -2.29, 0],
    ],
    sway: 0.16,
    drip: [-0.62, 0.77],
  },
};

/** The ponytail's bone, in head space: the hair tie. */
export const TIE = { x: -1.2, y: -5.2 };

function tail({ long, short, sway, drip }: Tail, phase: number): PathShape[] {
  const front = spine(long, phase, sway);
  const back = spine(short, phase + 0.35, sway * 0.8);
  const end = front[front.length - 1]!;
  const out = 0.55 + phase;
  return [
    { d: band(back, -1, 1), fill: 'hairLo', stroke: { color: 'line', width: 0.24 } },
    drop(end.x + drip[0] * out, end.y + drip[1] * out, 0.34 * (1 - 0.35 * phase)),
    { d: band(front, -1, 1), fill: 'hair', stroke: { color: 'line', width: 0.24 } },
    { d: band(front, 0.35, 0.92, 0.12, 0.86), fill: 'hairLo' },
    { d: band(front, -0.66, -0.18, 0.14, 0.9), fill: 'hairHi' },
    { d: band(front, -0.7, -0.42, 0.24, 0.52), fill: 'foam' },
  ];
}

/** Each view's drawings round the head centre, one per step of the wave. */
export const tails: Record<string, PathShape[][]> = Object.fromEntries(
  Object.entries(TAILS).map(([name, shape]) => [
    name,
    Array.from({ length: WAVES }, (_, i) => tail(shape, i / WAVES)),
  ]),
);

/** The ponytail drawn with each view of the head. */
const VIEWS: Record<string, string> = {
  headFront: 'hairFront',
  headSide: 'hairSide',
  headUp: 'hairFront',
  headDown: 'hairDown',
};

/** Clips in which she falls, so the air blows it up. */
const FALLING = new Set(['fall', 'helpless']);

type Swaps = Record<string, string | null>;
function dressed(clip: string, swaps: Swaps): Swaps {
  if (swaps.head === undefined) return swaps;
  if (swaps.head === null) return { ...swaps, hair: null };
  const hair = VIEWS[swaps.head]!;
  return { ...swaps, hair: hair === 'hairFront' && FALLING.has(clip) ? 'hairFloat' : hair };
}

/** Lifts the ponytail level with the floor while she is on her back. */
const LYING = 135;

/**
 * How far the ponytail lifts (degrees, above 0 is up) at frames of the clips that throw it about; frames between
 * are tweened. It lags what she does: it drops as she leaves the ground, floats up at the top of a jump, bounces as
 * she lands and whips over when she is hit.
 */
const LIFT: Record<string, readonly (readonly [frame: number, lift: number])[]> = {
  run: [[0, 16]],
  dash: [
    [0, -8],
    [10, 16],
  ],
  runBrake: [
    [0, 26],
    [8, 14],
    [14, 0],
  ],
  jump: [
    [0, -12],
    [14, -6],
    [24, 10],
    [40, 24],
  ],
  doubleJump: [
    [0, -14],
    [20, -14],
    [30, 16],
  ],
  land: [
    [0, 26],
    [2, -8],
    [4, 0],
  ],
  hitstun: [
    [0, 30],
    [6, 38],
    [20, 8],
  ],
  // It trails her as she whips over into the kick.
  uair: [
    [2, 0],
    [3, 18],
    [8, 0],
  ],
  // She lies with it stretched out past her head, and it swings down as she gets up.
  down: [[0, LYING]],
  getupStand: [
    [0, LYING],
    [10, 82],
    [18, 0],
  ],
  getupAttack: [
    [0, LYING],
    [12, 82],
    [17, 0],
  ],
  taunt: [
    [0, 0],
    [8, -12],
    [16, 30],
    [44, 22],
    [60, 0],
  ],
};

function lift(clip: string, frame: number): number {
  const keys = LIFT[clip];
  if (!keys) return 0;
  const next = keys.findIndex(([f]) => f >= frame);
  if (next < 0) return keys[keys.length - 1]![1];
  if (next === 0) return keys[0]![1];
  const [f0, a] = keys[next - 1]!;
  const [f1, b] = keys[next]!;
  return a + ((b - a) * (frame - f0)) / (f1 - f0);
}

/** Gravity's share: how far the ponytail swings back against her lean, in degrees, at its most when she is level. */
const HANG = 32;

/** Which way a bone's own turn shows on screen: a mirrored bone (negative `sx`) turns what hangs from it the other way. */
const mirror = (bone?: BonePose) => ((bone?.sx ?? 1) < 0 ? -1 : 1);

function hangs({ body, neck, head }: Pose): number {
  const lean = (body?.rot ?? 0) + mirror(body) * ((neck?.rot ?? 0) + (head?.rot ?? 0));
  // The sine comes back to where it began on every full turn, so spins and their loops end as they started.
  return -HANG * Math.sin((lean * Math.PI) / 180) * mirror(body) * mirror(head);
}

/** In front of the water behind her (slot 1 and the clips' own 0.2 to 0.6), but always behind her head. */
const BACK = 1.5;
/** With her body hidden the water comes forward to 18.9, just behind her head (slot 20), and the ponytail with it. */
const SPINNING = 19.5;

/** `clips` with her ponytail drawn to match each view of her head and swinging against her moves. */
export function withHair(clips: Record<string, AnimClip>): Record<string, AnimClip> {
  const haired = (name: string, clip: AnimClip): AnimClip => {
    let z: Key['z'];
    let torso: string | null | undefined;
    const keys = clip.keys.map((k, i) => {
      if (k.z) z = k.z;
      if (k.swaps) torso = k.swaps.torso;
      const back = (torso === undefined ? clip.swaps?.torso : torso) === null ? SPINNING : BACK;
      return {
        ...k,
        ...(k.swaps && { swaps: dressed(name, k.swaps) }),
        ...((k.z || k.swaps || i === 0) && {
          z: { ...z, hair: Math.min(back, (z?.head ?? Infinity) - 0.1) },
        }),
        ...(k.pose && {
          pose: { ...k.pose, hair: { rot: Math.round(hangs(k.pose) + lift(name, k.frame)) } },
        }),
      };
    });
    return { ...clip, ...(clip.swaps && { swaps: dressed(name, clip.swaps) }), keys };
  };
  return Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, haired(name, clip)]));
}
