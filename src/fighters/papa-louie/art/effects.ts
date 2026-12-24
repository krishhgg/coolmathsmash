import type { Paint, PathShape } from '../../../render/rig/types';
import { ellipse, n } from './parts';

/**
 * The kitchen's effects, each with a shape and a color of its own so they can be told apart at match size: flour is
 * round, pale billows, cheese is golden curls and strings, pepper is sharp red chips, sauce is glossy blobs, and oven
 * fire is layered tongues that go from deep orange to near white. None of them has the dark ink line of the figures.
 * Everything is a few long curves in flat colors, and only a smear or a glow has a gradient, which costs a draw call.
 */

type P = readonly [number, number];

const DEG = Math.PI / 180;
/** The point `r` from the origin at `deg` (0 = +x, 90 = +y, down on screen). */
const polar = (r: number, deg: number): P => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];

/** Cubic curves through `pts`, for a path that already stands on the first of them. */
function through(pts: readonly P[]): string {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const a = pts[i - 1] ?? b;
    const e = pts[i + 2] ?? c;
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
}

/** A closed form with smooth sides through `pts`. */
export function blob(pts: readonly P[]): string {
  const m = pts.length;
  const at = (i: number) => pts[(i + m) % m]!;
  let d = `M${n(pts[0]![0])} ${n(pts[0]![1])}`;
  for (let i = 0; i < m; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return `${d}Z`;
}

const polygon = (pts: readonly P[]) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
/** One shape of `fill` for each path. */
export const flat = (fill: Paint, ds: string[]): PathShape[] => ds.map((d) => ({ d, fill }));

// --- Smears ---------------------------------------------------------------------------------------------

/**
 * A crescent about the origin from `a0` to `a1` degrees. Its outer edge is `r` out and it is `wide(t)` thick, `t` going
 * from 0 at `a0` to 1 at `a1`, so a width of 0 at an end makes a point there.
 */
function crescent(r: number, a0: number, a1: number, wide: (t: number) => number, squash = 1): string {
  const steps = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 24));
  const edge = (inner: boolean) =>
    Array.from({ length: steps + 1 }, (_, i): P => {
      const t = i / steps;
      const [x, y] = polar(r - (inner ? wide(t) : 0), a0 + (a1 - a0) * t);
      return [x, y * squash];
    });
  const [out, back] = [edge(false), edge(true).reverse()];
  return `M${n(out[0]![0])} ${n(out[0]![1])}${through(out)}L${n(back[0]![0])} ${n(back[0]![1])}${through(back)}Z`;
}

/** A width that is 0 at both ends and `w` in between, widest late in the swing. */
const sliver =
  (w: number, late = 0.7) =>
  (t: number) =>
    w * Math.sin(Math.PI * t ** (1 / (2 * (1 - late)))) ** 0.9;

/** `color` from clear at the tail of a smear, on +x, to `alpha` where it meets the blade, on +y. */
const trailing = (color: string, alpha: number): Paint => ({
  type: 'linear',
  x0: 8.6,
  y0: 1.2,
  x1: 1.2,
  y1: 8.2,
  stops: [
    { offset: 0, color, alpha: 0 },
    { offset: 0.45, color, alpha: alpha * 0.45 },
    { offset: 1, color, alpha },
  ],
});

/** Specks thrown off a swing: diamonds drawn out along the arc, `r` out at `deg`, `s` long. */
const specks = (at: readonly (readonly [number, number, number])[], fill: string): PathShape[] =>
  flat(
    fill,
    at.map(([r, deg, s]) => {
      const [x, y] = polar(r, deg);
      const [tx, ty] = polar(s, deg + 90);
      const [wx, wy] = polar(s * 0.36, deg);
      return polygon([
        [x + tx, y + ty],
        [x + wx, y + wy],
        [x - tx, y - ty],
        [x - wx, y - wy],
      ]);
    }),
  );

