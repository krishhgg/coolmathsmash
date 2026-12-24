import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { band } from '../../../render/rig/shade';
import {
  blob,
  crease,
  ellipse,
  fill,
  glow,
  model,
  place,
  poly,
  ramp,
  sheer,
  sides,
  taper,
  type P,
} from './shapes';

/**
 * Bob's effects, on the free fx bones: the stroke a swing leaves behind, the twirl, sparks, stars,
 * the shadow he hides in and everything Lights Out draws. Colors are palette keys.
 */

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (deg: number, r: number): P => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];

/** Symbols worked out only when something draws them. */
export type Sketches = Record<string, () => ArtSymbol>;

/** `draw` for each of `count` drawings, looped at `fps` on the match clock under `name`. */
const cycle = (name: string, count: number, fps: number, draw: (k: number) => PathShape[]): Sketches => ({
  ...Object.fromEntries(Array.from({ length: count }, (_, k) => [`${name}${k}`, () => draw(k)])),
  [name]: () => ({ loop: Array.from({ length: count }, (_, k) => `${name}${k}`), fps }),
});

// Swings ------------------------------------------------------------------------------------------------------

/**
 * One brush stroke along the unit circle from `from` degrees to `to`: a point at its tail, `width` thick just behind its
 * head, which curves over to a point on the outside.
 */
function swoosh(from: number, to: number, width: number, r = 1): string {
  const steps = Math.max(6, Math.ceil(Math.abs(to - from) / 13));
  const at = (t: number, off: number) => polar(from + (to - from) * t, r - off);
  const outer = Array.from({ length: steps + 1 }, (_, i) => at(i / steps, 0));
  const inner = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    // Fattens along the stroke, then closes again over the last sixth of it.
    const full =
      t < 0.84
        ? Math.sin((Math.PI / 2) * (t / 0.84)) ** 2.2
        : Math.max(0, Math.cos((Math.PI / 2) * ((t - 0.84) / 0.16))) ** 0.7;
    return at(t, width * full);
  });
  return sides(outer, inner.reverse());
}

/** A stroke that starts see-through at its tail (`from` degrees) and is solid by its head. */
const stroke = (color: string, from: number, to: number, width: number, r: number): PathShape =>
  fill(
    swoosh(from, to, width, r),
    ramp(polar(from, r), polar(to, r), [
      [0, color, 0],
      [0.3, color, 0.55],
      [0.65, color, 0.95],
      [1, color, 1],
    ]),
  );

/**
 * The stroke behind a swing: it trails `sweep` degrees behind the leading edge (angle 0) and thins out to nothing at its
 * tail. A body in the costume's own light, a white heart, and a few hairs where the brush lifts off.
 */
const smear = (sweep: number): PathShape[] => [
  stroke('smearEdge', -sweep, 4, 0.3, 1.03),
  stroke('smear', -sweep * 0.82, 1, 0.17, 0.99),
  stroke('smearEdge', -sweep * 0.62, -10, 0.032, 0.68),
  stroke('smearEdge', -sweep * 0.44, -14, 0.024, 0.58),
];

/** The stroke breaking up once the swing is over: `k` 0 then 1. It thins from its tail and splits along its length. */
const fading = (sweep: number, k: number): PathShape[] =>
  k === 0
    ? [
        stroke('smearEdge', -sweep * 0.7, 6, 0.1, 1.03),
        stroke('smear', -sweep * 0.56, 2, 0.05, 1.0),
        stroke('smearEdge', -sweep * 0.46, -6, 0.045, 0.86),
      ]
    : [stroke('smearEdge', -sweep * 0.44, 8, 0.05, 1.03), stroke('smear', -sweep * 0.3, -2, 0.026, 0.95)];

