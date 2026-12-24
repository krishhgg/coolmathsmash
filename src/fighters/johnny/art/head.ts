import type { PathShape } from '../../../render/rig/types';
import { fill, inked, linear, modelled, placed, ring, strips, taper, type Tone } from './light';
import { ellipse, poly, smooth, type P } from './shapes';

/**
 * Johnny's head in the 3/4 view, facing right, in head space: the origin is where the jaw rests on the chest, y up is
 * negative. The lantern jaw, the grin and the shades are one symbol per expression (the `face` slot), so the jaw can drop
 * and the shades can slip. Each expression's brows are a second symbol, drawn over the hair. The hair hangs on its own
 * two bones and whips behind the head's moves (art/finish.ts). He never takes the shades off, so the brows, the mouth
 * and the hair do the acting.
 */

export const SKIN: Tone = {
  line: 'skinLine',
  base: 'skin',
  shade: 'skinLo',
  deep: 'skinDark',
  light: 'skinHi',
  rim: 'skinHi',
};

/** Outline weights: towards the light and on the shaded side. */
const INK = [0.2, 0.36] as const;

// ---------------------------------------------------------------------------------------------------------
// Jaw and skull.

/** The head's outline. `drop` opens the jaw, `slide` pushes the chin sideways. */
function skull(drop: number, slide: number): P[] {
  const j = (x: number, y: number, k: number, t?: number): P =>
    t === undefined ? [x + slide * k, y + drop * k] : [x + slide * k, y + drop * k, t];
  return [
    [-1.9, -3.2],
    [-2.05, -2.1],
    j(-2.0, -1.0, 0.2),
    j(-1.62, -0.05, 0.6),
    j(-0.6, 0.66, 0.95),
    j(0.55, 0.95, 1),
    j(1.4, 0.88, 1, 0.5),
    j(2.25, 0.95, 1),
    j(3.1, 0.5, 0.95),
    j(3.55, -0.45, 0.6),
    j(3.42, -1.5, 0.2),
    [3.05, -2.35],
    [2.95, -3.3],
    [2.85, -4.3],
    [2.2, -5.05],
    [0.6, -5.3],
    [-1.0, -5.1],
    [-1.75, -4.3],
  ];
}

const NOSE: P[] = [
  [1.5, -3.1, 0.4],
  [2.3, -3.05, 0.4],
  [2.78, -2.5],
  [3.02, -2.02],
  [2.62, -1.66],
  [2.05, -1.72],
  [1.62, -1.66],
  [1.38, -1.98],
  [1.6, -2.4],
];

const EAR: P[] = [
  [-1.62, -3.05],
  [-2.1, -3.2],
  [-2.5, -2.75],
  [-2.38, -2.05],
  [-1.95, -1.62],
  [-1.6, -1.85],
];

// ---------------------------------------------------------------------------------------------------------
// Shades: one wraparound lens with an arm back to the ear.

const LENS: P[] = [
  [-0.95, -3.95, 0.5],
  [1.2, -4.16],
  [3.35, -4.02, 0.5],
  [3.62, -3.5],
  [3.2, -2.82],
  [2.45, -2.72],
  [1.85, -3.0],
  [1.2, -2.7],
  [0.1, -2.6],
  [-0.75, -2.85],
  [-1.08, -3.45],
];

/** A slanted glint across the lens from its top edge to its bottom one, `x` its foot, `w` its width. */
const glint = (x: number, w: number, y0 = -3.98, y1 = -2.86, lean = 0.62): string =>
  poly([
    [x, y1],
    [x + lean, y0],
    [x + lean + w, y0],
    [x + w, y1],
  ]);

function shades(): PathShape[] {
  const lens = smooth(LENS);
  return [
    // The arm back to the ear.
    ...modelled(
      smooth([
        [-0.7, -3.95, 0.3],
        [-2.05, -3.72, 0.3],
        [-2.2, -3.4, 0.3],
        [-2.0, -3.1, 0.3],
        [-0.7, -3.12, 0.3],
      ]),
      {
        line: 'visorLine',
        base: 'visorHi',
        shade: 'visor',
        deep: 'visorLo',
        light: 'visorGlow',
        rim: 'visorGlow',
      },
      [0.14, 0.2],
      { shade: 0.3 },
    ),
    ring(lens, [0.2, 0.3], 'visorLine'),
    fill(
      lens,
      linear(
        [0.8, -4.25],
        [1.2, -2.6],
        [
          [0, 'visorLo'],
          [0.5, 'visor'],
          [1, 'visorGlow'],
        ],
      ),
    ),
    // The far edge of the lens turns away from the light.
    fill(
      smooth([
        [3.35, -4.12, 0.5],
        [3.62, -3.5],
        [3.2, -2.82],
        [2.72, -2.74, 0],
        [3.02, -3.4],
        [2.92, -4.14, 0],
      ]),
      'visorLo',
    ),
    ...[
      [-0.62, 0.62],
      [0.3, 0.26],
      [1.72, 0.5],
    ].map(([x, w]) => fill(glint(x!, w!), 'visorShine')),
    fill(
      taper(
        [
          [-0.95, -3.98],
          [1.2, -4.18],
          [3.3, -4.04],
        ],
        0.13,
      ),
      'visorGlow',
    ),
  ];
}

