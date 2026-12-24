import type { Paint, PathShape } from '../../../render/rig/types';
import {
  C,
  arcPts,
  circle,
  curve,
  ellipse,
  fill,
  glow,
  grad,
  poly,
  rad,
  rod,
  strip,
  taper,
  type Node,
  type Pt,
} from './draw';

/** Everything Wheely throws off: smoke, dust, gravel, rubber, fire, sound, and the gadgets he carries. */

/** The curve tolerance of a drawing one unit across that is shown several times that size. */
const FINE = 0.003;

const smoothArc = (cx: number, cy: number, r: number, from: number, to: number, step = 14) =>
  arcPts(cx, cy, r, r, from, to, step);

// ---------------------------------------------------------------- clouds

type Ball = [x: number, y: number, r: number];
const CLOUDS: Ball[][] = [
  [
    [0, 0, 0.5],
    [0.45, -0.16, 0.36],
    [-0.36, 0.08, 0.34],
  ],
  [
    [0, 0, 0.82],
    [0.76, -0.28, 0.58],
    [-0.68, -0.16, 0.58],
    [0.16, -0.7, 0.54],
    [-0.1, 0.42, 0.5],
  ],
  [
    [0.05, 0.05, 1.12],
    [1.08, -0.32, 0.78],
    [-0.98, -0.22, 0.78],
    [0.3, -1.02, 0.74],
    [-0.42, -0.86, 0.6],
    [0.8, 0.55, 0.6],
    [-0.85, 0.55, 0.55],
  ],
  [
    [0, -0.2, 0.86],
    [1.3, -0.62, 0.58],
    [-1.22, -0.5, 0.58],
    [0.42, -1.42, 0.5],
    [-0.62, -1.2, 0.36],
    [1.05, 0.58, 0.44],
    [-1.15, 0.66, 0.4],
  ],
  [
    [1.6, -0.9, 0.32],
    [-1.6, -0.8, 0.3],
    [0.5, -1.8, 0.26],
    [-0.5, -0.4, 0.34],
    [1.5, 0.7, 0.22],
    [-1.4, 0.8, 0.2],
  ],
];

/** A cloud at `stage` 0 to 4: it swells, then breaks up. Lit from the upper left like everything else. */
export function puff(stage: number, tone: 'smoke' | 'dust'): PathShape[] {
  const balls = CLOUDS[Math.max(0, Math.min(4, stage))]!;
  const each = (f: (b: Ball) => string) => balls.map(f);
  return [
    ...each(([x, y, r]) => ellipse(x, y, r + 0.13, r + 0.13)).map((d) => fill(d, `${tone}Line`)),
    ...each(([x, y, r]) => circle(x, y, r)).map((d) => fill(d, `${tone}Lo`)),
    ...each(([x, y, r]) => ellipse(x - r * 0.12, y - r * 0.16, r * 0.84, r * 0.8)).map((d) => fill(d, tone)),
    ...each(([x, y, r]) => ellipse(x - r * 0.3, y - r * 0.36, r * 0.44, r * 0.36, -24)).map((d) =>
      fill(d, `${tone}Hi`),
    ),
  ];
}

