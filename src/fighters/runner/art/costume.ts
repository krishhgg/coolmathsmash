import type { PathShape } from '../../../render/rig/types';
import { RIM_SIDE, band, inked } from '../../../render/rig/shade';
import { ANTENNA, type Part } from './body';
import { blob, crease, ellipse, n, tube, type Pts } from './shapes';

/**
 * What the other runners wear: the Skater's sneakers, the Lizard's crest and scales, the Bunny's ears, and the
 * Pastafarian's colander and stick. Each hangs on a bone of the shared skeleton (palettes.ts `costumeSwaps`).
 */

/** A chunky skate shoe on the foot bone, its sole as low as a bare foot's. */
const SHOE = blob([
  [-0.86, -0.92],
  [0.5, -0.98],
  [0.82, -0.62],
  [1.7, -0.34],
  [2.26, 0.0],
  [2.42, 0.36],
  [2.3, 0.62],
  [1.4, 0.68],
  [-0.5, 0.68],
  [-1.14, 0.62],
  [-1.24, 0.1],
  [-1.02, -0.5],
]);

function sneaker(far: boolean): Part {
  const [base, lo, sole] = far ? ['shoeFar', 'shoeLoFar', 'soleFar'] : ['shoe', 'shoeLo', 'sole'];
  return {
    line: [{ d: inked(SHOE, 0.26, 0.36, 32), fill: 'line' }],
    fill: [
      { d: SHOE, fill: base },
      { d: band(SHOE, { towards: 60, width: 0.62, spread: 80, samples: 32 }), fill: lo },
      // The side stripe and the toe cap.
      { d: 'M-0.62 -0.34C-0.1 0.02 0.42 0.02 1.02 -0.3L1.22 -0.14C0.6 0.26 -0.12 0.3 -0.72 0Z', fill: sole },
      {
        d: 'M1.56 -0.3C1.42 -0.06 1.42 0.12 1.5 0.3L2.34 0.3C2.32 0 2 -0.22 1.56 -0.3Z',
        fill: far ? 'shoeLoFar' : 'white',
      },
      // The rubber sole.
      {
        d: 'M-1.2 0.3L2.38 0.3C2.44 0.5 2.34 0.62 2.16 0.66L-0.98 0.66C-1.18 0.62 -1.24 0.46 -1.2 0.3Z',
        fill: sole,
      },
      { d: 'M-1.2 0.26L2.38 0.26L2.38 0.38L-1.2 0.38Z', fill: 'line' },
      // Laces and the padded cuff.
      crease(
        [
          [0.5, -0.66],
          [0.78, -0.5],
          [0.92, -0.28],
        ],
        0.15,
      ),
      crease(
        [
          [0.86, -0.56],
          [1.1, -0.4],
          [1.2, -0.2],
        ],
        0.15,
      ),
      { d: 'M-0.9 -0.92L0.56 -0.98L0.66 -0.74L-0.98 -0.66Z', fill: lo },
    ],
  };
}
export const sneakers = { sneaker: sneaker(false), sneakerFar: sneaker(true) };