// ---------------------------------------------------------------------------------------------------------
// Expressions.

type Q = readonly [number, number];

/** A brow: a thick slab from its inner end to its outer one, bowed up by `arch`. */
function brow(inner: Q, outer: Q, arch: number, thick: number): PathShape[] {
  const mid: Q = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - arch];
  const d = smooth([
    [inner[0], inner[1] + thick * 0.5, 0.2],
    [inner[0], inner[1] - thick * 0.5, 0.2],
    [mid[0], mid[1] - thick * 0.62],
    [outer[0], outer[1], 0],
    [mid[0], mid[1] + thick * 0.42],
  ]);
  return [ring(d, [0.09, 0.15], 'hairLine', 28), fill(d, 'brow')];
}

interface Expression {
  /** How far the jaw drops and slides. */
  drop?: number;
  slide?: number;
  brows: PathShape[];
  mouth: PathShape[];
  /** Moves and tips the shades, for a hit that knocks them loose. */
  slip?: (shapes: PathShape[]) => PathShape[];
  /** Extra drawing over the lens or the face. */
  over?: PathShape[];
}

/** An open mouth: its dark inside, then what `inside` draws, with an inked edge. */
const maw = (points: readonly P[], inside: PathShape[]): PathShape[] => {
  const d = smooth(points);
  return [ring(d, [0.12, 0.17], 'skinLine', 40), fill(d, 'mouth'), ...inside];
};

function face({ drop = 0, slide = 0, mouth, slip = (s) => s, over = [] }: Expression): PathShape[] {
  const d = smooth(skull(drop, slide));
  const low = drop * 0.9;
  return [
    // The ear, behind the jaw's edge.
    ...modelled(smooth(EAR), SKIN, [0.16, 0.26], { shade: 0.34 }),
    fill(
      taper(
        [
          [-1.78, -2.88],
          [-2.16, -2.78],
          [-2.1, -2.3],
          [-1.82, -2.05],
        ],
        0.16,
      ),
      'skinDark',
    ),
    fill(d, 'skin'),
    // The far cheek and the underside of the jaw turn away from the light.
    ...strips(d, SKIN, { shade: 1.15, deep: 0.42, spread: 98, samples: 56 }),
    // The hollow of the near cheek, from the cheekbone to the corner of the jaw.
    fill(
      smooth([
        [-1.95, -1.75, 0],
        [-1.0, -1.35],
        [-0.55, -0.6 + low * 0.5],
        [-0.72, 0.38 + low, 0],
        [-1.25, 0.12 + low * 0.7],
        [-1.78, -0.62 + low * 0.3],
      ]),
      'skinLo',
    ),
    // The shades' shadow across the cheeks.
    fill(
      smooth([
        [-1.9, -3.0, 0],
        [-0.8, -2.62],
        [0.2, -2.4],
        [1.2, -2.5],
        [1.55, -2.8, 0],
        [1.2, -3.1, 0],
        [-1.0, -3.2, 0],
      ]),
      'skinLo',
    ),
    // The hair's shadow on his brow.
    fill(
      smooth([
        [-1.75, -4.3, 0],
        [-1.0, -4.55],
        [0.8, -4.72],
        [2.75, -4.5, 0],
        [2.2, -5.05],
        [0.6, -5.3],
        [-1.0, -5.1],
      ]),
      'skinLo',
    ),
    // Cheekbone and chin catch the light.
    fill(
      taper(
        [
          [-1.55, -2.2],
          [-0.6, -2.02],
          [0.35, -2.05],
        ],
        0.42,
        0.4,
      ),
      'skinHi',
    ),
    fill(ellipse(0.72 + slide, 0.36 + low, 0.42, 0.2), 'skinHi'),
    // The cleft in his chin.
    fill(
      taper(
        [
          [1.42 + slide, 0.2 + low],
          [1.36 + slide, 0.52 + low],
          [1.42 + slide, 0.86 + low],
        ],
        0.2,
      ),
      'skinDark',
    ),
    ring(d, INK, 'skinLine', 64),
    ...mouth,
    ...slip(shades()),
    // The nose sits over the bridge of the shades.
    fill(smooth(NOSE), 'skin'),
    ...strips(smooth(NOSE), SKIN, { shade: 0.42, spread: 95 }),
    fill(ellipse(2.42, -2.36, 0.2, 0.32), 'skinHi'),
    fill(
      taper(
        [
          [2.32, -2.95],
          [2.82, -2.48],
          [3.08, -2.0],
          [2.62, -1.6],
          [2.05, -1.68],
          [1.6, -1.58],
          [1.32, -1.95],
        ],
        0.24,
        0.55,
      ),
      'skinLine',
    ),
    ...over,
  ];
}

