import type { PathShape } from '../../../render/rig/types';
import { inked } from '../../../render/rig/shade';
import { FINE, MID, arc, blob, fill, mat, oval, pen, rimLight, shaded, shadow } from './ink';

/**
 * The tennis ball launcher, a big plastic toy: an air tank at the back, a barrel with an orange mouth, a clear hopper of
 * balls on top, a trigger grip and a pump handle. The origin is the pivot above the trigger grip, the barrel along +x.
 */

const GUN = mat('gun');
const GRIP = mat('grip');
const TIP = mat('tip');

/** A box with rounded corners. */
const slab = (x0: number, y0: number, x1: number, y1: number, r: number) =>
  blob([
    [x0 + r, y0],
    [x1 - r, y0],
    [x1 - r * 0.28, y0 + r * 0.28],
    [x1, y0 + r],
    [x1, y1 - r],
    [x1 - r * 0.28, y1 - r * 0.28],
    [x1 - r, y1],
    [x0 + r, y1],
    [x0 + r * 0.28, y1 - r * 0.28],
    [x0, y1 - r],
    [x0, y0 + r],
    [x0 + r * 0.28, y0 + r * 0.28],
  ]);

/** A tennis ball of radius `r`: fuzz at its edge, its seam turned `deg`. */
export function ball(x: number, y: number, r: number, deg: number, ink: number): PathShape[] {
  const t = (deg * Math.PI) / 180;
  const turned = (px: number, py: number) =>
    [x + (px * Math.cos(t) - py * Math.sin(t)) * r, y + (px * Math.sin(t) + py * Math.cos(t)) * r] as const;
  const d = oval(x, y, r);
  const seam = (side: 1 | -1) =>
    pen(
      arc(side * 1.12, 0, 0.74, 0.82, side === 1 ? 118 : -62, side === 1 ? 242 : 62, 8).map(([px, py]) =>
        turned(px, py),
      ),
      r * 0.2,
      'ballSeam',
      [0.8, 0.8],
    );
  return [
    fill(inked(d, ink * 0.8, ink * 1.3), 'ballInk'),
    fill(d, 'ball'),
    shadow(d, 'ballLo', r * 0.62),
    fill(oval(x - r * 0.4, y - r * 0.44, r * 0.32, r * 0.22, -38), 'ballHi'),
    seam(1),
    seam(-1),
  ];
}

const BARREL = slab(-1.0, -0.6, 2.9, 0.56, 0.24);
const TANK = blob([
  [-2.0, -0.62],
  [-1.3, -0.84],
  [-0.65, -0.72],
  [-0.5, 0],
  [-0.65, 0.72],
  [-1.3, 0.84],
  [-2.0, 0.62],
  [-2.24, 0],
]);
const CUP = blob([
  [2.42, -0.62],
  [2.52, -0.7],
  [2.86, -0.76],
  [3.14, -0.92],
  [3.28, -0.9],
  [3.36, -0.7],
  [3.4, 0],
  [3.36, 0.7],
  [3.28, 0.9],
  [3.14, 0.92],
  [2.86, 0.76],
  [2.52, 0.7],
  [2.42, 0.62],
  [2.38, 0],
]);
const DOME = blob([
  [-0.72, -0.5],
  [-0.84, -1.02],
  [-0.55, -1.48],
  [0.15, -1.64],
  [0.85, -1.48],
  [1.14, -1.02],
  [1.02, -0.5],
  [0.15, -0.44],
]);

export const gun = (): PathShape[] => [
  // The grips, under the body.
  ...shaded(
    blob([
      [-0.92, 0.3],
      [-0.12, 0.3],
      [-0.2, 0.9],
      [-0.36, 1.46],
      [-0.82, 1.52],
      [-1.02, 1.2],
    ]),
    GRIP,
    { ink: MID, shade: 0.22, light: 0.1 },
  ),
  pen(
    [
      [0.02, 0.5],
      [0.24, 0.8],
      [0.06, 1.06],
      [-0.24, 1.06],
    ],
    0.17,
    'gripInk',
    [0.9, 0.9],
  ),
  ...shaded(slab(1.12, 0.3, 2.02, 1.12, 0.22), GRIP, { ink: MID, shade: 0.22, light: 0.1 }),
  ...shaded(TANK, mat('tank'), { ink: [0.26, 0.42], shade: 0.44, light: 0.2 }),
  // The hopper: balls behind clear plastic.
  fill(inked(DOME, 0.24, 0.38), 'gunInk'),
  fill(DOME, 'hopper'),
  ...ball(-0.3, -0.8, 0.4, 20, 0.08),
  ...ball(0.58, -0.78, 0.4, 100, 0.08),
  ...ball(0.16, -1.16, 0.4, -30, 0.08),
  pen(
    [
      [-0.62, -0.8],
      [-0.6, -1.14],
      [-0.32, -1.36],
    ],
    0.14,
    'white',
    [0.2, 0.2],
  ),
  ...shaded(BARREL, GUN, { ink: [0.26, 0.42], shade: 0.44, light: 0.2 }),
  // The slot the pump runs in, and two rivets.
  pen(
    [
      [0.5, 0.22],
      [1.5, 0.22],
      [2.3, 0.22],
    ],
    0.16,
    'gunInk',
    [0.9, 0.9],
  ),
  fill(oval(-0.55, -0.02, 0.13), 'gunInk'),
  fill(oval(-0.58, -0.06, 0.07), 'gunHi'),
  // The dial on the tank.
  ...shaded(oval(-1.4, -0.04, 0.38), mat('dial'), { ink: FINE, shade: 0.1, light: 0 }),
  pen(
    [
      [-1.42, 0.0],
      [-1.32, -0.12],
      [-1.2, -0.24],
    ],
    0.13,
    'tipLo',
    [0.9, 0.5],
  ),
  ...shaded(CUP, TIP, { ink: [0.26, 0.42], shade: 0.42, light: 0.16 }),
  fill(oval(3.27, 0, 0.17, 0.6), 'tipInk'),
  pen(
    [
      [2.72, -0.62],
      [2.62, 0],
      [2.72, 0.62],
    ],
    0.14,
    'tipLo',
    [0.6, 0.6],
  ),
  rimLight(BARREL, 0.1, 'rim', 90),
];