/** The lower half of a bunny ear, open at the bend: its outline runs up the sides only, so the halves join unseen. */
const EAR_W = 1.02;
export const earLow: PathShape[] = [
  {
    d: `M-0.78 0.5C-1.1 -0.1 ${n(-EAR_W - 0.3)} -0.8 ${n(-EAR_W - 0.26)} ${-ANTENNA.low}L${n(EAR_W + 0.38)} ${-ANTENNA.low}C${n(EAR_W + 0.42)} -0.8 1.24 -0.1 0.9 0.5Z`,
    fill: 'line',
  },
  {
    d: `M-0.5 0.5C-0.8 -0.1 ${-EAR_W} -0.8 ${-EAR_W} ${-ANTENNA.low}C${-EAR_W} ${n(-ANTENNA.low - 0.6)} ${EAR_W} ${n(-ANTENNA.low - 0.6)} ${EAR_W} ${-ANTENNA.low}C${EAR_W} -0.8 0.8 -0.1 0.5 0.5Z`,
    fill: 'skin',
  },
  {
    d: `M0.22 0.5C0.5 -0.1 0.62 -0.8 0.6 ${-ANTENNA.low}L${EAR_W} ${-ANTENNA.low}C${EAR_W} -0.8 0.8 -0.1 0.5 0.5Z`,
    fill: 'skinLo',
  },
  {
    d: `M-0.18 -0.3C-0.42 -0.7 -0.56 -1.1 -0.56 ${-ANTENNA.low}C-0.56 ${n(-ANTENNA.low - 0.4)} 0.5 ${n(-ANTENNA.low - 0.4)} 0.5 ${-ANTENNA.low}C0.5 -1.1 0.34 -0.7 0.12 -0.3Z`,
    fill: 'earIn',
  },
];
const EAR_TOP: Pts = [
  [-EAR_W, 0.3],
  [-EAR_W, -0.6],
  [-0.9, -1.8],
  [-0.5, -2.85],
  [0, -3.2],
  [0.5, -2.85],
  [0.9, -1.8],
  [EAR_W, -0.6],
  [EAR_W, 0.3],
];
const EAR = blob(EAR_TOP);
export const earTop: PathShape[] = [
  { d: inked(EAR, 0.26, 0.42, 36), fill: 'line' },
  { d: EAR, fill: 'skin' },
  { d: band(EAR, { towards: 20, width: 0.46, spread: 84, samples: 36 }), fill: 'skinLo' },
  { d: 'M-0.56 0.3C-0.62 -0.7 -0.46 -1.7 -0.04 -2.5C0.36 -1.7 0.56 -0.7 0.5 0.3Z', fill: 'earIn' },
  { d: 'M0.12 0.3C0.2 -0.7 0.16 -1.6 -0.04 -2.5C0.36 -1.7 0.56 -0.7 0.5 0.3Z', fill: 'earInLo' },
  { d: band(EAR, { towards: 190, width: 0.2, spread: 60, inset: 0.14, samples: 36 }), fill: 'skinHi' },
];

/** The Lizard's crest: a fin of three webbed spines down the middle of her crown (body space). */
export const crest: PathShape[] = [
  {
    d: 'M-3.3 -1.9C-3.9 -2.9 -3.8 -3.9 -3.5 -4.5C-3 -4 -2.6 -3.9 -2.2 -3.9C-2.3 -5.2 -1.6 -6.2 -0.9 -6.75C-0.6 -5.7 -0.2 -5.1 0.5 -4.75C0.8 -5.5 1.5 -6 2.2 -6.1C1.9 -5.1 2.1 -4 2.4 -3L0 -3.1Z',
    fill: 'line',
  },
  {
    d: 'M-3.05 -2.1C-3.5 -2.9 -3.5 -3.5 -3.36 -3.96C-2.9 -3.55 -2.4 -3.5 -1.9 -3.55C-2.05 -4.8 -1.6 -5.6 -1.02 -6.1C-0.7 -5.2 -0.1 -4.6 0.62 -4.32C0.9 -5.05 1.3 -5.45 1.82 -5.68C1.65 -4.7 1.8 -3.8 2.05 -3L0 -3.1Z',
    fill: 'crest',
  },
  // One shape each: the HUD's SVG reader takes the second outline of a path for a hole.
  ...[
    'M-2.6 -2.5C-3 -2.95 -3.2 -3.4 -3.3 -3.8C-2.7 -3.3 -2.2 -3.2 -1.7 -3.3Z',
    'M-0.9 -3.2C-1.3 -4.2 -1.3 -5.2 -1.04 -5.9C-0.8 -5 -0.2 -4.4 0.4 -4.1L0.2 -3.2Z',
    'M1.1 -3.2C1.0 -4.1 1.3 -5 1.72 -5.5C1.55 -4.7 1.66 -3.8 1.86 -3.1Z',
  ].map((d) => ({ d, fill: 'crestHi' })),
];

/** The Lizard's scales, scattered down her back where the others have freckles (body space). */
export const scales: PathShape[] = [
  [-3.1, 0.2],
  [-2.45, -0.45],
  [-2.35, 0.75],
  [-1.7, 0.1],
  [-3.0, 1.35],
  [-1.7, 1.25],
].map(([x, y], i) => ({
  d: `M${n(x! - 0.4)} ${n(y! - 0.1)}Q${n(x!)} ${n(y! + 0.62)} ${n(x! + 0.4)} ${n(y! - 0.1)}Q${n(x!)} ${n(y! + 0.22)} ${n(x! - 0.4)} ${n(y! - 0.1)}Z`,
  fill: i % 2 ? 'spot' : 'skinLo',
}));

/** The Pastafarian's colander, worn like a pot on top of her head (body space). */
const BOWL =
  'M-3.35 -2.35C-3.3 -4.3 -2.2 -5.75 0 -5.8C2.2 -5.75 3.3 -4.3 3.35 -2.35C2 -1.8 -2 -1.8 -3.35 -2.35Z';
