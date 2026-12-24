import type { PathShape } from '../../../render/rig/types';
import {
  ellipse,
  fill,
  ink,
  line,
  path,
  place,
  poly,
  quill,
  solid,
  strip,
  type Material,
  type Node,
  type Pt,
} from './draw';

/**
 * What each costume wears, on the head's bone (`hat`), at the back of his head (`hatTail`), round his neck (`wear`) and
 * trailing from it (`wearTail`). The costumes are Duck Life's: the champion's crown, the dark final boss, and the shop
 * paints, each with one thing of its own.
 */

const GOLD: Material = { line: 'line', base: 'crown', shade: 'crownLo', light: 'crownHi' };
const CLOTH: Material = { line: 'line', base: 'cloth', shade: 'clothLo', light: 'clothHi' };
const gem = (x: number, y: number, r: number): PathShape[] => [
  fill(ellipse(x, y, r + 0.11, r + 0.13), 'crownLo'),
  fill(ellipse(x, y, r, r * 1.1), 'gem'),
  fill(ellipse(x - r * 0.3, y - r * 0.35, r * 0.36, r * 0.3), 'gemHi'),
];

/** The champion's crown, tipped back over the crown of his head. */
const at = (nodes: readonly Node[]) => place(nodes, -24, -0.95, -2.35);
const CROWN: Node[] = at([
  [-1.5, 0.42],
  [-1.78, -1.35, 1],
  [-0.98, -0.62],
  [-0.62, -1.85, 1],
  [0, -0.7],
  [0.66, -1.85, 1],
  [1.02, -0.6],
  [1.86, -1.3, 1],
  [1.56, 0.42],
  [0, 0.72],
]);
const spot = (x: number, y: number): Pt => {
  const [p] = at([[x, y]]);
  return [p![0], p![1]];
};
export const crown = (): PathShape[] => [
  fill(
    path(
      at([
        [-1.5, -0.4],
        [0, -0.95],
        [1.5, -0.4],
        [1.4, 0.4],
        [-1.4, 0.4],
      ]),
    ),
    'clothLo',
  ),
  ...solid(CROWN, GOLD, { ink: [0.2, 0.3], shade: 0.5, light: 0.22 }),
  fill(line(spot(-1.52, -0.06), spot(0, 0.24), spot(1.6, -0.08), 0.16, 0.6), 'crownLo'),
  ...(
    [
      [-1.78, -1.42],
      [-0.62, -1.95],
      [0.66, -1.95],
      [1.86, -1.38],
    ] as const
  ).flatMap(([x, y]) => {
    const [u, v] = spot(x, y);
    return [
      fill(ellipse(u, v, 0.34), 'line'),
      fill(ellipse(u, v, 0.2), 'crown'),
      fill(ellipse(u - 0.05, v - 0.06, 0.08), 'crownHi'),
    ];
  }),
  ...gem(...spot(0.02, -0.18), 0.27),
  ...gem(...spot(-0.95, 0.02), 0.17),
  ...gem(...spot(1.0, 0), 0.17),
];

/** The champion's medal on its ribbon. */
export const medal = (): PathShape[] => [
  ...solid(
    [
      [-1.5, -1.1],
      [-0.75, -1.35],
      [1.62, 0.3],
      [1.1, 0.72],
    ],
    CLOTH,
    { ink: [0.16, 0.2], shade: 0.2 },
  ),
  ...solid(
    [
      [2.35, -1.7],
      [3.0, -1.35],
      [1.75, 0.72],
      [1.15, 0.35],
    ],
    CLOTH,
    { ink: [0.16, 0.2], shade: 0.2 },
  ),
  fill(ellipse(1.42, 0.88, 0.92), 'line'),
  fill(ellipse(1.42, 0.88, 0.72), 'crown'),
  fill(ellipse(1.5, 0.96, 0.56), 'crownLo'),
  fill(ellipse(1.4, 0.86, 0.52), 'crown'),
  fill(
    poly(
      Array.from({ length: 10 }, (_, i): Pt => {
        const [a, r] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 0.16 : 0.4];
        return [1.4 + r * Math.cos(a), 0.86 + r * Math.sin(a)];
      }),
    ),
    'crownHi',
  ),
];

