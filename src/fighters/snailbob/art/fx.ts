import { band, form, inked, KEY_LIGHT, SHADE_SIDE, type Material } from '../../../render/rig/shade';
import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { area, blade, fade, line, needle, polar, star } from './draw';
import { arc, blob, ellipse, type BlobPt, type Pt } from './shapes';

/**
 * What his moves throw up: dust, slime, the smears behind each swing, impact stars and speed lines. Every smear
 * starts as a point, fades in from nothing and is brightest where the swing leads.
 */

/* ---------------------------------------------------------------- dust */

type Lobe = readonly [x: number, y: number, r: number];

/** A billow: round lobes with one outline round them all, each shaded low on the right and lit from the upper left. */
function billow(lobes: readonly Lobe[], rim = 0.26): PathShape[] {
  const each = (paint: string, d: (l: Lobe) => string, from: readonly Lobe[] = lobes) =>
    from.map((l) => area(d(l), paint));
  return [
    ...each('dustLine', ([x, y, r]) => ellipse(x + 0.04, y + 0.04, r + rim, r + rim)),
    ...each('dustLo', ([x, y, r]) => ellipse(x, y, r, r)),
    ...each('dust', ([x, y, r]) => ellipse(x - r * 0.12, y - r * 0.16, r * 0.84, r * 0.82)),
    ...each(
      'dustHi',
      ([x, y, r]) => ellipse(x - r * 0.22, y - r * 0.34, r * 0.6, r * 0.5, -28),
      lobes.filter(([, y, r]) => r > 0.7 && y < -1.2),
    ),
  ];
}

/** A puff from its burst to its last wisps. It sits on the floor at the origin and drifts up and apart. */
const PUFFS: readonly Lobe[][] = [
  [
    [-1.75, -0.95, 0.85],
    [1.8, -0.9, 0.8],
    [-0.75, -1.75, 1.15],
    [0.95, -1.65, 1.1],
    [0.1, -1.1, 0.95],
  ],
  [
    [-2.05, -1.05, 0.9],
    [2.1, -1.05, 0.92],
    [-0.95, -2.15, 1.15],
    [1.0, -2.0, 1.2],
    [0.0, -1.0, 0.8],
  ],
  [
    [-2.3, -1.25, 0.62],
    [-1.55, -1.75, 0.78],
    [-0.55, -2.55, 0.8],
    [0.7, -2.6, 0.92],
    [1.65, -1.85, 0.72],
    [2.45, -1.2, 0.6],
  ],
  [
    [-2.5, -1.75, 0.3],
    [-2.05, -1.95, 0.4],
    [0.35, -3.2, 0.46],
    [0.95, -3.05, 0.34],
    [2.5, -1.65, 0.34],
  ],
];

/** Stage `i` of a puff, raised so its outline ends on the floor even at the size a slam throws it. */
const puff = (i: number, rim: number): PathShape[] =>
  billow(
    PUFFS[i]!.map(([x, y, r]) => [x, y - 0.16, r] as const),
    rim,
  );

/* ---------------------------------------------------------------- slime */

const SLIME: Material = {
  line: 'slimeLine',
  base: 'slime',
  shade: 'slimeLo',
  light: 'slimeHi',
  rim: 'slimeRim',
};
/** A loose drop of slime, its tail pointing back along `deg`. */
function drop(x: number, y: number, r: number, deg: number, tail = 1.9): PathShape[] {
  const at = (u: number, v: number, corner?: true): BlobPt => {
    const [cx, cy] = polar(u * r, deg);
    const [sx, sy] = polar(v * r, deg + 90);
    return corner ? [x + cx + sx, y + cy + sy, corner] : [x + cx + sx, y + cy + sy];
  };
  const d = blob([
    at(tail, 0, true),
    at(0.55, 0.72),
    at(-0.45, 0.88),
    at(-1, 0),
    at(-0.45, -0.88),
    at(0.55, -0.72),
  ]);
  return [
    area(inked(d, 0.14, 0.24, 24), 'slimeLine'),
    area(d, 'slime'),
    area(band(d, { towards: SHADE_SIDE, width: r * 0.5, spread: 95, samples: 24 }), 'slimeLo'),
    area(ellipse(x - r * 0.3, y - r * 0.34, r * 0.3, r * 0.2, -30), 'slimeShine'),
  ];
}
/** A bubble in the slime: a thin bright ring open at the lower right, and its glint. */
const bubble = (x: number, y: number, r: number): PathShape[] => [
  area(ellipse(x, y, r, r), 'slimeLo'),
  area(ellipse(x + r * 0.08, y + r * 0.08, r * 0.76, r * 0.76), 'slime'),
  area(ellipse(x - r * 0.32, y - r * 0.36, r * 0.3, r * 0.2, -35), 'slimeShine'),
];