const teeth = (points: readonly P[]): PathShape => fill(smooth(points), 'teeth');

/** The cocky grin: teeth clenched, one corner hitched up into the near cheek. */
const GRIN: P[] = [
  [-0.62, -1.42, 0.3],
  [0.35, -1.08],
  [1.5, -0.98],
  [2.6, -1.12],
  [3.05, -1.3, 0.3],
  [2.78, -0.62],
  [2.05, -0.12],
  [1.15, -0.08],
  [0.2, -0.45],
];

const grinMouth: PathShape[] = [
  ...maw(GRIN, [
    teeth([
      [-0.35, -1.24, 0.2],
      [0.4, -0.99],
      [1.5, -0.88],
      [2.55, -1.0],
      [2.86, -1.12, 0.2],
      [2.62, -0.66],
      [1.98, -0.26],
      [1.18, -0.22],
      [0.3, -0.54],
    ]),
    fill(
      smooth([
        [-0.35, -1.24, 0.2],
        [0.4, -0.99],
        [1.5, -0.88],
        [2.55, -1.0],
        [2.86, -1.12, 0.2],
        [2.55, -0.84],
        [1.5, -0.72],
        [0.4, -0.84],
      ]),
      'teethLo',
    ),
    fill(
      taper(
        [
          [0.0, -0.76],
          [1.4, -0.5],
          [2.72, -0.76],
        ],
        0.09,
      ),
      'skinLine',
    ),
    ...[0.62, 1.38, 2.12].map((x) =>
      fill(
        taper(
          [
            [x, -0.92 + 0.03 * Math.abs(x - 1.4)],
            [x - 0.03, -0.28 - 0.1 * Math.abs(x - 1.4)],
          ],
          0.08,
        ),
        'teethLo',
      ),
    ),
  ]),
  // The dimple where the grin digs into his cheek.
  fill(
    taper(
      [
        [-0.5, -1.78],
        [-0.86, -1.45],
        [-0.72, -1.02],
      ],
      0.17,
    ),
    'skinLine',
  ),
];

const COCKY_BROWS = [
  ...brow([1.0, -4.42], [-1.2, -4.38], 0.5, 0.56),
  ...brow([1.95, -4.14], [3.45, -4.5], 0.02, 0.5),
];
const FIERCE_BROWS = [
  ...brow([1.1, -3.98], [-1.2, -4.82], 0.04, 0.6),
  ...brow([1.95, -3.96], [3.5, -4.86], 0.02, 0.54),
];

/** Turns shapes `deg` degrees about (x, y), then drops them by `dy`. */
const tipped =
  (deg: number, x: number, y: number, dy: number) =>
  (shapes: PathShape[]): PathShape[] => {
    const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    return placed(shapes, { a: c, b: s, c: -s, d: c, tx: x - c * x + s * y, ty: y - s * x - c * y + dy });
  };

/** A swirl on the lens round (x, y), for a head that is still spinning. */
const swirl = (x: number, y: number, r: number): PathShape =>
  fill(
    taper(
      Array.from({ length: 11 }, (_, i): P => {
        const [a, k] = [i * 1.05 + x, r * (1 - i / 11.5)];
        return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.78];
      }),
      0.26,
      0.35,
    ),
    'teeth',
  );

