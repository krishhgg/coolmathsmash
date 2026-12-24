import { KEY_LIGHT, RIM_SIDE, SHADE_SIDE, band } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';
import { ellipse } from './parts';

export const ink = (d: string, fill: Paint, width = 0.2): PathShape => ({
  d,
  fill,
  stroke: { color: 'line', width },
});
export const line = (d: string, width = 0.28): PathShape => ({
  d,
  stroke: { color: 'line', width },
});

/** The longest piece of a strip: the one round the ball of the head, without the scraps on the flame's tips. */
const longest = (strip: string): string =>
  strip.split(/(?=M)/).reduce((best, piece) => (piece.length > best.length ? piece : best), '');

/**
 * Makes the outline of a head heavier on its shaded side. It goes inwards, over the head's edge, so the head's own
 * outline still holds everything drawn on it. `spread` is how far round it goes: at a sharp tip it would start with a
 * step, so a head with tips needs one that stops short of them.
 */
export const weight = (d: string, spread = 110): PathShape => ({
  d: longest(band(d, { towards: SHADE_SIDE, width: 0.24, spread, inset: 0.06, samples: 96 })),
  fill: 'line',
});

type View = 'front' | 'side' | 'down';

/**
 * The chin stays on the neck as the four tips flicker. In profile the upper flame trails
 * behind the face. The two inner flames follow the same bend as the silhouette. The fire lights itself, so its
 * shadow only follows the right edge of the ball and of each tip.
 */
function flame(view: View, sway: number, lift: number): PathShape[] {
  // Lying on his back, the left cheek flattens against the floor and the tips curl up.
  const down = view === 'down';
  const lean = (down ? 0.42 : view === 'side' ? -0.46 : 0) + sway * 0.06;
  const p = (x: number, y: number) => {
    const h = Math.max(0, -y - (down ? 0 : 1));
    const cheek = down && x < 0 ? 0.78 * x : x;
    return `${(cheek + h * lean).toFixed(2)} ${y.toFixed(2)}`;
  };
  const outline = ink(
    [
      `M${p(-3.5, 0)}`,
      `C${p(-3.52, -1.4)} ${p(-4.34, -2.91)} ${p(-4.04, -3.97 - lift * 0.35)}`,
      `Q${p(-3.24, -3.04)} ${p(-2.51, -2.75)}`,
      `Q${p(-2.95, -5.12)} ${p(-2.27, -7.59 - lift * 0.22)}`,
      `Q${p(-1.32, -5.19)} ${p(-0.14, -4.03)}`,
      `Q${p(0.49, -4.61)} ${p(1.25, -6.15 + lift * 0.42)}`,
      `Q${p(1.37, -4.5)} ${p(1.83, -3.67)}`,
      `Q${p(2.58, -4.27)} ${p(3.65, -5.95 - sway * 0.42)}`,
      `C${p(4.06, -4.49)} 3.22 -2.22 3.5 0`,
      `C3.6 1.81 1.89 3.41 0 3.41 C${p(-2.03, 3.41)} ${p(-3.5, 1.95)} ${p(-3.5, 0)}Z`,
    ].join(''),
    // Hottest at the brow. The ball and the tips cool towards their edges.
    {
      type: 'radial',
      cx: view === 'side' ? 0.15 : -0.35,
      cy: -1.9,
      r: 6.6,
      stops: [
        { offset: 0, color: 'fireMid' },
        { offset: 0.5, color: 'fire' },
        { offset: 0.72, color: 'fire' },
        { offset: 1, color: 'fireLo' },
      ],
    },
    0.24,
  );
  const strip = (towards: number, width: number, spread: number, inset: number, fill: string): PathShape => ({
    d: band(outline.d, { towards, width, spread, inset, samples: 96 }),
    fill,
  });
  return [
    outline,
    strip(SHADE_SIDE, 0.95, 100, 0.1, 'fireLo'),
    strip(KEY_LIGHT - 40, 0.34, 40, 0.34, 'skinHi'),
    {
      d: [
        `M${p(-1.97, -3.74)} Q${p(-1.56, -3.61)} ${p(-1.39, -3.3)}`,
        `Q${p(-1.4, -4.42)} ${p(-1.55, -5.34 - lift * 0.22)}`,
        `L${p(-0.14, -3.6)} L${p(0.97, -4.94 + lift * 0.22)} L${p(1.41, -3.1)}`,
        `L${p(1.86, -3.4 - sway * 0.06)} Q${p(1.7, -3.06)} ${p(1.91, -2.81)}`,
        `C${p(2.17, -0.55)} ${p(-1.76, -0.38)} ${p(-1.88, -2.46)}Z`,
      ].join(''),
      fill: 'fireMid',
    },
    {
      d: [
        `M${p(-1.02, -3.48)} L${p(-0.71, -3.25)} L${p(-0.78, -4.07 - lift * 0.13)}`,
        `L${p(-0.09, -3.29)} L${p(0.62, -3.95)} L${p(0.72, -3.44)} L${p(1.07, -3.64)}`,
        `L${p(0.99, -2.68)} C${p(0.94, -1.46)} ${p(-1.08, -1.53)} ${p(-1.02, -2.74)}Z`,
      ].join(''),
      fill: 'fireHot',
    },
    // It stops short of the neck.
    { d: longest(strip(RIM_SIDE - 4, 0.24, 34, 0.36, 'rim').d), fill: 'rim' },
    weight(outline.d, 72),
  ];
}

