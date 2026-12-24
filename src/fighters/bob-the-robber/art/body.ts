import type { PathShape } from '../../../render/rig/types';
import {
  blob,
  crease,
  ellipse,
  fill,
  model,
  onBarrel,
  sides,
  taper,
  wrap,
  type Barrel,
  type P,
} from './shapes';

/**
 * Bob's body, sleeves, trousers and shoes. The torso is in hip space (the hips are the origin, the neck is at -3.6). Limbs
 * hang from their bone's origin down +y, lit from -x: `finish.ts` mirrors a limb when it swings round, so its shaded side
 * stays away from the light.
 */

/** Arm lengths (shoulder to elbow, elbow to wrist) and leg lengths (hip to knee, knee to ankle). */
export const UPPER_ARM = 1.45;
export const FORE_ARM = 1.25;
export const THIGH = 1.0;
export const SHIN = 0.95;
/** The shoe's sole sits this far below the ankle. */
export const ANKLE = 0.9;

// Torso -------------------------------------------------------------------------------------------------------

/** His trunk: sloped shoulders, a chest, a belly that hangs forward and hips tucked in under it. */
const TRUNK: Barrel = {
  edges: [
    [-4.0, -0.95, 1.05],
    [-3.62, -1.7, 1.75],
    [-3.1, -2.12, 2.1],
    [-2.3, -2.26, 2.3],
    [-1.6, -2.32, 2.58],
    [-1.0, -2.4, 2.76],
    [-0.86, -2.36, 2.68],
    [-0.56, -2.18, 2.42],
  ],
  bow: 0.46,
};
/** Where the shirt ends: high enough to show his trousers, so his legs read when he is small on screen. */
const HEM = -0.56;
const trunk = sides(
  Array.from({ length: 9 }, (_, i) => onBarrel({ ...TRUNK, bow: 0.1 }, i / 8, -4.0)),
  TRUNK.edges.map(([y]) => onBarrel(TRUNK, 1, y)),
  Array.from({ length: 9 }, (_, i) => onBarrel(TRUNK, 1 - i / 8, HEM)),
  TRUNK.edges.map(([y]) => onBarrel(TRUNK, 0, y)).reverse(),
);

/** Where his shaded side starts across the trunk at each height: a curve that rounds out over the belly. */
const shadeFrom = (y: number) => 0.72 - 0.1 * Math.cos((y + 0.9) * 0.9);
/** The deep shade under the belly's far edge. */
const deepFrom = (y: number) => shadeFrom(y) + 0.17;

/** A brush stroke round `b` at height `y`, from `u0` to `u1` of the way across. */
const sheen = (
  b: Barrel,
  y: number,
  u0: number,
  u1: number,
  width: number,
  color: string,
  along = [0, 0.25, 0.5, 0.75, 1],
): PathShape =>
  crease(
    along.map((t) => onBarrel(b, u0 + (u1 - u0) * t, y)),
    width,
    color,
    0.4,
  );

/** A ring of cloth round the trunk between heights y0 and y1, shaded in its own colors. */
function hoop(y0: number, y1: number, base: string, lo: string, hi?: string): PathShape[] {
  return [
    fill(wrap(TRUNK, y0, y1), base),
    fill(wrap(TRUNK, y0, y1, shadeFrom, 1), lo),
    ...(hi ? [sheen(TRUNK, y0 + (y1 - y0) * 0.36, 0.07, 0.56, (y1 - y0) * 0.34, hi)] : []),
  ];
}

/** His neck and the ribbed collar round it. */
const neck = (): PathShape[] => [
  ...model(
    blob(
      [
        [-0.95, -4.5],
        [1.05, -4.5],
        [1.12, -3.6],
        [0.1, -3.3],
        [-0.95, -3.6],
      ],
      0.7,
    ),
    {
      base: 'skinLo',
      ink: [0.16, 0.24],
      samples: 18,
    },
  ),
  fill(
    blob([
      [-0.8, -4.3],
      [0.95, -4.3],
      [1.0, -3.9],
      [0.1, -3.7],
      [-0.8, -3.9],
    ]),
    'skinDp',
  ),
];
const collar = (base: string, lo: string): PathShape[] =>
  model(
    sides(
      [
        [-1.24, -4.04],
        [-0.6, -3.7],
        [0.1, -3.6],
        [0.8, -3.7],
        [1.34, -4.04],
      ],
      [
        [1.5, -3.62],
        [0.86, -3.2],
        [0.1, -3.08],
        [-0.7, -3.2],
        [-1.42, -3.62],
      ],
    ),
    { base, lo, ink: [0.12, 0.18], shade: 0.26, samples: 18 },
  );