/** The dark boss: a crest of jagged spikes swept back off his head, and an old scar down his cheek. */
export const crest = (): PathShape[] => {
  const spikes: [deg: number, len: number, bend: number][] = [
    [-176, 1.5, -0.35],
    [-158, 1.95, -0.45],
    [-140, 2.3, -0.55],
    [-122, 2.3, -0.65],
    [-102, 1.85, -0.7],
    [-80, 1.2, -0.5],
  ];
  const blade = (len: number, bend: number): Node[] => [
    [0, -0.55],
    [len * 0.55, -0.34 + bend * 0.35],
    [len + 0.2, bend, 1],
    [len * 0.5, 0.36 + bend * 0.3],
    [0, 0.55],
  ];
  return spikes.flatMap(([deg, len, bend]) => {
    const a = (deg * Math.PI) / 180;
    const nodes = place(blade(len, bend), deg, 2.3 * Math.cos(a), 2.3 * Math.sin(a));
    return [
      fill(ink(nodes, 0.18, 0.26), 'ring'),
      fill(path(nodes), {
        type: 'linear',
        x0: 2.2 * Math.cos(a),
        y0: 2.2 * Math.sin(a),
        x1: (2.4 + len) * Math.cos(a),
        y1: (2.4 + len) * Math.sin(a),
        stops: [
          { offset: 0, color: 'crest' },
          { offset: 0.5, color: 'crest' },
          { offset: 1, color: 'gem' },
        ],
      }),
      fill(strip(nodes, { towards: -120, width: 0.22, spread: 70, inset: 0.06 }), 'crestHi'),
    ];
  });
};
export const scar = (): PathShape[] => [
  fill(line([-0.72, -1.25], [-0.42, 0.1], [-0.95, 1.35], 0.4, 0.1), 'bodyDeep'),
  fill(line([-0.68, -1.1], [-0.4, 0.1], [-0.9, 1.2], 0.18, 0.1), 'gemHi'),
  fill(
    line([-1.0, -0.42], [-0.55, -0.5], [-0.1, -0.32], 0.2, 0.2) +
      line([-0.95, 0.42], [-0.5, 0.34], [-0.08, 0.5], 0.2, 0.2),
    'gemHi',
  ),
];

/** Crazy Red's headband, with a lightning flash, and its two loose ends. */
const BAND: Node[] = [
  [-2.62, -1.0, 1],
  [-1.7, -1.95],
  [-0.2, -2.42],
  [1.3, -2.1, 1],
  [1.66, -2.32],
  [1.32, -2.72],
  [0.1, -3.02],
  [-1.5, -2.72],
  [-2.8, -1.5, 1],
];
export const headband = (): PathShape[] => [
  ...solid(BAND, CLOTH, { ink: [0.18, 0.24], shade: 0.26, light: 0.12 }),
];
/** Two ribbons hanging from the knot, back along -x. */
const ribbon = (deg: number, len: number, bend: number): PathShape[] =>
  solid(
    place(
      [
        [0, -0.28],
        [len * 0.5, -0.5 + bend],
        [len, -0.52, 1],
        [len * 0.86, -0.02, 1],
        [len + 0.1, 0.42, 1],
        [len * 0.5, 0.34 + bend],
        [0, 0.28],
      ],
      180 + deg,
      0,
      0,
    ),
    CLOTH,
    { ink: [0.17, 0.24], shade: 0.26, light: 0.12 },
  );
export const headbandTail = (): PathShape[] => [
  ...ribbon(-24, 1.7, 0.18),
  ...ribbon(14, 2.1, -0.2),
  ...solid(
    place(
      [
        [-0.45, 0],
        [0, -0.42],
        [0.42, 0],
        [0, 0.42],
      ],
      0,
      0,
      0,
    ),
    CLOTH,
    { ink: [0.17, 0.22], shade: 0.2 },
  ),
];