/** Square, clenched teeth inside a snarl. */
const SNARL: P[] = [
  [-0.35, -1.0, 0.4],
  [0.35, -1.32],
  [1.5, -1.22],
  [2.6, -1.34],
  [3.08, -0.98, 0.4],
  [2.86, -0.3],
  [2.2, 0.04],
  [1.4, -0.06],
  [0.55, 0.06],
  [-0.12, -0.32],
];
const snarlTeeth: P[] = [
  [-0.08, -0.94, 0.3],
  [0.42, -1.16],
  [1.5, -1.07],
  [2.52, -1.18],
  [2.84, -0.92, 0.3],
  [2.66, -0.4],
  [2.14, -0.12],
  [1.4, -0.21],
  [0.62, -0.1],
  [0.1, -0.4],
];

/** The expressions, by symbol name. `grit`, his resting face, is the cocky grin. */
const EXPRESSIONS: Record<string, Expression> = {
  grit: { brows: COCKY_BROWS, mouth: grinMouth },
  shout: {
    drop: 0.55,
    brows: FIERCE_BROWS,
    mouth: maw(
      [
        [-0.55, -1.36, 0.3],
        [0.6, -1.42],
        [1.8, -1.42],
        [3.05, -1.3, 0.3],
        [2.95, -0.2],
        [2.1, 0.62],
        [1.1, 0.66],
        [0.1, 0.12],
      ],
      [
        teeth([
          [-0.3, -1.25, 0.2],
          [0.6, -1.3],
          [1.8, -1.3],
          [2.82, -1.2, 0.2],
          [2.7, -0.86],
          [1.6, -0.74],
          [0.3, -0.84],
        ]),
        fill(
          smooth([
            [0.45, 0.26],
            [1.0, -0.12],
            [1.9, -0.1],
            [2.45, 0.24],
            [2.02, 0.52],
            [1.12, 0.55],
          ]),
          'tongue',
        ),
      ],
    ),
  },
  effort: {
    drop: 0.12,
    brows: FIERCE_BROWS,
    mouth: [
      ...maw(SNARL, [
        teeth(snarlTeeth),
        fill(
          taper(
            [
              [-0.02, -0.66],
              [1.4, -0.62],
              [2.76, -0.68],
            ],
            0.1,
          ),
          'skinLine',
        ),
        ...[0.45, 1.1, 1.75, 2.35].map((x) =>
          fill(
            taper(
              [
                [x, -1.1],
                [x + 0.02, -0.18],
              ],
              0.08,
            ),
            'teethLo',
          ),
        ),
      ]),
      // The cheek bunched up beside the snarl.
      fill(
        taper(
          [
            [-0.42, -1.78],
            [-0.82, -1.2],
            [-0.52, -0.55],
          ],
          0.2,
        ),
        'skinLine',
      ),
    ],
  },
  uneasy: {
    brows: [...brow([0.85, -4.85], [-1.15, -4.3], 0.16, 0.46), ...brow([1.95, -4.8], [3.3, -4.3], 0.1, 0.42)],
    mouth: maw(
      [
        [-0.1, -0.55, 0.4],
        [0.6, -1.2],
        [1.5, -1.36],
        [2.4, -1.2],
        [2.95, -0.6, 0.4],
        [2.3, -0.52],
        [1.5, -0.66],
        [0.6, -0.48],
      ],
      [
        teeth([
          [0.2, -0.68, 0.3],
          [0.7, -1.06],
          [1.5, -1.2],
          [2.3, -1.06],
          [2.7, -0.7, 0.3],
          [1.5, -0.8],
        ]),
      ],
    ),
  },
  dazed: {
    drop: 0.3,
    slide: 0.12,
    brows: [
      ...brow([0.85, -4.75], [-1.15, -4.3], 0.3, 0.46),
      ...brow([1.95, -4.35], [3.25, -4.5], 0.3, 0.42),
    ],
    slip: tipped(5, 1, -3.4, 0.12),
    over: [swirl(0.15, -3.22, 0.62), swirl(2.5, -3.26, 0.56)],
    mouth: [
      ...maw(
        [
          [0.05, -0.95, 0.5],
          [0.9, -1.15],
          [1.7, -0.98],
          [2.6, -1.12, 0.5],
          [2.45, -0.3],
          [1.7, 0.18],
          [0.7, 0.06],
        ],
        [],
      ),
      // The tongue lolls out over his lip.
      ...modelled(
        smooth([
          [1.15, -0.5, 0.4],
          [2.2, -0.5, 0.4],
          [2.42, 0.2],
          [2.12, 0.82],
          [1.52, 0.8],
          [1.22, 0.2],
        ]),
        {
          line: 'skinLine',
          base: 'tongue',
          shade: 'tongue',
          deep: 'tongue',
          light: 'tongue',
          rim: 'tongue',
        },
        [0.1, 0.16],
      ),
    ],
  },
  smirk: {
    brows: [...brow([0.95, -4.5], [-1.15, -4.5], 0.5, 0.48), ...brow([1.95, -4.16], [3.3, -4.5], 0.0, 0.46)],
    mouth: [
      fill(
        taper(
          [
            [-0.62, -1.5],
            [0.1, -0.85],
            [1.4, -0.62],
            [2.7, -0.95],
          ],
          0.28,
          0.35,
        ),
        'skinLine',
      ),
      fill(
        taper(
          [
            [-0.45, -1.85],
            [-0.88, -1.5],
            [-0.7, -1.08],
          ],
          0.18,
        ),
        'skinLine',
      ),
      fill(
        taper(
          [
            [0.75, -0.22],
            [1.45, -0.12],
            [2.1, -0.26],
          ],
          0.16,
        ),
        'skinLo',
      ),
    ],
  },
  hurt: {
    drop: 0.25,
    slide: -0.25,
    // The hit knocks his shades askew.
    slip: tipped(-7, 1, -3.4, 0.1),
    brows: [
      ...brow([0.85, -4.72], [-1.15, -4.2], 0.1, 0.46),
      ...brow([1.95, -4.62], [3.25, -4.2], 0.06, 0.42),
    ],
    mouth: maw(
      [
        [-0.35, -0.95, 0.4],
        [0.5, -1.38],
        [1.6, -1.3],
        [2.7, -1.38, 0.4],
        [2.9, -0.7],
        [2.45, -0.02],
        [1.4, -0.12],
        [0.3, 0.06],
      ],
      [
        teeth([
          [-0.1, -0.92, 0.3],
          [0.55, -1.22],
          [1.6, -1.15],
          [2.55, -1.22, 0.3],
          [2.72, -0.7],
          [2.35, -0.18],
          [1.4, -0.27],
          [0.4, -0.1],
        ]),
        fill(
          poly([
            [-0.02, -0.62],
            [0.55, -0.78],
            [1.05, -0.58],
            [1.6, -0.76],
            [2.15, -0.58],
            [2.68, -0.72],
            [2.68, -0.6],
            [2.15, -0.46],
            [1.6, -0.64],
            [1.05, -0.46],
            [0.55, -0.66],
            [0, -0.5],
          ]),
          'skinLine',
        ),
      ],
    ),
  },
};