/** A smear's colors: its body, the light over it, its bright edge and the streaks inside it. */
interface Smear {
  body: string;
  light: string;
  edge: string;
  streak: string;
}
const FLOURY: Smear = { body: 'smear', light: 'swoosh', edge: 'flourHi', streak: 'smearLo' };
const OVEN_HOT: Smear = { body: 'flameLo', light: 'flameHi', edge: 'flameCore', streak: 'flame' };

/**
 * The peel's smear: it is as wide as the blade where it meets it, at 90 degrees, and tapers to a point a quarter turn
 * and a bit behind it. The blade is drawn over its wide end, so it always leads.
 */
const bladeSmear = (c: Smear): PathShape[] => [
  { d: crescent(9.15, -16, 91, (t) => 4.5 * t ** 1.7), fill: trailing(c.body, 0.85) },
  { d: crescent(9.15, 8, 91, (t) => 2 * t ** 1.3), fill: trailing(c.light, 0.95) },
  ...flat(c.streak, [crescent(6.15, 46, 91, sliver(0.2)), crescent(7.5, 24, 88, sliver(0.17))]),
  ...flat(c.edge, [crescent(9.3, -30, 91, sliver(0.34)), crescent(8.1, 38, 90, sliver(0.2))]),
  ...specks(
    [
      [9.75, 6, 0.3],
      [10.1, 27, 0.22],
      [8.75, -20, 0.24],
      [9.8, 48, 0.17],
    ],
    c.edge,
  ),
];

/** The smear a frame or two later: the wide part is gone and its streaks close up on the blade, thinning out. */
const fadingSmear = (c: Smear): PathShape[] => [
  ...flat(c.streak, [crescent(6.2, 66, 91, sliver(0.18)), crescent(7.5, 48, 89, sliver(0.22))]),
  ...flat(c.edge, [crescent(9.25, 18, 90, sliver(0.36)), crescent(8.3, 58, 91, sliver(0.2))]),
  ...specks(
    [
      [10, 0, 0.24],
      [10.5, 24, 0.18],
      [9, -26, 0.16],
      [10.3, 46, 0.13],
      [7.1, 38, 0.15],
    ],
    c.edge,
  ),
];

export const swoosh = bladeSmear(FLOURY);
export const swooshFade = fadingSmear(FLOURY);
/** The smashes' smears are oven-hot. */
export const swooshHot = bladeSmear(OVEN_HOT);
export const swooshHotFade = fadingSmear(OVEN_HOT);

/** A smear with nothing at its front to cover a wide end, such as an empty hand's: a point at both ends. */
const pointed = (c: Smear): PathShape[] => [
  { d: crescent(9.1, -8, 96, sliver(1.7, 0.6)), fill: trailing(c.light, 0.9) },
  ...flat(c.edge, [crescent(9.25, -14, 98, sliver(0.26, 0.6))]),
  ...flat(c.body, [crescent(7.9, 24, 88, sliver(0.18, 0.6))]),
];
export const swish = pointed(FLOURY);
export const swishHot = pointed(OVEN_HOT);

/** The peel itself left behind for a frame by a chop too fast to follow: its handle runs down +y from the origin. */
export const peelWake: PathShape[] = [
  {
    d: 'M0 0.5C-0.4 2.6 -2.3 4 -2.1 7C-2 8.6 -1 9 0 9C1 9 2 8.6 2.1 7C2.3 4 0.4 2.6 0 0.5Z',
    fill: {
      type: 'linear',
      x0: 0,
      y0: 0.5,
      x1: 0,
      y1: 9,
      stops: [
        { offset: 0, color: 'smear', alpha: 0.1 },
        { offset: 1, color: 'swoosh', alpha: 0.75 },
      ],
    },
  },
  ...flat('flourHi', [
    'M-1.5 4.6C-2 6 -1.8 7.8 -0.9 8.6C-1.4 7.4 -1.5 6 -1.5 4.6Z',
    'M0.5 3.4C0.9 5 0.9 6.8 0.5 8.4C0.4 6.8 0.4 5 0.5 3.4Z',
  ]),
];

