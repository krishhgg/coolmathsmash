import { KEY_LIGHT } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';
import { billows, embers, flames } from './effects';
import { ellipse, inked, lit, rrect, shadow } from './parts';

/**
 * What he throws, shakes and bakes with: each has the figures' dark ink line and the shared light, so it sits in his
 * hand, and a material of its own (glass, chrome, card, dough, brick). They keep the sizes the moves were keyed on.
 */

const n = (v: number) => String(Math.round(v * 1000) / 1000);
const flat = (fill: Paint, ds: string[]): PathShape[] => ds.map((d) => ({ d, fill }));

/** A four-sided piece from its corners. */
const quad = (...p: number[]) =>
  `M${n(p[0]!)} ${n(p[1]!)}L${n(p[2]!)} ${n(p[3]!)}L${n(p[4]!)} ${n(p[5]!)}L${n(p[6]!)} ${n(p[7]!)}Z`;

// --- Shakers --------------------------------------------------------------------------------------------

/** A domed chrome lid `w` to each side, from its rim at `y` up to `top`, ridged round the rim and punched with holes. */
function chromeLid(w: number, y: number, top: number): PathShape[] {
  const dome = `M${n(-w)} ${n(y)}C${n(-w)} ${n(top)} ${n(w)} ${n(top)} ${n(w)} ${n(y)}Z`;
  const at = (k: number) => y + (top - y) * k;
  return [
    ...lit(dome, 'steel', shadow(w * 0.34), [w * 0.2, KEY_LIGHT, 60]),
    { d: rrect(-w, y - 0.16, w, y + 0.06, 0.07), fill: 'steelLo' },
    ...flat(
      'steelHi',
      [-0.62, -0.28, 0.06].map((x) => rrect(x * w, y - 0.13, x * w + w * 0.14, y + 0.03, 0.03)),
    ),
    ...flat(
      'line',
      [
        [-0.42, 0.42],
        [0.02, 0.56],
        [0.44, 0.42],
        [-0.2, 0.24],
        [0.24, 0.24],
      ].map(([x, k]) => ellipse(x! * w, at(k!), w * 0.085, w * 0.07)),
    ),
  ];
}

const FLAKES =
  'M-0.66 0.02C-0.42 -0.22 -0.12 -0.2 0.08 -0.06C0.3 0.06 0.5 -0.02 0.66 -0.1L0.66 0.58C0.66 0.78 0.48 0.88 0.3 0.88L-0.3 0.88C-0.48 0.88 -0.66 0.78 -0.66 0.58Z';
/** His pepper bomb: a stout glass shaker packed with red pepper chips, under a chrome lid. Centred on the origin. */
export const pepperBomb = inked(
  [
    [rrect(-0.75, -0.65, 0.75, 0.95, 0.38), 'glass'],
    ['M-0.62 -0.6C-0.62 -1.25 0.62 -1.25 0.62 -0.6Z', 'steel'],
  ],
  [
    { d: FLAKES, fill: 'flakes' },
    ...lit(FLAKES, 'flakes', shadow(0.3)),
    ...flat('flakesLo', [
      quad(-0.5, 0.2, -0.3, 0.1, -0.2, 0.26, -0.42, 0.34),
      quad(0.08, 0.24, 0.3, 0.16, 0.36, 0.34, 0.14, 0.38),
      quad(-0.26, 0.58, -0.04, 0.5, 0, 0.66, -0.2, 0.72),
      quad(0.26, 0.62, 0.44, 0.52, 0.5, 0.66, 0.32, 0.74),
    ]),
    ...flat('flakesHi', [
      quad(-0.24, 0, -0.06, -0.08, 0, 0.04, -0.16, 0.1),
      quad(-0.52, 0.48, -0.36, 0.4, -0.3, 0.52, -0.46, 0.58),
      quad(0.02, 0.46, 0.16, 0.42, 0.2, 0.52, 0.06, 0.56),
    ]),
    // The glass: a long glint down its lit side and a thin one low on the other.
    {
      d: 'M-0.6 -0.3C-0.62 0 -0.62 0.34 -0.56 0.6C-0.44 0.62 -0.42 0.5 -0.44 0.3C-0.48 0.04 -0.48 -0.14 -0.44 -0.34C-0.5 -0.44 -0.58 -0.42 -0.6 -0.3Z',
      fill: 'glassHi',
    },
    { d: 'M0.62 0.3C0.63 0.5 0.6 0.66 0.48 0.78C0.62 0.76 0.72 0.6 0.7 0.32Z', fill: 'flakesHi' },
    ...chromeLid(0.62, -0.6, -1.25),
  ],
);