/** The brow drawing that goes with a face: drawn over the hair, so it reads whatever the hair is doing. */
export const browOf = (name: string): string => `${name}Brow`;

export const faces: Record<string, PathShape[]> = Object.fromEntries(
  Object.entries(EXPRESSIONS).flatMap(([name, expression]) => [
    [name, face(expression)],
    [browOf(name), expression.brows],
  ]),
);

/** Neck and nape, behind the jaw, and the short back and sides the pompadour sweeps up from. */
export const head: PathShape[] = [
  ...modelled(
    smooth([
      [-1.5, 0.95],
      [-1.75, -0.4],
      [-1.4, -1.6],
      [0.6, -1.6],
      [1.6, 0.95],
    ]),
    { ...SKIN, base: 'skinLo', shade: 'skinDark' },
    [0.18, 0.3],
    { shade: 0.6 },
  ),
  ...modelled(
    smooth([
      [-1.5, -5.4],
      [-2.4, -5.0],
      [-2.75, -4.2],
      [-2.62, -3.1],
      [-2.2, -2.3, 0.2],
      [-1.6, -2.6],
      [-1.0, -3.8],
      [-0.6, -5.2],
    ]),
    { line: 'hairLine', base: 'hairLo', shade: 'hairDeep', deep: 'hairDeep', light: 'hair', rim: 'hairHi' },
    [0.2, 0.3],
    { shade: 0.35, light: 0.2 },
  ),
];

// ---------------------------------------------------------------------------------------------------------
// The pompadour. `sweep` hangs on the `hair` bone, whose origin is the front of his hairline; `curl`, the roll it
// ends in, hangs on the `curl` bone at the top of the sweep.

const HAIR: Tone = {
  line: 'hairLine',
  base: 'hair',
  shade: 'hairLo',
  deep: 'hairDeep',
  light: 'hairHi',
  rim: 'hairHi',
};
/** The two hair bones' rest points: `HAIR_AT` in head space, `CURL_AT` in hair space. */
export const HAIR_AT = [0.2, -4.9] as const;
export const CURL_AT = [1.5, -1.1] as const;

