import type { Paint, PathShape } from '../../../render/rig/types';
import { eyeAt } from './face';
import { crease, ellipse, n } from './shapes';

/** The Runner's props: her map, the floor tiles she flips, the crate she drops in and the Final Smash's tunnel. */

/** Her map (from the title art): a creased sheet of old paper, curling at the corners, centred on the fx bone. */
export const map: PathShape[] = [
  {
    d: 'M-4.5 -2.7C-3 -3.35 -1.4 -2.75 0 -3.1C1.4 -3.45 3 -2.95 4.35 -2.75C4.75 -1 4.35 0.9 4.7 2.45C3.2 3.05 1.5 2.55 0 2.95C-1.5 3.3 -3 2.75 -4.4 2.95C-4.8 1 -4.3 -0.9 -4.5 -2.7Z',
    fill: 'mapLine',
  },
  {
    d: 'M-4.15 -2.4C-2.9 -2.95 -1.4 -2.4 0 -2.75C1.4 -3.05 2.9 -2.6 4.02 -2.42C4.35 -0.9 4 0.9 4.3 2.18C3 2.65 1.5 2.2 0 2.55C-1.5 2.9 -2.9 2.4 -4.05 2.55C-4.35 0.9 -3.95 -0.9 -4.15 -2.4Z',
    fill: 'map',
  },
  // Folds: one half of each panel in shade.
  { d: 'M-1.5 -2.66L0 -2.75L0 2.55L-1.55 2.62C-1.75 0.9 -1.35 -0.9 -1.5 -2.66Z', fill: 'mapLo' },
  {
    d: 'M2.55 -2.72L4.02 -2.42C4.35 -0.9 4 0.9 4.3 2.18L2.7 2.38C2.45 0.9 2.75 -0.9 2.55 -2.72Z',
    fill: 'mapLo',
  },
  crease(
    [
      [-1.5, -2.6],
      [-1.42, 0],
      [-1.55, 2.55],
    ],
    0.12,
    'mapLine',
  ),
  crease(
    [
      [0, -2.7],
      [0.08, 0],
      [0, 2.5],
    ],
    0.12,
    'mapLine',
  ),
  crease(
    [
      [2.55, -2.65],
      [2.62, 0],
      [2.7, 2.3],
    ],
    0.12,
    'mapLine',
  ),
  // The tunnels, a dotted way through them and where she's headed.
  { d: ellipse(-2.6, -1.1, 0.78, 0.6) + ellipse(-2.6, -1.1, 0.5, 0.34), fill: 'mapInk' },
  { d: ellipse(1.25, 0.75, 0.95, 0.72) + ellipse(1.25, 0.75, 0.64, 0.42), fill: 'mapInk' },
  ...(
    [
      [-1.75, -0.55],
      [-1.15, -0.1],
      [-0.55, 0.3],
      [0.05, 0.55],
      [2.4, 0.2],
      [2.8, -0.45],
    ] as const
  ).map(([x, y]) => ({ d: ellipse(x, y, 0.19, 0.17), fill: 'mapMark' })),
  {
    d: 'M2.75 -1.75L3.1 -1.42L3.45 -1.75L3.68 -1.5L3.35 -1.18L3.68 -0.86L3.45 -0.6L3.1 -0.92L2.75 -0.6L2.52 -0.86L2.85 -1.18L2.52 -1.5Z',
    fill: 'mapMark',
  },
];

