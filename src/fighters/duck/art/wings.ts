import { KEY_LIGHT, SHADE_SIDE } from '../../../render/rig/shade';
import type { PathShape } from '../../../render/rig/types';
import { fill, flip, ink, line, path, solid, strip, type Node } from './draw';
import { DOWN } from './parts';

/**
 * The Duck's wings, which are his hands. A wing's bone is his shoulder, and the wing lies back along -x from it. The
 * open wing has a drawing for each way it can point, so its light stays upper left and its long feathers stay on the
 * trailing side (`wingFacing` in finish.ts picks one).
 */

/** Shoulder to the tip of the longest feather. */
export const WING = 4.05;

/** Spread like a hand: the arm, then four rounded feathers, the first one the longest. */
const OPEN: Node[] = [
  [0.62, -0.05],
  [0.2, -0.78],
  [-1.1, -1.0],
  [-2.4, -1.12],
  [-3.55, -1.14],
  [-4.05, -0.78],
  [-3.72, -0.4],
  [-3.0, -0.24, 1],
  [-3.72, -0.05],
  [-3.9, 0.3],
  [-3.5, 0.58],
  [-2.7, 0.48, 1],
  [-3.14, 0.8],
  [-3.08, 1.16],
  [-2.65, 1.26],
  [-1.98, 0.9, 1],
  [-2.1, 1.3],
  [-1.82, 1.52],
  [-1.3, 1.3],
  [-0.4, 0.82],
  [0.42, 0.5],
];

/** His shadow on the trailing side: along the arm, then under each feather. */
const TRAIL: Node[][] = [
  [
    [0.56, 0, 1],
    [0.42, 0.48],
    [-0.4, 0.82],
    [-1.3, 1.3],
    [-1.82, 1.52],
    [-2.12, 1.3, 1],
    [-1.6, 1.06],
    [-0.8, 0.5],
    [0.05, 0.14],
  ],
  [
    [-4.02, -0.7, 1],
    [-3.72, -0.4],
    [-3.0, -0.24, 1],
    [-3.45, -0.62],
  ],
  [
    [-3.88, 0.32, 1],
    [-3.5, 0.58],
    [-2.7, 0.48, 1],
    [-3.2, 0.24],
  ],
  [
    [-3.06, 1.16, 1],
    [-2.65, 1.26],
    [-1.98, 0.9, 1],
    [-2.45, 0.84],
  ],
];
/** His shadow on the leading edge, for the wing held up or down. */
const LEAD: Node[][] = [
  [
    [0.56, -0.12, 1],
    [0.2, -0.77],
    [-1.1, -1.0],
    [-2.4, -1.12],
    [-3.55, -1.14],
    [-4.02, -0.86, 1],
    [-3.3, -0.84],
    [-2.2, -0.76],
    [-1.0, -0.6],
    [-0.1, -0.3],
  ],
];
const shapes = (forms: readonly Node[][], up: boolean) => forms.map((n) => path(up ? flip(n) : n)).join('');

/** The open wing with its long feathers below, or above if `up`, and its shadow along the `trail` or the leading edge. */
function open(up: boolean, trail: boolean, deg: number, under = false): PathShape[] {
  const nodes = up ? flip(OPEN) : OPEN;
  const s = up ? -1 : 1;
  const shine = trail
    ? line([-0.1, -0.5 * s], [-1.6, -0.86 * s], [-3.5, -0.86 * s], 0.24, 0.1)
    : line([0.1, 0.36 * s], [-0.7, 0.6 * s], [-1.6, 1.16 * s], 0.24, 0.1);
  return [
    fill(ink(nodes, 0.24, 0.38, SHADE_SIDE - deg), 'ring'),
    fill(path(nodes), under ? 'bodyLid' : 'body'),
    fill(shapes(trail ? TRAIL : LEAD, up), 'bodyLo'),
    ...(under ? [] : [fill(shine, 'bodyHi')]),
    fill(
      line([-1.5, -0.32 * s], [-2.3, -0.36 * s], [-3.0, -0.24 * s], 0.2, 0.3) +
        line([-1.3, 0.12 * s], [-2.0, 0.24 * s], [-2.7, 0.48 * s], 0.2, 0.3) +
        line([-0.95, 0.46 * s], [-1.4, 0.62 * s], [-1.98, 0.9 * s], 0.2, 0.3),
      'ring',
    ),
  ];
}

/** Folded along his side, three rows of feathers deep. */
const FOLD: Node[] = [
  [0.95, -0.35],
  [0.35, -1.0],
  [-0.8, -0.95],
  [-1.9, -0.42],
  [-2.95, 0.42],
  [-3.02, 0.82],
  [-2.3, 0.86, 1],
  [-2.3, 1.22],
  [-1.5, 1.14, 1],
  [-1.32, 1.42],
  [-0.4, 1.22],
  [0.65, 0.62],
];
const FOLD_LO: Node[][] = [
  [
    [0.9, -0.24, 1],
    [0.65, 0.62],
    [-0.4, 1.22],
    [-1.32, 1.42],
    [-1.5, 1.14, 1],
    [-0.6, 0.84],
    [0.2, 0.36],
    [0.62, -0.3],
  ],
  [
    [-2.3, 1.2],
    [-1.9, 1.24],
    [-1.5, 1.14, 1],
    [-1.75, 0.86],
    [-2.3, 0.88, 1],
  ],
  [
    [-3.02, 0.8, 1],
    [-2.68, 0.9],
    [-2.3, 0.86, 1],
    [-2.5, 0.6],
  ],
];