/** The shadow his chin throws on his chest. */
const chinShade = (): PathShape =>
  fill(
    sides(
      [
        [-1.7, -3.66],
        [0, -3.3],
        [1.76, -3.62],
      ],
      [
        [2.05, -3.05],
        [1.2, -2.66],
        [0.1, -2.56],
        [-1.0, -2.72],
        [-1.9, -3.16],
      ],
    ),
    'shirtDp',
  );

/** The cool light along his back edge, just inside the outline. */
const trunkRim = (): PathShape =>
  crease(
    [-2.7, -2.1, -1.6, -1.1, -0.76].map((y) => onBarrel(TRUNK, 0.97, y)),
    0.17,
    'rim',
    0.6,
  );

/** The shirt down to its hem: two wide hoops round chest and belly. */
const shirt = (): PathShape[] => [
  ...neck(),
  ...model(trunk, { base: 'shirt', ink: [0.2, 0.38], samples: 32 }),
  fill(wrap(TRUNK, -3.9, HEM, shadeFrom, 1), 'shirtLo'),
  fill(wrap(TRUNK, -2.4, HEM, deepFrom, 1), 'shirtDp'),
  ...hoop(-2.86, -2.2, 'stripe', 'stripeLo', 'stripeHi'),
  ...hoop(-1.66, -1.04, 'stripe', 'stripeLo', 'stripeHi'),
  chinShade(),
  // Folds where the cloth bunches over the hem, and one that pulls from the armpit.
  crease(
    [
      [-1.96, -0.78],
      [-1.2, -0.52],
      [-0.4, -0.42],
    ],
    0.13,
    'shirtLo',
    0.3,
  ),
  crease(
    [
      [-1.86, -3.02],
      [-1.3, -2.92],
      [-0.8, -2.98],
    ],
    0.12,
    'shirtLo',
    0.3,
  ),
];

/** The striped shirt. It ends on a white band, so its hem stands off his trousers. */
export const torso = (): PathShape[] => [...shirt(), trunkRim(), ...collar('stripe', 'stripeLo')];

/** The spy's shirt: the same cut in dark cloth under a harness with a pouch and a radio. */
export const spyVest = (): PathShape[] => [
  ...shirt(),
  ...hoop(-0.86, HEM, 'gear', 'gearLo', 'gearHi'),
  trunkRim(),
  // The harness: a strap over each shoulder and one round his chest.
  ...[
    [
      [-1.72, -3.62],
      [-1.5, -2.6],
      [-1.32, -1.5],
      [-1.26, -0.4],
    ],
    [
      [1.72, -3.62],
      [1.62, -2.6],
      [1.56, -1.5],
      [1.5, -0.4],
    ],
  ].flatMap((run) =>
    model(taper(run as unknown as P[], 0.62, 0.5, 0.9), {
      base: 'gear',
      hi: 'gearHi',
      ink: [0.1, 0.16],
      light: 0.16,
      samples: 14,
    }),
  ),
  fill(wrap(TRUNK, -2.0, -1.5), 'gear'),
  fill(wrap(TRUNK, -2.0, -1.5, shadeFrom, 1), 'gearLo'),
  fill(wrap(TRUNK, -1.96, -1.84, 0.1, 0.6), 'gearHi'),
  ...model(
    blob(
      [
        [-0.55, -2.0],
        [0.62, -2.0],
        [0.62, -0.95],
        [0.02, -0.82],
        [-0.55, -0.95],
      ],
      0.4,
    ),
    {
      base: 'metalLo',
      lo: 'gearLo',
      hi: 'metal',
      ink: [0.12, 0.2],
      shade: 0.24,
      light: 0.14,
      samples: 22,
    },
  ),
  fill(ellipse(0.04, -1.42, 0.22, 0.2), 'lens'),
  ...collar('gear', 'gearLo'),
];

