import { flattenPath } from '../../../render/rig/geometry';
import { RIM_SIDE, SHADE_SIDE, band } from '../../../render/rig/shade';
import type { PathShape, RadialGradient } from '../../../render/rig/types';
import { eyeball, ink, line, weight } from '../../fireboy/art/head';
import { ellipse } from '../../fireboy/art/parts';

/**
 * Watergirl's head: a drop of water with its tip drawn back to the hair tie, and a fringe breaking over her brow
 * like a wave. Drawn round the head centre with the chin 3.41 below it, facing right. Her ponytail is in hair.ts.
 */

/** The shadow hanging under the open line `d`, `depth` deep in the middle and gone at both ends. */
function under(d: string, depth: number): string {
  const flat = flattenPath(d, 12)[0]!;
  const top = Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!] as const);
  const low = top.map(([x, y], i) => [x, y + depth * Math.sin((Math.PI * i) / (top.length - 1)) ** 0.7]);
  return `M${[...top, ...low.reverse()].map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}Z`;
}

/** Light on a round form: `hi` at `cx`, `cy`, the form's own color `mid` at `hold` of the way out, `lo` at `r`. */
const glow = (
  [hi, mid, lo]: readonly [string, string, string],
  [cx, cy]: Pt,
  r: number,
  hold: number,
): RadialGradient => ({
  type: 'radial',
  cx,
  cy,
  r,
  stops: [
    { offset: 0, color: hi },
    { offset: hold, color: mid },
    { offset: 1, color: lo },
  ],
});

type View = 'front' | 'side' | 'up' | 'down';
type Pt = readonly [number, number];

/** Where the tip of the drop is tied back, in head space. */
const TIE: Record<View, Pt> = {
  front: [-0.95, -5.35],
  side: [-1.75, -5.15],
  up: [-1.2, -5.2],
  down: [-0.55, -5.35],
};