/** Stones and grit thrown forward low from the tyre's contact patch, which is the origin. */
export const gravel: PathShape[] = (() => {
  const stones: [number, number, number, number][] = [
    [0.9, -0.36, 0.36, 10],
    [1.7, -0.92, 0.28, 50],
    [2.5, -0.5, 0.42, 24],
    [3.2, -1.25, 0.27, 70],
    [3.8, -0.45, 0.35, 5],
    [4.5, -0.95, 0.25, 40],
    [2.1, -1.6, 0.2, 15],
    [5.0, -0.36, 0.2, 60],
  ];
  const rock = (x: number, y: number, r: number, turn: number, k = 1): Pt[] =>
    [1, 0.82, 1, 0.78, 0.95, 0.85].map((q, i): Pt => {
      const a = rad(i * 60 + turn);
      return [x + r * q * k * Math.cos(a), y + r * q * k * 0.86 * Math.sin(a)];
    });
  return [
    fill(
      curve([
        C(-0.1, 0),
        [0.3, -0.75],
        [1.0, -1.0],
        C(1.35, -1.25),
        [2.1, -2.0],
        [3.0, -1.85],
        C(3.35, -1.45),
        [4.2, -1.55],
        C(4.7, -1.0),
        [5.3, -0.8],
        C(5.7, 0),
      ]),
      grad([0, 0], [5.7, 0], [0, 'dustLo', 1], [0.55, 'dustLo', 0.85], [1, 'dustLo', 0]),
    ),
    fill(
      curve([
        C(0.1, 0),
        [0.4, -0.55],
        [1.0, -0.75],
        C(1.4, -0.95),
        [2.15, -1.65],
        [2.85, -1.45],
        C(3.3, -1.05),
        [4.1, -1.15],
        C(4.6, -0.6),
        C(5.0, 0),
      ]),
      grad([0, 0], [5.0, 0], [0, 'dust', 1], [0.6, 'dust', 0.9], [1, 'dust', 0]),
    ),
    ...stones.flatMap(([x, y, r, t]) => [
      fill(poly(rock(x, y, r + 0.1, t)), 'stoneLine'),
      fill(poly(rock(x, y, r, t)), 'stone'),
      fill(poly([rock(x, y, r, t)[0]!, rock(x, y, r, t)[1]!, rock(x, y, r, t)[2]!, [x, y]]), 'stoneLo'),
      fill(poly([rock(x, y, r, t)[3]!, rock(x, y, r, t)[4]!, [x, y]]), 'stoneHi'),
    ]),
  ];
})();

/** Two lines of rubber laid back from the origin, with a wisp of smoke. */
export const skid: PathShape[] = [-0.09, 0.09].map((y) =>
  fill(
    taper(
      [
        [0.2, y],
        [-1.6, y * 1.1],
        [-3.4, y],
        [-5, y],
      ],
      0.13,
      0.2,
      0.2,
    ),
    grad([0, 0], [-5, 0], [0, 'skid', 0.85], [1, 'skid', 0]),
  ),
);

/** Sparks scraping off metal, thrown back and up from the origin. */
export const sparks: PathShape[] = (
  [
    [-0.3, -0.2, -2.6, -1.5],
    [-0.2, -0.3, -1.6, -2.4],
    [-0.4, -0.05, -3.4, -0.5],
    [0.1, -0.3, -0.4, -1.9],
    [-0.9, -0.5, -2.0, -1.0],
  ] as const
).flatMap(([x0, y0, x1, y1]) => [
  fill(curve([C(x0 + 0.1, y0 - 0.12), C(x1, y1), C(x0 - 0.1, y0 + 0.12)]), 'fire'),
  fill(
    curve([C(x0 + 0.04, y0 - 0.05), C(x0 + (x1 - x0) * 0.7, y0 + (y1 - y0) * 0.7), C(x0 - 0.04, y0 + 0.05)]),
    'fireCore',
  ),
]);

// ---------------------------------------------------------------- fire

