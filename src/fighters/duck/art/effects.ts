import type { ColorRef, Paint, PathShape } from '../../../render/rig/types';
import { plumeOf } from './costumes';
import {
  ellipse,
  fill,
  ink,
  line,
  path,
  place,
  poly,
  rad,
  solid,
  stroke,
  strip,
  type Node,
  type Pt,
} from './draw';

/** What the Duck throws about: water, loose feathers, dust, and the smears of his swings. Radius about 1 unless said. */

const { cos, sin, PI } = Math;

/** A drop flying along `deg`, its tail behind it. */
export const drop = (x: number, y: number, r: number, deg: number, weight = 0.13): PathShape[] => {
  const nodes = place(
    [
      [-2.0, 0, 1],
      [-0.3, -0.82],
      [0.72, 0],
      [-0.3, 0.82],
    ],
    deg,
    x,
    y,
    r,
  );
  return [
    fill(ink(nodes, weight, weight * 1.2), 'waterLine'),
    fill(path(nodes), 'water'),
    fill(ellipse(x - r * 0.1 - r * 0.16 * cos(rad(deg)), y - r * 0.26, r * 0.26), 'waterHi'),
  ];
};

/** A cloud of dust, lit from above, sitting on its lowest puff. */
const PUFFS: [number, number, number][] = [
  [-0.85, 0.26, 0.5],
  [0.88, 0.24, 0.52],
  [0.1, -0.32, 0.6],
  [0, 0.16, 0.7],
];
export const puff: PathShape[] = [
  ...PUFFS.map(([x, y, r]) => fill(ellipse(x, y, r + 0.12), 'puffLine')),
  ...PUFFS.map(([x, y, r]) => fill(ellipse(x, y, r), 'puffShade')),
  ...PUFFS.map(([x, y, r]) => fill(ellipse(x - r * 0.12, y - r * 0.16, r * 0.8), 'puff')),
];

/** A splash thrown up off the floor (its base at y 0.9): the crown of water, then the drops it breaks into. */
const SPLASH: Node[] = [
  [-1.15, 0.9],
  [-1.35, 0.2],
  [-1.72, -0.62, 1],
  [-0.92, -0.1],
  [-0.62, -1.25, 1],
  [-0.12, -0.3],
  [0.42, -1.5, 1],
  [0.58, -0.22],
  [1.45, -0.85, 1],
  [1.28, 0.2],
  [1.15, 0.9],
];
export const splash = (): PathShape[] => [
  ...solid(
    SPLASH,
    { line: 'waterLine', base: 'water', shade: 'waterLo', light: 'waterHi' },
    { ink: [0.13, 0.18], shade: 0.3, light: 0.14 },
  ),
  ...drop(-1.75, -1.2, 0.2, -120),
  ...drop(1.7, -1.4, 0.18, -50),
  ...drop(0.1, -2.0, 0.17, -88),
];
export const splashEnd = (): PathShape[] =>
  (
    [
      [-1.9, -0.5, 0.26, -150],
      [-1.0, -1.5, 0.3, -115],
      [0.1, -1.9, 0.24, -88],
      [1.1, -1.4, 0.3, -62],
      [1.95, -0.4, 0.24, -30],
      [-0.4, -0.6, 0.18, -100],
      [0.6, -0.5, 0.2, -70],
    ] as const
  ).flatMap(([x, y, r, deg]) => drop(x, y, r, deg));

/** The hit: a jagged star with a hot core, and drops knocked off it. */
export const star = (): PathShape[] => {
  const spikes = (r: number, inner: number, turn: number): string =>
    poly(
      Array.from({ length: 18 }, (_, i): Pt => {
        const a = (i * PI) / 9 + turn;
        const len = i % 2 ? inner : r * (i % 4 ? 0.78 : 1);
        return [len * cos(a), len * sin(a)];
      }),
    );
  return [
    ...drop(-0.72, -1.05, 0.13, -125, 0.07),
    ...drop(0.98, -0.85, 0.15, -42, 0.07),
    ...drop(0.85, 0.95, 0.12, 48, 0.07),
    fill(spikes(1.12, 0.52, -0.3), 'line'),
    fill(spikes(0.98, 0.45, -0.3), 'starLo'),
    fill(spikes(0.78, 0.36, -0.3), 'star'),
    fill(spikes(0.5, 0.24, -0.3), 'starCore'),
  ];
};