/** The black outfit's scarf, wound round his neck over the shirt. */
export const scarfWrap = (): PathShape[] => [
  ...model(
    sides(
      [
        [-1.86, -4.16],
        [-0.8, -3.7],
        [0.2, -3.56],
        [1.2, -3.7],
        [1.98, -4.14],
      ],
      [
        [2.3, -3.5],
        [1.6, -2.84],
        [0.3, -2.54],
        [-1.1, -2.78],
        [-2.12, -3.46],
      ],
    ),
    { base: 'scarf', lo: 'scarfLo', ink: [0.18, 0.32], shade: 0.42, samples: 18 },
  ),
  crease(
    [
      [-1.7, -3.7],
      [-0.4, -3.16],
      [1.0, -3.12],
      [2.0, -3.56],
    ],
    0.17,
    'scarfLo',
    0.4,
  ),
  crease(
    [
      [-1.3, -3.78],
      [-0.4, -3.42],
      [0.5, -3.32],
    ],
    0.14,
    'scarfHi',
    0.4,
  ),
];

/** The explorer's jacket: open collar, buttoned front, chest pockets, a belt and a satchel strap. */
export const explorerJacket = (): PathShape[] => [
  ...neck(),
  ...model(trunk, { base: 'shirt', ink: [0.2, 0.38], samples: 32 }),
  fill(wrap(TRUNK, -3.9, HEM, shadeFrom, 1), 'shirtLo'),
  fill(wrap(TRUNK, -2.4, HEM, deepFrom, 1), 'shirtDp'),
  chinShade(),
  // The front edge, and the buttons beside it.
  crease(
    [
      [0.32, -3.2],
      [0.44, -2.0],
      [0.42, -0.4],
    ],
    0.16,
    'line',
    0.4,
  ),
  ...[-2.3, -1.45].map((y) => fill(ellipse(0.78, y, 0.13, 0.13), 'line')),
  // Pockets.
  ...[-1.12, 1.68].flatMap((x) => [
    ...model(
      blob(
        [
          [x - 0.52, -2.06],
          [x + 0.52, -2.02],
          [x + 0.46, -1.02],
          [x, -0.92],
          [x - 0.48, -1.04],
        ],
        0.45,
      ),
      {
        base: 'stripe',
        lo: 'shirtLo',
        ink: [0.1, 0.18],
        shade: 0.2,
        samples: 18,
      },
    ),
    crease(
      [
        [x - 0.5, -1.84],
        [x, -1.56],
        [x + 0.5, -1.82],
      ],
      0.14,
      'line',
    ),
  ]),
  // The satchel strap across his chest.
  fill(
    taper(
      [
        [-1.9, -3.4],
        [-0.6, -2.5],
        [0.9, -1.4],
        [2.3, -0.5],
      ],
      0.62,
      0.5,
      0.95,
    ),
    'line',
  ),
  fill(
    taper(
      [
        [-1.88, -3.4],
        [-0.6, -2.52],
        [0.9, -1.42],
        [2.28, -0.52],
      ],
      0.38,
      0.5,
      0.95,
    ),
    'strap',
  ),
  // The belt.
  fill(wrap(TRUNK, -1.08, HEM), 'line'),
  fill(wrap(TRUNK, -1.0, -0.64), 'strap'),
  fill(wrap(TRUNK, -1.0, -0.64, shadeFrom, 1), 'strapLo'),
  ...model(
    blob(
      [
        [-0.42, -0.78],
        [0.5, -0.78],
        [0.5, -0.08],
        [-0.42, -0.08],
      ],
      0.3,
    ),
    {
      base: 'gold',
      lo: 'goldLo',
      hi: 'goldHi',
      ink: [0.11, 0.18],
      shade: 0.18,
      light: 0.1,
      samples: 16,
    },
  ),
  trunkRim(),
  // Collar points.
  ...model(
    sides(
      [
        [-1.36, -4.04],
        [-0.2, -3.44],
      ],
      [
        [-0.7, -2.62],
        [-1.7, -3.3],
      ],
    ),
    {
      base: 'shirt',
      lo: 'shirtLo',
      ink: [0.12, 0.18],
      shade: 0.2,
      samples: 16,
    },
  ),
  ...model(
    sides(
      [
        [1.46, -4.04],
        [0.3, -3.44],
      ],
      [
        [0.94, -2.62],
        [1.8, -3.3],
      ],
    ),
    {
      base: 'shirtLo',
      lo: 'shirtDp',
      ink: [0.12, 0.18],
      shade: 0.2,
      samples: 16,
    },
  ),
];

