import type { PathShape } from '../../../render/rig/types';
import { blob, crease, ellipse, fill, model, place, sides, taper, type P } from './shapes';

/**
 * Bob's knitted cap and its feather, and the headgear his costumes wear over it (head space, as head.ts). The cap is on
 * the `hat` bone, so it slides when he is hit, and the feather is on its own bone tucked in the fold at the back.
 */

const TOP = -2.62;
const LOW = -1.5;
/** The fold's rings arch up in the middle: it is seen from a little below. */
const arch = (x: number) => -0.34 * (1 - (x / 3.5) ** 2);

const CROWN: P[] = [
  [-3.2, -2.3],
  [-3.34, -3.05],
  [-2.92, -3.76],
  [-2.0, -4.2],
  [-0.7, -4.38],
  [0.7, -4.3],
  [1.95, -3.98],
  [2.84, -3.4],
  [3.2, -2.7],
  [3.16, -2.2],
  [0, -2.4],
];

/** The turned-up fold: a fat roll of ribbed wool. */
const FOLD: P[] = [
  [-3.46, -2.06],
  [-3.4, -2.52],
  [-2.9, TOP + arch(2.9)],
  [-1.5, TOP + arch(1.5)],
  [0, TOP + arch(0)],
  [1.5, TOP + arch(1.5)],
  [2.9, TOP + arch(2.9)],
  [3.4, -2.5],
  [3.48, -2.02],
  [3.34, -1.54],
  [2.8, LOW + arch(2.8)],
  [1.5, LOW + arch(1.5)],
  [0, LOW + arch(0)],
  [-1.5, LOW + arch(1.5)],
  [-2.8, LOW + arch(2.8)],
  [-3.34, -1.56],
];

/** The ribs of the fold, `turn` degrees round his head: each a dark groove with a lit ridge beside it. */
function ribs(turn: number): PathShape[] {
  const out: PathShape[] = [];
  for (let a = -78; a <= 78; a += 13) {
    const at = (deg: number) => 3.42 * Math.sin(((deg + turn) * Math.PI) / 180);
    const x = at(a);
    if (Math.abs(x) > 3.2) continue;
    const near = 1 - (x / 3.42) ** 2;
    const lean = x * 0.03;
    const rib = (dx: number, inset: number): P[] => [
      [x + dx - lean, TOP + arch(x) + 0.14 + inset],
      [x + dx, (TOP + LOW) / 2 + arch(x)],
      [x + dx - lean, LOW + arch(x) - 0.12 - inset],
    ];
    out.push(crease(rib(0, 0), 0.12 + 0.12 * near, 'hatDp'));
    if (x < 1.6) out.push(crease(rib(0.24 + 0.1 * near, 0.1), 0.08 + 0.12 * near, 'hatHi'));
  }
  return out;
}

/** The knit of the crown: rows of stitches running up to the top. */
function knit(turn: number): PathShape[] {
  const top: P = [-0.5 - turn / 40, -4.55];
  return [-54, -32, -10, 12, 34, 56].map((a) => {
    const x = 3.2 * Math.sin(((a + turn) * Math.PI) / 180);
    const mid: P = [top[0] + (x - top[0]) * 0.74, -3.72 + Math.abs(x) * 0.12];
    return crease(
      [[x, -2.6 + arch(x)], mid, [top[0] + (x - top[0]) * 0.3, -4.22 + Math.abs(x) * 0.05]],
      0.13,
      'hatLo',
      0.25,
    );
  });
}

function cap(turn: number): PathShape[] {
  const crown = blob(CROWN);
  return [
    ...model(crown, {
      base: 'hat',
      lo: 'hatLo',
      rim: 'rim',
      ink: [0.2, 0.38],
      shade: 0.8,
      edge: 0.15,
      samples: 28,
    }),
    ...knit(turn),
    fill(
      blob([
        [-2.62, -3.2],
        [-2.3, -3.74],
        [-1.3, -4.06],
        [-0.5, -4.1],
        [-0.9, -3.84],
        [-1.7, -3.6],
        [-2.2, -3.16],
      ]),
      'hatHi',
    ),
    // The fold's shadow on the crown.
    fill(
      sides(
        [
          [-3.2, -2.6],
          [-1.6, -2.98],
          [0, -3.1],
          [1.6, -2.98],
          [3.14, -2.6],
        ],
        [
          [3.1, -2.3],
          [0, -2.5],
          [-3.1, -2.3],
        ],
      ),
      'hatLo',
    ),
    ...model(blob(FOLD), { base: 'cuff', lo: 'hatLo', ink: [0.2, 0.36], shade: 0.5, samples: 32 }),
    ...ribs(turn),
    crease(
      [
        [-3.1, -2.36],
        [-1.6, -2.72],
        [0, -2.84],
        [1.4, -2.74],
      ],
      0.12,
      'hatHi',
      0.3,
    ),
  ];
}