function head(view: View): PathShape[] {
  // Lying on her back, the left cheek flattens against the floor as Fireboy's does.
  const p = (x: number, y: number) =>
    `${(view === 'down' && x < 0 ? 0.76 * x : x).toFixed(2)} ${y.toFixed(2)}`;
  const side = view === 'side';
  const [tx, ty] = TIE[view];
  const tip = `${tx} ${ty - 0.35}`;
  /** Raises the fringe when she looks up. */
  const up = view === 'up' ? -1.05 : 0;
  const crown = side
    ? [`C${p(3.55, -2.35)} ${p(2.35, -4.35)} ${p(0.55, -4.85)}`, `C${p(-0.4, -5.1)} ${p(-1.1, -5.15)} ${tip}`]
    : [`C${p(3.5, -2.3)} ${p(2.45, -3.95)} ${p(0.95, -4.65)}`, `C${p(0.3, -4.95)} ${p(-0.35, -5.2)} ${tip}`];
  const nape = side
    ? `C${p(-2.35, -4.65)} ${p(-3.5, -2.85)} ${p(-3.5, -0.45)}`
    : `C${p(-1.55, -4.7)} ${p(-3.45, -3.1)} ${p(-3.5, -0.35)}`;
  const outline = [
    `M${p(0, 3.41)} C${p(1.95, 3.41)} ${p(3.5, 1.95)} ${p(3.5, -0.2)}`,
    ...crown,
    nape,
    `C${p(-3.5, 1.9)} ${p(-2.05, 3.41)} ${p(0, 3.41)}Z`,
  ].join('');
  /** The hair's lower edge, from the forehead back to the temple (or the nape in profile). */
  const edge = side
    ? [
        `C${p(2.7, -2.75)} ${p(1.9, -3.05)} ${p(1.35, -3.55)}`,
        `C${p(1.05, -2.35)} ${p(0.15, -1.6)} ${p(-0.75, -1.2)}`,
        `C${p(-0.35, -0.55)} ${p(-0.45, 0.35)} ${p(-1.05, 0.95)}`,
        `C${p(-1.35, 1.65)} ${p(-1.95, 2.05)} ${p(-2.75, 2.05)}`,
      ]
    : [
        `C${p(2.7, -2.2 + up)} ${p(2.05, -2.85 + up)} ${p(1.75, -3.55 + up * 0.6)}`,
        `C${p(0.95, -2.55 + up)} ${p(-0.35, -2.2 + up)} ${p(-1.35, -2.05 + up)}`,
        `C${p(-2.25, -1.85 + up)} ${p(-2.85, -1.2 + up)} ${p(-3.2, 0.35 + up)}`,
      ];
  /** Where the fringe meets the outline, and the outline's own curve up to it from the crown, so no hair shows outside. */
  const brow = side ? p(3.35, -1.75) : up ? p(3.11, -2.3) : p(3.41, -1.25);
  const temple = up ? `${p(1.9, -4.21)} ${p(2.67, -3.38)}` : `${p(2.19, -4.07)} ${p(3.12, -2.84)}`;
  const hair = side
    ? [`M${brow}`, ...edge, `C${p(-3.25, 1.35)} ${p(-3.5, 0.5)} ${p(-3.5, -0.45)}`]
    : [`M${brow}`, ...edge, `L${p(-3.5, -0.35 + up * 0.5)}`];
  const back = side
    ? `C${p(-3.5, -2.85)} ${p(-2.35, -4.65)} ${tip} C${p(-1.1, -5.15)} ${p(-0.4, -5.1)} ${p(0.55, -4.85)} C${p(2.05, -4.45)} ${p(3.05, -3.2)} ${brow}Z`
    : `C${p(-3.45, -3.1)} ${p(-1.55, -4.7)} ${tip} C${p(-0.35, -5.2)} ${p(0.3, -4.95)} ${p(0.95, -4.65)} C${temple} ${brow}Z`;
  const fringe = `M${brow}` + edge.join('');
  const hairs = hair.join('') + back;
  return [
    ink(outline, glow(['waterHi', 'water', 'waterLo'], [-1.2, -1.4], 6, 0.6), 0.24),
    { d: band(outline, { towards: SHADE_SIDE, width: 0.95, spread: 100, samples: 96 }), fill: 'waterLo' },
    {
      d: band(outline, { towards: RIM_SIDE, width: 0.22, spread: 42, inset: 0.36, samples: 96 }),
      fill: 'rim',
    },
    // The fringe's shadow on her brow. In profile it ends where the hair turns down in front of her ear.
    { d: under(side ? `M${brow}${edge[0]}${edge[1]}` : fringe, 0.55), fill: 'waterLo' },
    // Its light starts outside the head, so the streak over the crown still shows.
    { d: hairs, fill: glow(['hairHi', 'hair', 'hairLo'], [-4.6, -4.8], 10, 0.55) },
    { d: band(hairs, { towards: RIM_SIDE, width: 0.6, spread: 70, samples: 96 }), fill: 'hairLo' },
    // Light running over the crown, and a glint where the drop is wettest.
    {
      d: side
        ? `M${p(-2.85, -1.1)} C${p(-2.75, -2.75)} ${p(-1.85, -4.05)} ${p(-0.55, -4.45)} C${p(-1.3, -3.55)} ${p(-1.95, -2.35)} ${p(-2.05, -1.05)} C${p(-2.2, -0.55)} ${p(-2.75, -0.5)} ${p(-2.85, -1.1)}Z`
        : `M${p(-2.85, -1.75 + up * 0.6)} C${p(-2.55, -3.05)} ${p(-1.5, -4.05)} ${p(-0.45, -4.55)} C${p(-0.8, -3.75)} ${p(-1.35, -3.05)} ${p(-1.95, -2.55 + up * 0.5)} C${p(-2.35, -2.2 + up * 0.6)} ${p(-2.6, -1.95 + up * 0.6)} ${p(-2.85, -1.75 + up * 0.6)}Z`,
      fill: 'hairHi',
    },
    line(fringe, 0.2),
    { d: outline, stroke: { color: 'line', width: 0.24 } },
    weight(outline),
    // The hair tie: a bead of foam at the tip of the drop.
    ink(ellipse(tx, ty, 0.78, 0.52), 'foam', 0.2),
  ];
}

export const front = head('front');
export const side = head('side');
export const up = head('up');
export const down = head('down');