/** The streak a straight poke leaves along the stick (it runs back along -x from its point at the origin): `k` 0 to 2. */
const poke = (k: number): PathShape[] => {
  const lane = (y: number, from: number, to: number, width: number, color: string) =>
    fill(
      sides(
        [
          [from, y],
          [(from + to * 2) / 3, y - width / 2],
          [to, y],
        ],
        [[(from + to * 2) / 3, y + width / 2]],
      ),
      ramp(
        [from, y],
        [to, y],
        [
          [0, color, 0],
          [0.5, color, 0.8],
          [1, color, 1],
        ],
      ),
    );
  const [thin, back] = [[1, 0.6, 0.3][k]!, [0, 0.7, 1.4][k]!];
  return [
    lane(-0.78, -4.6 + back, 0.1, 0.42 * thin, 'smearEdge'),
    lane(0.78, -4.0 + back, -0.3, 0.42 * thin, 'smearEdge'),
    lane(-0.78, -3.4 + back, -0.2, 0.2 * thin, 'smear'),
    lane(0.78, -2.9 + back, -0.6, 0.2 * thin, 'smear'),
  ];
};

/**
 * The stick turning too fast to see: two broad strokes and a thin one chasing round an empty middle, each with a white
 * heart, one of three drawings. It turns clockwise, or back the other way.
 */
const twirl =
  (way: 1 | -1) =>
  (k: number): PathShape[] =>
    [0, 180].flatMap((a) => {
      const at = (behind: number) => way * (k * 60 - behind) + a;
      return [
        stroke('smearEdge', at(128), at(0), 0.3, 1.02),
        stroke('smear', at(102), at(4), 0.15, 0.98),
        stroke('smearEdge', at(77), at(16), 0.05, 0.6),
      ];
    });

export const smears: Sketches = {
  smear90: () => smear(90),
  smear90Out0: () => fading(90, 0),
  smear90Out1: () => fading(90, 1),
  smear150: () => smear(140),
  smear150Out0: () => fading(140, 0),
  smear150Out1: () => fading(140, 1),
  poke: () => poke(0),
  pokeOut0: () => poke(1),
  pokeOut1: () => poke(2),
  ...cycle('twirl', 3, 30, twirl(1)),
  ...cycle('twirlBack', 3, 30, twirl(-1)),
};

// Sparks, stars and dust --------------------------------------------------------------------------------------

/** A star of `count` long points alternating with short ones, `turn` degrees round. */
const burst = (count: number, long: readonly number[], short: number, turn = 0): string =>
  poly(
    Array.from({ length: count * 2 }, (_, i) =>
      polar(turn + (i * 180) / count, i % 2 ? short : long[(i / 2) % long.length]!),
    ),
  );

/** A hit: a gold flash with a white heart. */
const spark = (): PathShape[] => [
  fill(burst(8, [1.62, 0.98, 1.3, 1.08], 0.6, 8), 'sparkLo'),
  fill(burst(8, [1.3, 0.76, 1.04, 0.84], 0.46, 8), 'spark'),
  fill(burst(8, [0.84, 0.46, 0.66, 0.52], 0.3, 8), 'eye'),
];

/** A little five-pointed star with a lit side, `r` across from its middle. */
const star = (x: number, y: number, r: number, turn: number): PathShape[] => {
  const pts = Array.from({ length: 10 }, (_, i): P => {
    const [px, py] = polar(turn - 90 + i * 36, i % 2 ? r * 0.5 : r);
    return [x + px, y + py];
  });
  return [
    ...model(blob(pts, 0.45), { base: 'gold', ink: [0.12, 0.2], samples: 40 }),
    fill(poly([[x, y], pts[2]!, pts[3]!, pts[4]!, pts[5]!, pts[6]!]), 'goldLo'),
    fill(ellipse(x - r * 0.26, y - r * 0.24, r * 0.18, r * 0.14, -30), 'goldHi'),
  ];
};

/** Three stars going round a dazed head (centred on the ring), the ones behind it smaller: one of six drawings. */
const starRing = (k: number): PathShape[] =>
  [0, 120, 240]
    .map((a) => rad(a + k * 20))
    .sort((a, b) => Math.sin(a) - Math.sin(b))
    .flatMap((a) => star(2.7 * Math.cos(a), 0.72 * Math.sin(a), 0.62 + 0.16 * Math.sin(a), 14 * Math.cos(a)));

export const sparks: Sketches = {
  spark,
  ...cycle('stars', 6, 12, starRing),
};

// Shadow Step -------------------------------------------------------------------------------------------------

/** One of three values by drawing. */
type Pick = (a: number, b: number, c: number) => number;
const picker =
  (k: number): Pick =>
  (a, b, c) =>
    [a, b, c][k]!;