/** One of Run's floor tiles, side on: a bevelled slab six units wide centred on the fx bone, which flips it over. */
export const tile: PathShape[] = [
  {
    d: 'M-3.1 -0.75L3.1 -0.75Q3.25 -0.75 3.25 -0.6L3.25 0.6Q3.25 0.75 3.1 0.75L-3.1 0.75Q-3.25 0.75 -3.25 0.6L-3.25 -0.6Q-3.25 -0.75 -3.1 -0.75Z',
    fill: 'tileLine',
  },
  { d: 'M-2.98 -0.5L2.98 -0.5L2.98 0.5L-2.98 0.5Z', fill: 'tile' },
  { d: 'M-2.98 -0.5L2.98 -0.5L2.72 -0.24L-2.72 -0.24Z', fill: 'tileHi' },
  { d: 'M-2.98 0.5L-2.72 0.16L2.72 0.16L2.98 0.5Z', fill: 'tileLo' },
  { d: 'M2.98 -0.5L2.98 0.5L2.72 0.16L2.72 -0.24Z', fill: 'tileLo' },
  { d: ellipse(-2.3, -0.04, 0.13, 0.13) + ellipse(2.3, -0.04, 0.13, 0.13), fill: 'tileLine' },
];

/** A flat palette colour at `alpha` (a gradient whose two stops match), for effects that fade out. */
const faded = (color: string, alpha: number): Paint =>
  alpha >= 1
    ? color
    : {
        type: 'linear',
        x0: -1,
        y0: 0,
        x1: 1,
        y1: 0,
        stops: [
          { offset: 0, color, alpha },
          { offset: 1, color, alpha },
        ],
      };

/** How far the tunnel's outer edge reaches from its centre, in units of the fx bone's scale. */
export const TUNNEL_EDGE = 1.022;
/** The tunnel's rows of tiles, near to far: how far each edge sits from the middle, and its colours. */
const ROWS: [number, number, string, string, string][] = [
  [1, 0.8, 'tile', 'tileLo', 'tileLine'],
  [0.78, 0.625, 'tileMid', 'tileMidLo', 'tileMidLine'],
  [0.61, 0.49, 'tileDeep', 'tileDeepLo', 'tileDeepLine'],
];
const ACROSS = 6;
/** Missing tiles, as row, wall and place along it: the dark of space shows through. */
const HOLES = new Set(['0,0,1', '0,2,4', '1,1,2', '1,3,0', '2,0,4', '2,2,1', '0,3,3', '1,0,5']);

/**
 * Run's tunnel seen end on, for Tunnel Flip: four walls of floor tiles running away from you, a row at a time, each row
 * smaller and darker as the tunnel fades into space, with a few tiles missing. The near edge sits one unit from the
 * middle. Flat colours only. Scale it up around her to grow the tunnel and turn it to roll it. `alpha` fades all of it.
 */
function tunnelOf(alpha: number): PathShape[] {
  const out: PathShape[] = [];
  /** A point `u` along wall `w` (-1 to 1) and `k` from the middle. Walls go round from the ceiling. */
  const at = (w: number, u: number, k: number) => {
    const [x, y] = [
      [u, -1],
      [1, u],
      [-u, 1],
      [-1, -u],
    ][w] as [number, number];
    return `${n(x * k)} ${n(y * k)}`;
  };
  const quad = (w: number, u0: number, u1: number, k0: number, k1: number) =>
    `M${at(w, u0, k0)}L${at(w, u1, k0)}L${at(w, u1, k1)}L${at(w, u0, k1)}Z`;
  [...ROWS.entries()].reverse().forEach(([r, [near, far, light, dark, line]]) => {
    const frame = (k: number) => `M${n(-k)} ${n(-k)}L${n(k)} ${n(-k)}L${n(k)} ${n(k)}L${n(-k)} ${n(k)}Z`;
    out.push({ d: frame(near + 0.022) + frame(far - 0.016), fill: faded(line, alpha) });
    // Light from the upper left: it falls on the floor and the right wall.
    for (const [walls, color] of [
      [[1, 2], light],
      [[0, 3], dark],
    ] as const) {
      const tiles = walls.flatMap((w) =>
        Array.from({ length: ACROSS }, (_, i) => {
          if (HOLES.has(`${r},${w},${i}`)) return '';
          const [u0, u1] = [-1 + (2 * i) / ACROSS + 0.028, -1 + (2 * (i + 1)) / ACROSS - 0.028];
          return quad(w, u0, u1, near - 0.012, far + 0.012);
        }),
      );
      out.push({ d: tiles.join(''), fill: faded(color, alpha) });
    }
  });
  // The near row's lit front edges.
  out.push({
    d: [1, 2].map((w) => quad(w, -0.97, 0.97, 1.0, 0.982)).join(''),
    fill: faded('tileHi', alpha),
  });
  return out;
}
export const tunnel = tunnelOf(1);
export const tunnelFaint = tunnelOf(0.4);

