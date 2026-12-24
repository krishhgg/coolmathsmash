import type { LinearGradient, PathShape } from '../../../render/rig/types';
import { ellipse, fill, pt, spline, stroke, type Pt } from './draw';
import { tapered } from './face';

/**
 * His paws and feet, tucked into the fur until he needs them. A paw reaches along +x with its middle at the origin and
 * a furry arm behind it, long enough to run back under his coat; the `mitt` drawings are for the front paw, which goes over it. A foot stands on y 0 with its toes at +x.
 */

const lit = (x0: number, y0: number, x1: number, y1: number): LinearGradient => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: [
    { offset: 0, color: 'furHi' },
    { offset: 0.4, color: 'furLight' },
    { offset: 1, color: 'furDark' },
  ],
});

const INK = 0.5;

/** The arm: a sleeve of fur, ragged where it meets the wrist. */
const sleeve = `M${pt([-4.6, -0.95])}C${pt([-3.4, -1.2])} ${pt([-2.2, -1.35])} ${pt([-0.75, -1.5])}Q${pt([-1, -1.0])} ${pt([-0.5, -0.62])}Q${pt([-0.95, -0.3])} ${pt([-0.42, 0.1])}Q${pt([-0.95, 0.4])} ${pt([-0.55, 0.82])}Q${pt([-1.1, 0.95])} ${pt([-0.95, 1.42])}C${pt([-2.2, 1.35])} ${pt([-3.4, 1.15])} ${pt([-4.6, 0.95])}Z`;
const arm: PathShape[] = [
  stroke(sleeve, 'line', INK),
  fill(sleeve, {
    type: 'linear',
    x0: 0,
    y0: -1.3,
    x1: 0,
    y1: 1.3,
    stops: [
      { offset: 0, color: 'furLight' },
      { offset: 0.5, color: 'fur' },
      { offset: 1, color: 'furDeep' },
    ],
  }),
  fill(tapered([-3.8, -0.72], [-2.4, -1.0], [-1.15, -1.02], 0.34, 0.1), 'furHi'),
];

/**
 * The front arm lies over his coat, so it has no end to hide: tufts of the coat's own colour run back into it, and only
 * its two sides are inked.
 */
const nearSides = `M${pt([-2.3, -1.12])}C${pt([-1.8, -1.32])} ${pt([-1.3, -1.45])} ${pt([-0.75, -1.5])}M${pt([-0.95, 1.42])}C${pt([-1.5, 1.42])} ${pt([-1.9, 1.32])} ${pt([-2.3, 1.12])}`;
const nearSleeve = `M${pt([-0.75, -1.5])}Q${pt([-1, -1.0])} ${pt([-0.5, -0.62])}Q${pt([-0.95, -0.3])} ${pt([-0.42, 0.1])}Q${pt([-0.95, 0.4])} ${pt([-0.55, 0.82])}Q${pt([-1.1, 0.95])} ${pt([-0.95, 1.42])}C${pt([-1.7, 1.45])} ${pt([-2.6, 1.25])} ${pt([-3.7, 1.25])}Q${pt([-3.0, 0.9])} ${pt([-2.75, 0.5])}Q${pt([-3.6, 0.45])} ${pt([-4.5, 0.15])}Q${pt([-3.3, -0.05])} ${pt([-2.85, -0.4])}Q${pt([-3.4, -0.65])} ${pt([-3.9, -1.1])}C${pt([-2.7, -1.05])} ${pt([-1.6, -1.45])} ${pt([-0.75, -1.5])}Z`;
const nearArm: PathShape[] = [
  stroke(nearSides, 'line', INK),
  fill(nearSleeve, {
    type: 'linear',
    x0: 0,
    y0: -1.4,
    x1: 0,
    y1: 1.4,
    stops: [
      { offset: 0, color: 'furLight' },
      { offset: 0.55, color: 'fur' },
      { offset: 1, color: 'furDark' },
    ],
  }),
  fill(tapered([-3.0, -0.72], [-2.0, -1.02], [-1.1, -1.05], 0.3, 0.1), 'furHi'),
];

const smooth = (points: Pt[]) => spline(points);

