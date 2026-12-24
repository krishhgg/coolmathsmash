import type { LinearGradient, PathShape } from '../../../render/rig/types';
import { TAU, add, fill, jit, mix, pt, rad, stroke, type Pt } from './draw';

/**
 * Fluffy's fur, in three depths: the under-fur, which is also his silhouette, a coat over it, and a lit patch over
 * that. Each depth is a ring of overlapping tufts that grow from the crown of his head down both sides, so every edge
 * between two tones is an edge of tufts. The coat is a drawing of its own, because when he rolls the under-fur turns
 * and the light stays where it is.
 */

/** Where his fur parts: the top of his head, a little back. */
const CROWN = rad(-98);
/** The key light and the cool rim, as angles round the ball (docs/art-style.md). */
const KEY = rad(-128);
const RIM = rad(32);

/** `a` wrapped to -PI..PI. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A bump of height 1 at angle `c`, `w` radians wide. */
const near = (a: number, c: number, w: number) => Math.exp(-((wrap(a - c) / w) ** 2));

interface Ring {
  count: number;
  /** Where the tufts' roots sit, by angle (radians, y down). */
  root: (a: number) => number;
  /** How far the tips stand out from the roots, by angle. */
  length: (a: number) => number;
  /** How far the tips are swept along the coat, in tuft widths. */
  sweep: number;
  /** The tips lean this way as well, in fractions of their length. */
  wind?: Pt;
  at?: Pt;
  seed?: number;
  /** Turns the ring, in tuft widths. */
  phase?: number;
  /** 0 soft and round, 1 straight and pointed. */
  sharp?: number;
  /** Every tuft sweeps the same way round, for rolling, instead of down from the crown. */
  swirl?: boolean;
}

/** One tuft: a full curve out to its tip (`from`, `c0`, `c1`, `tip`) and a hollow one back (`c2`, `to`). */
interface Tuft {
  from: Pt;
  c0: Pt;
  c1: Pt;
  tip: Pt;
  c2: Pt;
  to: Pt;
  /** Its angle round the ring. */
  a: number;
  /** 1 swept clockwise, -1 the other way. */
  flow: number;
}

function ring(o: Ring): Tuft[] {
  const [cx, cy] = o.at ?? [0, 0];
  const { sharp = 0, seed = 0, phase = 0, wind = [0, 0] } = o;
  const step = TAU / o.count;
  const polar = (r: number, a: number): Pt => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const valley = (i: number) => CROWN + (i + phase + 0.22 * jit(i * 3 + seed)) * step;
  return Array.from({ length: o.count }, (_, i) => {
    const a0 = valley(i);
    const a1 = i === o.count - 1 ? valley(0) + TAU : valley(i + 1);
    const am = (a0 + a1) / 2;
    const off = wrap(am - CROWN);
    const flow = o.swirl
      ? 1
      : Math.max(-1, Math.min(1, off / 0.3)) * Math.min(1, (Math.PI - Math.abs(off)) / 0.4);
    const len = o.length(am) * (1 + 0.3 * jit(i * 7 + seed + 3));
    const [r0, r1] = [o.root(a0), o.root(a1)];
    const [from, to] = [polar(r0, a0), polar(r1, a1)];
    const lean = flow * o.sweep * (a1 - a0);
    const blow: Pt = [wind[0] * len, wind[1] * len];
    const tip = add(polar(o.root(am) + len, am + lean), blow);
    const out = (f: number, k: number, a: number, r: number) =>
      add(polar(r + len * k, a + (am + lean * 0.7 - a) * f), blow, 0.35);
    // A tuft swept clockwise is full on its first side and hollow on its second; swept the other way, the reverse.
    const lead = 0.5 + 0.5 * flow;
    const soft = 1 - sharp;
    return {
      from,
      c0: out(0.12 + 0.3 * sharp, 0.35 + 0.35 * soft * lead, a0, r0),
      c1: mix(tip, out(0.55, 0.95, a0, r0), 0.35 + 0.45 * soft * lead),
      tip,
      c2: out(0.12 + 0.3 * sharp, 0.35 + 0.35 * soft * (1 - lead), a1, r1),
      to,
      a: am,
      flow,
    };
  });
}

/** One closed outline round every tuft of a ring. */
const outline = (tufts: readonly Tuft[]) =>
  `M${pt(tufts[0]!.from)}${tufts.map((t) => `C${pt(t.c0)} ${pt(t.c1)} ${pt(t.tip)}Q${pt(t.c2)} ${pt(t.to)}`).join('')}Z`;

/**
 * A sliver of light along the full side of each tuft at an angle `pick` accepts, from part way up it to its tip,
 * `width` across at the middle.
 */