/** The crate she drops in, three-quarters on: a panelled front, a lit lid and a side in shade, on the floor. */
export const crate: PathShape[] = [
  {
    d: 'M-6.3 -0.45Q-6.3 -0.2 -6.05 -0.2L5.95 -0.2Q6.3 -0.2 6.3 -0.5L6.3 -8.35L4.2 -10.65L-3.55 -10.65L-6.3 -8.25Z',
    fill: 'tileLine',
  },
  { d: 'M-5.75 -8.4L-3.4 -10.2L3.98 -10.2L5.7 -8.4Z', fill: 'tileHi' },
  { d: 'M-4.6 -8.72L-3.12 -9.86L3.72 -9.86L4.8 -8.72Z', fill: 'tile' },
  { d: 'M3.2 -0.7L3.2 -7.95L5.8 -7.95L5.8 -0.7Z', fill: 'tileLo' },
  { d: 'M3.75 -1.3L3.75 -7.4L5.3 -7.4L5.3 -1.3Z', fill: 'tileMid' },
  { d: 'M-5.8 -0.7L-5.8 -7.95L2.75 -7.95L2.75 -0.7Z', fill: 'tile' },
  { d: 'M-5.8 -7.95L2.75 -7.95L2.75 -7.62L-5.44 -7.62L-5.44 -0.7L-5.8 -0.7Z', fill: 'tileHi' },
  { d: 'M-5.44 -1.04L2.42 -1.04L2.42 -7.62L2.75 -7.62L2.75 -0.7L-5.44 -0.7Z', fill: 'tileLo' },
  // The sunk panel, with an up arrow stencilled on it.
  { d: 'M-4.7 -6.95L1.65 -6.95L1.65 -1.75L-4.7 -1.75Z', fill: 'tileLine' },
  { d: 'M-4.4 -6.65L1.35 -6.65L1.35 -2.05L-4.4 -2.05Z', fill: 'tileLo' },
  { d: 'M-4.4 -2.05L-4.1 -2.35L1.05 -2.35L1.05 -6.35L1.35 -6.65L1.35 -2.05Z', fill: 'tile' },
  { d: 'M-1.52 -6.05L0.3 -4.2L-0.72 -4.2L-0.72 -2.75L-2.32 -2.75L-2.32 -4.2L-3.34 -4.2Z', fill: 'tileMid' },
  ...(
    [
      [-5.22, -7.36],
      [2.18, -7.36],
      [-5.22, -1.3],
      [2.18, -1.3],
    ] as const
  ).map(([x, y]) => ({ d: ellipse(x, y, 0.22, 0.22), fill: 'tileLine' })),
];

/** The crate with its panel slid open: her eye looks out, so the way out is ready. */
export const crateReady: PathShape[] = [
  ...crate,
  { d: 'M-4.4 -6.65L1.35 -6.65L1.35 -2.05L-4.4 -2.05Z', fill: 'tileDeepLine' },
  ...eyeAt(-1.5, -4.35, 1.62, 1.55),
  { d: 'M-4.4 -6.65L1.35 -6.65L1.35 -5.85L-4.4 -5.55Z', fill: 'tileLo' },
  { d: 'M-4.4 -5.55L1.35 -5.85L1.35 -5.6L-4.4 -5.3Z', fill: 'tileLine' },
];