/** Sky Blue's swimming goggles, pushed up on his forehead. */
export const goggles = (): PathShape[] => {
  const strap: Node[] = [
    [-2.78, -0.55, 1],
    [-2.1, -1.7],
    [-0.9, -2.35],
    [-0.75, -2.85],
    [-2.3, -2.15],
    [-3.0, -0.85, 1],
  ];
  const lens = (r: number) => ellipse(0.22, -2.42, 1.12 * r + (r - 1) * 0.1, 0.74 * r + (r - 1) * 0.2, 14);
  return [
    ...solid(strap, CLOTH, { ink: [0.16, 0.2], shade: 0.2 }),
    fill(ellipse(0.24, -2.4, 1.42, 1.04, 14), 'line'),
    fill(ellipse(0.22, -2.42, 1.24, 0.86, 14), 'cloth'),
    fill(ellipse(0.3, -2.34, 1.08, 0.7, 14), 'clothLo'),
    fill(lens(0.86), {
      type: 'linear',
      x0: -0.5,
      y0: -3,
      x1: 0.8,
      y1: -1.8,
      stops: [
        { offset: 0, color: 'waterHi' },
        { offset: 0.5, color: 'water' },
        { offset: 1, color: 'waterLo' },
      ],
    }),
    fill(line([-0.42, -2.5], [-0.2, -2.86], [0.3, -2.86], 0.2, 0.3) + ellipse(0.78, -2.1, 0.14, 0.1), 'eye'),
  ];
};

/** Midnight Black's scarf, wound under his chin, and its long tail. */
const SCARF: Node[] = [
  [-2.45, -1.75],
  [-1.3, -0.62],
  [0.5, -0.12],
  [2.2, -0.5],
  [3.15, -1.45],
  [2.9, -0.45],
  [2.0, 0.55],
  [0.4, 1.02],
  [-1.5, 0.45],
  [-2.75, -0.85],
];
export const scarf = (): PathShape[] => [
  ...solid(SCARF, CLOTH, { ink: [0.2, 0.3], shade: 0.42, light: 0.16 }),
  fill(
    line([-1.7, -0.7], [-0.2, 0.42], [1.7, 0.1], 0.2, 0.2) +
      line([0.7, 0.72], [1.7, 0.45], [2.5, -0.35], 0.18, 0.2),
    'clothLo',
  ),
];
export const scarfTail = (): PathShape[] => {
  const end: Node[] = [
    [0.4, -0.35],
    [-1.2, -0.72],
    [-2.6, -0.42],
    [-3.7, -0.85],
    [-4.25, -0.75, 1],
    [-3.85, -0.2, 1],
    [-4.3, 0.28, 1],
    [-3.5, 0.32],
    [-2.5, 0.55],
    [-1.2, 0.25],
    [0.4, 0.5],
  ];
  return [
    ...solid(end, CLOTH, { ink: [0.2, 0.3], shade: 0.4, light: 0.16 }),
    fill(line([-0.4, -0.05], [-1.6, -0.3], [-2.9, 0.06], 0.16, 0.2), 'clothLo'),
  ];
};

/** One loose feather, quill at (0, 0) pointing along +x at `deg`. */
export const plumeOf = (deg: number, x: number, y: number, s: number): PathShape[] => {
  const nodes = place(quill(1.7, 0.95, 0.12, 0), deg, x, y, s);
  const [a, c, b] = place(
    [
      [-0.3, 0],
      [0.7, -0.05],
      [1.45, 0.1],
    ],
    deg,
    x,
    y,
    s,
  );
  return [
    ...solid(
      nodes,
      { line: 'ring', base: 'feather', shade: 'bodyLo' },
      { ink: [0.1 * s, 0.14 * s], shade: 0.26 * s },
    ),
    fill(line([a![0], a![1]], [c![0], c![1]], [b![0], b![1]], 0.12 * s, 0.4), 'ring'),
  ];
};