/** A lick of shadow rising `h` from (x, 0), its tip leaning `lean`. */
const wisp = (x: number, h: number, lean: number, w = 0.6): PathShape[] => {
  const d = blob([
    [x - w, 0.12],
    [x - w * 0.62, -h * 0.42],
    [x + lean * 0.4 - w * 0.2, -h * 0.78],
    [x + lean, -h],
    [x + lean * 0.5 + w * 0.36, -h * 0.66],
    [x + w * 0.66, -h * 0.36],
    [x + w, 0.12],
  ]);
  return [
    fill(d, 'shadow'),
    fill(band(d, { towards: 200, width: w * 0.4, spread: 80, samples: 28 }), 'shadowHi'),
  ];
};

/** The pool on the floor under him (rig space, centred between his feet), with smoke licking up from it. */
const shadowPool = (k: number): PathShape[] => {
  const j = picker(k);
  const edge = (rx: number, ry: number, y: number): P[] =>
    Array.from({ length: 16 }, (_, i) => {
      const r = 1 + 0.05 * Math.sin(i * 2.3 + k * 2.1);
      return [rx * r * Math.cos((i / 16) * Math.PI * 2), y + ry * r * Math.sin((i / 16) * Math.PI * 2)];
    });
  return [
    fill(blob(edge(6.7, 1.2, 0.12)), 'shadowHi'),
    fill(blob(edge(6.3, 1.04, 0.14)), 'shadow'),
    fill(
      taper(
        [
          [-4.4, 0.32],
          [-1.6, 0.74],
          [1.8, 0.76],
          [4.2, 0.4],
        ],
        0.18,
      ),
      'shadowHi',
    ),
    ...wisp(-4.8, j(1.8, 2.5, 1.4), j(-0.5, 0.3, -0.7)),
    ...wisp(-2.2, j(2.8, 2.0, 3.2), j(0.4, -0.4, 0.2)),
    ...wisp(2.4, j(2.2, 3.1, 1.9), j(-0.4, 0.5, 0.4)),
    ...wisp(4.9, j(1.4, 1.8, 2.4), j(0.6, -0.2, 0.7)),
  ];
};

/**
 * The shadow over him while he hides: smoke from the floor to just over his cap (rig space, feet at the origin), darkest
 * at the floor and see-through enough near its top that his shape shows inside it.
 */
const shadowVeil = (k: number): PathShape[] => {
  const j = picker(k);
  const outline: P[] = [
    [-5.4, 0.5],
    [-5.5 + j(0, 0.25, -0.2), -2.2],
    [-6.3, -4.4 + j(0, -0.3, 0.2)],
    [-5.5 + j(0.2, 0, -0.2), -6.6],
    [-7.3, -9.0 + j(0, 0.3, -0.3)],
    [-7.0, -11.6],
    [-5.6 + j(0, 0.3, -0.2), -13.2],
    [-3.0, -14.1 + j(0, 0.3, -0.3)],
    [-1.4, -13.4],
    [0.6 + j(0, -0.3, 0.2), -14.0],
    [2.4, -12.9 + j(0, -0.3, 0.2)],
    [4.8, -11.6],
    [5.9 + j(0, -0.3, 0.2), -9.2],
    [5.1, -7.0],
    [6.1 + j(0.1, -0.2, 0), -4.6],
    [5.3, -2.4],
    [5.4, 0.5],
    [2.4, 1.0],
    [-2.6, 1.0],
  ];
  const d = blob(outline, 0.95);
  const curl = (points: readonly P[], width = 0.3) => fill(taper(points, width, 0.35), 'shadowHi');
  return [
    fill(
      d,
      ramp(
        [0, -14],
        [0, 1],
        [
          [0, 'shadow', 0.72],
          [0.5, 'shadow', 0.86],
          [1, 'shadow', 0.97],
        ],
      ),
    ),
    fill(band(d, { towards: -140, width: 0.55, spread: 120, samples: 48 }), sheer('shadowHi', 0.9)),
    fill(band(d, { towards: 32, width: 0.26, spread: 70, samples: 48 }), sheer('smearEdge', 0.5)),
    curl([
      [-3.7, -2.2 + j(0, 0.4, -0.4)],
      [-2.2, -3.3],
      [-2.1, -4.9],
      [-3.4, -5.6 + j(0, -0.3, 0.4)],
      [-4.1, -4.9],
    ]),
    curl([
      [3.7, -5.8 + j(0, -0.4, 0.3)],
      [2.4, -6.7],
      [2.2, -8.2],
      [3.4, -9.1 + j(0, 0.3, -0.4)],
      [4.3, -8.5],
    ]),
    curl(
      [
        [-2.1 + j(0, 0.4, -0.3), -11.2],
        [-0.8, -12.2],
        [0.8, -12.0],
        [1.6 + j(0, -0.3, 0.4), -11.1],
      ],
      0.24,
    ),
  ];
};

