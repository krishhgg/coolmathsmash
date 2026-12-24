import type { PathShape } from '../../../render/rig/types';
import { inked } from '../../../render/rig/shade';
import { blob, fill, flat, oval, pen, shadow, type Pt } from './ink';

/**
 * The kids' effects, in the effect bones' space (about a unit across at scale 1): pool water thrown up from the floor in
 * three drawings, drops, puffs of air, the launcher's pop, sparks, stars and speed lines.
 */

const RAD = Math.PI / 180;
const polar = (r: number, deg: number, x = 0, y = 0, ry = r): Pt => [
  x + Math.cos(deg * RAD) * r,
  y + Math.sin(deg * RAD) * ry,
];
const line = (d: string, color: string, thin: number, thick: number) => fill(inked(d, thin, thick), color);

/** Shapes that touch, drawn as one: every outline first, then every fill, then their shading. */
const merged = (ds: string[], color: string, ink: string, by: readonly [number, number]): PathShape[] => [
  ...ds.map((d) => line(d, ink, ...by)),
  ...ds.map((d) => fill(d, color)),
];

// ---------------------------------------------------------------------------------------------------------
// Water. The origin is the splash's foot on the floor and the water rises up -y.

const FOOT = -0.22;
/** A jet from (x0, 0), `w` wide at its foot, bending through `mid` to a round bead of radius `r` at `tip`. */
function jet(x0: number, w: number, mid: Pt, tip: Pt, r: number): string {
  const at = (t: number): Pt => [
    (1 - t) ** 2 * x0 + 2 * t * (1 - t) * mid[0] + t * t * tip[0],
    2 * t * (1 - t) * mid[1] + t * t * tip[1],
  ];
  const steps = 7;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [a, b] = [at(Math.max(0, t - 0.05)), at(Math.min(1, t + 0.05))];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = t > 0.94 ? r * 0.9 : (w / 2) * (1 - t) ** 1.25 + r * 0.5;
    const [nx, ny] = [((b[1] - a[1]) / len) * half, (-(b[0] - a[0]) / len) * half];
    const p = at(t);
    // The foot stays on the floor, under the foam.
    left.push([p[0] - nx, Math.min(FOOT, p[1] - ny)]);
    right.push([p[0] + nx, Math.min(FOOT, p[1] + ny)]);
  }
  const [a, b] = [at(0.9), at(1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nose: Pt = [b[0] + ((b[0] - a[0]) / len) * r, b[1] + ((b[1] - a[1]) / len) * r];
  return blob([...left, nose, ...right.reverse()]);
}

/** A drop falling or flying along `deg`: round at the front, drawn out behind. */
export function drop(x: number, y: number, r: number, deg = -90): PathShape[] {
  const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  const at = (u: number, v: number): Pt => [x + (u * c - v * s) * r, y + (u * s + v * c) * r];
  const d = blob([
    at(-1.9, 0),
    at(-0.9, -0.42),
    at(0, -0.88),
    at(0.8, -0.6),
    at(1.02, 0),
    at(0.8, 0.6),
    at(0, 0.88),
    at(-0.9, 0.42),
  ]);
  return [
    line(d, 'waterInk', r * 0.26, r * 0.42),
    fill(d, 'water'),
    shadow(d, 'waterLo', r * 0.5),
    fill(oval(x - r * 0.28, y - r * 0.3, r * 0.3, r * 0.22, -40), 'foam'),
  ];
}

/** Foam along the foot of a splash, `w` to each side: a row of white bubbles. */
function foam(w: number, r: number, count: number): PathShape[] {
  const bubbles = Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * 2 - 1;
    const size = r * (0.72 + 0.4 * Math.abs(Math.sin(i * 2.3)));
    return oval(t * w, -size * 0.55, size * 1.15, size * 0.75);
  });
  return [
    ...merged(bubbles, 'foam', 'waterInk', [0.1, 0.16]),
    ...bubbles.map((d) => shadow(d, 'foamLo', r * 0.4, 70)),
  ];
}

/** Light running up a jet. */
const gleam = (points: Pt[], w: number) => pen(points, w, 'waterHi');