/** How far out the flat rings below reach: the peel's end when he holds it out level. */
export const RING = 11.4;

/**
 * Half of a flat ring round him, `r` out: its near side from -x round to +x, or its far side the other way, brightest
 * and widest (`thick` of its radius) where the blade has got to.
 */
function ringArc(r: number, squash: number, near: boolean, thick = 0.17, c: Smear = FLOURY): PathShape[] {
  const [a0, a1] = near ? [172, 8] : [-10, -168];
  const [x0, x1] = near ? [-r, r] : [r, -r];
  const lead = near ? c.light : c.body;
  const fill: Paint = {
    type: 'linear',
    x0,
    y0: 0,
    x1,
    y1: 0,
    stops: [
      { offset: 0, color: c.body, alpha: 0 },
      { offset: 1, color: lead, alpha: near ? 0.92 : 0.55 },
    ],
  };
  const at = (k: number, w: number, from = 0) =>
    crescent(r * k, a0 + (a1 - a0) * from, a1, sliver(r * w, 0.72), squash);
  return [{ d: at(1, thick), fill }, ...flat(near ? c.edge : c.body, [at(1.02, 0.03), at(0.86, 0.018, 0.4)])];
}
/** The glide spin's ring round his waist, where the peel's blade goes by, and a level swing's in front of him. */
export const spinNear = ringArc(RING, 0.2, true, 0.3);
export const spinFar = ringArc(RING, 0.2, false);
/** What is left of the ring a frame or two later. */
const ringFade = (c: Smear, squash: number): PathShape[] => [
  ...flat(c.edge, [crescent(RING, 100, 8, sliver(0.55, 0.7), squash)]),
  ...flat(c.streak, [crescent(RING * 0.82, 78, 12, sliver(0.5, 0.7), squash)]),
];
export const spinFade = ringFade(FLOURY, 0.2);
/** A sweep along the floor, flatter and as wide as the blade that did it; the down smash's is oven-hot. */
export const sweep = ringArc(RING, 0.13, true, 0.44);
export const sweepFade = ringFade(FLOURY, 0.13);
export const sweepHot = ringArc(RING, 0.13, true, 0.44, OVEN_HOT);
export const sweepHotFade = ringFade(OVEN_HOT, 0.13);
/** The peel spinning overhead as a rotor: both sides of a flat ring in one drawing. */
export const rotorTrail: PathShape[] = [...ringArc(5.9, 0.42, false), ...ringArc(5.9, 0.42, true)];

// --- Flour ----------------------------------------------------------------------------------------------

/** Puffs as [x, y, radius]. */
type Puffs = readonly (readonly [number, number, number])[];

/** Colors of a puff: its edge, its shaded side, its body and its lit side. */
type Billow = readonly [edge: string, lo: string, base: string, hi: string];
const FLOUR: Billow = ['flourEdge', 'flourLo', 'flour', 'flourHi'];

/** Billows lit from the upper left, one cloud with a soft edge round the whole of it. */
export function billows(at: Puffs, [edge, lo, base, hi]: Billow = FLOUR, line = 0.14): PathShape[] {
  const ring = (k: number, by: number, grow = 0) =>
    at.map(([x, y, r]) => ellipse(x - r * by, y - r * by * 1.3, r * k + grow, (r * k + grow) * 0.92));
  return [
    ...flat(edge, ring(1, 0, line)),
    ...flat(lo, ring(1, 0)),
    ...flat(base, ring(0.9, 0.12)),
    // The light catches only the big billows, broad and soft, up and to the left.
    ...at
      .filter(([, , r]) => r > 0.55)
      .map(([x, y, r]) => ({ d: ellipse(x - r * 0.26, y - r * 0.36, r * 0.5, r * 0.4), fill: hi })),
  ];
}

const dots = (at: Puffs, fill: string) =>
  flat(
    fill,
    at.map(([x, y, r]) => ellipse(x, y, r, r)),
  );

/**
 * Flour slapped off the floor, from the origin out along +x: it bursts low and wide, rolls up into billows, and
 * thins out to wisps.
 */