/** Curled into a mitten with the first feather as its thumb: he carries, shields and flexes with it. */
const CURL: Node[] = [
  [0.6, -0.2],
  [0.1, -0.85],
  [-1.0, -0.95],
  [-2.2, -1.2],
  [-3.05, -0.9],
  [-3.4, -0.1],
  [-3.05, 0.75],
  [-2.2, 1.05],
  [-1.5, 0.82],
  [-0.5, 0.72],
  [0.45, 0.42],
];
const THUMB: Node[] = [
  [-1.55, -0.95],
  [-1.85, -1.75],
  [-2.35, -1.8],
  [-2.6, -1.3],
  [-2.35, -0.6],
  [-1.85, -0.5],
];

/** One feather out in front of the rest: his pointing finger. */
const POINT: Node[] = [
  [0.6, -0.1],
  [0.15, -0.8],
  [-1.1, -0.95],
  [-2.3, -0.95],
  [-3.9, -0.92],
  [-4.35, -0.62],
  [-3.95, -0.3],
  [-2.75, -0.2, 1],
  [-2.92, 0.2],
  [-2.6, 0.45],
  [-2.75, 0.8],
  [-2.3, 1.02],
  [-1.5, 0.95],
  [-0.4, 0.8],
  [0.42, 0.45],
];
const POINT_LO: Node[][] = [
  [
    [0.54, 0.02, 1],
    [0.42, 0.44],
    [-0.4, 0.8],
    [-1.5, 0.95],
    [-2.3, 1.02],
    [-2.74, 0.78, 1],
    [-2.0, 0.68],
    [-1.0, 0.5],
    [0.02, 0.16],
  ],
  [
    [-4.3, -0.5, 1],
    [-3.95, -0.3],
    [-2.75, -0.2, 1],
    [-3.4, -0.52],
  ],
];

const curl = (up: boolean): PathShape[] => {
  const s = up ? -1 : 1;
  const turn = up ? flip : (n: readonly Node[]) => n;
  const deg = up ? 180 : 0;
  return [
    ...solid(turn(THUMB), DOWN, { shade: 0.3, turned: deg }),
    ...solid(turn(CURL), DOWN, { ink: [0.24, 0.38], shade: 0.6, light: 0.22, turned: deg }),
    fill(
      line([-2.5, -0.5 * s], [-3.0, -0.3 * s], [-3.22, -0.4 * s], 0.2, 0.3) +
        line([-2.45, 0.12 * s], [-2.9, 0.3 * s], [-3.2, 0.24 * s], 0.2, 0.3),
      'ring',
    ),
  ];
};
const point = (up: boolean): PathShape[] => {
  const s = up ? -1 : 1;
  const nodes = up ? flip(POINT) : POINT;
  return [
    fill(ink(nodes, 0.24, 0.38, SHADE_SIDE - (up ? 180 : 0)), 'ring'),
    fill(path(nodes), 'body'),
    fill(shapes(POINT_LO, up), 'bodyLo'),
    fill(line([-0.1, -0.52 * s], [-1.6, -0.76 * s], [-3.8, -0.7 * s], 0.24, 0.1), 'bodyHi'),
    fill(line([-1.7, 0.28 * s], [-2.2, 0.42 * s], [-2.6, 0.45 * s], 0.2, 0.3), 'ring'),
  ];
};

export const wings: Record<string, () => PathShape[]> = {
  wingFold: () => [
    ...solid(FOLD, DOWN, { ink: [0.2, 0.32], shade: 0 }),
    fill(shapes(FOLD_LO, false), 'bodyLo'),
    fill(strip(FOLD, { towards: KEY_LIGHT, width: 0.22, spread: 60, inset: 0.18 }), 'bodyHi'),
    fill(
      line([-0.55, 0.1], [-1.5, 0.42], [-2.3, 0.86], 0.2, 0.2) +
        line([-0.1, 0.55], [-0.8, 0.86], [-1.5, 1.14], 0.2, 0.2),
      'ring',
    ),
  ],
  /** Pointing back, forwards, up and down. Raised, the near wing shows its underside. */
  wingOpen: () => open(false, true, 0),
  wingFront: () => open(true, true, 180),
  wingUp: () => open(false, false, 90, true),
  wingDown: () => open(true, false, -90),
  wingCurl: () => curl(false),
  wingCurlF: () => curl(true),
  wingPoint: () => point(false),
  wingPointF: () => point(true),
};
