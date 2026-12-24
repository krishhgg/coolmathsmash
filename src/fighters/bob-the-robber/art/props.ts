import type { PathShape } from '../../../render/rig/types';
import { band } from '../../../render/rig/shade';
import {
  blob,
  capsule,
  crease,
  curve,
  ellipse,
  fill,
  glow,
  line,
  model,
  poly,
  ramp,
  sides,
  stroke,
  taper,
  type P,
} from './shapes';

/** What Bob carries: the night-stick, the loot sack, the grappling hook and the stun gun. */

// The night-stick (grip at the origin, pointing along +x) -----------------------------------------------------

/** It runs from its knob at -1.05 to its tip at BATON_TIP. */
export const BATON_TIP = 7.5;
const ROD = 0.36;
export const baton = (): PathShape[] => [
  ...model(ellipse(-1.12, 0, 0.5, 0.54), {
    base: 'baton',
    lo: 'batonLo',
    hi: 'batonHi',
    ink: [0.15, 0.22],
    shade: 0.24,
    light: 0.14,
    samples: 16,
  }),
  ...model(capsule(-0.9, 0, BATON_TIP - 0.42, 0, 0.32, ROD), {
    base: 'baton',
    ink: [0.15, 0.22],
    samples: 38,
  }),
  fill(
    sides(
      [
        [1.2, 0.05],
        [4, 0.07],
        [BATON_TIP - 0.2, 0.08],
      ],
      [
        [BATON_TIP - 0.4, ROD - 0.03],
        [4, 0.32],
        [1.2, 0.31],
      ],
    ),
    'batonLo',
  ),
  fill(
    taper(
      [
        [1.4, -0.14],
        [3.4, -0.16],
        [5.8, -0.17],
      ],
      0.17,
      0.4,
      0.3,
    ),
    'batonHi',
  ),
  fill(ellipse(6.5, -0.17, 0.26, 0.09), 'batonHi'),
  // Leather wound round the handle, held by a steel ring.
  ...[-0.62, -0.3, 0.02, 0.34, 0.66].map((x) =>
    crease(
      [
        [x + 0.1, -0.32],
        [x, 0],
        [x - 0.08, 0.32],
      ],
      0.15,
      'batonGrip',
    ),
  ),
  ...model(
    blob(
      [
        [0.86, -0.5],
        [1.2, -0.5],
        [1.2, 0.5],
        [0.86, 0.5],
      ],
      0.5,
    ),
    { base: 'metal', lo: 'metalLo', hi: 'metalHi', ink: [0.11, 0.17], shade: 0.2, light: 0.1, samples: 16 },
  ),
  // The rounded cap at the tip.
  crease(
    [
      [BATON_TIP - 0.78, -0.35],
      [BATON_TIP - 0.7, 0],
      [BATON_TIP - 0.78, 0.35],
    ],
    0.12,
    'line',
  ),
];

/** The length the baton's bone keeps while the stick points at the viewer. */
export const FORESHORTENING = 0.3;
/** The same stick pointed at the viewer as it sweeps past: short, its tip swelling towards us. */
export const batonShort = (): PathShape[] => [
  ...model(capsule(-0.7, 0, 1.9, 0, 0.36, 0.56), {
    base: 'baton',
    lo: 'batonLo',
    ink: [0.15, 0.22],
    shade: 0.2,
    samples: 18,
  }),
  fill(ellipse(1.98, 0, 0.44, 0.5), 'batonLo'),
  fill(ellipse(2.0, -0.04, 0.34, 0.4), 'baton'),
  fill(ellipse(1.92, -0.16, 0.14, 0.12), 'batonHi'),
];

// The loot sack (it hangs from its tied neck at the origin, down +y) ----------------------------------------------

export const SACK_BOTTOM = 4.45;

const BAG: P[] = [
  [-0.44, 0.16],
  [0.46, 0.16],
  [1.36, 0.72],
  [2.12, 1.7],
  [2.38, 2.8],
  [2.0, 3.78],
  [1.06, 4.26],
  [-0.2, 4.32],
  [-1.42, 4.12],
  [-2.22, 3.36],
  [-2.34, 2.3],
  [-1.86, 1.26],
  [-1.16, 0.62],
];

/** The money sign, painted on the cloth and bent round it. */
const dollar = (dx: number, dy: number, color: string): PathShape[] => {
  const s: P[] = [
    [0.74, 1.94],
    [0.2, 1.62],
    [-0.52, 1.76],
    [-0.62, 2.28],
    [-0.02, 2.56],
    [0.6, 2.86],
    [0.56, 3.42],
    [-0.12, 3.62],
    [-0.78, 3.3],
  ];
  return [
    { d: curve(s.map(([x, y]) => [x + dx, y + dy] as const)), stroke: { color, width: 0.42 } },
    {
      d: line([
        [-0.02 + dx, 1.18 + dy],
        [0.02 + dx, 4.0 + dy],
      ]),
      stroke: { color, width: 0.26 },
    },
  ];
};