export const flourDust: PathShape[][] = [
  [
    ...billows([
      [-1.1, -0.55, 0.55],
      [0.2, -0.8, 0.85],
      [1.7, -0.75, 0.75],
      [2.9, -0.45, 0.45],
    ]),
    ...dots(
      [
        [-1.9, -1.5, 0.13],
        [3.5, -1.5, 0.15],
        [2.3, -2.3, 0.11],
      ],
      'flourHi',
    ),
  ],
  [
    ...billows([
      [-2, -0.6, 0.6],
      [-0.6, -1.15, 0.85],
      [1, -1.25, 1.05],
      [2.6, -1, 0.85],
      [3.9, -0.55, 0.55],
    ]),
    ...dots(
      [
        [-2.6, -2, 0.12],
        [4.6, -2, 0.14],
        [2.9, -3, 0.12],
        [0.2, -2.9, 0.1],
      ],
      'flourHi',
    ),
  ],
  [
    ...billows(
      [
        [-2.9, -0.6, 0.36],
        [-2.3, -0.85, 0.5],
        [0.5, -1.95, 0.42],
        [1.1, -2.2, 0.54],
        [1.7, -1.95, 0.36],
        [4.1, -0.9, 0.5],
        [4.75, -0.65, 0.34],
      ],
      FLOUR,
      0.1,
    ),
    ...dots(
      [
        [-1.6, -2.4, 0.12],
        [3.2, -2.7, 0.13],
        [5.5, -1.7, 0.1],
        [0.2, -3.3, 0.09],
        [-0.9, -0.5, 0.1],
      ],
      'flourHi',
    ),
  ],
];

// --- Cheese ---------------------------------------------------------------------------------------------

/** A curl of grated cheese at (x, y): a bent sliver with a hook, `s` long and turned `deg`. */
function curl(x: number, y: number, s: number, deg: number): string {
  const c = Math.cos(deg * DEG);
  const k = Math.sin(deg * DEG);
  const at = (u: number, v: number) => `${n(x + (u * c - v * k) * s)} ${n(y + (u * k + v * c) * s)}`;
  return `M${at(-0.5, 0.12)}C${at(-0.32, -0.34)} ${at(0.22, -0.4)} ${at(0.5, 0.06)}C${at(0.2, -0.12)} ${at(-0.18, -0.08)} ${at(-0.5, 0.12)}Z`;
}

/** Curls of cheese over their own shadows, as [x, y, size, turn]. */
const shreds = (at: readonly (readonly [number, number, number, number])[]): PathShape[] => [
  ...flat(
    'cheeseEdge',
    at.map(([x, y, s, r]) => curl(x + 0.07, y + 0.1, s * 1.16, r)),
  ),
  ...at.map(([x, y, s, r], i) => ({ d: curl(x, y, s, r), fill: i % 3 === 2 ? 'cheeseLo' : 'cheese' })),
];

const CHEESY: Billow = ['cheeseEdge', 'cheeseLo', 'cheese', 'flourHi'];

/** The burst of Parmesan each shake throws out of the shaker's cap at the origin, spreading down +y. */
export const parmesanPuff: PathShape[] = [
  ...billows(
    [
      [0, 0.85, 0.75],
      [-0.95, 1.9, 0.85],
      [1, 1.8, 0.8],
      [0.1, 2.75, 1.05],
    ],
    CHEESY,
    0.12,
  ),
  ...shreds([
    [-1.9, 3.3, 0.85, 40],
    [1.95, 3.1, 0.8, -35],
    [0.5, 4.3, 0.9, 80],
    [-1.1, 4, 0.7, 15],
    [2.1, 0.9, 0.7, -60],
    [-2, 0.8, 0.65, 65],
  ]),
];

/** The Parmesan spray's length: from the cap past its late box, 19.6 units out (moves.ts SHAKER). */
const SPRAY = 22.5;
/** Half the spray's width `y` units from the cap. */
const sprayWidth = (y: number) =>
  0.5 + 3.1 * Math.sin(Math.min(1, y / 13) * (Math.PI / 2)) - Math.max(0, y - 17) * 0.14;

