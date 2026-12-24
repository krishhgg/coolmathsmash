import type { Paint, PathShape } from '../../../render/rig/types';
import { STRAFE_DASH } from '../timing';
import { blob, ellipse, n, type Pts } from './shapes';

/** The Runner's smears, dust, impact flashes and afterimages. They sit on the fx bones; colours are palette keys. */

/** A gradient along x from `from` (alpha 0) to `to` (alpha `alpha`). */
const fade = (color: string, from: number, to: number, alpha: number): Paint => ({
  type: 'linear',
  x0: from,
  y0: 0,
  x1: to,
  y1: 0,
  stops: [
    { offset: 0, color, alpha: 0 },
    { offset: 0.45, color, alpha: alpha * 0.55 },
    { offset: 1, color, alpha },
  ],
});

/**
 * A smear: its blunt head at the origin, its tail tearing into three along -x to x = -1. Scale x by the length and y by
 * the head's radius, and turn it along the strike. The outer flame takes the costume's glow, the core is white.
 */
export const streak: PathShape[] = [
  {
    d: 'M0.17 0C0.16 -0.34 0.04 -0.72 -0.14 -0.9C-0.26 -1 -0.44 -0.98 -0.74 -0.8C-0.62 -0.68 -0.54 -0.56 -0.5 -0.44C-0.68 -0.32 -0.86 -0.14 -1 0.06C-0.84 0.1 -0.7 0.2 -0.56 0.36C-0.62 0.5 -0.7 0.64 -0.84 0.82C-0.54 0.92 -0.28 1.02 -0.12 0.88C0.04 0.72 0.16 0.34 0.17 0Z',
    fill: fade('smear', -0.95, 0, 0.95),
  },
  {
    d: 'M0.11 0C0.1 -0.24 0.02 -0.48 -0.12 -0.6C-0.24 -0.68 -0.38 -0.62 -0.58 -0.48C-0.48 -0.38 -0.42 -0.28 -0.38 -0.18C-0.54 -0.1 -0.66 -0.02 -0.78 0.08C-0.62 0.1 -0.52 0.16 -0.42 0.26C-0.46 0.36 -0.52 0.44 -0.62 0.56C-0.42 0.6 -0.22 0.7 -0.1 0.58C0.02 0.46 0.1 0.24 0.11 0Z',
    fill: fade('fx', -0.72, -0.08, 1),
  },
];

/** A crescent along the unit circle, `w` thick in its middle and drawn out to points at -`half` and +`half` degrees. */
function crescent(half: number, w: number, r = 1): string {
  const STEPS = 12;
  const edge = (side: 1 | -1): [number, number][] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      const a = ((-half + (2 * half * i) / STEPS) * Math.PI) / 180;
      // Fuller towards the leading end.
      const reach = r + (side * w * Math.sin((i / STEPS) ** 1.35 * Math.PI)) / 2;
      return [Math.cos(a) * reach, Math.sin(a) * reach];
    });
  return blob([...edge(1), ...edge(-1).slice(1, -1).reverse()]);
}

/** A swoosh round the joint a limb swings from: a crescent on the unit circle. Scale it to the limb's reach. */
export const swoosh: PathShape[] = [
  { d: crescent(78, 0.46), fill: fade('smear', -0.4, 1, 0.75) },
  { d: crescent(58, 0.24, 1.02), fill: fade('fx', -0.1, 1, 0.95) },
];

/** A burst where her feet or the crate meet something hard: a warm star with a white heart and flying chips. */
export const contact: PathShape[] = [
  {
    d: 'M-3.6 -0.5L-1.25 -0.8L-2.05 -2.7L-0.52 -1.5L-0.05 -3.5L0.62 -1.55L2.3 -2.75L1.45 -0.85L3.9 0.05L1.35 0.62L2.05 2.6L0.5 1.42L-0.25 3.05L-0.72 1.4L-2.5 2.35L-1.4 0.62Z',
    fill: 'impactLo',
  },
  {
    d: 'M-2.7 -0.34L-0.98 -0.56L-1.52 -1.95L-0.36 -1.06L-0.02 -2.6L0.46 -1.1L1.68 -2L1.06 -0.6L2.9 0.04L1 0.42L1.5 1.9L0.36 1L-0.2 2.24L-0.52 1L-1.86 1.7L-1.04 0.42Z',
    fill: 'impact',
  },
  {
    d: 'M-1.5 -0.18L-0.56 -0.32L-0.8 -1.1L-0.18 -0.62L0.02 -1.5L0.3 -0.64L0.98 -1.12L0.62 -0.32L1.66 0.04L0.58 0.26L0.84 1.06L0.2 0.58L-0.12 1.26L-0.3 0.58L-1.04 0.94L-0.6 0.24Z',
    fill: 'fx',
  },
];

/** Dust kicked up off the floor: three puffs, lit from the upper left, resting on y = 0. */
export const dust: PathShape[] = [
  {
    d: 'M-1.55 0C-1.86 -0.06 -1.86 -0.52 -1.5 -0.58C-1.6 -0.98 -1.1 -1.22 -0.84 -0.94C-0.76 -1.5 0.06 -1.56 0.2 -1.06C0.56 -1.34 1.04 -1.06 0.94 -0.66C1.36 -0.76 1.62 -0.24 1.3 0Z',
    fill: 'dustLo',
  },
  {
    d: 'M-1.46 -0.12C-1.62 -0.26 -1.54 -0.48 -1.36 -0.5C-1.42 -0.84 -1.04 -1.02 -0.78 -0.76C-0.66 -1.3 -0.08 -1.36 0.06 -0.9C0.36 -1.1 0.7 -0.94 0.64 -0.64C0.1 -0.76 -0.24 -0.5 -0.2 -0.3C-0.6 -0.5 -1 -0.4 -1.02 -0.14C-1.16 -0.22 -1.34 -0.22 -1.46 -0.12Z',
    fill: 'dust',
  },
];