function slivers(tufts: readonly Tuft[], pick: (a: number) => number, width: number, inset = 0.1): string {
  let d = '';
  for (const t of tufts) {
    const w = width * pick(t.a);
    if (w < 0.04) continue;
    const clockwise = t.flow >= 0;
    // The full side's curve, root to tip. The hollow side's one control point stands in for both on tufts swept back.
    const [p0, p1, p2, p3] = clockwise
      ? [t.from, t.c0, t.c1, t.tip]
      : [t.to, t.c2, mix(t.c2, t.tip, 0.4), t.tip];
    const at = (u: number): Pt => {
      const v = 1 - u;
      const k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
      return [0, 1].map(
        (j) => k[0]! * p0[j]! + k[1]! * p1[j]! + k[2]! * p2[j]! + k[3]! * p3[j]!,
      ) as unknown as Pt;
    };
    const middle = mix(t.from, t.to, 0.5);
    const inward = (p: Pt, by: number): Pt => {
      const [dx, dy] = [middle[0] - p[0], middle[1] - p[1]];
      const l = Math.hypot(dx, dy) || 1;
      return [p[0] + (dx / l) * by, p[1] + (dy / l) * by];
    };
    const [a, b, c] = [inward(at(0.22), inset), inward(at(0.6), inset), inward(at(0.94), inset)];
    d += `M${pt(a)}Q${pt(b)} ${pt(c)}Q${pt(inward(b, w))} ${pt(a)}Z`;
  }
  return d;
}

/** A small tuft lying on the coat at `at`, `size` long, its tip towards `deg`. */
export function lick([x, y]: Pt, size: number, deg: number, fat = 0.34): string {
  const [c, s] = [Math.cos(rad(deg)) * size, Math.sin(rad(deg)) * size];
  const p = (u: number, v: number): Pt => [x + c * u - s * v, y + s * u + c * v];
  return `M${pt(p(0, -fat))}C${pt(p(0.35, -fat * 1.5))} ${pt(p(0.8, -fat * 0.9))} ${pt(p(1, 0))}C${pt(p(0.7, -fat * 0.35))} ${pt(p(0.4, -fat * 0.2))} ${pt(p(0, -fat))}Z`;
}

/** A gradient across the ball from the key light's side to the far side. */
const across = (stops: [number, string][], from: Pt = [-3.3, -4.2], to: Pt = [3.3, 4.2]): LinearGradient => ({
  type: 'linear',
  x0: from[0],
  y0: from[1],
  x1: to[0],
  y1: to[1],
  stops: stops.map(([offset, color]) => ({ offset, color })),
});

export interface FurStyle {
  /** Tuft length, 1 at rest. */
  length?: number;
  /** Tips lean this way, in fractions of their length: back while running, up while falling. */
  wind?: Pt;
  /** The side that meets the air, in degrees: fur lies flat there and grows long on the far side. */
  lee?: number;
  sharp?: number;
  /** Which drawing of a flutter. */
  variant?: number;
  /** A plain ring of tufts, all swept one way, to roll on. */
  round?: boolean;
  sweep?: number;
}

/** The ball's own radius under the fur: a little wide at the hips, and flat where he sits. */
const seat = (a: number) => {
  const down = Math.max(0, Math.sin(a));
  return 4.35 + 0.42 * down * Math.abs(Math.cos(a)) * 2 - 0.12 * down ** 6;
};

function lengths(style: FurStyle): (a: number) => number {
  const { length = 1, lee } = style;
  if (style.round) return () => 0.62 * length;
  return (a) => {
    const [up, down] = [Math.max(0, -Math.sin(a)), Math.max(0, Math.sin(a))];
    const base = 0.8 + 0.2 * up - 0.5 * down ** 3;
    const air =
      lee === undefined ? 1 : 1 - 0.55 * near(a, rad(lee), 0.9) + 0.75 * near(a, rad(lee + 180), 0.8);
    return base * length * air;
  };
}

/** The silhouette's tufts. The seat is their root, so he keeps his size whatever the fur does. */
const under = (s: FurStyle): Tuft[] =>
  ring({
    count: s.round ? 18 : 21,
    root: s.round ? () => 4.42 : seat,
    length: lengths(s),
    sweep: s.sweep ?? 0.75,
    wind: s.wind,
    seed: 2 + (s.variant ?? 0) * 4,
    phase: (s.variant ?? 0) * 0.12,
    sharp: s.sharp,
    swirl: s.round,
  });

/** The under-fur and its outline, which is heavier on the shaded side. */
export function fur(style: FurStyle = {}): PathShape[] {
  const tufts = under(style);
  const d = outline(tufts);
  const shades = style.round
    ? 'furDark'
    : across([
        [0, 'fur'],
        [0.5, 'furDark'],
        [1, 'furDeep'],
      ]);
  return [stroke(d, 'line', 0.62), fill(d, shades)];
}