const CHEESE =
  'M-0.54 -0.12C-0.3 -0.32 -0.08 -0.24 0.12 -0.16C0.3 -0.1 0.42 -0.18 0.54 -0.24L0.54 0.86C0.54 1 0.44 1.08 0.3 1.08L-0.3 1.08C-0.44 1.08 -0.54 1 -0.54 0.86Z';
/** The Parmesan shaker: a taller glass of grated cheese with a green band round it and a chrome cap. */
export const shaker = inked(
  [
    [rrect(-0.62, -0.85, 0.62, 1.15, 0.3), 'glass'],
    ['M-0.55 -0.8C-0.55 -1.45 0.55 -1.45 0.55 -0.8Z', 'steel'],
  ],
  [
    { d: CHEESE, fill: 'cheese' },
    ...lit(CHEESE, 'cheese', shadow(0.24)),
    { d: rrect(-0.62, 0.02, 0.62, 0.6, 0.05), fill: 'label' },
    { d: 'M0.3 0.02L0.62 0.02L0.62 0.6L0.16 0.6C0.28 0.42 0.32 0.22 0.3 0.02Z', fill: 'labelLo' },
    // A wedge of cheese on the label.
    { d: 'M-0.34 0.46L0.14 0.2C0.24 0.26 0.28 0.36 0.28 0.46Z', fill: 'cheese' },
    { d: ellipse(0.06, 0.38, 0.06, 0.05), fill: 'cheeseLo' },
    {
      d: 'M-0.5 -0.6C-0.53 -0.42 -0.52 -0.24 -0.48 -0.08C-0.38 -0.08 -0.36 -0.2 -0.37 -0.34C-0.38 -0.46 -0.37 -0.56 -0.34 -0.66C-0.4 -0.72 -0.48 -0.7 -0.5 -0.6Z',
      fill: 'glassHi',
    },
    ...chromeLid(0.55, -0.8, -1.45),
  ],
);

// --- Dough and boxes ------------------------------------------------------------------------------------

/** A disc of pizza dough spinning flat, seen from the side: a thick floury edge, a hollow middle, a twist in it. */
export const dough = inked(
  [[ellipse(0, 0, 2.5, 0.75), 'dough']],
  [
    {
      d: 'M-2.48 0.08C-1.9 0.66 1.9 0.66 2.48 0.08C2.42 0.56 1.4 0.75 0 0.75C-1.4 0.75 -2.42 0.56 -2.48 0.08Z',
      fill: 'doughLo',
    },
    { d: ellipse(0.06, -0.1, 1.86, 0.4), fill: 'doughLo' },
    { d: ellipse(0.12, -0.04, 1.74, 0.35), fill: 'dough' },
    ...flat('doughHi', [
      'M-2.3 -0.1C-1.96 -0.52 -0.9 -0.67 0.2 -0.66C-0.8 -0.56 -1.72 -0.42 -2.02 0.04C-2.14 0.1 -2.3 0.02 -2.3 -0.1Z',
      'M-1.3 0.02C-0.7 -0.22 0.4 -0.26 1.2 -0.08C0.4 -0.14 -0.5 -0.1 -1.02 0.12Z',
    ]),
    { d: 'M-0.5 0.24C0.3 0.3 1.1 0.2 1.5 0C1.2 0.28 0.2 0.38 -0.5 0.24Z', fill: 'doughLo' },
  ],
);

/** One closed pizza box, its bottom at `y`, from `x0` to `x1`: card with a lid's lip over a corrugated side. */
function box(x0: number, x1: number, y: number): PathShape[] {
  const flutes = Array.from({ length: 9 }, (_, i) => x0 + 0.5 + (i * (x1 - x0 - 1)) / 8);
  return [
    { d: rrect(x0 + 0.06, y - 0.46, x1 - 0.06, y - 0.04, 0.06), fill: 'boxLo' },
    ...flat(
      'boxEdge',
      flutes.map((x) => rrect(x - 0.05, y - 0.32, x + 0.05, y - 0.12, 0.04)),
    ),
    { d: rrect(x0 + 0.02, y - 0.52, x1 - 0.02, y - 0.42, 0.04), fill: 'boxEdge' },
    // The end away from the light, and the tab that holds the lid shut.
    { d: rrect(x1 - 0.5, y - 0.83, x1 - 0.02, y - 0.04, 0.08), fill: 'boxLo' },
    { d: rrect(-0.38, y - 0.6, 0.3, y - 0.24, 0.07), fill: 'logo' },
    { d: rrect(-0.3, y - 0.56, 0.18, y - 0.48, 0.03), fill: 'sauceHi' },
  ];
}
/** A stack of three pizza boxes, their bottom at the origin (Box Stomp, and one squashed under a throw). */
export const boxes = inked(
  [0, 1, 2].map(
    (i) =>
      [rrect(-2.3 + i * 0.08, -0.85 * (i + 1), 2.3 - i * 0.06, -0.85 * i, 0.12), 'box'] as [string, Paint],
  ),
  [
    ...[0, 1, 2].flatMap((i) => box(-2.3 + i * 0.08, 2.3 - i * 0.06, -0.85 * i)),
    // The seams between them, inked thin.
    ...[1, 2].map((i): PathShape => ({
      d: `M${n(-2.26 + i * 0.08)} ${n(-0.85 * i)}L${n(2.26 - i * 0.06)} ${n(-0.85 * i)}`,
      stroke: { color: 'line', width: 0.1 },
    })),
  ],
);