/** Fire blasting back (towards -x) from the pipe at the origin, `long` units, in three licks that `seed` moves about. */
function fire(seed: number, long: number, fat: number, cores: [string, string]): PathShape[] {
  const j = (i: number, k = 1) => Math.sin(seed * 2.1 + i * 1.9) * k;
  const licks = (k: number, w: number): Node[] => {
    const L = long * k;
    return [
      C(0.1, -0.34 * w),
      [-0.16 * L, -0.92 * w + j(1, 0.1)],
      [-0.4 * L, -1.18 * w + j(2, 0.12)],
      [-0.6 * L, -0.9 * w],
      C(-0.86 * L + j(3, 0.05 * L), -0.98 * w + j(3, 0.2)),
      [-0.64 * L, -0.42 * w],
      [-0.74 * L, -0.22 * w],
      C(-L + j(4, 0.05 * L), 0.02 + j(4, 0.18)),
      [-0.72 * L, 0.3 * w],
      [-0.6 * L, 0.5 * w],
      C(-0.8 * L + j(5, 0.06 * L), 0.94 * w + j(5, 0.16)),
      [-0.46 * L, 1.0 * w],
      [-0.18 * L, 0.84 * w + j(6, 0.1)],
      C(0.1, 0.34 * w),
    ];
  };
  const grownOut = licks(1, 1.0).map(([x, y, c]): Node => {
    const q = [x - (x < -0.5 ? 0.18 : 0), y * 1.1 + Math.sign(y) * 0.1] as const;
    return c ? [...q, 1] : q;
  });
  const wide = (nodes: Node[]) => nodes.map(([x, y, c]): Node => (c ? [x, y * fat, 1] : [x, y * fat]));
  return [
    fill(curve(wide(grownOut)), 'fireLine'),
    fill(curve(wide(licks(1, 1))), 'fireLo'),
    fill(curve(wide(licks(0.84, 0.82))), 'fire'),
    fill(curve(wide(licks(0.62, 0.58))), 'fireHi'),
    fill(
      curve([
        C(0.1, -0.26 * fat),
        [-0.2 * long, -0.36 * fat],
        C(-0.46 * long + j(7, 0.2), 0),
        [-0.2 * long, 0.36 * fat],
        C(0.1, 0.26 * fat),
      ]),
      cores[0],
    ),
    fill(
      curve([
        C(0.1, -0.15 * fat),
        [-0.12 * long, -0.18 * fat],
        C(-0.28 * long, 0),
        [-0.12 * long, 0.18 * fat],
        C(0.1, 0.15 * fat),
      ]),
      cores[1],
    ),
  ];
}
/** A backfire out of the exhaust. */
export const flame = (seed: number) => fire(seed, 3.4, 1.0, ['fireCore', 'white']);
/** The turbo jet of Full Throttle, with a blue-hot heart. */
export const turbo = (seed: number) => fire(seed, 6.8, 1.0, ['turbo', 'white']);

// ---------------------------------------------------------------- motion

/**
 * A smear of radius 1 swept clockwise through `span` degrees to end at -20, `wide` at its widest: a crescent that starts
 * as a hair, swells behind the leading edge and closes to a point at its head, brightest along the outside.
 */
export function swoosh(span: number, wide: number): PathShape[] {
  const angle = (s: number) => span - 20 - span * s;
  const swell = (s: number) => (s < 0.74 ? s / 0.74 : Math.cos(((s - 0.74) / 0.26) * (Math.PI / 2)) ** 0.85);
  /** The crescent from `from` to `to` of the way round, `w` at its widest, its outer edge at `r`. */
  const crescent = (r: number, w: number, from: number, to = 1): string => {
    const [outer, inner]: [Pt[], Pt[]] = [[], []];
    for (let i = 0; i <= 14; i++) {
      const s = i / 14;
      const a = rad(angle(from + (to - from) * s));
      const q = r - Math.max(0.002, w * swell(s));
      outer.push([r * Math.cos(a), -r * Math.sin(a)]);
      inner.push([q * Math.cos(a), -q * Math.sin(a)]);
    }
    return strip(outer, inner, FINE);
  };
  const at = (s: number): Pt => [Math.cos(rad(angle(s))), -Math.sin(rad(angle(s)))];
  const along = (color: string, alpha: number): Paint =>
    grad(at(0), at(1), [0, color, 0], [0.5, color, alpha * 0.7], [1, color, alpha]);
  return [
    fill(crescent(1, wide, 0), along('smear', 0.85)),
    fill(crescent(0.995, wide * 0.62, 0.2, 0.99), along('smearHi', 0.95)),
    fill(crescent(0.99, wide * 0.3, 0.42, 0.985), along('white', 1)),
    fill(crescent(1.06, 0.022, 0.18, 0.7), along('white', 0.8)),
    fill(crescent(1 - wide * 1.25, 0.024, 0.34, 0.8), along('smear', 0.9)),
  ];
}