/** A billow of smoke about (x, y), `r` across: rounds piled into one lump, lit as a lump from the upper left. */
const puff = (x: number, y: number, r: number, turn: number): PathShape[] => {
  const rounds = [0, 1, 2, 3, 4].map((i): [number, number, number] => {
    const [px, py] = polar(turn + i * 72, r * 0.5);
    return [x + px, y + py, r * [0.64, 0.52, 0.6, 0.5, 0.56][i]!];
  });
  const lump = (grow: number, shift: number, color: string) =>
    rounds.map(([cx, cy, k]) => fill(ellipse(cx - shift, cy - shift, k + grow, k + grow), color));
  // The two rounds nearest the light catch it on their edge.
  const lit = [...rounds].sort((a, b) => a[0] + a[1] - (b[0] + b[1])).slice(0, 2);
  return [
    ...lump(0.2, 0, 'shadowLo'),
    ...lump(0, 0, 'shadow'),
    ...lump(-r * 0.12, r * 0.13, 'shadowMid'),
    ...lit.map(([cx, cy, k]) =>
      fill(
        band(ellipse(cx, cy, k, k), {
          towards: -128,
          width: k * 0.36,
          spread: 75,
          inset: k * 0.12,
          samples: 16,
        }),
        'shadowHi',
      ),
    ),
  ];
};

/** The shadow bursting as he springs out of it: a ring of smoke round his middle, with specks thrown clear. */
export const shadowBurst = (): PathShape[] => [
  ...Array.from({ length: 9 }, (_, i) => {
    const [x, y] = polar(i * 40 + (i % 2 ? 8 : -5), i % 3 === 1 ? 5.0 : 4.4);
    return puff(x, -6 + y * 1.05, [1.8, 1.4, 1.6][i % 3]!, i * 23);
  }).flat(),
  ...[
    [-7.0, -9.5, 0.46],
    [6.8, -2.8, 0.4],
    [6.4, -10.8, 0.34],
    [-6.5, -1.9, 0.38],
    [0.4, -12.8, 0.42],
  ].flatMap(([x, y, r]) =>
    model(ellipse(x!, y!, r!, r!), {
      base: 'shadow',
      hi: 'shadowHi',
      line: 'shadowLo',
      ink: [0.08, 0.12],
      light: 0.16,
      samples: 20,
    }),
  ),
];

export const shadows: Sketches = {
  ...cycle('shadowPool', 3, 10, shadowPool),
  ...cycle('shadowVeil', 3, 10, shadowVeil),
  shadowBurst,
};

// Lights Out --------------------------------------------------------------------------------------------------

/** The dark: his shadow color at 88%, so the stage and the fighters under it still show as dim shapes. */
const DARK = 0.88;

/**
 * Half the sheet's size round his feet: wider than any stage's camera bounds (at most 360 by 237 units), so it covers
 * the view from wherever he stands.
 */
const SHEET = { x: 420, y: 330 };
const sheet = poly([
  [-SHEET.x, -SHEET.y],
  [SHEET.x, -SHEET.y],
  [SHEET.x, SHEET.y],
  [-SHEET.x, SHEET.y],
]);

/** The spotlight's opening: round him from his soles to over his cap, a little behind his middle. */
const SPOT = { x: -0.8, y: -7.4, rx: 7.2, ry: 10.2 };
const spotRing = (k: number) => ellipse(SPOT.x, SPOT.y, SPOT.rx * k, SPOT.ry * k);