/** A body of slime: the modelled form, light coming through its thin top, and gloss lying along its back. */
function goo(d: string, gloss: string[], shade: number, extra: PathShape[] = []): PathShape[] {
  const [base, ...rest] = form(d, SLIME, { ink: [0.2, 0.36], shade, light: 0, rim: 0.13, samples: 72 }).slice(
    1,
  );
  return [
    area(inked(d, 0.2, 0.34, 72), 'slimeLine'),
    base!,
    area(band(d, { towards: KEY_LIGHT, width: shade * 0.9, spread: 80, samples: 72 }), 'slimeHi'),
    ...rest,
    ...extra,
    ...gloss.map((g) => area(g, 'slimeShine')),
  ];
}

/** The slime surging out ahead, its back edge at the origin: heaving up, at its height, and breaking down. */
const WAVE_RISE = blob([
  [-0.2, -0.26, true],
  [1.6, -1.0],
  [3.4, -1.9],
  [4.7, -2.2],
  [5.6, -1.7],
  [5.5, -0.9],
  [6.0, -0.26, true],
]);
const WAVE = blob([
  [-0.3, -0.26, true],
  [1.4, -0.75],
  [3.3, -1.5],
  [4.9, -2.65],
  [6.3, -3.25],
  [7.55, -2.75],
  [7.85, -1.75],
  [7.25, -1.35],
  [6.75, -1.75],
  [6.45, -1.35],
  [6.75, -0.7],
  [7.5, -0.26, true],
]);
const WAVE_FALL = blob([
  [-0.4, -0.26, true],
  [1.6, -0.6],
  [3.8, -1.05],
  [5.8, -1.55],
  [7.4, -1.65],
  [8.4, -1.05],
  [8.9, -0.26, true],
]);
const slimeRise = (): PathShape[] => [
  ...goo(WAVE_RISE, [needle([1.4, -0.75], [4.4, -1.95], 0.26)], 0.7, bubble(3.1, -0.7, 0.26)),
  ...drop(6.4, -2.2, 0.3, 160),
];
const slimeWave = (): PathShape[] => [
  ...goo(WAVE, [needle([1.5, -0.62], [5.7, -2.75], 0.34), ellipse(6.45, -2.95, 0.42, 0.13, 14)], 0.95, [
    // The hollow under the curling crest.
    area(
      blob([
        [6.1, -0.95],
        [6.35, -1.85],
        [7.2, -1.95],
        [6.75, -1.75],
        [6.45, -1.35],
        [6.75, -0.7],
        [7.2, -0.22],
        [6.3, -0.3],
      ]),
      'slimeLo',
    ),
    ...bubble(3.2, -0.72, 0.3),
    ...bubble(4.5, -0.95, 0.2),
    ...bubble(2.2, -0.45, 0.16),
  ]),
  ...drop(8.75, -2.75, 0.42, 200),
  ...drop(8.55, -0.85, 0.3, 185),
  ...drop(5.1, -3.75, 0.27, 120),
];
const slimeFall = (): PathShape[] => [
  ...goo(WAVE_FALL, [needle([2.4, -0.62], [6.9, -1.35], 0.24)], 0.6, [
    ...bubble(5.0, -0.7, 0.28),
    ...bubble(3.4, -0.5, 0.18),
  ]),
  ...drop(9.5, -1.3, 0.3, 205),
];

/** The puddle it leaves, lying in perspective, and what is left as it soaks in. */
const puddle = (w: number, h: number, extra: PathShape[]): PathShape[] => {
  const d = blob([
    [-w, -0.26, true],
    [-w * 0.72, -h * 0.72],
    [-w * 0.2, -h],
    [w * 0.36, -h * 0.86],
    [w * 0.82, -h * 0.6],
    [w * 1.05, -0.26, true],
  ]);
  return [...goo(d, [ellipse(-w * 0.22, -h * 0.74, w * 0.36, 0.07, -3)], h * 0.55), ...extra];
};
const slimePuddle = (): PathShape[] =>
  puddle(3.0, 0.82, [...bubble(1.35, -0.72, 0.3), ...bubble(0.45, -0.42, 0.16)]);
const slimeDry = (): PathShape[] => puddle(2.4, 0.46, []);

/** Slime squelched over whoever he squeezes, with drips running off it. */
const SPLAT = blob([
  [-1.75, -0.35],
  [-1.2, -1.25],
  [-0.2, -1.65],
  [0.95, -1.45],
  [1.75, -0.45],
  [1.5, 0.45],
  [1.32, 1.05],
  [1.02, 0.55],
  [0.72, 0.62],
  [0.5, 1.75],
  [0.14, 1.72],
  [-0.05, 0.72],
  [-0.5, 0.75],
  [-0.78, 1.25],
  [-1.08, 0.75],
]);
const slimeSplat = (): PathShape[] => [
  ...goo(
    SPLAT,
    [
      blob([
        [-1.15, -0.5],
        [-0.75, -1.1],
        [0.1, -1.32],
        [-0.45, -0.85],
      ]),
      ellipse(0.32, 1.35, 0.07, 0.24),
    ],
    0.8,
    bubble(0.75, -0.55, 0.26),
  ),
  ...drop(2.35, -1.25, 0.26, 150),
  ...drop(-2.2, 0.35, 0.22, 20),
];