/** A swing's smear: a crescent of radius 1 from its thin tail (top) to its full head (bottom), with a white heart. */
const crescent = (r: number, w: number, a0: number, a1: number): Node[] => {
  const outer: Node[] = [];
  const inner: Node[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const a = rad(a0 + (a1 - a0) * t);
    const thick = w * Math.sin(PI * Math.min(1, 0.12 + t * 0.72));
    outer.push([r * cos(a), r * sin(a), i === 0 || i === 5 ? 1 : 0]);
    if (i > 0 && i < 5) inner.unshift([(r - thick) * cos(a), (r - thick) * sin(a)]);
  }
  return [...outer, ...inner];
};
/** Water that thins to nothing at the crescent's tail. */
const fading = (color: ColorRef, alpha: number): Paint => ({
  type: 'linear',
  x0: 0.1,
  y0: -1,
  x1: 0.35,
  y1: 0.75,
  stops: [
    { offset: 0, color, alpha: 0 },
    { offset: 0.35, color, alpha: alpha * 0.55 },
    { offset: 0.8, color, alpha },
    { offset: 1, color, alpha },
  ],
});
export const swoosh = (): PathShape[] => [
  fill(path(crescent(1.03, 0.46, -84, 82)), fading('waterLine', 0.9)),
  fill(path(crescent(1, 0.4, -86, 80)), fading('water', 1)),
  fill(path(crescent(0.97, 0.2, -62, 76)), fading('waterHi', 1)),
  fill(path(crescent(1.15, 0.05, -52, 36)), fading('waterHi', 0.9)),
];