/** The dust drifting apart, a beat before it's gone. */
export const dustThin: PathShape[] = [
  { d: ellipse(-1.1, -0.42, 0.42, 0.3), fill: 'dustLo' },
  { d: ellipse(-1.16, -0.5, 0.28, 0.18), fill: 'dust' },
  { d: ellipse(-0.1, -0.86, 0.34, 0.26), fill: 'dustLo' },
  { d: ellipse(-0.15, -0.92, 0.22, 0.15), fill: 'dust' },
  { d: ellipse(0.86, -0.36, 0.3, 0.22), fill: 'dustLo' },
];

/** Points turned `deg` clockwise about the origin (rig space is y down), then moved to (dx, dy). */
const place = (pts: Pts, deg: number, dx: number, dy: number): Pts => {
  const r = (deg * Math.PI) / 180;
  return pts.map(
    ([x, y]) => [dx + x * Math.cos(r) - y * Math.sin(r), dy + x * Math.sin(r) + y * Math.cos(r)] as const,
  );
};

/** A palette colour at `alpha` at the front (+x), fading to nearly nothing at the back: an afterimage's wash. */
const wash = (color: string, alpha: number, back: number, front: number): Paint => ({
  type: 'linear',
  x0: back,
  y0: 0,
  x1: front,
  y1: 0,
  stops: [
    { offset: 0, color, alpha: alpha * 0.2 },
    { offset: 1, color, alpha },
  ],
});

/** Her legs streaming back off the bottom of a dashing body (body space, before the lean). */
const LEG_SMEAR: Pts = [
  [1.4, 2.7],
  [2.1, 4.1],
  [0.8, 5.0],
  [-2.2, 5.1],
  [-6.2, 4.4],
  [-3.2, 3.6],
];
/** The dashing body: her outline, drawn out into a point at the back. */
const DASH_BODY: Pts = [
  [4.15, 0.6],
  [3.6, 2.4],
  [1.9, 3.5],
  [-0.6, 3.65],
  [-3.2, 2.9],
  [-5.2, 1.6],
  [-6.9, 0.4],
  [-5.0, -0.9],
  [-3.4, -2.1],
  [-1.9, -3.2],
  [-0.1, -3.75],
  [1.7, -3.4],
  [3.3, -1.9],
];

/** How far a dashing body leans into the dash (degrees) and how it stretches along it, as in the burst pose. */
const DASH_LEAN = 34;
const DASH_STRETCH = [1.16, 0.88] as const;

/**
 * One afterimage, centred at (x, y): her body leaning into the dash with its back torn into speed lines, her legs
 * streaming behind and her eye burning through, washed out to `alpha`. No antennae, so the costumes that wear ears or a
 * crest instead leave the same ghosts.
 */
function ghost(x: number, y: number, alpha: number): PathShape[] {
  const stretch = (pts: Pts): Pts => pts.map(([px, py]) => [px * DASH_STRETCH[0], py * DASH_STRETCH[1]]);
  const at = (pts: Pts) => blob(place(stretch(pts), DASH_LEAN, x, y));
  const lit = DASH_BODY.map(([px, py]) => [-0.6 + (px + 0.6) * 0.78, -1.3 + (py + 1.3) * 0.78] as const);
  const [ex, ey] = place([[1.75, -1.15]], DASH_LEAN * 0.5, x, y)[0]!;
  return [
    { d: at(LEG_SMEAR), fill: wash('skinLo', alpha, x - 7, x + 2) },
    { d: at(DASH_BODY), fill: wash('skinMid', alpha, x - 6.5, x + 3.5) },
    { d: at(lit), fill: wash('skin', alpha, x - 5, x + 3.5) },
    { d: ellipse(ex, ey, 1.8, 1.7, 12), fill: wash('line', alpha, ex - 2.4, ex + 1) },
    { d: ellipse(ex, ey, 1.52, 1.42, 12), fill: wash('eye', Math.min(1, alpha * 1.3), ex - 2, ex + 1) },
    { d: ellipse(ex + 0.1, ey, 0.32, 1.15, 12), fill: wash('pupil', alpha, ex - 1, ex + 0.6) },
  ];
}

/** Height of a dashing body's centre above the floor (rig space, so negative). */
const DASH_BODY_Y = -5.6;

/**
 * Strafe Dash's afterimages, on the fx bone at her feet: a ghost of her at each of the trail's boxes behind her
 * (STRAFE_DASH.trail), each fainter than the one in front. `afterimagesFaint` is the same string a beat later, nearly
 * gone.
 */
const ghosts = (first: number, less: number) =>
  STRAFE_DASH.trail
    .slice(1)
    .map((x, i) => ghost(x, DASH_BODY_Y, first - less * i))
    .reverse()
    .flat();
export const afterimages: PathShape[] = ghosts(0.8, 0.2);
export const afterimagesFaint: PathShape[] = ghosts(0.34, 0.1);

/** The light her eye throws forward on the biggest hits: a thin cross-shaped glint. */
export const glint: PathShape[] = [
  { d: 'M-3.4 0Q-0.5 -0.2 0 -1.9Q0.5 -0.2 3.4 0Q0.5 0.2 0 1.9Q-0.5 0.2 -3.4 0Z', fill: 'eyeHot' },
  { d: 'M-1.9 0Q-0.3 -0.12 0 -1Q0.3 -0.12 1.9 0Q0.3 0.12 0 1Q-0.3 0.12 -1.9 0Z', fill: 'white' },
];