/* ---------------------------------------------------------------- smears */

/**
 * One swing's smear, round the origin from `tail` to `lead`: a cool blade that fades in from nothing, a white core
 * along its outer edge and a loose hair of wind on each side of it. Keep `r1 - r0` below the depth of the arc, or the
 * inner edge bulges out into a beak.
 */
function swoosh(r0: number, r1: number, tail: number, lead: number, hairs = true): PathShape[] {
  const [a, b] = [polar(r1, tail), polar(r1, lead)];
  const span = lead - tail;
  const wide = r1 - r0;
  const hair = (r: number, from: number, to: number, w: number) =>
    area(
      blade(r - w, r, tail + span * from, tail + span * to, 0.6),
      fade(a, b, [0, 'smear', 0], [0.35, 'smear', 0.5], [1, 'smear', 0.95]),
    );
  return [
    area(
      blade(r0, r1, tail, lead),
      fade(a, b, [0, 'smearLo', 0], [0.45, 'smearLo', 0.5], [1, 'smearLo', 0.9]),
    ),
    area(
      blade(r1 - wide * 0.62, r1 - wide * 0.07, tail + span * 0.22, tail + span * 0.985, 0.8),
      fade(polar(r1, tail + span * 0.22), b, [0, 'smear', 0], [0.5, 'smear', 0.75], [1, 'smear', 1]),
    ),
    ...(hairs
      ? [hair(r1 + wide * 0.14, 0.18, 0.86, wide * 0.05), hair(r0 - wide * 0.02, 0.3, 0.8, wide * 0.045)]
      : []),
  ];
}

/** The shell striking ahead of the origin, over the top and down to the floor. */
const sideSmear = () => swoosh(3.6, 6.0, -115, 55, false);
/** The shell's edge scooping up from the floor and over. Flipped, it is the strike behind him. */
const scoopSmear = () => swoosh(3.3, 6.0, 56, -105, false);
/** Two blades chasing each other round the spinning shell. */
const spinRing = () => [...swoosh(4.45, 6.2, 168, 335, false), ...swoosh(4.45, 6.2, -12, 155, false)];
/** The stalks whipping over from back to front. */
const whipSmear = () => swoosh(4.1, 6.6, 186, 318);

/**
 * Shell Spin's whirl over a ball about 5 in radius: a steady blade over its top and streaks running round it. Three
 * drawings 20 degrees apart repeat the pattern, so the loop turns evenly. It stays above the ball's middle, clear of
 * the floor.
 */
function revRing(step: number): PathShape[] {
  const streaks = [-60, 0, 60, 120, 180]
    .map((a) => [Math.max(190, 190 + step + a), Math.min(350, 226 + step + a)] as const)
    .filter(([a0, a1]) => a1 - a0 >= 10)
    .map(([a0, a1]) => area(blade(6.28, 6.5, a0, a1, 0.7), 'smear'));
  return [...swoosh(4.55, 6.05, 186, 346, false), ...streaks];
}

/** A straight smear along +x, its point at -`len`, its bright round end at the origin. */
function dart(len: number, w: number): PathShape[] {
  const at = (l: number, h: number) =>
    blob([
      [-l, 0, true],
      [-l * 0.5, -h * 0.5],
      [-l * 0.12, -h * 0.98],
      [0, 0],
      [-l * 0.12, h * 0.98],
      [-l * 0.5, h * 0.5],
    ]);
  return [
    area(at(len, w), fade([-len, 0], [0, 0], [0, 'smearLo', 0], [0.5, 'smearLo', 0.55], [1, 'smearLo', 0.9])),
    area(
      at(len * 0.74, w * 0.55),
      fade([-len * 0.74, 0], [0, 0], [0, 'smear', 0], [0.55, 'smear', 0.8], [1, 'smear', 1]),
    ),
  ];
}
/** Behind a fist. */
const punchSmear = () => dart(8.2, 1.15);

/** Wind: white needles over a cool edge, so they show against a bright sky and a dark one. */
const wind = (needles: readonly [Pt, Pt, number][]): PathShape[] => [
  ...needles.map(([a, b, w]) => area(needle(a, b, w + 0.16), 'smearLo')),
  ...needles.map(([a, b, w]) =>
    area(needle([a[0] * 0.92 + b[0] * 0.08, a[1] * 0.92 + b[1] * 0.08], b, w), 'smear'),
  ),
];
/** Speed lines trailing back from something moving forward, about 3 above and below the origin. */
const speedLines = () =>
  wind([
    [[-5.4, -2.9], [-0.4, -2.6], 0.24],
    [[-7.4, -1.1], [-0.9, -0.95], 0.34],
    [[-6.2, 0.75], [-0.2, 0.6], 0.28],
    [[-4.6, 2.5], [-0.6, 2.2], 0.22],
  ]);