/** A fist or a shoe thrown out of the cloud at (x, y), turned `a` degrees, dim in the dark. */
function limbOut(x: number, y: number, a: number, kicks: boolean): PathShape[] {
  const at = (points: readonly P[]) => place(points, a, x, y);
  const part = (points: readonly P[], base: string) =>
    model(blob(at(points)), {
      base,
      lo: 'shadow',
      line: 'shadowLo',
      ink: [0.16, 0.24],
      shade: 0.4,
      turn: 0,
      samples: 32,
    });
  if (kicks)
    return [
      ...part(
        [
          [-2.6, -0.85],
          [-0.6, -0.95],
          [-0.5, 0.8],
          [-2.6, 0.85],
        ],
        'shadowHi',
      ),
      ...part(
        [
          [-1.1, -0.8],
          [0.5, -1.05],
          [1.75, -0.6],
          [2.1, 0.3],
          [0.9, 0.85],
          [-1.1, 0.8],
        ],
        'shadowRim',
      ),
    ];
  return [
    ...part(
      [
        [-2.6, -0.6],
        [-0.6, -0.65],
        [-0.6, 0.65],
        [-2.6, 0.6],
      ],
      'shadowHi',
    ),
    ...part(
      [
        [-0.9, -0.8],
        [0.3, -1.15],
        [1.15, -0.7],
        [1.3, 0.3],
        [0.6, 1.1],
        [-0.7, 0.9],
      ],
      'shadowRim',
    ),
    ...[-0.42, 0.04, 0.5].map((dy) =>
      fill(
        taper(
          at([
            [0.3, dy],
            [0.8, dy - 0.04],
            [1.24, dy + 0.02],
          ]),
          0.16,
        ),
        'shadowLo',
      ),
    ),
  ];
}

/** A small impact star at (x, y). */
const pop = (x: number, y: number, r: number, turn: number): PathShape[] =>
  (
    [
      [1.25, 'sparkLo'],
      [0.95, 'spark'],
      [0.5, 'eye'],
    ] as const
  ).map(([s, color]) =>
    fill(
      poly(
        place(
          Array.from({ length: 12 }, (_, i): P => polar(i * 30, r * s * (i % 2 ? 0.44 : 1))),
          turn,
          x,
          y,
        ),
      ),
      color,
    ),
  );

/**
 * The fight cloud, a cartoon dust-up in the dark's colors (centred on the origin, about 22 by 18 units): puffs lit from
 * the upper left, swirls churning in the middle, a fist and a shoe thrown out of it, and impact stars. Drawing `k` turns
 * the puffs and moves every limb and star, so the loop boils.
 */