/** One drawing of the spray: a soft fan of dust, two ribbons of cheese winding down it, and curls flying in it. */
function sprayDrawing(step: number): PathShape[] {
  const phase = step / 3;
  const side = (s: 1 | -1) =>
    Array.from({ length: 8 }, (_, i): P => {
      const y = ((SPRAY - 0.8) * i) / 7;
      return [s * (sprayWidth(y) + (i && 0.35 * Math.sin(i * 2.1 + phase * 6.283 + s))), y];
    });
  const [right, left] = [side(1), side(-1).reverse()];
  const tip: P = [0.2, SPRAY];
  const fan = `M${n(right[0]![0])} 0${through([...right, tip, ...left])}Z`;
  const ribbon = (shift: number, w: number, reach: number) => {
    const edge = (o: number) =>
      Array.from({ length: 8 }, (_, i): P => {
        const t = i / 7;
        const y = 0.4 + t * reach;
        const x = sprayWidth(y) * 0.5 * Math.sin(t * 5.4 - phase * 6.283 + shift) * Math.min(1, t * 2.4);
        return [x + o * w * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), y];
      });
    const [a, b] = [edge(1), edge(-1).reverse()];
    return `M${n(a[0]![0])} ${n(a[0]![1])}${through(a)}L${n(b[0]![0])} ${n(b[0]![1])}${through(b)}Z`;
  };
  const flying = Array.from({ length: 15 }, (_, i): [number, number, number, number] => {
    const y = (((i * 0.618 + phase) % 1) * 0.9 + 0.07) * SPRAY;
    return [(((i * 7) % 11) / 5 - 1) * sprayWidth(y) * 0.95, y, 0.72 + (i % 4) * 0.12, i * 97 + step * 60];
  });
  return [
    {
      d: fan,
      fill: {
        type: 'linear',
        x0: 0,
        y0: 0,
        x1: 0,
        y1: SPRAY,
        stops: [
          { offset: 0, color: 'cheese', alpha: 0.95 },
          { offset: 0.5, color: 'cheeseLo', alpha: 0.62 },
          { offset: 1, color: 'cheeseLo', alpha: 0.12 },
        ],
      },
    },
    ...flat('cheeseLo', [ribbon(2.6, 0.5, 18.5)]),
    ...flat('cheese', [ribbon(0, 0.62, 20.5)]),
    ...shreds(flying),
  ];
}
/** Three drawings, the curls a third of the spray further out in each, played as a loop. */
export const parmesanSpray = [0, 1, 2].map(sprayDrawing);

/**
 * A run of melted cheese hanging from (x, y): `w` wide where it hangs, `h` long, with a fat drop at its end and a
 * glint down its lit side.
 */
export function drip(x: number, y: number, w: number, h: number): PathShape[] {
  const run = (k: number) =>
    blob([
      [x - (w / 2) * k, y],
      [x - w * 0.2 * k, y + h * 0.5],
      [x - w * 0.36 * k, y + h * 0.84],
      [x, y + h * (0.98 + 0.02 * k)],
      [x + w * 0.36 * k, y + h * 0.84],
      [x + w * 0.2 * k, y + h * 0.5],
      [x + (w / 2) * k, y],
    ]);
  return [
    { d: run(1.35), fill: 'cheeseEdge' },
    { d: run(1), fill: 'cheeseMelt' },
    { d: ellipse(x - w * 0.1, y + h * 0.76, w * 0.1, h * 0.09), fill: 'flourHi' },
  ];
}

// --- Pepper ---------------------------------------------------------------------------------------------