/**
 * The sack lit from `turn` degrees round from the key light, so its shading can stay put while it swings.
 */
export function sack(turn: number): PathShape[] {
  const bag = blob(BAG);
  return [
    // The frill above the rope.
    ...model(
      blob(
        [
          [-0.3, -0.1],
          [-0.86, -0.72],
          [-0.6, -1.1],
          [-0.22, -0.86],
          [0.04, -1.24],
          [0.34, -0.88],
          [0.72, -1.06],
          [0.86, -0.62],
          [0.34, -0.1],
        ],
        0.9,
      ),
      {
        base: 'sack',
        lo: 'sackLo',
        ink: [0.16, 0.26],
        shade: 0.3,
        turn,
        samples: 26,
      },
    ),
    crease(
      [
        [-0.28, -0.74],
        [-0.2, -0.44],
        [-0.1, -0.2],
      ],
      0.13,
      'sackDp',
    ),
    crease(
      [
        [0.34, -0.74],
        [0.24, -0.44],
        [0.12, -0.2],
      ],
      0.13,
      'sackDp',
    ),
    ...model(bag, {
      base: 'sack',
      lo: 'sackLo',
      hi: 'sackHi',
      ink: [0.2, 0.36],
      shade: 1.0,
      light: 0.36,
      turn,
      samples: 36,
    }),
    fill(band(bag, { towards: 52 + turn, width: 0.4, spread: 70, samples: 30 }), 'sackDp'),
    // Folds pulled in under the rope, and coins pushing at the cloth.
    crease(
      [
        [-0.24, 0.3],
        [-0.74, 0.78],
        [-1.06, 1.42],
      ],
      0.2,
      'sackLo',
      0.25,
    ),
    crease(
      [
        [0.02, 0.32],
        [0.0, 0.7],
        [0.06, 1.1],
      ],
      0.16,
      'sackLo',
      0.25,
    ),
    crease(
      [
        [0.28, 0.3],
        [0.86, 0.8],
        [1.3, 1.5],
      ],
      0.2,
      'sackDp',
      0.25,
    ),
    crease(
      [
        [-1.7, 3.3],
        [-1.3, 3.62],
        [-0.84, 3.6],
      ],
      0.15,
      'sackLo',
    ),
    crease(
      [
        [1.02, 3.74],
        [1.42, 3.5],
        [1.6, 3.06],
      ],
      0.15,
      'sackDp',
    ),
    ...dollar(0.1, 0.1, 'sackHi'),
    ...dollar(0, 0, 'dollar'),
    // The rope, wound twice, with its end hanging.
    crease(
      [
        [0.4, 0.06],
        [0.8, 0.36],
        [0.82, 0.86],
      ],
      0.3,
      'line',
      0.3,
    ),
    crease(
      [
        [0.4, 0.06],
        [0.78, 0.36],
        [0.8, 0.8],
      ],
      0.16,
      'rope',
      0.3,
    ),
    ...model(capsule(-0.46, -0.1, 0.48, -0.08, 0.19, 0.19), {
      base: 'rope',
      lo: 'ropeLo',
      ink: [0.11, 0.15],
      shade: 0.14,
      turn,
      samples: 16,
    }),
    ...model(capsule(-0.5, 0.18, 0.52, 0.2, 0.19, 0.19), {
      base: 'rope',
      lo: 'ropeLo',
      ink: [0.1, 0.16],
      shade: 0.14,
      turn,
      samples: 16,
    }),
  ];
}

/** A gold coin turning in the air, `k` of the way edge on (origin at its middle). */
export const coin = (k: number): PathShape[] => {
  const w = 0.62 * Math.max(0.24, Math.abs(Math.cos(k * Math.PI)));
  return [
    ...model(ellipse(0, 0, w, 0.66), {
      base: 'gold',
      lo: 'goldLo',
      hi: 'goldHi',
      ink: [0.12, 0.18],
      shade: 0.22,
      light: 0.12,
      samples: 16,
    }),
    ...(w > 0.4
      ? [
          crease(
            [
              [0.02, -0.34],
              [-0.04, 0],
              [0.02, 0.34],
            ],
            0.2,
            'goldLo',
          ),
        ]
      : []),
  ];
};

// The grappling hook ------------------------------------------------------------------------------------------

