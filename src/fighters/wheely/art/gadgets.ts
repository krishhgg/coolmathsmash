import type { PathShape } from '../../../render/rig/types';
import { AXLE, HULL, TRACK, TYRE, number } from './body';
import { C, curve, ellipse, fill, grad, poly, rad, rod, taper, type Node, type Pt } from './draw';
import { flat, laid, onSide, onTop, type Lay, type V3 } from './model';
import { PARKED } from './views';

/**
 * The parts of him that open: the passenger door on its folding arm, with the cabin behind it, and the bonnet with the
 * engine under it. They only open in the parked view, so they are drawn for that one.
 */

const side: Lay = (x, y) => onSide(HULL, x, y);
const on = (nodes: Node[], lay: Lay, color: PathShape['fill'], steps = 4): PathShape[] => {
  const p = laid(nodes, lay, PARKED, true, steps);
  return p && color ? [fill(curve(p), color)] : [];
};

/** The hole the door leaves: the dark cabin with a seat in it. */
export const doorGap: PathShape[] = [
  ...on(
    [C(-2.15, 6.05), C(1.95, 6.05), [2.05, 4.4], C(1.6, 1.75), C(-1.95, 1.75), [-2.25, 4.4]],
    side,
    'line',
  ),
  ...on(
    [C(-1.95, 5.95), C(1.75, 5.95), [1.85, 4.4], C(1.42, 1.95), C(-1.78, 1.95), [-2.05, 4.4]],
    side,
    'well',
  ),
  ...on(
    [[-0.9, 5.7], [-0.2, 5.8], [0.1, 5.2], [-0.05, 3.6], [0.9, 3.5], [1.2, 3.0], [1.0, 2.3], C(-0.9, 2.2)],
    side,
    'seat',
  ),
  ...on(
    [
      [-0.7, 5.5],
      [-0.35, 5.6],
      [-0.2, 5.0],
      [-0.35, 3.8],
      [-0.7, 3.4],
    ],
    side,
    'seatHi',
  ),
];

/** Where the door's arm is bolted on, in the parked view. */
export const HINGE: Pt = flat([1.0, 2.6, TRACK + 0.4] as V3, PARKED);

/**
 * The door at the end of its folding steel arm, `out` units ahead of its hinge (the origin). Past a short reach it
 * faces ahead like a cupped hand, its trim side to him.
 */
export function door(out: number): PathShape[] {
  const links = 4;
  const w = Math.max(0.25, out / links);
  const tall = 0.62 - Math.min(0.22, out * 0.018);
  const arm: PathShape[] = [];
  for (const [color, width] of [
    ['chromeLine', 0.52],
    ['chrome', 0.28],
  ] as const)
    for (let i = 0; i < links; i++) {
      const [x0, x1] = [i * w, (i + 1) * w];
      arm.push(
        rod(
          [
            [x0, -tall],
            [x1, tall],
          ],
          i % 2 || color === 'chromeLine' ? color : 'chromeLo',
          width,
        ),
        rod(
          [
            [x0, tall],
            [x1, -tall],
          ],
          color,
          width,
        ),
      );
    }
  for (let i = 0; i <= links; i++)
    for (const y of i % 1 ? [] : [-tall, tall])
      arm.push(
        fill(ellipse(i * w, y, 0.2, 0.2), 'chromeLine'),
        fill(ellipse(i * w - 0.03, y - 0.04, 0.1, 0.1), 'chromeHi'),
      );
  const x = out;
  /** The panel, curved like a hand: its near edge at `x`, bowed ahead, window on top. */
  const panel = (g: number): Node[] => [
    C(x - 0.3 - g, 1.5 + g),
    C(x - 0.5 - g, -2.3),
    [x - 0.1 - g, -4.6 - g * 0.4],
    [x + 0.9, -5.5 - g],
    C(x + 2.3 + g, -5.2 - g),
    [x + 2.75 + g, -2.6],
    [x + 2.6 + g, -0.2],
    C(x + 1.9 + g, 1.6 + g),
  ];
  return [
    ...arm,
    fill(curve(panel(0.3)), 'line'),
    fill(
      curve(panel(0)),
      grad([x - 0.4, 0], [x + 2.7, 0], [0, 'paintHi'], [0.35, 'paint'], [0.8, 'paintLo'], [1, 'paintDeep']),
    ),
    fill(
      curve([C(x + 0.05, -2.75), [x + 0.35, -4.3], [x + 1.05, -4.95], C(x + 2.0, -4.75), C(x + 2.25, -2.75)]),
      'frame',
    ),
    fill(
      curve([
        C(x + 0.28, -2.95),
        [x + 0.55, -4.15],
        [x + 1.12, -4.68],
        C(x + 1.8, -4.52),
        C(x + 2.02, -2.95),
      ]),
      grad([0, -4.7], [0, -2.9], [0, 'glass'], [1, 'glassLo']),
    ),
    fill(
      poly([
        [x + 0.6, -2.95],
        [x + 1.0, -2.95],
        [x + 1.55, -4.55],
        [x + 1.2, -4.62],
      ]),
      'glassHi',
    ),
    fill(
      curve([
        C(x + 0.0, -2.2),
        [x + 1.2, -2.35],
        C(x + 2.3, -2.2),
        [x + 2.25, -0.4],
        C(x + 1.7, 1.1),
        C(x + 0.1, 1.05),
      ]),
      'seat',
    ),
    fill(
      curve([C(x + 0.2, -2.0), [x + 1.1, -2.12], C(x + 1.95, -2.0), C(x + 1.8, -1.2), C(x + 0.2, -1.15)]),
      'seatHi',
    ),
    rod(
      [
        [x + 0.45, -0.4],
        [x + 1.55, -0.45],
      ],
      'chromeLine',
      0.42,
    ),
    rod(
      [
        [x + 0.5, -0.44],
        [x + 1.5, -0.49],
      ],
      'chromeHi',
      0.18,
    ),
    fill(
      taper(
        [
          [x - 0.32, -2.2],
          [x + 0.05, -4.4],
          [x + 0.95, -5.2],
          [x + 2.0, -5.1],
        ],
        0.2,
        0.2,
      ),
      'shine',
    ),
  ];
}

