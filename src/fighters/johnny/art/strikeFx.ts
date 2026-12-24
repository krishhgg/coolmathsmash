import type { PathShape, SymbolLoop } from '../../../render/rig/types';
import { fill, glow, linear, radial } from './light';
import { ellipse, poly, smooth, star, type P } from './shapes';

/**
 * The light his hits and shots give off, drawn in the effect bones' space. Every one is built the same way: a soft glow
 * that fades to nothing, crisp shapes in two or three hot colours, and a white core.
 */

/** A star whose points alternate long and short (`long`, `short`), its notches at `notch`. */
function burst(long: number, short: number, notch: number, count: number, deg: number): string {
  const pts: P[] = [];
  for (let i = 0; i < count * 2; i++) {
    const a = ((deg + (i * 180) / count) * Math.PI) / 180;
    const r = i % 2 ? notch : i % 4 ? short : long;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return poly(pts);
}

/** Impact burst: a ten-point star of radius 1 at scale 1, red-hot at the tips and white in the middle. */
const impact: PathShape[] = [
  {
    d: ellipse(0, 0, 1.25),
    fill: radial(0, 0, 1.25, [
      [0, 'hitHi', 0.8],
      [0.6, 'hitMid', 0.35],
      [1, 'hitMid', 0],
    ]),
  },
  fill(burst(1.12, 0.84, 0.5, 10, -90), 'hitLine'),
  fill(burst(1.0, 0.72, 0.44, 10, -90), 'hitMid'),
  fill(burst(0.8, 0.6, 0.38, 10, -90), 'hitHi'),
  fill(burst(0.56, 0.42, 0.28, 10, -90), 'hit'),
];

/**
 * A motion smear: its blunt front edge on the origin, tapering to points at x = 1 and fading out, half-width 1. Scale x
 * by the trail's length and y by its half-width.
 */
const smear: PathShape[] = [
  {
    d: smooth([
      [-0.04, -0.98, 0.3],
      [0.3, -0.9],
      [0.92, -0.52, 0],
      [0.62, -0.42],
      [1, 0.02, 0],
      [0.66, 0.4],
      [0.86, 0.62, 0],
      [0.3, 0.9],
      [-0.04, 0.98, 0.3],
      [-0.1, 0],
    ]),
    fill: linear(
      [0, 0],
      [1, 0],
      [
        [0, 'smearLine', 0.95],
        [0.55, 'smearLine', 0.6],
        [1, 'smearLine', 0],
      ],
    ),
  },
  {
    d: smooth([
      [-0.03, -0.7, 0.3],
      [0.3, -0.6],
      [0.7, -0.28, 0],
      [0.5, -0.18],
      [0.86, 0.04, 0],
      [0.5, 0.26],
      [0.64, 0.42, 0],
      [0.26, 0.62],
      [-0.03, 0.7, 0.3],
      [-0.07, 0],
    ]),
    fill: linear(
      [0, 0],
      [0.86, 0],
      [
        [0, 'smearHi', 1],
        [0.6, 'smearHi', 0.75],
        [1, 'smearHi', 0],
      ],
    ),
  },
  {
    d: smooth([
      [-0.02, -0.38, 0.3],
      [0.26, -0.28],
      [0.62, 0.02, 0],
      [0.26, 0.3],
      [-0.02, 0.38, 0.3],
    ]),
    fill: linear(
      [0, 0],
      [0.62, 0],
      [
        [0, 'smear', 1],
        [1, 'smear', 0],
      ],
    ),
  },
];

/** A crescent round the unit circle from `from` to 0 degrees, clockwise, `thick` at its head, tapering to its tail. */
function crescent(outer: number, from: number, thick: number, power = 1.5): string {
  const [out, back]: [P[], P[]] = [[], []];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = ((from - (from * i) / steps) * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    out.push([c * outer, s * outer]);
    const r = outer - thick * (i / steps) ** power;
    back.unshift([c * r, s * r]);
  }
  return poly([...out, ...back]);
}

/** A swing swoosh: a crescent round the unit circle from -150 degrees (thin tail) to 0 (thick head), clockwise. */
const swoosh: PathShape[] = [
  fill(crescent(1.02, -150, 0.46), 'smearLine'),
  fill(crescent(0.97, -138, 0.36), 'smearHi'),
  fill(crescent(0.9, -118, 0.2), 'smear'),
];

/** Muzzle flash, at the muzzle: a cyan burst with a long spike down the barrel's line and a white core. */
const muzzleFlash: PathShape[] = [
  glow(0.4, 0, 2.1, 'laser', 0.75),
  fill(
    poly([
      [-0.55, -0.5],
      [-0.2, -1.4],
      [0.38, -0.62],
      [1.2, -1.1],
      [1.05, -0.36],
      [2.75, 0],
      [1.05, 0.36],
      [1.2, 1.1],
      [0.38, 0.62],
      [-0.2, 1.4],
      [-0.55, 0.5],
      [-0.35, 0],
    ]),
    'laserLo',
  ),
  fill(
    poly([
      [-0.35, -0.36],
      [-0.08, -1.0],
      [0.34, -0.42],
      [0.92, -0.72],
      [0.85, -0.24],
      [2.3, 0],
      [0.85, 0.24],
      [0.92, 0.72],
      [0.34, 0.42],
      [-0.08, 1.0],
      [-0.35, 0.36],
      [-0.2, 0],
    ]),
    'laser',
  ),
  fill(
    smooth([
      [-0.16, 0],
      [0.1, -0.46],
      [0.5, -0.3],
      [1.6, 0, 0],
      [0.5, 0.3],
      [0.1, 0.46],
    ]),
    'laserHi',
  ),
];

/** A comet's outline: a round nose at `nose`, `r` thick behind it, running back to a point at `tail`. */
const comet = (nose: number, r: number, tail: number, wave: number): string =>
  smooth([
    [nose, 0],
    [nose - r * 0.7, -r],
    [nose - r * 2.4, -r * 0.92],
    [tail * 0.55, -r * (0.42 + wave), 0.6],
    [tail, 0, 0],
    [tail * 0.6, r * (0.42 - wave), 0.6],
    [nose - r * 2.4, r * 0.92],
    [nose - r * 0.7, r],
  ]);

/** A spark flying off a bolt: a sliver along the line of travel. */
const sliver = (x: number, y: number, len: number, color: string): PathShape =>
  fill(
    poly([
      [x, y],
      [x - len * 0.3, y - 0.09],
      [x - len, y],
      [x - len * 0.3, y + 0.09],
    ]),
    color,
  );

/**
 * The laser bolt, in its own space: its head (the hit's centre) on the origin, a streak trailing back 6 units to -x, a
 * white core. Its drawings flicker.
 */
const bolt = (k: number): PathShape[] => {
  const wave = [0, 0.16, -0.16][k]!;
  return [
    {
      d: ellipse(-2.0, 0, 3.6, 1.25),
      fill: linear(
        [1.6, 0],
        [-5.6, 0],
        [
          [0, 'laser', 0.5],
          [0.5, 'laser', 0.28],
          [1, 'laser', 0],
        ],
      ),
    },
    fill(comet(1.0, 0.76, -6, wave), 'laserLine'),
    fill(comet(0.86, 0.6, -5.4, wave), 'laserLo'),
    fill(comet(0.76, 0.46, -4.8, wave * 0.6), 'laser'),
    fill(comet(0.6, 0.27, -3.6, 0), 'laserHi'),
    sliver(-1.4 - k * 0.9, -0.95, 1.6, 'laser'),
    sliver(-2.6 + k * 0.5, 0.92, 1.3, 'laser'),
  ];
};

/**
 * Upgraded Laser's bolt, in its own space: a great round head (the hit's centre on the origin) wrapped in a gold shock
 * ring, on a fat streak trailing back 11 units. Half as tall as the 5.5 hit radius, as the laser's bolt is to its 1.44.
 */
const megaBolt = (k: number): PathShape[] => {
  const wave = [0, 0.14, -0.14][k]!;
  const crackle = (deg: number, r: number): PathShape => {
    const a = ((deg + k * 40) * Math.PI) / 180;
    const at = (rr: number, off: number): P => [
      Math.cos(a + off) * rr - 0.2,
      Math.sin(a + off) * rr,
    ];
    return fill(poly([at(r * 0.8, -0.1), at(r * 1.34, 0.02), at(r * 0.8, 0.12)]), 'laser');
  };
  return [
    glow(0, 0, 4.6, 'laser', 0.75),
    fill(comet(3.4, 2.85, -11, wave), 'laserLine'),
    fill(comet(3.15, 2.55, -10.2, wave), 'laserLo'),
    ...[20, 95, 165, 235, 310].map((deg) => crackle(deg, 2.6)),
    fill(comet(2.8, 2.1, -9, wave * 0.6), 'laser'),
    // The gold ring round its head, seen from the side.
    { d: ellipse(-0.6, 0, 0.75, 3.1) + ellipse(-0.72, 0, 0.42, 2.6), fill: 'coin' },
    { d: ellipse(-3.0, 0, 0.5, 2.3) + ellipse(-3.1, 0, 0.26, 1.9), fill: 'coinLo' },
    fill(comet(2.3, 1.35, -7, 0), 'laserHi'),
    fill(star(1.0, 0, 1.5, 0.3, 4, 0), 'shine'),
    sliver(-4.4 - k * 1.2, -2.7, 3.4, 'laser'),
    sliver(-6 + k * 0.8, 2.5, 3.0, 'coin'),
  ];
};

const three = (name: string, draw: (k: number) => PathShape[]): Record<string, PathShape[]> =>
  Object.fromEntries([0, 1, 2].map((k) => [`${name}${k}`, draw(k)]));
const flicker = (name: string): SymbolLoop => ({ loop: [0, 1, 2].map((k) => `${name}${k}`), fps: 30 });

export const strikeFx: Record<string, PathShape[]> = {
  impact,
  smear,
  swoosh,
  muzzleFlash,
  ...three('laserBolt', bolt),
  ...three('megaBolt', megaBolt),
};
export const strikeLoops: Record<string, SymbolLoop> = {
  laserBolt: flicker('laserBolt'),
  megaBolt: flicker('megaBolt'),
};