/** The lit coat over the under-fur: the coat, the lit patch, licks of fur and the rim. */
export function coat(style: FurStyle = {}): PathShape[] {
  const { length = 1, wind = [0, 0], sharp = 0, round = false, sweep = 0.75, variant = 0 } = style;
  const soft: Pt = [wind[0] * 0.7, wind[1] * 0.7];
  const grow = Math.min(1.35, 0.5 + 0.5 * length);
  const mid = ring({
    count: 17,
    root: (a) => 3.62 + 0.42 * near(a, KEY, 1.2),
    length: () => 0.88 * grow,
    sweep,
    seed: 5 + variant,
    at: [-0.42, -0.48],
    phase: 0.5,
    wind: soft,
    sharp: sharp * 0.6,
  });
  const lit = ring({
    count: 13,
    root: (a) => 2.35 + 0.35 * near(a, KEY, 1),
    length: () => 0.85 * grow,
    sweep,
    seed: 9 + variant,
    at: [-1.3, -1.5],
    phase: 0.2,
    wind: soft,
    sharp: sharp * 0.6,
  });
  const fringe = under(style);
  return [
    // A cool rim on the tufts of the lower right edge.
    ...(round
      ? []
      : [
          fill(
            slivers(fringe, (a) => near(a, RIM, 0.5), 0.72, 0.12),
            'rim',
          ),
        ]),
    fill(
      outline(mid),
      across([
        [0, 'furLight'],
        [0.5, 'fur'],
        [1, 'furDark'],
      ]),
    ),
    fill(
      slivers(mid, (a) => near(a, rad(35), 0.9), 0.3, 0.05),
      'fur',
    ),
    fill(
      outline(lit),
      across(
        [
          [0, 'furHi'],
          [0.42, 'furLight'],
          [1, 'fur'],
        ],
        [-3.4, -4],
        [0.9, 0.9],
      ),
    ),
    fill(
      lick([-3.6, 0.6], 1.25, 96) +
        lick([-3.05, 1.35], 0.95, 84) +
        lick([-2.2, 2.75], 1, 70) +
        lick([2.65, 2.35], 0.95, 118),
      'furLight',
    ),
    fill(lick([-0.9, 3.45], 0.85, 84) + lick([0.9, 3.75], 0.75, 96) + lick([3.5, 0.9], 0.95, 100), 'furDeep'),
    fill(
      slivers(lit, (a) => near(a, KEY, 0.75), 0.42, 0.12),
      'furGlint',
    ),
  ];
}

/** Licks of fur all round the ball that turn with it, so a roll shows under the still light. */
export const whirl: PathShape[] = (() => {
  const round = (count: number, r: number, size: number, turn: number) =>
    Array.from({ length: count }, (_, i) => {
      const a = turn + (i / count) * 360 + 9 * jit(i * 3);
      return lick([r * Math.cos(rad(a)), r * Math.sin(rad(a))], size, a + 78, 0.42);
    }).join('');
  return [fill(round(7, 3.55, 1.7, 0), 'furDeep'), fill(round(7, 3.0, 1.5, 26), 'furHi')];
})();

/** The pale tufts under his eyes, round his mouth. They sit on the face's bone and turn with it. */
export const bib: PathShape[] = [
  fill(
    outline(
      ring({
        count: 11,
        root: (a) => 1.75 + 0.35 * Math.abs(Math.cos(a)),
        length: () => 0.62,
        sweep: 0.75,
        seed: 14,
        at: [0.05, 2.6],
        phase: 0.1,
      }),
    ),
    across(
      [
        [0, 'furHi'],
        [0.55, 'furLight'],
        [1, 'fur'],
      ],
      [-1.5, 0.65],
      [1.7, 4.85],
    ),
  ),
];

/** A long lock of hair standing on its root at the origin, its tip at `tip` and bent by `bend`. */
export function lock(tip: Pt, bend: number, width: number): PathShape[] {
  const l = Math.hypot(tip[0], tip[1]);
  const [ux, uy] = [tip[0] / l, tip[1] / l];
  const p = (along: number, side: number): Pt => [ux * along * l - uy * side, uy * along * l + ux * side];
  const w = width / 2;
  const d = `M${pt(p(-0.12, -w))}C${pt(p(0.3, -w * 1.5 + bend * 0.5))} ${pt(p(0.72, -w * 1.1 + bend))} ${pt(tip)}C${pt(p(0.66, w * 0.35 + bend * 0.8))} ${pt(p(0.32, w * 0.9 + bend * 0.2))} ${pt(p(-0.12, w))}Z`;
  const shine = `M${pt(p(0.18, -w * 0.72))}C${pt(p(0.42, -w * 1.05 + bend * 0.55))} ${pt(p(0.72, -w * 0.75 + bend * 0.95))} ${pt(p(0.9, bend * 0.32))}C${pt(p(0.68, -w * 0.25 + bend * 0.85))} ${pt(p(0.42, -w * 0.35 + bend * 0.45))} ${pt(p(0.18, -w * 0.72))}Z`;
  return [
    stroke(d, 'line', 0.62),
    fill(
      d,
      across(
        [
          [0, 'furLight'],
          [0.55, 'fur'],
          [1, 'furDark'],
        ],
        p(0.95, -w),
        p(0, w),
      ),
    ),
    fill(shine, 'furHi'),
  ];
}