const fightCloud = (k: number): PathShape[] => {
  const j = picker(k);
  const ring = Array.from({ length: 10 }, (_, i): [number, number, number] => {
    const t = (i / 10) * Math.PI * 2 + k * 0.21;
    return [7.3 * Math.cos(t), 5.5 * Math.sin(t), [3.6, 3.0, 3.3][(i + k) % 3]!];
  });
  const heart: [number, number, number][] = [
    [-2.2, -0.8, 5.2],
    [2.6, 0.9, 4.9],
  ];
  const swirl = (cx: number, cy: number, r: number, t0: number): PathShape =>
    crease(
      Array.from({ length: 7 }, (_, i): P => {
        const t = t0 + i * 0.6;
        const rr = r * (1 - i * 0.11);
        return [cx + rr * Math.cos(t), cy + rr * Math.sin(t) * 0.8];
      }),
      0.42,
      'shadowLo',
      0.35,
    );
  const whoosh = (r: number, t0: number, t1: number): PathShape =>
    crease(
      Array.from({ length: 5 }, (_, i): P => {
        const t = t0 + ((t1 - t0) * i) / 4;
        return [r * 1.08 * Math.cos(t), r * 0.86 * Math.sin(t)];
      }),
      0.36,
      'smearEdge',
    );
  return [
    // One plain fill behind it all closes the middle.
    fill(ellipse(0, 0, 8.6, 6.8), 'shadowMid'),
    ...limbOut(j(-11.2, 10.6, -6.8), j(-5.6, 5.0, 8.2), j(200, -20, 120), true),
    ...limbOut(j(11.0, -11.4, 9.4), j(-3.8, 1.8, -6.8), j(-30, 190, -60), false),
    ...ring.map(([x, y, r]) => fill(ellipse(x, y, r + 0.34, r + 0.34), 'smearEdge')),
    ...ring.map(([x, y, r]) => fill(ellipse(x, y, r, r), 'shadowMid')),
    ...ring.flatMap(([x, y, r]) => {
      const d = ellipse(x, y, r, r);
      return [
        fill(
          band(d, { towards: -128, width: r * 0.34, spread: 88, inset: r * 0.1, samples: 28 }),
          'shadowHi',
        ),
        ...(y > 0
          ? [fill(band(d, { towards: 60, width: r * 0.42, spread: 95, samples: 28 }), 'shadow')]
          : []),
      ];
    }),
    ...heart.map(([x, y, r]) => fill(ellipse(x, y, r * 0.94, r * 0.9), 'shadowMid')),
    // Curls off to the sides, clear of the middle, where his glowing eyes go.
    swirl(j(-6.4, -5.8, -6.8), j(2.6, 1.8, 3.2), 2.2, j(0.4, 1.6, 2.9)),
    swirl(j(6.2, 6.8, 5.6), j(-2.8, -1.6, -3.4), 2.0, j(3.4, 4.6, 0.9)),
    swirl(j(2.8, 1.6, 3.6), j(5.2, 5.8, 4.8), 1.5, j(5.2, 0.2, 2.6)),
    whoosh(12.4, j(-2.6, -1.9, -2.2), j(-1.8, -1.1, -1.4)),
    whoosh(12.0, j(0.4, 1.1, 0.8), j(1.2, 1.9, 1.6)),
    whoosh(12.8, j(2.5, 2.9, 3.4), j(3.3, 3.7, 4.2)),
    ...pop(j(7.4, -7.6, -1.4), j(-7.2, -6.4, -9.0), 1.6, j(0, 15, 30)),
    ...pop(j(-8.8, 2.6, 8.2), j(4.0, 7.8, 4.8), 1.2, j(10, 25, 5)),
  ];
};

export const lightsOut: Sketches = {
  /** The dark, centred on his feet. */
  dark: () => [fill(sheet, sheer('shadow', DARK))],
  /**
   * The iris that closes on him as the lights go out: the dark with a round hole of radius 10, inside a square 4000
   * across, so scaled down to a pinhole (a hole of 3 units at 0.3) it still covers the screen.
   */
  darkIris: () => [
    fill(
      poly([
        [-4000, -4000],
        [4000, -4000],
        [4000, 4000],
        [-4000, 4000],
      ]) + ellipse(0, 0, 10, 10),
      sheer('shadow', DARK),
    ),
  ],
  /** The dark with the spotlight's opening round him, its edge softened in two rings. */
  darkSpot: () => [
    fill(sheet + spotRing(1.3), sheer('shadow', DARK)),
    fill(spotRing(1.3) + spotRing(1.14), sheer('shadow', DARK * 0.62)),
    fill(spotRing(1.14) + spotRing(1), sheer('shadow', DARK * 0.3)),
  ],
  /** The spotlight's beam, falling from far overhead onto a pool of light at his feet. */
  spotBeam: () => [
    ...[1, 0.62].map((k) =>
      fill(
        poly([
          [SPOT.x - 2.4 * k, -160],
          [SPOT.x + 2.4 * k, -160],
          [SPOT.x + SPOT.rx * k, 0.6],
          [SPOT.x - SPOT.rx * k, 0.6],
        ]),
        ramp(
          [0, -160],
          [0, 0.6],
          [
            [0, 'glow', 0],
            [0.8, 'glow', 0.08],
            [1, 'glow', 0.15],
          ],
        ),
      ),
    ),
    fill(
      ellipse(SPOT.x, 0.35, SPOT.rx, 1.3),
      glow(SPOT.x, 0.35, SPOT.rx, [
        [0, 'glow', 0.55],
        [0.6, 'glow', 0.3],
        [1, 'glow', 0],
      ]),
    ),
  ],
  ...cycle('fightCloud', 3, 10, fightCloud),
};