/** Rising: the water punched up in one tight column. */
const rise = (): PathShape[] => {
  const jets = [
    jet(-0.8, 1.5, [-1.1, -1.6], [-1.9, -2.7], 0.3),
    jet(0.8, 1.5, [1.1, -1.4], [1.8, -2.3], 0.28),
    jet(0, 2.4, [-0.2, -2.6], [0.1, -4.5], 0.42),
  ];
  return [
    ...merged(jets, 'water', 'waterInk', [0.2, 0.32]),
    ...jets.map((d) => shadow(d, 'waterLo', 0.55, 30, 80)),
    gleam(
      [
        [-0.5, -0.5],
        [-0.42, -2.0],
        [-0.15, -3.7],
      ],
      0.42,
    ),
    gleam(
      [
        [-1.1, -0.4],
        [-1.3, -1.3],
        [-1.7, -2.2],
      ],
      0.24,
    ),
    ...drop(-0.9, -4.9, 0.3, -100),
    ...drop(1.4, -3.9, 0.26, -60),
    ...foam(1.9, 0.5, 5),
  ];
};
/** At its height: a crown of curling jets round a hollow, beads flying off every tip. */
const crown = (): PathShape[] => {
  const back = [
    jet(-0.7, 1.3, [-0.8, -2.2], [-1.0, -3.7], 0.26),
    jet(0.9, 1.3, [0.9, -2.0], [1.3, -3.4], 0.26),
  ];
  const jets = [
    jet(-1.3, 1.5, [-2.2, -1.9], [-3.1, -2.5], 0.36),
    jet(1.3, 1.5, [2.2, -1.7], [3.0, -2.2], 0.34),
    jet(-0.6, 1.7, [-1.5, -2.6], [-2.0, -4.0], 0.34),
    jet(0.6, 1.7, [1.3, -2.4], [2.1, -3.6], 0.36),
    jet(0, 1.9, [-0.1, -2.0], [0.1, -3.1], 0.4),
  ];
  return [
    ...merged(back, 'waterLo', 'waterInk', [0.2, 0.3]),
    ...merged(jets, 'water', 'waterInk', [0.2, 0.32]),
    ...jets.map((d) => shadow(d, 'waterLo', 0.42, 40, 80)),
    gleam(
      [
        [-1.5, -0.5],
        [-2.0, -1.5],
        [-2.8, -2.2],
      ],
      0.26,
    ),
    gleam(
      [
        [-0.7, -0.6],
        [-1.3, -2.2],
        [-1.85, -3.5],
      ],
      0.28,
    ),
    gleam(
      [
        [-0.3, -0.5],
        [-0.32, -1.7],
        [-0.12, -2.8],
      ],
      0.32,
    ),
    gleam(
      [
        [0.6, -0.8],
        [1.05, -2.1],
        [1.75, -3.2],
      ],
      0.24,
    ),
    ...drop(-2.7, -4.6, 0.34, -115),
    ...drop(0.3, -4.7, 0.36, -88),
    ...drop(2.9, -3.9, 0.32, -60),
    ...drop(-3.9, -3.0, 0.26, -140),
    ...drop(3.8, -2.3, 0.24, -35),
    ...foam(2.5, 0.56, 7),
  ];
};
/** Falling back: a low ring of water and drops coming down. */
const settle = (): PathShape[] => {
  const jets = [
    jet(-1.7, 1.3, [-2.6, -0.9], [-3.4, -1.0], 0.28),
    jet(1.7, 1.3, [2.6, -0.9], [3.4, -0.9], 0.28),
    jet(-0.3, 2.0, [-0.6, -1.1], [-0.8, -1.6], 0.34),
    jet(0.8, 1.8, [1.0, -0.8], [1.3, -1.2], 0.3),
  ];
  return [
    ...merged(jets, 'water', 'waterInk', [0.18, 0.28]),
    ...jets.map((d) => shadow(d, 'waterLo', 0.32, 50, 80)),
    ...drop(-2.6, -2.7, 0.3, 80),
    ...drop(-0.6, -3.2, 0.32, 92),
    ...drop(1.5, -2.9, 0.28, 85),
    ...drop(3.5, -2.1, 0.24, 70),
    ...foam(3.2, 0.5, 8),
  ];
};
/** A handful of drops flung off someone, round the origin. */
const drops = (): PathShape[] =>
  (
    [
      [-0.95, -0.35, 0.3, -160],
      [-0.3, -1.05, 0.36, -108],
      [0.6, -0.9, 0.28, -55],
      [1.1, -0.1, 0.24, -10],
      [-0.55, 0.45, 0.2, 140],
    ] as const
  ).flatMap(([x, y, r, deg]) => drop(x, y, r, deg));