/** Water streaming back along -x, gone at `x0` and solid from halfway to the front. */
const streaming = (x0: number, color: ColorRef, alpha = 1): Paint => ({
  type: 'linear',
  x0,
  y0: 0,
  x1: 1.5,
  y1: 0,
  stops: [
    { offset: 0, color, alpha: 0 },
    { offset: 0.3, color, alpha: alpha * 0.75 },
    { offset: 0.6, color, alpha },
    { offset: 1, color, alpha },
  ],
});
/** The bright edge of water a lunge pushes in front of him. */
const BOW: Node[] = [
  [0.7, -2.42, 1],
  [2.0, -1.35],
  [2.42, 0.1],
  [2.0, 1.45],
  [0.7, 2.42, 1],
  [1.5, 1.2],
  [1.72, 0.1],
  [1.5, -1.05],
];
/** The wake of a lunge: a comet of water with its round front at the origin, pointing along +x. */
const LUNGE_WAKE: Node[] = [
  [2.25, 0],
  [1.5, -1.7],
  [0, -2.3],
  [-2.6, -1.7],
  [-6.2, -1.5, 1],
  [-3.9, -0.6],
  [-3.4, -0.1, 1],
  [-7.2, 0.7, 1],
  [-3.2, 1.55],
  [0, 2.3],
  [1.5, 1.7],
];
export const lunge = (): PathShape[] => [
  fill(ink(LUNGE_WAKE, 0.14, 0.2), streaming(-7.2, 'waterLine')),
  fill(path(LUNGE_WAKE), streaming(-7.4, 'water')),
  fill(
    line([-5.2, -1.3], [-2.4, -1.45], [0.9, -1.75], 0.5, 0.05) +
      line([-5.6, 0.62], [-2.8, 0.95], [0.6, 1.5], 0.44, 0.05),
    'waterHi',
  ),
  fill(path(BOW), 'waterHi'),
];
/** Big Headbutt's wake, his strongest hit: three tongues of water with feathers torn loose in them. */
const WAKE: Node[] = [
  [2.25, 0],
  [1.5, -1.75],
  [0.1, -2.42],
  [-2.8, -2.1],
  [-6.4, -2.35, 1],
  [-4.4, -1.35],
  [-3.7, -0.85, 1],
  [-8.2, -0.15, 1],
  [-4.4, 0.55],
  [-3.5, 0.95, 1],
  [-6.0, 1.95, 1],
  [-2.6, 2.05],
  [0.1, 2.42],
  [1.5, 1.75],
];
export const wake = (): PathShape[] => [
  fill(ink(WAKE, 0.16, 0.22), streaming(-8.2, 'waterLine')),
  fill(path(WAKE), streaming(-8.6, 'water')),
  fill(
    path([
      [-6.6, 0.02, 1],
      [-3.6, -0.5],
      [0, -0.9],
      [0, 0.9],
      [-3.6, 0.36],
    ]),
    streaming(-7, 'waterLo'),
  ),
  fill(
    line([-5.6, -2.12], [-2.6, -1.85], [0.9, -1.85], 0.56, 0.05) +
      line([-6.4, -0.18], [-4, -0.3], [-1.4, -0.75], 0.34, 0.05) +
      line([-5.2, 1.74], [-2.4, 1.66], [0.7, 1.7], 0.46, 0.05),
    'waterHi',
  ),
  fill(path(BOW), 'waterHi'),
  ...drop(-7.3, -1.45, 0.24, 176, 0.1),
  ...drop(-7.0, 1.15, 0.28, 184, 0.1),
  ...plumeOf(196, -4.6, -2.7, 0.78),
  ...plumeOf(158, -3.9, 2.35, 0.92),
];

/** Speed lines trailing a charge, back along -x from the origin. */
export const speed = (): PathShape[] => [
  fill(
    line([0.2, -1.25], [-1.8, -1.35], [-4.4, -1.25], 0.34, 0.05) +
      line([0.6, 0.1], [-2, 0.05], [-5.6, 0.1], 0.42, 0.05) +
      line([-0.2, 1.3], [-1.8, 1.4], [-3.8, 1.3], 0.3, 0.05),
    'swoosh',
  ),
  ...drop(-3.4, -0.55, 0.22, 0),
  ...drop(-4.4, 0.85, 0.18, 0),
];

export const feather = (): PathShape[] => plumeOf(0, -0.8, 0, 1);

/** Feathers and drops flung round a ring of radius 5.5, the reach of his Feather Spin, each turned along the spin. */
export const feathers = (): PathShape[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * 2 * PI) / 10 + 0.3;
    const [x, y, deg] = [5.5 * cos(a), 5.5 * sin(a), (a * 180) / PI + 96];
    return i % 5 > 2 ? drop(x, y, 0.32, deg) : plumeOf(deg, x, y, i % 2 ? 0.95 : 1.25);
  }).flat();

/** The spin's streaks round him, radius 1: two crescents chasing each other. */
export const spin = (): PathShape[] => {
  const turned = (deg: number) => place(crescent(1, 0.24, -70, 62), deg, 0, 0);
  const core = (deg: number) => place(crescent(0.96, 0.13, -44, 56), deg, 0, 0);
  return [
    fill(ink(turned(20), 0.03, 0.045) + ink(turned(200), 0.03, 0.045), 'waterLine'),
    fill(path(turned(20)) + path(turned(200)), 'water'),
    fill(path(core(20)) + path(core(200)), 'waterHi'),
  ];
};