/** One prong, curling back from the shank; `s` is the side it is on. */
const prong = (s: 1 | -1): PathShape[] => {
  const run: P[] = [
    [0.35, 0.05 * s],
    [1.0, 0.42 * s],
    [1.22, 1.06 * s],
    [0.72, 1.6 * s],
  ];
  return [
    fill(taper(run, 0.78, 0.35, 0.35), 'line'),
    fill(taper(run, 0.44, 0.35, 0.3), s > 0 ? 'metalLo' : 'metal'),
  ];
};
/** A ring at the back, a shank along +x and three prongs. */
export const hook = (): PathShape[] => [
  ...prong(-1),
  ...prong(1),
  ...model(capsule(-0.7, 0, 1.4, 0, 0.27, 0.22), {
    base: 'metal',
    lo: 'metalLo',
    hi: 'metalHi',
    ink: [0.13, 0.2],
    shade: 0.2,
    light: 0.1,
    samples: 22,
  }),
  ...model(
    sides(
      [
        [1.3, -0.4],
        [2.1, 0],
      ],
      [
        [1.3, 0.4],
        [1.3, -0.4],
      ],
    ),
    { base: 'metal', lo: 'metalLo', ink: [0.12, 0.18], shade: 0.18, samples: 16 },
  ),
  { d: ellipse(-1.02, 0, 0.36, 0.36), stroke: { color: 'line', width: 0.42 } },
  { d: ellipse(-1.02, 0, 0.36, 0.36), stroke: { color: 'metalLo', width: 0.18 } },
];

/** One unit of rope along +x; its bone stretches it to length. */
export const rope = (): PathShape[] => [
  fill(
    poly([
      [0, -0.24],
      [1, -0.24],
      [1, 0.26],
      [0, 0.26],
    ]),
    'line',
  ),
  fill(
    poly([
      [0, -0.13],
      [1, -0.13],
      [1, 0.14],
      [0, 0.14],
    ]),
    'rope',
  ),
  fill(
    poly([
      [0, 0.03],
      [1, 0.03],
      [1, 0.14],
      [0, 0.14],
    ]),
    'ropeLo',
  ),
];

// The stun gun ------------------------------------------------------------------------------------------------

/**
 * A stubby yellow stun gun held by its grip (the origin sits in the fist), the barrel above the hand along +x, a dark
 * cartridge on the nose and two prongs whose tips are TASER_TIP.
 */
export const TASER_TIP: P = [2.9, -1.0];
export const taser = (): PathShape[] => [
  ...model(
    blob(
      [
        [-0.62, -0.8],
        [0.56, -0.8],
        [0.44, 0.5],
        [0.16, 0.86],
        [-0.56, 0.8],
      ],
      0.5,
    ),
    { base: 'gear', lo: 'gearLo', hi: 'gearHi', ink: [0.15, 0.24], shade: 0.26, light: 0.12, samples: 22 },
  ),
  stroke(
    curve([
      [0.52, -0.6],
      [1.08, -0.24],
      [0.62, 0.14],
    ]),
    0.2,
  ),
  ...model(ellipse(2.62, -1.24, 0.42, 0.15), { base: 'metal', hi: 'metalHi', ink: [0.1, 0.14], samples: 20 }),
  ...model(ellipse(2.62, -0.78, 0.42, 0.15), { base: 'metal', hi: 'metalHi', ink: [0.1, 0.14], samples: 20 }),
  ...model(
    blob(
      [
        [-1.1, -1.34],
        [-0.6, -1.66],
        [1.5, -1.64],
        [1.96, -1.4],
        [1.96, -0.6],
        [1.4, -0.44],
        [-0.8, -0.46],
        [-1.14, -0.76],
      ],
      0.75,
    ),
    {
      base: 'taser',
      lo: 'goldLo',
      hi: 'taserHi',
      ink: [0.17, 0.28],
      shade: 0.34,
      light: 0.2,
      samples: 30,
    },
  ),
  fill(
    poly([
      [0.5, -1.42],
      [1.0, -1.42],
      [0.74, -1.08],
      [1.08, -1.08],
      [0.44, -0.54],
      [0.64, -0.94],
      [0.34, -0.94],
    ]),
    'line',
  ),
  ...model(
    blob(
      [
        [1.74, -1.62],
        [2.34, -1.54],
        [2.38, -0.5],
        [1.74, -0.4],
      ],
      0.4,
    ),
    { base: 'gear', lo: 'gearLo', hi: 'gearHi', ink: [0.14, 0.22], shade: 0.22, light: 0.12, samples: 20 },
  ),
  crease(
    [
      [2.06, -1.42],
      [2.08, -1.0],
      [2.06, -0.6],
    ],
    0.12,
    'lens',
  ),
];