/** Sharp chips of red pepper as [x, y, size, turn], each with a dark edge and a lit facet. */
function chips(at: readonly (readonly [number, number, number, number])[]): PathShape[] {
  const cut = (k: number, [x, y, s, r]: readonly [number, number, number, number], pts: readonly P[]) =>
    polygon(
      pts.map(([u, v]) => {
        const c = Math.cos(r * DEG) * s * k;
        const w = Math.sin(r * DEG) * s * k;
        return [x + u * c - v * w, y + u * w + v * c] as const;
      }),
    );
  const chip: P[] = [
    [-0.55, -0.1],
    [-0.05, -0.42],
    [0.6, -0.12],
    [0.22, 0.38],
    [-0.36, 0.3],
  ];
  const facet: P[] = [
    [-0.42, -0.1],
    [-0.04, -0.33],
    [0.34, -0.14],
    [-0.08, 0.02],
  ];
  return [
    ...flat(
      'flakesLo',
      at.map((c) => cut(1.3, c, chip)),
    ),
    ...flat(
      'flakes',
      at.map((c) => cut(1, c, chip)),
    ),
    ...flat(
      'flakesHi',
      at.filter((c) => c[2] > 0.5).map((c) => cut(1, c, facet)),
    ),
  ];
}

/** Spikes round the origin, each reaching its own radius, with curved notches between them at `inner`. */
function spikes(outer: readonly number[], inner: number, turn = 0): string {
  const step = 360 / outer.length;
  let d = '';
  outer.forEach((r, i) => {
    const a = i * step + turn;
    const [x0, y0] = polar(inner, a - step / 2);
    const [x1, y1] = polar(r, a);
    const [x2, y2] = polar(inner, a + step / 2);
    const [c1x, c1y] = polar(inner * 1.12, a - step * 0.16);
    const [c2x, c2y] = polar(inner * 1.12, a + step * 0.16);
    if (!i) d = `M${n(x0)} ${n(y0)}`;
    d += `Q${n(c1x)} ${n(c1y)} ${n(x1)} ${n(y1)}Q${n(c2x)} ${n(c2y)} ${n(x2)} ${n(y2)}`;
  });
  return `${d}Z`;
}

const HOT: Billow = ['flakesLo', 'flakes', 'flameLo', 'flame'];

/**
 * The Pepper Bomb going off, centred on the origin: one drawing for each frame of its life, as wide as that frame's
 * hit (3.8, then 6.3). First a tight white-hot star in a collar of pepper smoke, then the star opens and throws the
 * chips out.
 */
export const pepperBursts: PathShape[][] = [
  [
    ...billows(
      Array.from({ length: 7 }, (_, i) => [...polar(2.9, i * 51 + 20), 1.25 + (i % 3) * 0.16] as const),
      HOT,
    ),
    { d: spikes([4.9, 4.1, 5, 4.2, 4.8, 4, 5.1, 4.2, 4.7], 2.7, 8), fill: 'flame' },
    { d: spikes([3.8, 3.1, 3.9, 3.2, 3.7, 3, 3.9], 2.1, -14), fill: 'flameHi' },
    { d: ellipse(0, 0, 1.75, 1.7), fill: 'flameCore' },
    ...chips(Array.from({ length: 6 }, (_, i) => [...polar(4.3, i * 60 + 38), 0.95, i * 71] as const)),
  ],
  [
    ...billows(
      Array.from({ length: 9 }, (_, i) => [...polar(4.5, i * 40 + 6), 1.35 + (i % 3) * 0.22] as const),
      HOT,
    ),
    { d: spikes([6.7, 5.4, 6.9, 5.6, 6.5, 5.3, 7, 5.5, 6.6, 5.4, 6.8], 3.9, 14), fill: 'flame' },
    { d: spikes([5.2, 4.3, 5.3, 4.4, 5.1, 4.2, 5.4, 4.3, 5.1], 3.1, -8), fill: 'flameHi' },
    { d: ellipse(0, 0, 2.5, 2.4), fill: 'flameCore' },
    ...chips([
      ...Array.from({ length: 9 }, (_, i) => [...polar(6.2, i * 40 + 24), 1.05, i * 83] as const),
      ...Array.from({ length: 5 }, (_, i) => [...polar(3.6, i * 72 + 10), 0.75, i * 57] as const),
    ]),
  ],
];

