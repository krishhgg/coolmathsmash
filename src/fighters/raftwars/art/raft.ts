import { flattenPath } from '../../../render/rig/geometry';
import type { PathShape } from '../../../render/rig/types';
import { DUCK_RAFT } from '../duckRaftData';
import { burst, cloud, drop } from './effects';
import { eyeball } from './eyes';
import { FINE, MID, blob, fill, flat, mat, oval, pen, shaded, type Pt } from './ink';
import { lazily } from './lazy';
import { LINE } from './parts';

/**
 * Duck Raft: a yellow inflatable duck boat seen from the side, its head up at the bow and a tail at the stern, the
 * folded raft the big kid throws, and the pop when it goes.
 *
 * Raft space is the entity's: origin at its centre, y down, the bow (+x) the way it faces. Its bottom is
 * DUCK_RAFT.bottom down. The whole raft draws behind fighters, so its head and hull never hide anyone. Only `duckRaftRim`,
 * the top band of the hull from its rim (0.95 above the deck the sim stands fighters on) to just under the deck, draws
 * over whoever stands in it, so they stand in the boat with their feet behind the rim (PropArt.front). Every other
 * fighter draws over the rim too.
 */

const DUCK = mat('duck');
const BEAK = mat('beak');

/** The deck in raft space (y down) and the rim just above it. */
const DECK = -DUCK_RAFT.deck;
export const RIM = DECK - 0.95;
const BOTTOM = DUCK_RAFT.bottom;
/** Where the rim band ends: just under the deck, so it covers the soles of whoever stands on it. */
export const RIM_BAND = DECK + 0.3;

/** The hull, a fat tube rising a little toward its ends: the rim along the top, the keel along the bottom. */
const HULL = blob([
  [-8.9, RIM - 0.45],
  [-6.0, RIM - 0.08],
  [0, RIM],
  [6.0, RIM - 0.08],
  [8.7, RIM - 0.45],
  [9.6, RIM + 0.75],
  [8.5, 0.85],
  [5.6, BOTTOM - 0.3],
  [0, BOTTOM],
  [-5.6, BOTTOM - 0.3],
  [-8.5, 0.85],
  [-9.6, RIM + 0.75],
]);
/** The light lying along the top of the tube. */
const SHEEN = [
  pen(
    [
      [-8.6, RIM + 0.42],
      [-6.2, RIM + 0.5],
      [-3.4, RIM + 0.52],
      [-0.8, RIM + 0.5],
    ],
    0.5,
    'duckHi',
    [0.3, 0.2],
  ),
  pen(
    [
      [-6.9, RIM + 0.44],
      [-5.4, RIM + 0.5],
      [-3.9, RIM + 0.5],
    ],
    0.24,
    'white',
    [0.4, 0.4],
  ),
  pen(
    [
      [4.6, RIM + 0.5],
      [6.4, RIM + 0.42],
      [8.2, RIM + 0.2],
    ],
    0.36,
    'duckHi',
    [0.2, 0.3],
  ),
];

/** The neck rising from the bow into a round head. */
const HEAD = blob([
  [6.0, RIM + 0.8],
  [6.2, -3.6],
  [5.75, -5.2],
  [5.6, -7.0],
  [6.5, -8.7],
  [8.2, -9.35],
  [9.9, -8.8],
  [10.7, -7.2],
  [10.2, -5.5],
  [9.5, -4.4],
  [9.5, -3.2],
  [9.2, RIM + 0.8],
]);
const BILL_TOP = blob([
  [9.75, -7.35],
  [10.7, -7.75],
  [12.0, -7.6],
  [13.0, -7.1],
  [12.7, -6.55],
  [11.4, -6.45],
  [9.9, -6.45],
]);
const BILL_LOW = blob([
  [9.9, -6.6],
  [11.3, -6.6],
  [12.2, -6.3],
  [11.4, -5.75],
  [10.2, -5.7],
]);
const TAIL = blob([
  [-7.4, RIM + 0.8],
  [-9.3, RIM + 0.6],
  [-10.1, -3.2],
  [-10.3, -4.7],
  [-9.8, -5.0],
  [-8.9, -4.0],
  [-8.2, -3.0],
  [-7.3, RIM - 0.2],
]);
/** A wing printed on the hull's side: a rounded top and three feathers behind. */
const WING = blob([
  [-3.9, -0.1],
  [-1.7, -0.62],
  [1.1, -0.46],
  [2.9, 0.24],
  [1.6, 0.62],
  [0.2, 0.98],
  [-0.9, 0.7],
  [-1.7, 1.16],
  [-2.7, 0.76],
  [-3.4, 1.12],
  [-4.1, 0.5],
]);