const at = (points: readonly P[], [x, y]: Q): P[] =>
  points.map((p) => (p.length === 3 ? [p[0] - x, p[1] - y, p[2]] : [p[0] - x, p[1] - y]));
const inHair = (points: readonly P[]) => at(points, HAIR_AT);
const inCurl = (points: readonly P[]) => at(points, [HAIR_AT[0] + CURL_AT[0], HAIR_AT[1] + CURL_AT[1]]);

/** Drawn in head space, then moved to the bones. */
const SWEEP: P[] = [
  [-1.4, -4.55, 0.3],
  [-2.35, -4.45],
  [-3.7, -5.05, 0],
  [-2.85, -5.35, 0.3],
  [-3.85, -6.45, 0],
  [-2.35, -6.3],
  [-1.2, -6.72],
  [0.4, -7.12],
  [1.9, -7.45],
  [3.0, -6.9],
  [3.3, -5.6],
  [2.7, -4.95],
  [1.2, -4.9],
  [-0.2, -4.75],
];
const CURL: P[] = [
  [0.5, -7.05, 0.6],
  [1.9, -7.52],
  [3.5, -7.55],
  [4.8, -6.95],
  [5.25, -5.95],
  [4.8, -4.95],
  [3.6, -4.55],
  [2.45, -4.8],
  [1.85, -5.45],
  [1.4, -6.2],
];

const sweepD = smooth(inHair(SWEEP));
const curlD = smooth(inCurl(CURL));

export const hair = {
  line: [
    fill(inked(sweepD, 0.22, 0.38, 72), 'hairLine'),
    // The outline crosses itself between the two spikes at the back, which leaves a pinhole there. This covers it.
    fill(ellipse(-3.2 - HAIR_AT[0], -5.38 - HAIR_AT[1], 0.2, 0.12), 'hairLine'),
  ],
  sweep: [
    fill(sweepD, 'hair'),
    ...strips(sweepD, HAIR, { shade: 0.9, deep: 0.34, spread: 95, samples: 72 }),
    // Strands, following the sweep from the temple up into the roll.
    ...(
      [
        [[-2.2, -4.7], [-1.0, -5.2], [0.6, -5.5], [2.0, -5.6], 0.26],
        [[-2.4, -5.7], [-1.2, -5.95], [0.4, -6.25], [1.8, -6.7], 0.22],
      ] as const
    ).map(([a, b, c, d, w]) => fill(taper(inHair([a, b, c, d]), w), 'hairLo')),
    // The highlight along the top, broken where a strand crosses it.
    fill(
      taper(
        inHair([
          [-2.0, -5.6],
          [-1.0, -5.75],
          [0.0, -6.0],
        ]),
        0.36,
      ),
      'hairHi',
    ),
    fill(
      taper(
        inHair([
          [0.25, -6.45],
          [1.0, -6.72],
          [1.8, -7.0],
        ]),
        0.3,
      ),
      'hairHi',
    ),
  ],
  curlLine: [fill(inked(curlD, 0.22, 0.38, 56), 'hairLine')],
  curl: [
    fill(curlD, 'hair'),
    ...strips(curlD, HAIR, { shade: 1.0, deep: 0.4, spread: 100, samples: 56 }),
    // The roll's spiral, wide where it turns under and tapering into the middle.
    fill(
      taper(
        inCurl([
          [1.75, -5.75],
          [2.55, -5.12],
          [3.6, -5.05],
          [4.42, -5.7],
          [4.25, -6.55],
          [3.4, -6.92],
          [2.66, -6.5],
          [2.72, -5.88],
          [3.35, -5.7],
        ]),
        0.46,
        0.3,
      ),
      'hairDeep',
    ),
    fill(
      taper(
        inCurl([
          [4.1, -5.9],
          [3.95, -6.45],
          [3.35, -6.68],
          [2.85, -6.4],
        ]),
        0.3,
      ),
      'hairLo',
    ),
    fill(
      taper(
        inCurl([
          [1.9, -7.2],
          [3.0, -7.32],
          [4.15, -6.95],
        ]),
        0.34,
      ),
      'hairHi',
    ),
    fill(ellipse(4.62 - HAIR_AT[0] - CURL_AT[0], -6.4 - HAIR_AT[1] - CURL_AT[1], 0.16, 0.22), 'hairHi'),
  ],
} satisfies Record<string, PathShape[]>;