const flicker = (view: View) =>
  [
    flame(view, 0, 0),
    flame(view, 0.95, 0.65),
    flame(view, 0.6, -0.75),
    flame(view, -0.45, -1),
    flame(view, -1, 0.5),
  ] as const;

export const front = flicker('front');
export const side = flicker('side');
export const down = flicker('down');

const pupil = (x: number, y: number): PathShape => ({ d: ellipse(x, y, 0.19, 0.23), fill: 'line' });
/** An eye white or lens with the shadow of the brow along its top. */
export const eyeball = (d: string, width: number, depth: number): PathShape[] => [
  { d, fill: 'eye' },
  { d: band(d, { towards: -80, width: depth, spread: 80 }), fill: 'eyeLo' },
  line(d, width),
];
const eye = (x: number, y: number, r: number, dx = 0.16, dy = 0.07) => [
  ...eyeball(ellipse(x, y, r, r * 1.05), 0.18, r * 0.42),
  pupil(x + dx, y + dy),
];
const grin = line('M-1.26 1.22 C-0.58 2.09 0.62 2.33 1.39 1.42', 0.32);
const sideGrin = line('M0.85 1.25 Q1.69 2.13 2.59 1.34', 0.31);
const glare = [
  ...eyeball('M-2.04 -0.67 L-0.38 -0.14 C-0.58 0.93 -2.13 0.69 -2.04 -0.67Z', 0.2, 0.34),
  ...eyeball('M0.53 -0.1 L1.99 -0.63 C2.14 0.53 0.77 0.87 0.53 -0.1Z', 0.2, 0.34),
  pupil(-1.02, -0.05),
  pupil(1.36, -0.04),
  line('M-2.2 -0.72 L-0.28 -0.11 M0.44 -0.07 L2.16 -0.72', 0.31),
];
const sideGlare = [
  ...eyeball('M0.96 -0.85 L2.64 -0.3 C2.42 0.91 0.83 0.68 0.96 -0.85Z', 0.2, 0.36),
  pupil(2.04, -0.15),
  line('M0.78 -0.91 L2.77 -0.24', 0.32),
];

export const faces: Record<string, PathShape[]> = {
  faceFront: [...eye(-1.2, -0.3, 0.84), ...eye(1.25, -0.25, 0.74), grin],
  faceFrontBlink: [line('M-2 -0.4 Q-1.21 0.29 -0.4 -0.4 M0.48 -0.34 Q1.28 0.26 2 -0.34'), grin],
  faceFrontAngry: [...glare, grin],
  faceFrontShout: [
    ...glare,
    ink('M-1.23 1.15 Q0 1.14 1.35 1.03 C1.31 2.84 -1.11 2.97 -1.23 1.15Z', 'mouth', 0.15),
    { d: 'M-0.56 2.09 Q0.08 1.54 0.78 2.03 Q0.21 2.55 -0.56 2.09Z', fill: 'tongue' },
  ],
  faceFrontHurt: [
    line('M-1.96 -0.84 L-0.62 -0.25 L-1.96 0.27 M1.93 -0.76 L0.68 -0.2 L1.93 0.34'),
    ink(ellipse(-0.1, 1.7, 0.42, 0.36), 'mouth', 0.14),
  ],
  faceFrontDazed: [
    ...eye(-1.2, -0.3, 0.84, -0.34, -0.18),
    ...eye(1.25, -0.25, 0.74, 0.32, 0.21),
    line('M-1.1 1.6 Q-0.54 1.13 0 1.65 Q0.53 1.13 1.1 1.6'),
  ],
  faceFrontStrain: [
    ...glare,
    ink('M-1 1.3 Q0.2 1.52 1.2 1.25 L1.15 1.9 Q0 2.12 -0.95 1.85Z', 'teeth', 0.15),
    line('M-0.94 1.59 Q0.2 1.8 1.14 1.57', 0.1),
  ],
  faceSide: [...eye(1.8, -0.4, 0.86, 0.26), sideGrin],
  faceSideBlink: [line('M0.98 -0.47 Q1.81 0.2 2.64 -0.47'), sideGrin],
  faceSideAngry: [...sideGlare, sideGrin],
  faceSideShout: [
    ...sideGlare,
    ink('M0.9 0.95 L2.65 0.83 C2.55 2.49 1.04 2.61 0.9 0.95Z', 'mouth', 0.15),
    { d: 'M1.39 1.84 Q1.87 1.35 2.2 1.83 Q1.76 2.25 1.39 1.84Z', fill: 'tongue' },
  ],
  faceSideHurt: [
    line('M2.52 -0.96 L1.22 -0.38 L2.52 0.16'),
    ink(ellipse(1.75, 1.45, 0.36, 0.3), 'mouth', 0.14),
  ],
  faceUp: [
    ...eye(-1.2, -1.15, 0.92, 0.04, -0.36),
    ...eye(1.25, -1.1, 0.84, 0.04, -0.36),
    line('M-0.9 0.75 Q0 1.64 1.05 0.8'),
  ],
};