const top: Lay = (x, z) => onTop(HULL, x, -z);
/** The engine bay under the open bonnet, with the engine's chrome in it. */
export const hoodBay: PathShape[] = [
  ...on(
    [C(0.42, -0.72), [0.7, -0.68], [0.9, -0.45], [0.955, 0], [0.9, 0.45], [0.7, 0.68], C(0.42, 0.72)],
    top,
    'line',
  ),
  ...on(
    [C(0.46, -0.64), [0.7, -0.6], [0.87, -0.4], [0.925, 0], [0.87, 0.4], [0.7, 0.6], C(0.46, 0.64)],
    top,
    'well',
  ),
  ...on(
    [
      [0.52, -0.42],
      [0.7, -0.4],
      [0.82, -0.1],
      [0.8, 0.3],
      [0.6, 0.42],
      [0.5, 0.1],
    ],
    top,
    'chromeLo',
  ),
  ...on(
    [
      [0.56, -0.32],
      [0.68, -0.3],
      [0.75, -0.05],
      [0.72, 0.2],
      [0.6, 0.28],
      [0.55, 0.0],
    ],
    top,
    'chrome',
  ),
];
/** The middle of the engine bay, where the spring stands. */
export const BAY: Pt = flat(onTop(HULL, 0.72, -0.12), PARKED);

/** The bonnet lid seen from below as it flies up, about its own middle. */
export const hood: PathShape[] = (() => {
  const lid = (g: number): Node[] => [
    C(-3.1 - g, 0.35 + g * 0.6),
    [-2.6 - g * 0.4, -0.75 - g],
    [-0.6, -1.5 - g],
    [1.6, -1.35 - g],
    [3.0 + g * 0.6, -0.55 - g * 0.6],
    C(3.35 + g, 0.4 + g * 0.6),
    [2.2, 0.75 + g],
    [0.1, 0.92 + g],
    [-1.9, 0.78 + g],
  ];
  return [
    fill(curve(lid(0.3)), 'line'),
    fill(curve(lid(0)), 'paint'),
    fill(
      curve([
        C(-3.1, 0.35),
        [-1.9, 0.78],
        [0.1, 0.92],
        [2.2, 0.75],
        C(3.35, 0.4),
        [2.1, 0.22],
        [0.1, 0.35],
        [-1.9, 0.25],
      ]),
      'paintDeep',
    ),
    fill(
      curve([C(-2.75, -0.45), [-0.6, -1.32], [1.5, -1.2], C(2.75, -0.55), [1.3, -0.72], [-0.7, -0.78]]),
      'paintHi',
    ),
    fill(ellipse(-0.9, -1.0, 0.75, 0.16, -10), 'shine'),
    fill(ellipse(0.35, -1.12, 0.18, 0.1, 0), 'shine'),
  ];
})();

export { AXLE, TYRE, number, rad };
