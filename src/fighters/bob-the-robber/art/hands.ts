import type { PathShape } from '../../../render/rig/types';
import { blob, capsule, crease, fill, model, type P } from './shapes';

/**
 * Bob's hands, in fingerless gloves: three fingers and a thumb (hand space: the wrist is the origin and the fingers point
 * down +y, the thumb on the +x side). A hand that holds something is drawn on the prop's own bone instead, so its fingers
 * wrap round the prop at any angle.
 */

const GLOVE = { base: 'glove', lo: 'gloveLo', hi: 'gloveHi' };

/** One finger (or a thumb) from (x0, y0) to (x1, y1): bare skin with a lit side. */
const finger = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): PathShape[] => [
  ...model(capsule(x0, y0, x1, y1, r0, r1), {
    base: 'hand',
    lo: 'handLo',
    ink: [0.12, 0.2],
    shade: r0 * 0.75,
    samples: 13,
  }),
  fill(capsule(x0 - r0 * 0.3, y0 - r0 * 0.1, x1 - r1 * 0.3, y1 - r1 * 0.3, r0 * 0.26, r1 * 0.22), 'handHi'),
];

/** The hem of a glove finger, a dark ring round a knuckle. */
const seam = (a: P, b: P): PathShape =>
  crease([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.08], b], 0.16, 'line');

/** At ease: fingers a little curled, the thumb out in front. */
export const handOpen = (): PathShape[] => [
  ...finger(-0.5, 0.95, -0.56, 1.5, 0.27, 0.23),
  ...finger(-0.02, 1.05, -0.02, 1.74, 0.28, 0.24),
  ...finger(0.46, 0.98, 0.52, 1.56, 0.27, 0.23),
  ...finger(0.62, 0.5, 1.12, 0.94, 0.27, 0.22),
  ...model(
    blob([
      [-0.5, -0.06],
      [0.5, -0.06],
      [0.84, 0.42],
      [0.78, 0.98],
      [0.3, 1.2],
      [-0.36, 1.18],
      [-0.8, 0.92],
      [-0.8, 0.4],
    ]),
    {
      ...GLOVE,
      ink: [0.18, 0.28],
      shade: 0.34,
      light: 0.16,
      samples: 20,
    },
  ),
  crease(
    [
      [-0.24, 0.9],
      [-0.26, 1.08],
      [-0.24, 1.22],
    ],
    0.1,
  ),
  crease(
    [
      [0.22, 0.9],
      [0.24, 1.08],
      [0.22, 1.24],
    ],
    0.1,
  ),
];

/** Fingers spread wide, for a fall, a fright or a push. */
export const handSpread = (): PathShape[] => [
  ...finger(-0.56, 0.86, -1.02, 1.42, 0.27, 0.22),
  ...finger(-0.04, 1.05, -0.1, 1.86, 0.28, 0.23),
  ...finger(0.46, 0.94, 0.82, 1.6, 0.27, 0.22),
  ...finger(0.6, 0.44, 1.32, 0.66, 0.27, 0.22),
  ...model(
    blob([
      [-0.5, -0.06],
      [0.5, -0.06],
      [0.84, 0.4],
      [0.78, 0.96],
      [0.3, 1.18],
      [-0.36, 1.16],
      [-0.82, 0.92],
      [-0.8, 0.4],
    ]),
    {
      ...GLOVE,
      ink: [0.18, 0.28],
      shade: 0.34,
      light: 0.16,
      samples: 20,
    },
  ),
];

/** A closed fist seen from the side, the thumb folded over the fingers. */
export const fist = (): PathShape[] => [
  ...model(
    blob([
      [-0.54, -0.04],
      [0.54, -0.04],
      [0.9, 0.42],
      [0.9, 1.0],
      [0.5, 1.4],
      [-0.4, 1.42],
      [-0.9, 1.04],
      [-0.9, 0.44],
    ]),
    {
      ...GLOVE,
      ink: [0.2, 0.32],
      shade: 0.36,
      light: 0.18,
      samples: 20,
    },
  ),
  ...finger(-0.56, 0.92, -0.5, 1.2, 0.29, 0.27),
  ...finger(0.0, 0.98, 0.04, 1.26, 0.3, 0.28),
  ...finger(0.54, 0.92, 0.54, 1.18, 0.29, 0.26),
  ...finger(0.68, 0.42, 0.06, 0.82, 0.27, 0.24),
];