/** A jagged bolt through `points`: pale at its heart, blue round it, drawn to a point at both ends. */
const bolt = (points: readonly P[], width = 0.2): PathShape[] => [
  stroke(line(points), width * 1.9, 'zapLo'),
  stroke(line(points), width, 'zap'),
];

/** The gun crackling as it charges (prong space: TASER_TIP is the origin, +x forward), one of three drawings. */
export const crackle = (k: number): PathShape[] => {
  const j = (a: number, b: number, c: number) => [a, b, c][k]!;
  return [
    fill(
      ellipse(0.16, 0, 1.15, 1.0),
      glow(0.16, 0, 1.15, [
        [0, 'zap2', 0.85],
        [0.4, 'zap2', 0.42],
        [1, 'zap2', 0],
      ]),
    ),
    ...bolt(
      [
        [-0.1, -0.24],
        [j(0.24, 0.3, 0.12), j(-0.08, 0.02, -0.12)],
        [j(0.02, -0.02, 0.2), j(0.06, -0.04, 0.12)],
        [-0.1, 0.24],
      ],
      0.17,
    ),
    ...bolt(
      [
        [0.05, j(-0.24, 0.24, -0.24)],
        [j(0.42, 0.36, 0.5), j(-0.5, 0.42, -0.34)],
        [j(0.5, 0.66, 0.6), j(-0.28, 0.24, -0.62)],
        [j(0.86, 0.9, 0.94), j(-0.5, 0.62, -0.46)],
      ],
      0.12,
    ),
    ...bolt(
      [
        [0.05, j(0.2, -0.2, 0.2)],
        [j(0.36, 0.5, 0.3), j(0.42, -0.3, 0.5)],
        [j(0.7, 0.72, 0.7), j(0.34, -0.56, 0.36)],
      ],
      0.1,
    ),
    fill(ellipse(0.02, 0, 0.18, 0.2), 'eye'),
  ];
};

/** The flash as the shot leaves the prongs (prong space). */
export const zapFlash = (): PathShape[] => [
  fill(
    ellipse(0.7, 0, 2.1, 1.7),
    glow(0.7, 0, 2.1, [
      [0, 'zap', 0.95],
      [0.35, 'zap2', 0.55],
      [1, 'zap2', 0],
    ]),
  ),
  ...[
    [1, 'zap2'],
    [0.66, 'zap'],
    [0.36, 'eye'],
  ].map(([s, color]) =>
    fill(
      poly(
        Array.from({ length: 16 }, (_, i): P => {
          const r = (i % 2 ? 0.52 : [2.1, 1.0, 1.5, 0.9][(i / 2) % 4]!) * (s as number);
          const a = (i / 16) * Math.PI * 2;
          return [0.5 + r * Math.cos(a), r * 0.86 * Math.sin(a)];
        }),
      ),
      color as string,
    ),
  ),
];

/** The shot: a ball of current about 1 across its radius, with a comet's tail and arcs that jump round it. */
export const shotDrawing = (k: number): PathShape[] => {
  const turn = k * 40;
  const at = (deg: number, d: number): P => [
    d * Math.cos(((deg + turn) * Math.PI) / 180),
    d * Math.sin(((deg + turn) * Math.PI) / 180),
  ];
  const arc = (a: number, len: number) => [
    at(a, 0.6),
    at(a + 20, 0.92),
    at(a - 8, 1.08),
    at(a + 14, 1.26 + len),
  ];
  const wave = [0.16, -0.14, 0.04][k]!;
  return [
    fill(
      sides(
        [
          [0.1, -0.86],
          [-1.2, -0.6],
          [-2.2, -0.24 + wave],
          [-3.4, wave],
        ],
        [
          [-2.2, 0.3 + wave],
          [-1.2, 0.6],
          [0.1, 0.86],
        ],
      ),
      ramp(
        [-3.4, 0],
        [0, 0],
        [
          [0, 'zap2', 0],
          [0.5, 'zap2', 0.4],
          [1, 'zap2', 0.9],
        ],
      ),
    ),
    fill(
      ellipse(0, 0, 1.6, 1.6),
      glow(0, 0, 1.6, [
        [0.4, 'zap2', 0.7],
        [0.7, 'zap2', 0.26],
        [1, 'zap2', 0],
      ]),
    ),
    fill(ellipse(0, 0, 0.96, 0.92), 'zapLo'),
    fill(ellipse(0.02, 0, 0.82, 0.78), 'zap2'),
    fill(ellipse(0.1, -0.04, 0.58, 0.54), 'zap'),
    fill(ellipse(0.16, -0.12, 0.34, 0.3), 'eye'),
    ...bolt(arc(-50, 0.2), 0.12),
    ...bolt(arc(75, 0.05), 0.12),
    ...bolt(arc(195, 0.24), 0.12),
  ];
};