const pupil = (x: number, y: number, r = 1): PathShape[] => [
  { d: ellipse(x, y, 0.4 * r, 0.52 * r), fill: 'iris' },
  { d: ellipse(x, y + 0.22 * r, 0.27 * r, 0.22 * r), fill: 'irisHi' },
  { d: ellipse(x - 0.13 * r, y - 0.2 * r, 0.15 * r, 0.18 * r), fill: 'eye' },
];
/** A tall round eye under a heavy lid, with two lashes flicked out at `out` (-1 left, 1 right). */
const eye = (x: number, y: number, r: number, out: 1 | -1, dx = 0.12, dy = 0.08) => [
  ...eyeball(ellipse(x, y, r * 0.92, r * 1.15), 0.16, r * 0.42),
  ...pupil(x + dx, y + dy),
  lashes(x, y, r, out),
];
const lashes = (x: number, y: number, r: number, out: 1 | -1) => {
  const p = (u: number, v: number) => `${(x + u * r * out).toFixed(2)} ${(y + v * r).toFixed(2)}`;
  return line(
    `M${p(-0.85, -0.62)} C${p(-0.4, -1.35)} ${p(0.5, -1.35)} ${p(0.95, -0.45)} M${p(0.72, -0.86)} L${p(1.42, -1.12)} M${p(0.95, -0.45)} L${p(1.62, -0.5)}`,
    0.27,
  );
};
const smile = line('M-0.8 1.75 C-0.4 2.35 0.5 2.4 0.95 1.7', 0.28);
const sideSmile = line('M1.05 1.7 Q1.7 2.35 2.5 1.65', 0.28);
/** Lids drawn down to the nose over eyes narrowed to a lens. */
const glare = [
  ...eyeball('M-2.15 -0.75 L-0.4 -0.05 C-0.45 1 -2.05 0.95 -2.15 -0.75Z', 0.16, 0.36),
  ...eyeball('M0.6 -0.05 L2.25 -0.75 C2.2 0.95 0.7 1 0.6 -0.05Z', 0.16, 0.36),
  ...pupil(-1.05, 0.18, 0.8),
  ...pupil(1.2, 0.18, 0.8),
  line('M-2.45 -0.72 L-2.2 -0.8 L-0.25 0 M0.45 0 L2.3 -0.8 L2.85 -0.62', 0.32),
];
const sideGlare = [
  ...eyeball('M0.9 -0.8 L2.65 -0.15 C2.45 0.95 0.95 0.95 0.9 -0.8Z', 0.16, 0.38),
  ...pupil(2, 0.14, 0.8),
  line('M0.3 -0.72 L0.85 -0.86 L2.8 -0.12', 0.32),
];
const shout = (x: number): PathShape[] => [
  ink(
    `M${x - 0.95} 1.35 Q${x} 1.5 ${x + 0.95} 1.3 C${x + 0.85} 2.9 ${x - 0.85} 2.95 ${x - 0.95} 1.35Z`,
    'mouth',
    0.18,
  ),
  { d: `M${x - 0.5} 2.3 Q${x} 1.8 ${x + 0.5} 2.28 Q${x} 2.72 ${x - 0.5} 2.3Z`, fill: 'tongue' },
];

export const faces: Record<string, PathShape[]> = {
  faceFront: [...eye(-1.3, 0, 0.86, -1), ...eye(1.4, 0, 0.82, 1), smile],
  faceFrontBlink: [
    line(
      'M-2.15 -0.1 Q-1.3 0.6 -0.5 -0.05 M-2.15 -0.1 L-2.65 -0.3 M-1.95 0.14 L-2.4 0.3 M0.65 -0.05 Q1.45 0.6 2.25 -0.1 M2.25 -0.1 L2.75 -0.3 M2.05 0.14 L2.5 0.3',
    ),
    smile,
  ],
  faceFrontAngry: [...glare, line('M-0.6 1.95 Q0.15 1.5 0.95 1.95')],
  faceFrontShout: [...glare, ...shout(0.1)],
  faceFrontHurt: [
    line('M-2.1 -0.5 L-0.7 0.1 L-2.1 0.65 M2.2 -0.5 L0.8 0.1 L2.2 0.65'),
    ink(ellipse(0.05, 2, 0.46, 0.4), 'mouth', 0.16),
  ],
  faceFrontDazed: [
    ...eye(-1.3, 0, 0.86, -1, -0.3, -0.3),
    ...eye(1.4, 0, 0.82, 1, 0.28, 0.32),
    line('M-0.9 2 Q-0.4 1.5 0.1 2 Q0.6 2.45 1.05 1.95'),
  ],
  faceFrontStrain: [
    ...glare,
    ink('M-0.85 1.6 Q0.1 1.75 1 1.55 L0.95 2.2 Q0.1 2.4 -0.8 2.2Z', 'teeth', 0.17),
    line('M-0.8 1.93 Q0.1 2.08 0.95 1.88', 0.12),
  ],
  faceSide: [...eye(1.75, 0, 0.88, -1, 0.24), sideSmile],
  faceSideBlink: [
    line('M0.9 -0.05 Q1.75 0.6 2.6 -0.05 M0.9 -0.05 L0.4 -0.25 M1.1 0.18 L0.65 0.35'),
    sideSmile,
  ],
  faceSideAngry: [...sideGlare, line('M1.2 1.95 Q1.8 1.5 2.5 1.8')],
  faceSideShout: [...sideGlare, ...shout(1.7)],
  faceSideHurt: [line('M2.6 -0.5 L1.2 0.1 L2.6 0.65'), ink(ellipse(1.75, 1.9, 0.42, 0.36), 'mouth', 0.16)],
  faceUp: [
    ...eye(-1.3, -1.05, 0.86, -1, 0.05, -0.26),
    ...eye(1.4, -1.05, 0.82, 1, 0.05, -0.26),
    line('M-0.75 0.85 Q0.1 1.7 0.95 0.8'),
  ],
};