const holes: [number, number, number][] = [
  [-1.9, -3.3, 0.2],
  [-0.95, -3.12, 0.21],
  [0, -3.06, 0.21],
  [0.95, -3.12, 0.21],
  [1.9, -3.3, 0.2],
  [-1.42, -4.1, 0.19],
  [-0.48, -3.98, 0.2],
  [0.48, -3.98, 0.2],
  [1.42, -4.1, 0.19],
  [-0.86, -4.82, 0.17],
  [0, -4.78, 0.18],
  [0.86, -4.82, 0.17],
];
export const colander: PathShape[] = [
  // The handles.
  { d: ellipse(-4.35, -2.5, 0.92, 0.6, -8) + ellipse(-4.4, -2.5, 0.42, 0.18, -8), fill: 'line' },
  { d: ellipse(4.35, -2.5, 0.92, 0.6, 8) + ellipse(4.4, -2.5, 0.42, 0.18, 8), fill: 'line' },
  { d: inked(BOWL, 0.26, 0.44, 40), fill: 'line' },
  { d: BOWL, fill: 'col' },
  {
    d: 'M1.1 -5.5C2.6 -5 3.3 -3.9 3.35 -2.35C2.8 -2.12 2.1 -2 1.4 -1.93C2.3 -3.1 2.2 -4.6 1.1 -5.5Z',
    fill: 'colLo',
  },
  {
    d: band(BOWL, { towards: RIM_SIDE - 20, width: 0.22, spread: 44, inset: 0.14, samples: 40 }),
    fill: 'rim',
  },
  { d: 'M-2.72 -3.2C-2.5 -4.4 -1.75 -5.1 -0.9 -5.36C-1.7 -4.8 -2.1 -4.1 -2.24 -3.2Z', fill: 'colHi' },
  ...holes.map(([x, y, r]) => ({ d: ellipse(x + 0.05, y + 0.07, r, r * 0.92), fill: 'colHi' })),
  ...holes.map(([x, y, r]) => ({ d: ellipse(x, y, r, r * 0.92), fill: 'colHole' })),
  // The rolled rim, lapping over her brow.
  {
    d: 'M-3.95 -2.62C-2.2 -1.82 2.2 -1.82 3.95 -2.62C4.12 -2.3 4 -1.98 3.75 -1.86C2 -1.08 -2 -1.08 -3.75 -1.86C-4 -1.98 -4.12 -2.3 -3.95 -2.62Z',
    fill: 'line',
  },
  {
    d: 'M-3.72 -2.36C-2.1 -1.6 2.1 -1.6 3.72 -2.36C3.76 -2.2 3.7 -2.1 3.6 -2.04C1.95 -1.32 -1.95 -1.32 -3.6 -2.04C-3.7 -2.1 -3.76 -2.2 -3.72 -2.36Z',
    fill: 'colHi',
  },
  {
    d: 'M0.2 -1.79C1.6 -1.82 2.9 -2 3.72 -2.36C3.76 -2.2 3.7 -2.1 3.6 -2.04C2.7 -1.66 1.4 -1.5 0.2 -1.5Z',
    fill: 'colLo',
  },
];

/** The Pastafarian's walking stick, held in the far hand a little below its knob and standing down the +y axis. */
export const CANE_TIP = 4.45;
export const cane: PathShape[] = [
  { d: tube(0, -2.3, CANE_TIP, 0.52, 0.38), fill: 'line' },
  { d: ellipse(0, -2.5, 0.84, 0.72), fill: 'line' },
  { d: ellipse(0, -2.5, 0.56, 0.45), fill: 'cane' },
  { d: tube(0, -2.2, CANE_TIP - 0.1, 0.27, 0.17), fill: 'cane' },
  { d: tube(0.12, -2.1, CANE_TIP - 0.15, 0.13, 0.08), fill: 'caneLo' },
  crease(
    [
      [-0.16, 0.9],
      [0.02, 1.3],
      [-0.12, 1.9],
    ],
    0.11,
    'caneLo',
  ),
  crease(
    [
      [-0.14, 2.5],
      [0.04, 2.9],
      [-0.1, 3.3],
    ],
    0.11,
    'caneLo',
  ),
  { d: ellipse(-0.18, -2.64, 0.2, 0.13, -20), fill: 'white' },
  { d: 'M-0.2 3.95L0.2 3.95L0.18 4.56L-0.18 4.56Z', fill: 'colHi' },
];