/** His hips in the trousers, under the shirt's hem: they join the two legs. */
export const hips = (): PathShape[] => [
  ...model(
    blob([
      [-1.96, -1.0],
      [2.12, -1.0],
      [2.16, 0.02],
      [1.5, 0.5],
      [0.12, 0.62],
      [-1.36, 0.5],
      [-2.0, 0.02],
    ]),
    {
      base: 'leg',
      lo: 'legLo',
      ink: [0.18, 0.3],
      shade: 0.44,
      samples: 18,
    },
  ),
  // The seat's seam.
  crease(
    [
      [0.14, 0.02],
      [0.08, 0.32],
      [0.12, 0.64],
    ],
    0.15,
    'legDp',
    0.7,
  ),
];

// Limbs -------------------------------------------------------------------------------------------------------

type Part = { line: PathShape[]; fill: PathShape[] };

/** A tube of cloth down +y from (0, 0) to (0, len), as a barrel with round caps. */
function limb(
  len: number,
  r0: number,
  r1: number,
  belly = 0,
): { barrel: Barrel; d: (grow: number, dx?: number) => string } {
  const r = (y: number) => {
    const t = Math.max(0, Math.min(1, y / len));
    return r0 + (r1 - r0) * t + belly * Math.sin(Math.PI * t);
  };
  const cap = (y: number) =>
    y < 0
      ? r0 * Math.sqrt(Math.max(0, 1 - (y / r0) ** 2))
      : y > len
        ? r1 * Math.sqrt(Math.max(0, 1 - ((y - len) / r1) ** 2))
        : r(y);
  const ys = [
    -r0,
    -r0 * 0.92,
    -r0 * 0.7,
    -r0 * 0.35,
    0,
    len * 0.33,
    len * 0.66,
    len,
    len + r1 * 0.35,
    len + r1 * 0.7,
    len + r1 * 0.92,
    len + r1,
  ];
  return {
    barrel: { edges: ys.map((y) => [y, -cap(y), cap(y)] as const), bow: 0.1 },
    d: (grow, dx = 0) => {
      const side = (s: 1 | -1): P[] =>
        (belly ? [0, 0.5, 1] : [0, 1]).map((t) => [dx + s * (r(len * t) + grow), len * t]);
      const arc = (y: number, rr: number, s: 1 | -1): P[] =>
        [1, 2, 3].map((i) => {
          const a = (Math.PI * i) / 4;
          return [dx + s * rr * Math.cos(a), y + s * rr * Math.sin(a)];
        });
      return blob([...side(1), ...arc(len, r1 + grow, 1), ...side(-1).reverse(), ...arc(0, r0 + grow, -1)]);
    },
  };
}

/** The outline behind a limb, heavier on its shaded side. */
const limbLine = (d: (grow: number, dx?: number) => string): PathShape[] => [fill(d(0.24, 0.05), 'line')];

const LIMB_SHADE = 0.66;
/** Limbs are small on screen: this many curves round a whole ring, and one to every 0.8 down, keep each in Pixi's batch. */
const LIMB_CURVES = [3, 0.8] as const;
const BAND_CURVES = [3, 0.35] as const;