/** Lines streaming back off his tail, which is the origin. */
export const speedLines: PathShape[] = (
  [
    [-0.6, -8.7, 3.4, 0.16, 'speed'],
    [-0.2, -7.0, 6.2, 0.34, 'smear'],
    [-0.6, -6.4, 4.4, 0.15, 'speed'],
    [-1.0, -4.9, 7.2, 0.2, 'speed'],
    [-0.4, -3.6, 5.4, 0.36, 'smear'],
    [-1.4, -2.7, 4.0, 0.14, 'speed'],
    [-0.8, -1.2, 5.6, 0.18, 'speed'],
  ] as const
).map(([x, y, long, wide, color]) =>
  fill(
    curve([
      C(x, y - wide / 2),
      [x - long * 0.4, y - wide * 0.4],
      C(x - long, y),
      [x - long * 0.4, y + wide * 0.4],
      C(x, y + wide / 2),
    ]),
    grad([x, 0], [x - long, 0], [0, color, 0.95], [1, color, 0]),
  ),
);

// ---------------------------------------------------------------- sound

const wave = (r: number, thick: number, half: number): string => {
  const outer = smoothArc(0, 0, r + thick / 2, -half, half, 9);
  const inner = outer.map(([x, y], i): Pt => {
    const t = 0.12 + 0.88 * Math.max(0, Math.sin((Math.PI * i) / (outer.length - 1))) ** 0.7;
    const k = 1 - (thick * t) / (r + thick / 2);
    return [x * k, y * k];
  });
  return strip(outer, inner, FINE);
};
/** The horn's sound: crescents opening forward from the origin. */
export const waves = (count: number, thick = 0.4): PathShape[] =>
  Array.from({ length: count }, (_, i) => [0.95 + i * 0.85, thick * (1 - i * 0.08)] as const).flatMap(
    ([r, w], i) => [
      fill(wave(r, w + 0.24, 52 - i * 2), 'soundLine'),
      fill(wave(r, w, 50 - i * 2), 'sound'),
      fill(wave(r + w * 0.2, w * 0.34, 34), 'white'),
    ],
  );

/** Where the horn hits: a ring of sound of radius 1 with `rings` crescents ringing on its leading side. */
export const beep = (rings: number): PathShape[] => [
  fill(
    circle(0, 0, 1),
    glow(0, 0, 1, [0, 'sound', 0], [0.55, 'sound', 0.25], [0.86, 'sound', 0.6], [1, 'sound', 0]),
  ),
  ...Array.from({ length: rings }, (_, i) => 0.36 + (i * 0.56) / Math.max(1, rings - 1)).flatMap((r) => [
    fill(wave(r, 0.15, 62), 'soundLine'),
    fill(wave(r, 0.1, 58), 'sound'),
    fill(wave(r + 0.02, 0.035, 40), 'white'),
  ]),
];

// ---------------------------------------------------------------- bursts

/** A ragged star about the origin: `spikes` lengths, the waist between them, turned `turn`. */
const star = (spikes: readonly number[], r: number, waist: number, turn: number): string =>
  poly(
    spikes.flatMap((len, i): Pt[] => {
      const step = 360 / spikes.length;
      const [a, b] = [rad(i * step + turn), rad((i + 0.5) * step + turn)];
      return [
        [r * len * Math.cos(a), r * len * Math.sin(a)],
        [r * waist * Math.cos(b), r * waist * Math.sin(b)],
      ];
    }),
  );

const RAYS = [1, 0.74, 0.94, 0.7, 1.06, 0.8, 0.9, 0.72, 1.02, 0.78, 0.96, 0.7, 1.04, 0.84];
/** The flash behind him as the revs top out, about 7.5 units across. */
export const flash: PathShape[] = [
  fill(star(RAYS, 8.0, 0.54, -90), 'fireLine'),
  fill(star(RAYS, 7.6, 0.52, -90), 'fire'),
  fill(star(RAYS, 6.1, 0.56, -84), 'fireHi'),
  fill(star(RAYS, 4.6, 0.6, -77), 'fireCore'),
  fill(ellipse(0, 0, 2.6, 2.3), 'white'),
];