/** The shell shoved forward along the floor: a low broad dart and the wind over it. */
const shoveSmear = (): PathShape[] => [
  ...dart(9.5, 2.3),
  ...wind([
    [[-8.6, -3.3], [-0.6, -3.2], 0.3],
    [[-6.4, 2.75], [-0.4, 2.6], 0.24],
  ]),
];
/** Speed lines above something falling, trailing up from the origin. */
const fallLines = () =>
  wind([
    [[-2.7, -5.2], [-2.6, -0.8], 0.26],
    [[-0.9, -6.3], [-0.85, -1.4], 0.36],
    [[1.0, -4.6], [0.95, -1.2], 0.22],
    [[2.7, -5.8], [2.6, -0.7], 0.3],
  ]);

/* ---------------------------------------------------------------- impacts */

/** A hit landing: a hot uneven star with a white middle and sparks thrown off it. */
const pow = (): PathShape[] => [
  area(star([2.05, 1.35, 1.7, 1.25], 9, 0.86, -96), 'powLine'),
  area(star([1.82, 1.16, 1.48, 1.06], 9, 0.76, -96), 'powLo'),
  area(star([1.42, 0.9, 1.15, 0.84], 9, 0.62, -96), 'pow'),
  area(star([0.92, 0.62, 0.78, 0.58], 9, 0.42, -96), 'powHi'),
  ...[-142, -28, 38, 158].map((deg, i) =>
    area(needle(polar(2.75 - (i % 2) * 0.35, deg), polar(1.95, deg), 0.2), 'pow'),
  ),
];
/** The slam's shock running out over the floor: a flat ring, thicker on the near side, with a second one inside. */
const shockwave = (): PathShape[] => [
  area(ellipse(0, -0.42, 4.35, 1.02) + ellipse(0, -0.62, 3.55, 0.62), 'powLo'),
  area(ellipse(0, -0.44, 4.2, 0.92) + ellipse(0, -0.6, 3.66, 0.68), 'smearSolid'),
  area(ellipse(0, -0.5, 2.75, 0.5) + ellipse(0, -0.56, 2.4, 0.36), 'smearSolid'),
];
/** Dizzy stars circling over his head, the origin in the middle of them. */
const stars = (): PathShape[] =>
  [-1, 1].flatMap((side) => {
    const at = (r: number, inner: number, dx = 0, dy = 0) =>
      blob(
        Array.from({ length: 10 }, (_, i): BlobPt => {
          const [x, y] = polar(i % 2 ? inner : r, -90 + i * 36);
          return [x + side * 1.4 + dx, y + dy];
        }),
      );
    return [
      area(at(0.86, 0.5), 'powLine'),
      area(at(0.68, 0.34), 'powLo'),
      area(at(0.54, 0.28, -0.05, -0.06), 'pow'),
      area(ellipse(side * 1.4 - 0.14, -0.2, 0.13, 0.09, -30), 'powHi'),
    ];
  });

/** Radio waves off the antenna tip at the origin: `count` tapered arcs each side. */
const signal = (count: number): PathShape[] =>
  Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const r = 0.95 + i * 0.8;
    return (
      [
        [-64, 4],
        [-116, -184],
      ] as const
    ).flatMap(([a0, a1]) => [
      line(blob(arc(0, 0, r, r, a0, a1, 6), false), 'steelLine', 0.42 - i * 0.05),
      line(blob(arc(0, 0, r, r, a0, a1, 6), false), 'pow', 0.22 - i * 0.03),
    ]);
  });

export const fxSymbols: Record<string, () => ArtSymbol> = {
  dust: () => puff(0, 0.26),
  dust2: () => puff(1, 0.26),
  dust3: () => puff(2, 0.22),
  dust4: () => puff(3, 0.16),
  slimeRise,
  slimeWave,
  slimeFall,
  slimePuddle,
  slimeDry,
  slimeSplat,
  sideSmear,
  scoopSmear,
  spinRing,
  whipSmear,
  punchSmear,
  shoveSmear,
  revRing1: () => revRing(0),
  revRing2: () => revRing(20),
  revRing3: () => revRing(40),
  speedLines,
  fallLines,
  pow,
  shockwave,
  stars,
  signal1: () => signal(1),
  signal2: () => signal(2),
  signal3: () => signal(3),
};
/** The girder's smear is a swing like the others, round the crane's pivot (props.ts). */
export { billow, swoosh };
