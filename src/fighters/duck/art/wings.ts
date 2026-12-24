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

/** The open wing turned `deg` from its drawing's angle, `up` with its long feathers on the other side. */
function open(deg: number, up: boolean, under = false): PathShape[] {
  const nodes = up ? flip(OPEN) : OPEN;
  const s = up ? -1 : 1;
  const base = under ? 'bodyLid' : 'body';
  const seams =
    line([-1.5, -0.32 * s], [-2.3, -0.36 * s], [-3.0, -0.24 * s], 0.2, 0.3) +
    line([-1.3, 0.12 * s], [-2.0, 0.24 * s], [-2.7, 0.48 * s], 0.2, 0.3) +
    line([-0.95, 0.46 * s], [-1.4, 0.62 * s], [-1.98, 0.9 * s], 0.2, 0.3);
  return [
    fill(ink(nodes, 0.24, 0.38, SHADE_SIDE - deg), 'ring'),
    fill(path(nodes), base),
    fill(strip(nodes, { towards: SHADE_SIDE - deg, width: 0.62, spread: 92, per: 2 }), 'bodyLo'),
    ...(under
      ? []
      : [fill(line([-0.1, -0.5 * s], [-1.6, -0.86 * s], [-3.4, -0.84 * s], 0.24, 0.1), 'bodyHi')]),
    fill(seams, 'ring'),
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
  return [
    ...solid(up ? flip(POINT) : POINT, DOWN, {
      ink: [0.24, 0.38],
      shade: 0.55,
      light: 0.22,
      turned: up ? 180 : 0,
    }),
    fill(line([-1.7, 0.28 * s], [-2.2, 0.42 * s], [-2.6, 0.45 * s], 0.2, 0.3), 'ring'),
  ];
};

export const wings: Record<string, () => PathShape[]> = {
  wingFold: () => [
    ...solid(FOLD, DOWN, { ink: [0.2, 0.32], shade: 0.5, light: 0.22 }),
    fill(
      line([-0.55, 0.1], [-1.5, 0.42], [-2.3, 0.86], 0.2, 0.2) +
        line([-0.1, 0.55], [-0.8, 0.86], [-1.5, 1.14], 0.2, 0.2),
      'ring',
    ),
  ],
  /** Pointing back, forwards, up and down. Raised, the near wing shows its underside. */
  wingOpen: () => open(0, false),
  wingFront: () => open(180, true),
  wingUp: () => open(90, false, true),
  wingDown: () => open(-90, true),
  wingCurl: () => curl(false),
  wingCurlF: () => curl(true),
  wingPoint: () => point(false),
  wingPointF: () => point(true),
};