/** A fist, knuckles forward, the thumb folded across the fingers. */
const fist = smooth([
  [-0.95, -0.95],
  [-0.2, -1.32],
  [0.7, -1.22],
  [1.28, -0.62],
  [1.38, 0.1],
  [1.12, 0.85],
  [0.35, 1.25],
  [-0.5, 1.15],
  [-1.02, 0.5],
]);
const thumb = smooth([
  [-0.62, 0.02],
  [0.05, -0.18],
  [0.75, 0.05],
  [0.92, 0.42],
  [0.62, 0.74],
  [-0.05, 0.72],
  [-0.6, 0.62],
]);

const fistHand: PathShape[] = [
  stroke(fist, 'line', INK),
  fill(fist, lit(-0.7, -1.2, 0.7, 1.3)),
  fill(
    tapered([0.62, -1.12], [0.95, -0.78], [0.78, -0.42], 0.22, 0.3) +
      tapered([1.05, -0.55], [1.12, -0.22], [0.92, 0.05], 0.2, 0.3),
    'line',
  ),
  fill(tapered([-0.72, -0.72], [-0.25, -1.08], [0.3, -1.05], 0.24, 0.1), 'furGlint'),
  stroke(thumb, 'line', 0.3),
  fill(thumb, 'furLight'),
];

const openHand: PathShape[] = (() => {
  const finger = (x: number, y: number, dx: number, dy: number): string => {
    const l = Math.hypot(dx, dy);
    const [ux, uy] = [dx / l, dy / l];
    const p = (a: number, b: number): Pt => [x + ux * a - uy * b, y + uy * a + ux * b];
    return smooth([
      p(-0.4, -0.46),
      p(l * 0.6, -0.5),
      p(l, -0.28),
      p(l + 0.12, 0),
      p(l, 0.28),
      p(l * 0.6, 0.5),
      p(-0.4, 0.46),
    ]);
  };
  const fingers = [
    finger(0.35, -0.72, 0.95, -0.85),
    finger(0.72, -0.1, 1.25, -0.15),
    finger(0.5, 0.55, 1.05, 0.62),
  ];
  const thumbUp = finger(-0.35, -0.85, -0.05, -1.05);
  const palm = ellipse(0.05, 0, 1.15, 1.12);
  return [
    stroke([thumbUp, ...fingers, palm].join(''), 'line', INK),
    ...[thumbUp, ...fingers].map((d) => fill(d, 'furLight')),
    fill(palm, lit(-0.8, -1.1, 0.8, 1.1)),
    fill(
      smooth([
        [-0.45, 0.25],
        [0.1, -0.35],
        [0.65, 0.15],
        [0.35, 0.65],
        [-0.25, 0.65],
      ]),
      'pad',
    ),
    fill(
      ellipse(1.12, -1.38, 0.24, 0.22) + ellipse(1.72, -0.22, 0.25, 0.23) + ellipse(1.36, 1.02, 0.24, 0.22),
      'pad',
    ),
  ];
})();

export const paws: Record<string, PathShape[]> = {
  /** Clenched: to punch, or round the cord. */
  pawFist: [...arm, ...fistHand],
  mittFist: [...nearArm, ...fistHand],
  /** Open, fingers spread, the palm's pads showing: to grab, wave or brace. */
  pawOpen: [...arm, ...openHand],
  mittOpen: [...nearArm, ...openHand],
  /** A foot planted flat, three toes forward. */
  foot: (() => {
    const sole = smooth([
      [-1.5, -0.12],
      [-1.62, -0.95],
      [-0.8, -1.75],
      [0.4, -1.6],
      [1.5, -1.25],
      [2.05, -0.7],
      [1.9, -0.12],
      [0.9, 0],
      [-0.7, 0],
    ]);
    return [
      stroke(sole, 'line', INK),
      fill(sole, lit(-0.6, -1.7, 0.7, 0.2)),
      fill(
        tapered([1.05, -1.0], [1.35, -0.6], [1.1, -0.12], 0.22, 0.3) +
          tapered([1.62, -0.88], [1.8, -0.5], [1.6, -0.12], 0.2, 0.3),
        'line',
      ),
      fill(tapered([-0.9, -1.35], [0, -1.62], [0.95, -1.22], 0.24, 0.1), 'furGlint'),
    ];
  })(),
};