// ---------------------------------------------------------------------------------------------------------
// Air: dust and smoke puffs, speed lines.

/** A cloud of round lobes [x, y, r]. */
export function cloud(
  lobes: readonly (readonly [number, number, number])[],
  ink = 0.12,
  name = 'puff',
): PathShape[] {
  const ds = lobes.map(([x, y, r]) => oval(x, y, r));
  return [
    ...merged(ds, name, `${name}Ink`, [ink, ink * 1.5]),
    ...lobes.map(([, , r], i) => shadow(ds[i]!, `${name}Lo`, r * 0.42)),
    ...lobes.map(([x, y, r]) => fill(oval(x - r * 0.1, y - r * 0.12, r * 0.86), name)),
  ];
}
const puff = () =>
  cloud(
    [
      [-0.95, 0.3, 0.58],
      [0.95, 0.34, 0.54],
      [0.45, -0.42, 0.62],
      [-0.45, -0.3, 0.74],
      [0.05, 0.3, 0.8],
    ],
    0.13,
  );

const speed = (): PathShape[] => [
  pen(
    [
      [-2.0, -0.72],
      [0.1, -0.76],
      [1.3, -0.72],
    ],
    0.3,
    'puff',
    [0, 0.35],
  ),
  pen(
    [
      [-1.2, 0],
      [0.6, 0],
      [1.9, 0],
    ],
    0.36,
    'puff',
    [0, 0.35],
  ),
  pen(
    [
      [-2.3, 0.74],
      [-0.3, 0.76],
      [0.9, 0.72],
    ],
    0.26,
    'puff',
    [0, 0.35],
  ),
];

// ---------------------------------------------------------------------------------------------------------
// Flashes.

/** A burst of `count` spikes with soft hollows between them. */
export function burst(
  x: number,
  y: number,
  r: number,
  inner: number,
  count: number,
  deg = -90,
  ry = r,
  jitter = 0,
): string {
  const out: Pt[] = [];
  for (let i = 0; i < count; i++) {
    const a = deg + (i * 360) / count;
    const k = 1 - jitter * Math.abs(Math.sin(i * 2.4 + 1));
    const half = 180 / count;
    out.push(
      polar(r * k, a, x, y, ry * k),
      polar(r * inner * 1.08, a + half * 0.55, x, y, ry * inner * 1.08),
    );
    out.push(
      polar(r * inner, a + half, x, y, ry * inner),
      polar(r * inner * 1.08, a + half * 1.45, x, y, ry * inner * 1.08),
    );
  }
  return flat(out);
}

/** The launcher's pop, in muzzle space: air bursting out along +x round a flash. */
const pop = (): PathShape[] => [
  ...cloud(
    [
      [0.25, -1.15, 0.5],
      [0.25, 1.15, 0.5],
      [1.0, -1.5, 0.4],
      [1.0, 1.5, 0.4],
    ],
    0.12,
  ),
  line(
    blob([
      [0, -0.6],
      [0.5, -0.95],
      [1.1, -0.9],
      [2.1, -1.35],
      [1.75, -0.55],
      [3.1, 0],
      [1.75, 0.55],
      [2.1, 1.35],
      [1.1, 0.9],
      [0.5, 0.95],
      [0, 0.6],
    ]),
    'flameInk',
    0.12,
    0.16,
  ),
  fill(
    blob([
      [0, -0.6],
      [0.5, -0.95],
      [1.1, -0.9],
      [2.1, -1.35],
      [1.75, -0.55],
      [3.1, 0],
      [1.75, 0.55],
      [2.1, 1.35],
      [1.1, 0.9],
      [0.5, 0.95],
      [0, 0.6],
    ]),
    'flame',
  ),
  fill(
    blob([
      [0, -0.45],
      [0.55, -0.68],
      [1.5, -0.5],
      [2.5, 0],
      [1.5, 0.5],
      [0.55, 0.68],
      [0, 0.45],
    ]),
    'flameHi',
  ),
  fill(oval(0.7, 0, 0.7, 0.36), 'white'),
];