/** One finger out: a point, or a finger to his lips. */
export const point = (): PathShape[] => [
  ...finger(0.06, 0.96, 0.12, 2.1, 0.29, 0.24),
  ...model(
    blob([
      [-0.52, -0.04],
      [0.52, -0.04],
      [0.86, 0.42],
      [0.84, 0.96],
      [0.4, 1.3],
      [-0.42, 1.32],
      [-0.86, 1.0],
      [-0.86, 0.42],
    ]),
    {
      ...GLOVE,
      ink: [0.2, 0.3],
      shade: 0.34,
      light: 0.17,
      samples: 20,
    },
  ),
  ...finger(-0.5, 0.94, -0.42, 1.18, 0.27, 0.25),
  ...finger(0.56, 0.9, 0.5, 1.14, 0.27, 0.24),
  ...finger(0.64, 0.44, 0.0, 0.8, 0.26, 0.23),
];

/** Hooked over a ledge: the fingers lie flat on top, bent at the knuckles. */
export const ledgeGripHand = (): PathShape[] => [
  ...model(
    blob([
      [-0.5, -0.06],
      [0.48, -0.08],
      [0.84, 0.36],
      [0.82, 0.92],
      [0.36, 1.18],
      [-0.36, 1.18],
      [-0.82, 0.92],
      [-0.82, 0.36],
    ]),
    {
      ...GLOVE,
      ink: [0.2, 0.3],
      shade: 0.32,
      light: 0.17,
      samples: 20,
    },
  ),
  ...finger(-0.54, 0.82, -0.52, 1.3, 0.29, 0.26),
  ...finger(0.02, 0.88, 0.04, 1.4, 0.3, 0.27),
  ...finger(0.56, 0.82, 0.6, 1.28, 0.28, 0.25),
  seam([-0.8, 0.72], [-0.28, 0.76]),
  seam([-0.26, 0.76], [0.3, 0.76]),
  seam([0.3, 0.74], [0.82, 0.68]),
];

/**
 * A fist closed round a stick (the prop's own space: the stick runs along +x through the origin). The back of the glove
 * shows above it, three fingers come over the front and the thumb locks them from below.
 */
export const grip = (): PathShape[] => [
  ...model(
    blob([
      [-0.84, -0.62],
      [0, -0.92],
      [0.84, -0.62],
      [1.0, 0],
      [0.8, 0.66],
      [0, 0.86],
      [-0.8, 0.66],
      [-1.0, 0],
    ]),
    {
      ...GLOVE,
      ink: [0.2, 0.32],
      shade: 0.36,
      light: 0.18,
      samples: 20,
    },
  ),
  ...finger(-0.58, -0.22, -0.54, 0.4, 0.29, 0.27),
  ...finger(0.0, -0.26, 0.02, 0.46, 0.31, 0.29),
  ...finger(0.58, -0.22, 0.56, 0.38, 0.29, 0.26),
  seam([-0.86, -0.3], [-0.3, -0.34]),
  seam([-0.3, -0.36], [0.32, -0.36]),
  seam([0.3, -0.34], [0.86, -0.3]),
];

/** The same fist round something that hangs from it, such as the neck of the sack (which runs down +y). */
export const gripDown = (): PathShape[] => [
  ...model(
    blob([
      [-0.62, -0.84],
      [0, -1.0],
      [0.66, -0.8],
      [0.94, 0],
      [0.66, 0.8],
      [0, 0.96],
      [-0.66, 0.8],
      [-0.94, 0],
    ]),
    {
      ...GLOVE,
      ink: [0.2, 0.32],
      shade: 0.36,
      light: 0.18,
      samples: 20,
    },
  ),
  ...finger(-0.2, -0.56, 0.44, -0.54, 0.28, 0.27),
  ...finger(-0.24, 0.0, 0.5, 0.02, 0.3, 0.29),
  ...finger(-0.2, 0.56, 0.42, 0.56, 0.28, 0.26),
];