/** Pepper shaken out of the shaker's cap at the origin, falling down +y in a widening scatter of chips. */
export const pepperDust: PathShape[] = [
  {
    d: 'M-0.2 0C-0.6 1.6 -1.5 2.9 -1.8 4.3C-0.7 5.1 0.7 5.1 1.8 4.3C1.5 2.9 0.6 1.6 0.2 0Z',
    fill: {
      type: 'linear',
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 4.9,
      stops: [
        { offset: 0, color: 'flakes', alpha: 0.6 },
        { offset: 1, color: 'flakes', alpha: 0 },
      ],
    },
  },
  ...chips([
    [0.1, 0.75, 0.4, 20],
    [-0.35, 1.35, 0.46, 80],
    [0.42, 1.7, 0.52, 140],
    [-0.1, 2.25, 0.58, 40],
    [0.8, 2.75, 0.5, 200],
    [-0.85, 2.9, 0.56, 10],
    [0.2, 3.35, 0.6, 110],
    [-0.5, 3.95, 0.5, 60],
    [1.15, 3.85, 0.56, 170],
    [-1.3, 4.1, 0.46, 220],
    [0.5, 4.5, 0.48, 30],
  ]),
  ...flat(
    'cheese',
    [
      [-0.3, 0.7],
      [0.2, 2.6],
      [-0.65, 2.2],
      [0.75, 3.5],
      [-0.1, 4.6],
    ].map(([x, y]) => ellipse(x!, y!, 0.1, 0.07)),
  ),
];

// --- Sauce ----------------------------------------------------------------------------------------------

/** Glossy blobs of tomato sauce as [x, y, width, height, turn]: a dark edge, the sauce and a wet glint. */
function gobs(at: readonly (readonly [number, number, number, number, number])[]): PathShape[] {
  const drop = ([x, y, w, h, r]: (typeof at)[number], k: number, slip = 0) => {
    const c = Math.cos(r * DEG);
    const s = Math.sin(r * DEG);
    const place = (u: number, v: number): P => [
      x + (u * c * w - v * s * h) * k - slip,
      y + (u * s * w + v * c * h) * k - slip,
    ];
    // A fat round head at +v and a short tail at -v, along the way it flies.
    return blob([
      place(0, -0.6),
      place(0.2, -0.14),
      place(0.5, 0.2),
      place(0.34, 0.56),
      place(0, 0.66),
      place(-0.34, 0.56),
      place(-0.5, 0.2),
      place(-0.2, -0.14),
    ]);
  };
  return [
    ...flat(
      'sauceLo',
      at.map((g) => drop(g, 1.22)),
    ),
    ...flat(
      'sauce',
      at.map((g) => drop(g, 0.96, 0.05)),
    ),
    ...flat(
      'sauceHi',
      at
        .filter(([, , w]) => w > 0.75)
        .map(([x, y, w, h, r]) => {
          const [u, v] = [-0.12 * w, 0.24 * h];
          const c = Math.cos(r * DEG);
          const s = Math.sin(r * DEG);
          return ellipse(x + u * c - v * s, y + u * s + v * c, w * 0.12, w * 0.16);
        }),
    ),
  ];
}

/**
 * Sauce and melted cheese squirting out of a squashed pizza box, whose bottom is at the origin and which is 4.4 wide:
 * first two flat jets out of its sides, then drops flying off them on strings of cheese.
 */