const spark = (): PathShape[] => [
  line(burst(0, 0, 1.25, 0.42, 8, -90, 1.25, 0.25), 'starInk', 0.1, 0.14),
  fill(burst(0, 0, 1.25, 0.42, 8, -90, 1.25, 0.25), 'star'),
  fill(burst(0, 0, 0.82, 0.45, 8, -90, 0.82, 0.25), 'white'),
];
const STAR = blob(
  Array.from({ length: 10 }, (_, i) => polar(i % 2 ? 0.52 : 1.02, -90 + i * 36)).flatMap((p, i) =>
    i % 2 ? [p] : [p, p],
  ),
);
const star = (): PathShape[] => [
  line(STAR, 'starInk', 0.13, 0.2),
  fill(STAR, 'star'),
  shadow(STAR, 'starLo', 0.24),
  fill(oval(-0.24, -0.26, 0.2, 0.13, -40), 'starHi'),
];
const sweat = (): PathShape[] => drop(0, 0, 0.42, 90);

/** The charge at the muzzle twinkling: a small glint, a wide burst, then rays round a dot. */
const glint = (r: number, count: number, deg: number): PathShape[] => [
  line(burst(0, 0, r, 0.26, count, deg), 'starInk', 0.08, 0.1),
  fill(burst(0, 0, r, 0.26, count, deg), 'star'),
  fill(burst(0, 0, r * 0.68, 0.32, count, deg), 'white'),
];
const rays = (): PathShape[] => [
  ...[0, 60, 120, 180, 240, 300].map((a) => pen([polar(0.7, a), polar(1.1, a), polar(1.55, a)], 0.3, 'star')),
  line(oval(0, 0, 0.44), 'starInk', 0.08, 0.1),
  fill(oval(0, 0, 0.44), 'white'),
];

// ---------------------------------------------------------------------------------------------------------
// Fire.

/** A flame hanging down +y from a nozzle at the origin. */
export function flame(len: number, wide: number, lick: number): PathShape[] {
  const tongue = (w: number, l: number, sway: number): string =>
    blob([
      [-0.62 * w, -0.1],
      [0, -0.42 * w],
      [0.62 * w, -0.1],
      [0.72 * w, l * 0.24],
      [0.36 * w + sway * 0.5, l * 0.62],
      [sway, l],
      [-0.4 * w + sway * 0.5, l * 0.6],
      [-0.74 * w, l * 0.26],
    ]);
  return [
    line(tongue(wide, len, lick), 'flameLo', 0.12, 0.16),
    fill(tongue(wide, len, lick), 'flame'),
    fill(tongue(wide * 0.66, len * 0.7, lick * 0.6), 'flameHi'),
    fill(tongue(wide * 0.36, len * 0.42, lick * 0.3), 'white'),
  ];
}
/** A rocket's burst, about 3 across its radius: smoke rolling round a flash. */
const boom = (): PathShape[] => [
  ...cloud(
    [
      [-2.2, -1.7, 1.05],
      [2.3, -1.4, 0.98],
      [-2.3, 1.7, 0.95],
      [2.1, 1.9, 1.05],
      [0.1, -2.7, 0.9],
      [-0.1, 2.7, 0.85],
    ],
    0.17,
  ),
  line(burst(0, 0, 3.3, 0.6, 11, -80, 3.3, 0.18), 'flameInk', 0.14, 0.2),
  fill(burst(0, 0, 3.3, 0.6, 11, -80, 3.3, 0.18), 'flame'),
  fill(burst(0, 0, 2.3, 0.62, 11, -64, 2.3, 0.15), 'flameHi'),
  fill(burst(0, 0, 1.3, 0.66, 9, -80), 'white'),
];

/** Every effect by name, drawn the first time it shows (rig.ts). */
export const effects: Record<string, () => PathShape[]> = {
  fxSplashA: rise,
  fxSplash: crown,
  fxSplashC: settle,
  fxDrops: drops,
  fxPuff: puff,
  fxSpeed: speed,
  fxPop: pop,
  fxSpark: spark,
  fxStar: star,
  fxSweat: sweat,
  fxPowerA: () => glint(1.0, 4, -90),
  fxPowerB: () => glint(1.4, 8, -67.5),
  fxPowerC: rays,
  fxFlameA: () => flame(2.5, 1.05, 0.18),
  fxFlameB: () => flame(1.95, 1.2, -0.2),
  fxBoom: boom,
};