function sleeve(
  len: number,
  r0: number,
  r1: number,
  hoops: readonly (readonly [number, number])[],
  cuff?: number,
): Part {
  const { barrel, d } = limb(len, r0, r1);
  const end = len + r1;
  return {
    line: limbLine(d),
    fill: [
      fill(d(0), 'sleeve'),
      // From under the first stripe, which covers the round end above it.
      fill(wrap(barrel, hoops[0]![0], end * 0.98, LIMB_SHADE, 1, ...LIMB_CURVES), 'sleeveLo'),
      ...hoops.flatMap(([a, b]) => [
        fill(wrap(barrel, a, b, 0, 1, ...BAND_CURVES), 'band'),
        fill(wrap(barrel, a, b, LIMB_SHADE, 1, ...BAND_CURVES), 'bandLo'),
        sheen(barrel, a + (b - a) * 0.4, 0.08, 0.6, (b - a) * 0.4, 'bandHi', [0, 0.5, 1]),
      ]),
      ...(cuff === undefined
        ? []
        : [
            fill(
              sides(
                [
                  [-r1 - 0.12, cuff],
                  [0, cuff + 0.12],
                  [r1 + 0.12, cuff],
                ],
                [
                  [r1 + 0.14, len + 0.1],
                  [0, len + 0.26],
                  [-r1 - 0.14, len + 0.1],
                ],
              ),
              'line',
            ),
            fill(
              sides(
                [
                  [-r1 - 0.02, cuff + 0.08],
                  [0, cuff + 0.2],
                  [r1 + 0.02, cuff + 0.08],
                ],
                [
                  [r1 + 0.03, len],
                  [0, len + 0.15],
                  [-r1 - 0.03, len],
                ],
              ),
              'sleeve',
            ),
          ]),
    ],
  };
}

export const upperArm = () =>
  sleeve(UPPER_ARM, 0.66, 0.6, [
    [-0.34, 0.02],
    [0.38, 0.7],
  ]);
/** The elbow is one round of dark stripe, so the pattern runs on over the bend at any angle. */
export const foreArm = () =>
  sleeve(
    FORE_ARM,
    0.6,
    0.56,
    [
      [-0.5, 0.16],
      [0.5, 0.84],
    ],
    0.94,
  );

function trouser(len: number, r0: number, r1: number, folds: readonly (readonly P[])[], belly = 0): Part {
  const { barrel, d } = limb(len, r0, r1, belly);
  const end = len + r1;
  return {
    line: limbLine(d),
    fill: [
      fill(d(0), 'leg'),
      fill(wrap(barrel, -r0 * 0.94, end * 0.98, 0.6, 1, ...LIMB_CURVES), 'legLo'),
      fill(wrap(barrel, 0, len * 0.9, 0.16, 0.32, ...LIMB_CURVES), 'legHi'),
      ...folds.map((f) => crease(f, 0.15, 'legDp', 0.35)),
    ],
  };
}

export const thigh = () =>
  trouser(THIGH, 0.92, 0.84, [
    [
      [0.8, 0.5],
      [0.35, 0.78],
      [-0.2, 0.74],
    ],
  ]);
const shinTube = () =>
  trouser(SHIN - 0.3, 0.82, 0.62, [
    [
      [-0.72, 0.1],
      [-0.2, 0.34],
      [0.3, 0.3],
    ],
    [
      [0.64, 0.46],
      [0.26, 0.62],
      [-0.1, 0.58],
    ],
  ]);
/** The trousers bunch over the shoe in a turn-up, short enough to stay above the sole at any bend of the ankle. */
export const shin = (): Part => {
  const tube = shinTube();
  return {
    line: tube.line,
    fill: [
      ...tube.fill,
      ...model(
        sides(
          [
            [-0.76, 0.54],
            [0, 0.68],
            [0.76, 0.54],
          ],
          [
            [0.82, 0.92],
            [0, 1.08],
            [-0.82, 0.92],
          ],
        ),
        { base: 'leg', lo: 'legLo', hi: 'legHi', ink: [0.13, 0.2], shade: 0.36, samples: 12 },
      ),
    ],
  };
};

// Shoes (foot space: the ankle is the origin, the toe points along +x) --------------------------------------------