export const sauceSquirt: PathShape[][] = [
  [-1, 1].reduce<PathShape[]>(
    (out, s) => [
      ...out,
      ...gobs([
        [s * 2.8, -1.5, 1.5, 2.1, s * -74],
        [s * 2.7, -0.6, 1.1, 1.8, s * -94],
        [s * 4, -2.4, 0.8, 1, s * -62],
        [s * 4.1, -1, 0.6, 0.8, s * -88],
      ]),
    ],
    [],
  ),
  [-1, 1].reduce<PathShape[]>(
    (out, s) => [
      ...out,
      {
        d: `M${n(s * 2)} -1.3C${n(s * 2.9)} -2.2 ${n(s * 3.6)} -2.5 ${n(s * 4.2)} -2.6C${n(s * 3.5)} -2.1 ${n(s * 2.9)} -1.6 ${n(s * 2)} -0.85Z`,
        fill: 'cheeseMelt',
      },
      ...gobs([
        [s * 4.6, -2.8, 1.25, 1.5, s * -58],
        [s * 3.7, -0.7, 1.15, 1.6, s * -98],
        [s * 5.5, -1.5, 0.8, 0.95, s * -80],
        [s * 3.3, -3.5, 0.75, 0.95, s * -36],
      ]),
    ],
    [],
  ),
  [-1, 1].reduce<PathShape[]>(
    (out, s) => [
      ...out,
      ...gobs([
        [s * 5.6, -2.3, 0.95, 1.1, s * -118],
        [s * 4.7, -0.5, 0.9, 1, s * -100],
        [s * 3.9, -3.3, 0.65, 0.8, s * -140],
      ]),
    ],
    [],
  ),
];

// --- Oven fire ------------------------------------------------------------------------------------------

/** One tongue of flame standing on (x, y): `h` tall, `w` wide at its belly, its tip leaning over by `lean`. */
function tongue(x: number, y: number, w: number, h: number, lean: number): string {
  const [l, r] = [x - w / 2, x + w / 2];
  return `M${n(x)} ${n(y)}C${n(l - w * 0.18)} ${n(y)} ${n(l - w * 0.1)} ${n(y - h * 0.42)} ${n(x - w * 0.12 + lean * 0.25)} ${n(y - h * 0.6)}C${n(x + lean * 0.3)} ${n(y - h * 0.74)} ${n(x + lean * 0.7)} ${n(y - h * 0.8)} ${n(x + lean)} ${n(y - h)}C${n(x + w * 0.3 + lean * 0.8)} ${n(y - h * 0.7)} ${n(r + w * 0.2)} ${n(y - h * 0.4)} ${n(x + w * 0.42)} ${n(y - h * 0.16)}C${n(x + w * 0.36)} ${n(y - h * 0.04)} ${n(x + w * 0.2)} ${n(y)} ${n(x)} ${n(y)}Z`;
}

/** Tongues of flame as [x, width, height, lean]. */
type Tongues = readonly (readonly [number, number, number, number])[];

/**
 * A fire standing on `y`: every tongue's deep orange first, then the orange, the yellow and the near-white heart, each
 * shorter than the last, so the colors run together across the tongues. `phase` (0-1) makes them lick.
 */
export function flames(at: Tongues, y: number, phase: number): PathShape[] {
  const layers: [string, number, number][] = [
    ['flameLo', 1, 1],
    ['flame', 0.76, 0.8],
    ['flameHi', 0.5, 0.56],
    ['flameCore', 0.27, 0.32],
  ];
  return layers.flatMap(([fill, kw, kh]) =>
    flat(
      fill,
      at.map(([x, w, h, lean], i) => {
        const lick = Math.sin(phase * 2 * Math.PI + i * 2.4);
        return tongue(x, y, w * kw, h * kh * (1 + 0.16 * lick), (lean + 0.35 * w * lick) * kh);
      }),
    ),
  );
}

/** Embers as [x, y, size]: diamonds, brightest when small. */
export const embers = (at: Puffs): PathShape[] =>
  at.map(([x, y, s]) => ({
    d: polygon([
      [x, y - s],
      [x + s * 0.62, y],
      [x, y + s],
      [x - s * 0.62, y],
    ]),
    fill: s > 0.2 ? 'flame' : 'flameHi',
  }));

/** Smoke billows in the color of what is baking. */
export const SMOKE: Record<string, Billow> = {
  smoke: ['smokeEdge', 'smokeLo', 'smoke', 'flourHi'],
  pepper: ['flakesLo', 'flakesLo', 'flakes', 'flakesHi'],
  cheese: CHEESY,
};