const duckRaft = (): PathShape[] => [
  ...shaded(TAIL, DUCK, { ink: [0.24, 0.36], shade: 0.5, light: 0.16 }),
  ...shaded(HEAD, DUCK, { ink: [0.26, 0.42], shade: 0.95, light: 0.4 }),
  // Three curls of vinyl on top of its head.
  pen(
    [
      [8.0, -9.2],
      [7.7, -9.9],
      [7.0, -10.1],
    ],
    0.42,
    'duckInk',
    [0.7, 0.3],
  ),
  pen(
    [
      [8.4, -9.25],
      [8.5, -10.0],
      [8.1, -10.6],
    ],
    0.42,
    'duckInk',
    [0.7, 0.3],
  ),
  fill(oval(7.0, -5.9, 0.8, 0.5), 'beakHi'),
  ...shaded(BILL_LOW, BEAK, { ink: MID, shade: 0.3, light: 0 }),
  ...shaded(BILL_TOP, BEAK, { ink: MID, shade: 0.34, light: 0.2 }),
  ...eyeball(
    { x: 8.6, y: -7.4, rx: 0.8, ry: 1.05, nose: 1 },
    { color: 'iris', iris: 0.78, look: [0.2, 0.05], lid: 'duckLo', upper: [-0.55, -0.7, -0.12] },
  ),
  ...shaded(HULL, DUCK, { ink: [LINE, LINE], shade: 1.15, light: 0 }),
  ...SHEEN,
  // The welded seam round the tube, and the wing.
  pen(
    [
      [-9.2, 0.0],
      [-5, 0.24],
      [0, 0.32],
      [5, 0.24],
      [9.2, 0.0],
    ],
    0.16,
    'duckLo',
    [0.7, 0.7],
  ),
  ...shaded(
    WING,
    { ...DUCK, base: 'duckLo', light: 'duck', shade: 'duckLo' },
    { ink: FINE, shade: 0, light: 0.24 },
  ),
  pen(
    [
      [-3.2, 0.34],
      [-1.7, 0.1],
      [0.4, 0.14],
    ],
    0.18,
    'duckInk',
  ),
  // The valve.
  fill(oval(-6.3, 0.1, 0.56, 0.48), 'duckInk'),
  fill(oval(-6.3, 0.04, 0.38, 0.32), 'duckLo'),
  fill(oval(-6.28, -0.16, 0.28, 0.22), 'duckInk'),
  fill(oval(-6.28, -0.2, 0.17, 0.13), 'white'),
];

/** The part of the closed outline `d` above y `cut` (y down), closed along the cut. */
function above(d: string, cut: number): string {
  const pts = flattenPath(d, 12)[0]!;
  const ring: Pt[] = [];
  for (let i = 0; i < pts.length; i += 2) ring.push([pts[i]!, pts[i + 1]!]);
  const start = ring.findIndex(([, y]) => y > cut);
  if (start < 0) return d;
  const out: Pt[] = [];
  for (let k = 0; k < ring.length; k++) {
    const [ax, ay] = ring[(start + k) % ring.length]!;
    const [bx, by] = ring[(start + k + 1) % ring.length]!;
    if (ay <= cut) out.push([ax, ay]);
    if (ay > cut !== by > cut) {
      const t = (cut - ay) / (by - ay);
      out.push([ax + (bx - ax) * t, cut]);
    }
  }
  return flat(out);
}

/**
 * The hull's top band, drawn over fighters: the same ink, fill and light as the hull from its rim down to RIM_BAND, cut
 * straight along the bottom where it meets the hull drawn behind them. The ink stops a little above the fill's cut, so
 * the fill hides its edge and no seam shows on the hull.
 */
const duckRaftRim = (): PathShape[] => {
  const [ink, base] = shaded(HULL, DUCK, { ink: [LINE, LINE], shade: 0, light: 0 });
  return [fill(above(ink!.d, RIM_BAND - 0.15), 'duckInk'), fill(above(base!.d, RIM_BAND), 'duck'), ...SHEEN];
};

/**
 * The raft folded up in the big kid's fist before he throws it, in hand space (the fist at the origin): a squashed
 * yellow bundle with the duck's head and bill poking out of the top.
 */
const raftBundle = (): PathShape[] => [
  ...shaded(
    blob([
      [-1.5, -0.95],
      [0.1, -1.3],
      [1.5, -0.95],
      [1.72, -0.1],
      [1.45, 0.6],
      [0.1, 0.85],
      [-1.4, 0.6],
      [-1.7, -0.1],
    ]),
    DUCK,
    { ink: MID, shade: 0.5, light: 0.2 },
  ),
  pen(
    [
      [-1.5, -0.2],
      [0, 0.0],
      [1.5, -0.25],
    ],
    0.18,
    'duckInk',
    [0.5, 0.5],
  ),
  pen(
    [
      [-1.1, 0.35],
      [0.1, 0.5],
      [1.2, 0.3],
    ],
    0.15,
    'duckInk',
  ),
  ...shaded(
    blob([
      [1.2, -2.25],
      [1.9, -2.35],
      [2.5, -2.1],
      [2.2, -1.75],
      [1.2, -1.7],
    ]),
    BEAK,
    { ink: FINE, shade: 0.18, light: 0 },
  ),
  ...shaded(oval(0.75, -1.95, 0.85, 0.8), DUCK, { ink: MID, shade: 0.36, light: 0.16 }),
  fill(oval(0.95, -2.05, 0.2, 0.27), 'pupil'),
  fill(oval(0.88, -2.16, 0.08), 'white'),
];