/** The charge glow, radius 1: a soft disc from a pale core, with nothing left at its edge. */
const glow = (core: number, mid: number): PathShape[] => [
  fill(ellipse(0, 0, 1), {
    type: 'radial',
    cx: 0,
    cy: 0,
    r: 1,
    stops: [
      { offset: 0, color: 'glowCore', alpha: core },
      { offset: 0.45, color: 'glow', alpha: mid },
      { offset: 0.8, color: 'glow', alpha: mid * 0.3 },
      { offset: 1, color: 'glow', alpha: 0 },
    ],
  }),
];
export const glows: Record<string, PathShape[]> = {
  fxGlow1: glow(0.5, 0.25),
  fxGlow2: glow(0.7, 0.4),
  fxGlow3: glow(0.9, 0.55),
};

/** Stars and a tiny duck going round a dazed head (radius 1, the ring drawn flat). */
export const daze = (turn: number): PathShape[] =>
  [0, 1, 2].flatMap((i) => {
    const a = rad(turn + i * 120);
    const [x, y] = [2.4 * cos(a), 0.62 * sin(a)];
    const r = 0.62 + 0.16 * sin(a);
    const pts = (k: number) =>
      poly(
        Array.from({ length: 10 }, (_, j): Pt => {
          const b = (j * PI) / 5 - PI / 2 + 0.2;
          const l = (j % 2 ? 0.46 : 1) * r * k;
          return [x + l * cos(b), y + l * sin(b)];
        }),
      );
    return [fill(pts(1.32), 'line'), fill(pts(0.95), 'star'), fill(pts(0.45), 'starCore')];
  });

/** A bead of sweat or a tear thrown off him. */
export const sweat = (): PathShape[] => [
  ...drop(-0.5, -0.4, 0.3, -140),
  ...drop(0.35, -0.75, 0.24, -80),
  ...drop(0.9, 0, 0.2, -30),
];

/** A musical war cry: three arcs of sound off his beak, along +x. */
export const quack = (): PathShape[] => [
  stroke(
    path(
      [
        [0.0, -0.75],
        [0.42, 0],
        [0.0, 0.75],
      ],
      false,
    ),
    'line',
    0.46,
  ),
  stroke(
    path(
      [
        [0.8, -1.25],
        [1.42, 0],
        [0.8, 1.25],
      ],
      false,
    ),
    'line',
    0.46,
  ),
  stroke(
    path(
      [
        [0.0, -0.75],
        [0.42, 0],
        [0.0, 0.75],
      ],
      false,
    ),
    'starCore',
    0.2,
  ),
  stroke(
    path(
      [
        [0.8, -1.25],
        [1.42, 0],
        [0.8, 1.25],
      ],
      false,
    ),
    'starCore',
    0.2,
  ),
];

/** Seeds, his neutral special: a striped sunflower seed 1.3 in radius, tumbling, with a streak behind it. */
export const seed = (turn: number): PathShape[] => {
  const husk: Node[] = place(
    [
      [1.32, 0, 1],
      [0.35, -0.74],
      [-0.75, -0.66],
      [-1.12, 0],
      [-0.75, 0.66],
      [0.35, 0.74],
    ],
    turn,
    0,
    0,
  );
  const stripe = (y: number): string => {
    const [a, c, b] = place(
      [
        [-0.85, y * 0.8],
        [0, y * 1.35],
        [0.95, y * 0.3],
      ],
      turn,
      0,
      0,
    );
    return line([a![0], a![1]], [c![0], c![1]], [b![0], b![1]], 0.2, 0.2);
  };
  return [
    fill(line([-0.4, 0], [-2, 0.05], [-3.6, 0], 0.9, 0.05), 'swoosh'),
    fill(ink(husk, 0.18, 0.28), 'seedLine'),
    fill(path(husk), 'seed'),
    fill(strip(husk, { towards: 52, width: 0.42, spread: 95 }), 'seedLo'),
    fill(stripe(-0.32) + stripe(0.32), 'seedLine'),
    fill(ellipse(-0.35, -0.38, 0.22, 0.11, -20), 'eye'),
  ];
};