/** A soft shoe on a pale sole. Everything it draws ends at the floor, ANKLE below the ankle. */
export const shoe = (): PathShape[] => [
  ...model(
    blob(
      [
        [-0.86, 0.5],
        [-0.92, -0.02],
        [-0.68, -0.46],
        [-0.05, -0.62],
        [0.58, -0.42],
        [1.12, -0.16],
        [1.64, 0.02],
        [1.88, 0.3],
        [1.88, 0.6],
        [1.3, 0.65],
        [-0.6, 0.65],
      ],
      0.95,
    ),
    { base: 'shoe', lo: 'shoeLo', hi: 'shoeHi', ink: [0.2, 0.2], shade: 0.3, samples: 13 },
  ),
  fill(
    blob([
      [0.84, -0.14],
      [1.3, 0.0],
      [1.66, 0.18],
      [1.74, 0.34],
      [1.28, 0.24],
      [0.8, 0.06],
    ]),
    'shoeHi',
  ),
  crease(
    [
      [0.22, -0.42],
      [0.42, -0.1],
      [0.32, 0.3],
    ],
    0.13,
    'line',
    0.4,
  ),
  crease(
    [
      [0.4, -0.18],
      [0.68, -0.02],
      [0.64, 0.22],
    ],
    0.11,
    'shoeHi',
  ),
  fill(
    sides(
      [
        [-0.98, 0.44],
        [0.4, 0.58],
        [2.04, 0.5],
      ],
      [
        [2.06, 0.7],
        [1.8, 0.84],
        [1.4, ANKLE - 0.03],
        [0.4, ANKLE - 0.01],
        [-0.56, ANKLE - 0.03],
        [-0.98, 0.74],
      ],
    ),
    'line',
  ),
  fill(
    sides(
      [
        [-0.86, 0.55],
        [0.4, 0.68],
        [1.92, 0.6],
      ],
      [
        [1.9, 0.7],
        [1.2, 0.83],
        [-0.6, 0.79],
        [-0.86, 0.66],
      ],
    ),
    'sole',
  ),
];

/** The shoe from the front, toe towards us. */
export const shoeFront = (): PathShape[] => [
  ...model(
    blob([
      [-0.94, 0.3],
      [-0.76, -0.34],
      [0, -0.6],
      [0.76, -0.34],
      [0.96, 0.3],
      [0.9, 0.62],
      [0, 0.67],
      [-0.9, 0.62],
    ]),
    {
      base: 'shoe',
      lo: 'shoeLo',
      ink: [0.2, 0.2],
      shade: 0.42,
      samples: 18,
    },
  ),
  fill(ellipse(-0.24, 0.1, 0.42, 0.2, -12), 'shoeHi'),
  fill(
    sides(
      [
        [-1.14, 0.46],
        [0, 0.56],
        [1.16, 0.46],
      ],
      [
        [1.12, 0.84],
        [0.6, ANKLE - 0.02],
        [0, ANKLE],
        [-0.6, ANKLE - 0.02],
        [-1.1, 0.84],
      ],
    ),
    'line',
  ),
  fill(
    sides(
      [
        [-1.02, 0.56],
        [0, 0.66],
        [1.04, 0.56],
      ],
      [
        [0.98, 0.78],
        [0, 0.85],
        [-0.96, 0.78],
      ],
    ),
    'sole',
  ),
  fill(
    sides(
      [
        [0.4, 0.63],
        [1.03, 0.57],
      ],
      [
        [0.97, 0.78],
        [0.4, 0.83],
      ],
    ),
    'soleLo',
  ),
];

/** The scarf's tail, streaming back from the knot at the origin along -x. */
export const scarfTail = (wave: number): PathShape[] => {
  const mid = (t: number): P => [-4.4 * t, 0.5 * t + wave * Math.sin(t * 5.2) * 0.42 * t];
  const top = [0, 0.25, 0.5, 0.75, 1].map((t): P => [mid(t)[0], mid(t)[1] - 0.34 - 0.36 * t]);
  const low = [0, 0.25, 0.5, 0.75, 1].map((t): P => [
    mid(t)[0] + (t === 1 ? 0.5 : 0),
    mid(t)[1] + 0.34 + 0.4 * t,
  ]);
  return [
    ...model(
      sides(
        top,
        [mid(1), low[4]!].map(([x, y], i): P => (i ? [x, y] : [x + 0.8, y])),
        low.reverse(),
      ),
      {
        base: 'scarf',
        lo: 'scarfLo',
        ink: [0.18, 0.32],
        shade: 0.4,
        samples: 38,
      },
    ),
    crease([mid(0.1), mid(0.4), mid(0.78)], 0.18, 'scarfLo', 0.4),
    crease(
      [
        [mid(0.15)[0], mid(0.15)[1] - 0.24],
        [mid(0.4)[0], mid(0.4)[1] - 0.32],
        [mid(0.66)[0], mid(0.66)[1] - 0.36],
      ],
      0.14,
      'scarfHi',
      0.4,
    ),
  ];
};