const SPIKES = [1, 0.6, 0.9, 0.7, 1.08, 0.58, 0.86, 0.74, 1.02, 0.62, 0.94, 0.66];
/** Metal on something hard: a burst of radius 1 and three chips of paint. */
export const crash: PathShape[] = [
  fill(star(SPIKES, 1.09, 0.52, -84), 'fireLine'),
  fill(star(SPIKES, 1, 0.5, -84), 'fire'),
  fill(star(SPIKES, 0.78, 0.54, -80), 'fireHi'),
  fill(star(SPIKES, 0.5, 0.58, -71), 'white'),
  ...(
    [
      [1.2, -0.55, -30],
      [1.02, 0.72, 25],
      [-0.2, -1.2, 70],
    ] as const
  ).flatMap(([x, y, t]) => [
    fill(ellipse(x, y, 0.17, 0.11, t), 'line'),
    fill(ellipse(x, y, 0.12, 0.065, t), 'paintHi'),
  ]),
];

/** A shock along the floor, in perspective, radius 1. */
export const ring: PathShape[] = [
  {
    d: ellipse(0, 0, 1, 0.2) + ellipse(0, 0, 0.82, 0.13),
    fill: grad([-1, 0], [1, 0], [0, 'dustHi', 0.2], [0.5, 'dustHi', 0.95], [1, 'dustHi', 0.2]),
  },
];

/** Stars going round over his roof. */
export const stars: PathShape[] = (
  [
    [-1.8, 0.2, 0.62],
    [0.7, -0.35, 0.5],
    [2.2, 0.3, 0.42],
  ] as const
).flatMap(([x, y, r]) => {
  const pts = (k: number): Pt[] =>
    Array.from({ length: 10 }, (_, i): Pt => {
      const q = (i % 2 ? 0.5 : 1) * r * k;
      return [x + q * Math.cos(rad(i * 36 - 90)), y + q * Math.sin(rad(i * 36 - 90))];
    });
  return [
    fill(poly(pts(1.34)), 'soundLine'),
    fill(poly(pts(1)), 'fireHi'),
    fill(poly([pts(1)[0]!, pts(1)[9]!, pts(1)[8]!, pts(1)[7]!, [x, y]]), 'fireCore'),
  ];
});

// ---------------------------------------------------------------- gadgets

/** The spring under the bonnet, one unit tall, standing on the origin: a coil with its far side in shadow. */
export const spring: PathShape[] = (() => {
  const turns = 6;
  const [front, back]: [PathShape[], PathShape[]] = [[], []];
  for (let i = 0; i < turns; i++) {
    const [y0, y1, y2] = [-i / turns, -(i + 0.5) / turns, -(i + 1) / turns];
    back.push(
      rod(
        [
          [0.5, y1],
          [0, (y1 + y2) / 2 - 0.02],
          [-0.5, y2],
        ],
        'chromeLine',
        0.1,
        FINE,
      ),
      rod(
        [
          [0.5, y1],
          [0, (y1 + y2) / 2 - 0.02],
          [-0.5, y2],
        ],
        'chromeLo',
        0.05,
        FINE,
      ),
    );
    front.push(
      rod(
        [
          [-0.5, y0],
          [0, (y0 + y1) / 2 + 0.02],
          [0.5, y1],
        ],
        'chromeLine',
        0.13,
        FINE,
      ),
      rod(
        [
          [-0.5, y0],
          [0, (y0 + y1) / 2 + 0.02],
          [0.5, y1],
        ],
        'chrome',
        0.075,
        FINE,
      ),
      rod(
        [
          [-0.36, y0 - 0.02],
          [0, (y0 + y1) / 2],
        ],
        'chromeHi',
        0.03,
        FINE,
      ),
    );
  }
  return [...back, ...front];
})();