export const hatFront = () => cap(0);
export const hat3q = () => cap(12);

/** The feather's length from its quill, and how far its tip bends, in degrees, for each drawing. */
const FEATHER = 3.5;
export const BENDS = [-46, -28, -12, 4, 20, 36, 52] as const;

/** The feather from its quill at the origin up -y, its tip carried `bend` degrees round (positive bends it clockwise). */
export function feather(bend: number): PathShape[] {
  /** The point `t` of the way up the bent quill, `off` to its side. */
  const at = (t: number, off = 0): P => {
    const a = (bend * t * t * Math.PI) / 180;
    const steps = 8;
    let [x, y] = [0, 0];
    for (let i = 0; i < steps; i++) {
      const u = ((i + 0.5) / steps) * t;
      const b = (bend * u * u * Math.PI) / 180;
      x += (Math.sin(b) * FEATHER * t) / steps;
      y -= (Math.cos(b) * FEATHER * t) / steps;
    }
    return [x + off * Math.cos(a), y + off * Math.sin(a)];
  };
  const vane = (k: number): P[] => [
    at(0.06, -0.12 * k),
    at(0.22, -0.52 * k),
    at(0.44, -0.74 * k),
    at(0.7, -0.66 * k),
    at(0.9, -0.36 * k),
    at(1.02, 0),
    at(0.9, 0.36 * k),
    at(0.7, 0.6 * k),
    at(0.44, 0.66 * k),
    at(0.22, 0.46 * k),
    at(0.06, 0.12 * k),
  ];
  const quill = [0, 0.3, 0.6, 0.94].map((t) => at(t));
  return [
    ...model(blob(vane(1)), { base: 'feather', ink: [0.17, 0.28], samples: 18 }),
    // The far half is in shade, the near one catches the light.
    fill(
      sides(quill, [at(0.9, 0.3), at(0.7, 0.52), at(0.44, 0.58), at(0.22, 0.4), at(0.06, 0.08)]),
      'featherLo',
    ),
    fill(
      sides(
        [at(0.4, -0.5), at(0.62, -0.52), at(0.84, -0.32)],
        [at(0.76, -0.14), at(0.56, -0.24), at(0.4, -0.3)],
      ),
      'featherHi',
    ),
    // Splits between the barbs.
    ...[
      [0.36, -1],
      [0.62, -1],
      [0.5, 1],
      [0.74, 1],
    ].map(([t, s]) =>
      fill(
        sides(
          [at(t!, 0.72 * s!), at(t! - 0.08, 0.4 * s!), at(t! - 0.16, 0.14 * s!)],
          [at(t! - 0.02, 0.42 * s!), at(t! + 0.05, 0.7 * s!)],
        ),
        'line',
      ),
    ),
    fill(taper([at(-0.04), ...quill.slice(1)], 0.17, 0.2, 0.3), 'featherHi'),
  ];
}

// The spy's night-vision headset -----------------------------------------------------------------------------

/** One lens of the headset at (x, y): its housing, the glass, and the light in it. */
const lens = (x: number, y: number, r: number): PathShape[] => [
  ...model(ellipse(x, y, r, r), {
    base: 'gear',
    lo: 'gearLo',
    hi: 'gearHi',
    ink: [0.15, 0.26],
    shade: 0.3,
    light: 0.13,
    samples: 20,
  }),
  fill(ellipse(x, y, r * 0.72, r * 0.72), 'line'),
  fill(ellipse(x, y, r * 0.62, r * 0.62), 'lensLo'),
  fill(ellipse(x + r * 0.08, y + r * 0.12, r * 0.44, r * 0.42), 'lens'),
  fill(ellipse(x - r * 0.22, y - r * 0.24, r * 0.2, r * 0.15, -30), 'lensHi'),
];

/** The headset, its lenses hanging from a bridge at `x`. */
export const goggles = (x: number): PathShape[] => [
  // The strap round the cap, buckled at the side.
  ...model(
    sides(
      [
        [-3.3, -3.0],
        [-1.6, -3.42],
        [0, -3.52],
        [1.6, -3.42],
        [3.16, -3.0],
      ],
      [
        [3.22, -2.52],
        [1.6, -2.86],
        [0, -2.96],
        [-1.6, -2.86],
        [-3.36, -2.5],
      ],
    ),
    { base: 'gear', lo: 'gearLo', ink: [0.14, 0.24], shade: 0.26, samples: 24 },
  ),
  crease(
    [
      [-3.0, -2.98],
      [-1.6, -3.3],
      [-0.4, -3.38],
    ],
    0.12,
    'gearHi',
  ),
  ...model(
    blob(
      [
        [-2.7, -3.42],
        [-1.98, -3.6],
        [-1.9, -2.72],
        [-2.62, -2.56],
      ],
      0.4,
    ),
    {
      base: 'metalLo',
      hi: 'metalHi',
      ink: [0.12, 0.2],
      light: 0.12,
      samples: 18,
    },
  ),
  // The bridge the lenses hang from.
  ...model(
    blob(
      [
        [x - 1.74, -3.7],
        [x - 0.14, -3.96],
        [x + 1.66, -3.7],
        [x + 1.9, -2.9],
        [x - 0.04, -2.62],
        [x - 1.94, -2.9],
      ],
      0.7,
    ),
    {
      base: 'gear',
      lo: 'gearLo',
      hi: 'gearHi',
      ink: [0.16, 0.3],
      shade: 0.34,
      light: 0.16,
      samples: 24,
    },
  ),
  ...lens(x, -3.86, 0.54),
  ...lens(x - 1.16, -2.96, 0.72),
  ...lens(x + 1.14, -2.96, 0.7),
];