/** A torn scrap of vinyl, curling, at (x, y) scaled by `s` and turned `deg` degrees. */
function scrap(x: number, y: number, s: number, deg: number, name = 'duck'): PathShape[] {
  const t = (deg * Math.PI) / 180;
  const d = blob(
    (
      [
        [-0.95, -0.3],
        [-0.3, -0.62],
        [0.4, -0.45],
        [1.0, -0.5],
        [0.7, 0.1],
        [0.75, 0.55],
        [0.1, 0.3],
        [-0.45, 0.6],
        [-0.7, 0.15],
      ] as Pt[]
    ).map(([u, v]): Pt => [
      x + (u * Math.cos(t) - v * Math.sin(t)) * s,
      y + (u * Math.sin(t) + v * Math.cos(t)) * s,
    ]),
  );
  return shaded(d, mat(name), { ink: MID, shade: 0.3 * s, light: 0.12 });
}

/** The scraps' directions (degrees, 0 forward, -90 up) and spins: up and out, none down through the floor. */
const SCRAPS: [number, number][] = [
  [-170, 20],
  [-135, -40],
  [-100, 70],
  [-65, -15],
  [-30, 50],
  [-5, -60],
  [175, 110],
];
/** The burst on its four drawings: how far the scraps have flown, how far they have fallen, and their size. */
const FLIGHT: [number, number, number][] = [
  [3.0, 0, 1.25],
  [7.0, 0.3, 1.15],
  [10.0, 1.0, 1.0],
  [12.5, 1.6, 0.8],
];
const PUFFS: [number, number, number][][] = [
  [],
  [
    [-5.2, -1.4, 1.5],
    [-2.6, -2.9, 1.7],
    [0.4, -3.4, 1.9],
    [3.2, -2.7, 1.7],
    [5.4, -1.2, 1.4],
  ],
  [
    [-6.6, -2.4, 1.5],
    [-4.9, -3.3, 1.2],
    [-0.5, -4.8, 1.9],
    [1.5, -4.4, 1.4],
    [5.4, -2.9, 1.5],
    [6.7, -2.0, 1.1],
  ],
  [
    [-7.2, -4.0, 0.9],
    [-0.4, -6.4, 1.1],
    [0.9, -6.1, 0.8],
    [6.5, -3.9, 0.8],
  ],
];

function popDrawing(k: number): PathShape[] {
  const [dist, fall, size] = FLIGHT[k]!;
  const at = (deg: number, d = dist): [number, number] => [
    Math.cos((deg * Math.PI) / 180) * d,
    -1 + Math.sin((deg * Math.PI) / 180) * d * 0.75 + fall,
  ];
  const flash =
    k === 0
      ? [
          fill(burst(0.5, -1.9, 11.2, 0.66, 13, -90, 4.2, 0.2), 'duckInk'),
          fill(burst(0.5, -1.9, 10.4, 0.66, 13, -90, 3.8, 0.2), 'white'),
          fill(burst(0.5, -1.9, 7.4, 0.62, 13, -76, 2.6, 0.2), 'duckHi'),
          fill(burst(0.5, -1.9, 5.2, 0.62, 11, -76, 1.8, 0.2), 'duck'),
        ]
      : [];
  return [
    ...flash,
    ...cloud(PUFFS[k]!, 0.16),
    ...SCRAPS.flatMap(([deg, spin]) => scrap(...at(deg), size, spin + k * 55)),
    ...scrap(...at(-35, dist * 1.1), size * 0.9, 30 + k * 70, 'beak'),
    ...(k
      ? [
          ...drop(...at(-120, dist * 0.8), size * 0.4, -120 + k * 50),
          ...drop(...at(-52, dist * 0.8), size * 0.36, -60 + k * 40),
        ]
      : []),
  ];
}

/** The pop's four drawings, three frames each (DUCK_RAFT.popFrames). */
export const popDrawings = lazily(
  Object.fromEntries(['A', 'B', 'C', 'D'].map((n, k) => [`duckRaftPop${n}`, () => popDrawing(k)])),
);

export const raftDrawings: Record<string, () => PathShape[]> = {
  duckRaft,
  duckRaftRim,
  raftBundle,
  ...Object.fromEntries(Object.keys(popDrawings).map((name) => [name, () => popDrawings[name]!])),
};