/** The little wooden ramp from his puzzle levels, its foot on the floor at the origin. */
export const ramp: PathShape[] = (() => {
  const plank = (k0: number, k1: number, color: Paint): PathShape => {
    const at = (k: number, dy: number): Pt => [k * 7.4, -k * 3.15 + dy];
    return fill(poly([at(k0, -0.18), at(k1, -0.18), at(k1, 0.42), at(k0, 0.42)]), color);
  };
  return [
    fill(
      poly([
        [5.0, -2.3],
        [7.5, -3.3],
        [7.5, 0.0],
        [5.0, 0.0],
      ]),
      'woodLine',
    ),
    fill(
      poly([
        [5.25, -2.2],
        [5.8, -2.4],
        [5.8, -0.18],
        [5.25, -0.18],
      ]),
      'wood',
    ),
    fill(
      poly([
        [6.75, -2.75],
        [7.3, -3.0],
        [7.3, -0.18],
        [6.75, -0.18],
      ]),
      'woodLo',
    ),
    rod(
      [
        [5.6, -0.45],
        [6.95, -2.35],
      ],
      'woodLo',
      0.4,
    ),
    fill(
      curve([C(-0.45, 0.06), C(-0.2, -0.32), C(7.5, -3.62), C(7.85, -3.35), C(7.72, -2.6), C(0.5, 0.18)]),
      'woodLine',
    ),
    fill(curve([C(-0.1, 0.0), C(7.45, -3.36), C(7.5, -2.74), C(0.45, 0.02)]), 'wood'),
    ...[0.2, 0.4, 0.6, 0.8].map((k) => plank(k - 0.006, k + 0.006, 'woodLine')),
    fill(curve([C(0.1, -0.1), C(7.4, -3.34), C(7.42, -3.16), C(0.3, -0.06)]), 'woodHi'),
    ...[0.3, 0.5, 0.7].map((k) =>
      fill(
        poly([
          [k * 7.4 - 0.42, -k * 3.15 + 0.2],
          [k * 7.4 - 0.05, -k * 3.15 - 0.02],
          [k * 7.4 + 0.42, -k * 3.15 - 0.16],
          [k * 7.4 + 0.2, -k * 3.15 + 0.12],
        ]),
        'bumperHi',
      ),
    ),
  ];
})();

/** The bow wave's size as drawn: from the ground under the bumper out to its front, and its height over the bumper. */
export const BOOM = { length: 20, height: 14 };

/**
 * The air he shoves ahead at full throttle: a dome from the ground under the bumper (the origin) out to BOOM.length
 * ahead, with three fronts in it. All of it fades in from the bumper, and the outermost front is its leading edge.
 */
export const boom: PathShape[] = (() => {
  const { length: L, height: H } = BOOM;
  const quarter = (rx: number, ry: number) => arcPts(0, 0, rx, ry, 0, 90, 6);
  const front = (k: number, thick: number): string => {
    const out = quarter(k * L, (0.55 + 0.45 * k) * H);
    return strip(
      out,
      out.map(([x, y], i): Pt => {
        const t = thick * (0.3 + 0.7 * Math.sin((Math.PI * i) / (out.length - 1)));
        const q = 1 - t / Math.hypot(x, y);
        return [x * q, y * q];
      }),
    );
  };
  const ahead = (color: string, to: number, from: number, alpha: number): Paint =>
    grad([0, 0], [to, 0], [0, color, from], [1, color, alpha]);
  const dome = quarter(L, H);
  const streak = (y: number, x0: number, len: number, wide: number, color: string) =>
    fill(
      curve([C(x0, y), [x0 + len * 0.7, y - wide / 2], C(x0 + len, y), [x0 + len * 0.7, y + wide / 2]]),
      grad([x0, 0], [x0 + len, 0], [0, color, 0], [1, color, 0.95]),
    );
  return [
    fill(
      curve([C(0, 0), C(...dome[0]!), ...dome.slice(1, -1), C(...dome.at(-1)!)]),
      ahead('turbo', L, 0, 0.3),
    ),
    streak(-1.6, 2, 12, 0.5, 'smear'),
    streak(-4.2, 1.5, 9, 0.34, 'white'),
    streak(-7.0, 1, 9.5, 0.5, 'smear'),
    streak(-9.6, 0.6, 6, 0.34, 'white'),
    fill(front(0.42, 0.7), ahead('white', 0.42 * L, 0, 0.8)),
    fill(front(0.7, 0.9), ahead('white', 0.7 * L, 0, 0.88)),
    fill(front(1, 1.7), ahead('turboLo', L, 0, 0.9)),
    fill(front(0.985, 0.9), ahead('white', L, 0, 1)),
  ];
})();