// --- The oven he throws people into ---------------------------------------------------------------------

const OVEN = 'M-3 0L-3 -3C-3 -5.2 3 -5.2 3 -3L3 0Z';
const MOUTH = 'M-1.9 0L-1.9 -2.6C-1.9 -3.9 1.9 -3.9 1.9 -2.6L1.9 0Z';

/** The stones of an arch, each a wedge between two radii about (0, `y`), the lit ones on the left lighter. */
export function voussoirs(y: number, r0: number, r1: number, count: number, squash = 1): PathShape[] {
  const step = 180 / count;
  return Array.from({ length: count }, (_, i) => {
    const [a, b] = [180 + i * step + 1.6, 180 + (i + 1) * step - 1.6].map((v) => (v * Math.PI) / 180);
    const at = (r: number, t: number) => [Math.cos(t) * r, y + Math.sin(t) * r * squash] as const;
    return {
      d: quad(...at(r0, a!), ...at(r1, a!), ...at(r1, b!), ...at(r0, b!)),
      fill: i < count * 0.42 ? 'stoneHi' : i < count * 0.75 ? 'stone' : 'stoneLo',
    };
  });
}

/** Single bricks picked out of the wall, [x, y, light?], `w` wide and `h` high. */
export const bricks = (at: readonly (readonly [number, number, boolean])[], w: number, h: number) =>
  at.map(([x, y, light]) => ({ d: rrect(x, y, x + w, y + h, 0.07), fill: light ? 'brickHi' : 'brickMid' }));

/** A brick oven's mouth with a fire burning in it, its floor at the origin, `heat` (1 at rest) making it roar. */
const ovenAt = (phase: number, heat: number): PathShape[] => [
  ...inked(
    [[OVEN, 'brick']],
    [
      ...bricks(
        [
          [-2.85, -0.62, true],
          [-2.6, -2.05, false],
          [-2.86, -2.78, true],
          [-2.35, -3.6, true],
          [-1.3, -4.45, true],
          [2.02, -0.62, false],
          [2.2, -2.05, false],
        ],
        0.72,
        0.5,
      ),
      ...lit(OVEN, 'brick', shadow(0.62), [0.2, KEY_LIGHT, 55]),
      ...voussoirs(-2.62, 1.9, 2.5, 7, 0.86),
      { d: rrect(-2.5, -2.6, -1.9, 0, 0.06), fill: 'stoneHi' },
      { d: rrect(1.9, -2.6, 2.5, 0, 0.06), fill: 'stoneLo' },
      { d: MOUTH, fill: 'ovenDark' },
      { d: ellipse(0, -0.7, 1.75, 0.7), fill: 'flakesLo' },
    ],
  ),
  ...flames(
    [
      [-1.15, 0.95, 1.9 * heat, -0.15],
      [1.1, 1, 1.8 * heat, 0.2],
      [-0.1, 1.35, 2.7 * heat, 0.1],
    ],
    -0.02,
    phase,
  ),
  ...(heat > 1
    ? [
        ...billows(
          [
            [-1.2, -4.9, 0.5],
            [0.2, -5.3, 0.7],
            [1.4, -4.9, 0.45],
          ],
          ['smokeEdge', 'smokeLo', 'smoke', 'flourHi'],
          0.08,
        ),
        ...embers([
          [-1.6, -4.3, 0.2],
          [0.9, -4.4, 0.24],
          [2.1, -3.7, 0.16],
          [-0.4, -5.9, 0.14],
        ]),
      ]
    : []),
];
/** Three drawings of the oven for its fire's flicker, and three of it roaring as it swallows its catch. */
export const ovenFire = [0, 1, 2].map((i) => ovenAt(i / 3, 1));
export const ovenRoar = [0, 1, 2].map((i) => ovenAt(i / 3 + 0.1, 1.75));