// The explorer's hat ------------------------------------------------------------------------------------------

/** The brim, turned up at the back. It is a part of its own, so it can fold as he rolls over it. */
export const explorerBrim = (): PathShape[] => [
  ...model(
    blob([
      [-5.0, -2.02],
      [-4.2, -2.6],
      [-2, -2.72],
      [1.8, -2.72],
      [4.0, -2.44],
      [5.05, -1.6],
      [4.5, -1.26],
      [2.6, -1.5],
      [0, -1.6],
      [-2.6, -1.46],
      [-4.3, -1.42],
    ]),
    { base: 'hatLo', lo: 'hatDp', ink: [0.2, 0.34], shade: 0.4, samples: 32 },
  ),
  fill(
    blob([
      [-4.5, -2.04],
      [-3.4, -2.34],
      [-2, -2.36],
      [-2.6, -1.98],
      [-3.8, -1.78],
    ]),
    'hat',
  ),
];

/** The crown, its lamp at `x`. */
export const explorerHat = (x: number): PathShape[] => [
  // A dented crown.
  ...model(
    blob([
      [-3.1, -2.0],
      [-3.24, -3.1],
      [-2.72, -3.8],
      [-1.6, -4.26],
      [-0.6, -4.34],
      [0.3, -4.12],
      [0.96, -4.34],
      [1.84, -4.1],
      [2.72, -3.44],
      [3.24, -2.8],
      [3.14, -2.0],
      [0, -1.86],
    ]),
    { base: 'hat', lo: 'hatLo', rim: 'rim', ink: [0.2, 0.38], shade: 0.74, edge: 0.14, samples: 32 },
  ),
  fill(
    blob([
      [-2.76, -3.0],
      [-2.46, -3.8],
      [-1.72, -4.26],
      [-0.9, -4.26],
      [-1.6, -3.8],
      [-2.1, -3.0],
    ]),
    'hatHi',
  ),
  fill(
    taper(
      [
        [0.34, -4.2],
        [0.1, -3.76],
        [0.34, -3.1],
      ],
      0.36,
      0.3,
    ),
    'hatDp',
  ),
  // The band and the lamp on it.
  ...model(
    sides(
      [
        [-3.2, -2.86],
        [-1.6, -2.72],
        [0, -2.68],
        [1.6, -2.72],
        [3.24, -2.84],
      ],
      [
        [3.2, -2.06],
        [1.6, -1.94],
        [0, -1.9],
        [-1.6, -1.94],
        [-3.14, -2.06],
      ],
    ),
    { base: 'hatBand', lo: 'line', ink: [0.12, 0.18], shade: 0.3, samples: 24 },
  ),
  ...model(ellipse(x, -2.44, 1.0, 0.94), {
    base: 'metal',
    lo: 'metalLo',
    hi: 'metalHi',
    ink: [0.16, 0.28],
    shade: 0.36,
    light: 0.16,
    samples: 22,
  }),
  fill(ellipse(x + 0.03, -2.42, 0.7, 0.66), 'goldLo'),
  fill(ellipse(x - 0.01, -2.46, 0.6, 0.56), 'gold'),
  fill(ellipse(x - 0.15, -2.6, 0.32, 0.28), 'goldHi'),
];

/** The black costume's pin on the fold of the cap: a silver crescent moon at `x`. */
export const moonPin = (x: number): PathShape[] => [
  ...model(
    blob(
      place(
        [
          [0.34, -0.72],
          [-0.42, -0.62],
          [-0.78, 0],
          [-0.42, 0.62],
          [0.34, 0.72],
          [-0.12, 0.34],
          [-0.26, 0],
          [-0.12, -0.34],
        ],
        18,
        x,
        -2.26,
      ),
      0.9,
    ),
    { base: 'metal', lo: 'metalLo', hi: 'metalHi', ink: [0.13, 0.2], shade: 0.16, light: 0.1, samples: 24 },
  ),
];
