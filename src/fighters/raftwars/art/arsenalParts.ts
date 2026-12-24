import { transformPath } from '../../../render/rig/geometry';
import { inked } from '../../../render/rig/shade';
import type { PathShape } from '../../../render/rig/types';
import { BLAST } from '../fullArsenalData';
import { burst, cloud, flame } from './effects';
import { FINE, blob, fill, flat, mat, oval, shaded } from './ink';
import { grenade, rocket } from './toys';

/**
 * Full Arsenal's drawings (the kids' Final Smash, fullArsenalData.ts): the crosshair, the marks it leaves on foes, the
 * brother's spyglass, the rocket they lob and the big burst where each shot comes down. Unit size is a game unit.
 */

type P = readonly [number, number];
const RAD = Math.PI / 180;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Turns and moves a drawing about the origin, clockwise on screen. */
function turned(shapes: PathShape[], deg: number, k = 1, dx = 0, dy = 0): PathShape[] {
  const [c, s] = [Math.cos(deg * RAD) * k, Math.sin(deg * RAD) * k];
  return shapes.map((shape) => ({
    ...shape,
    d: transformPath(shape.d, { a: c, b: s, c: -s, d: c, tx: dx, ty: dy }),
  }));
}

// ---------------------------------------------------------------------------------------------------------
// The crosshair: a red ring with four arrowheads pointing in and a dot. It turns a third of a quarter turn each drawing
// while it hunts (fxReticle).

const RING = 4;
/** A ring band from radius r0 to r1 as one even-odd shape. */
const hoop = (r0: number, r1: number) => oval(0, 0, r1) + oval(0, 0, r0);
function sight(deg: number): PathShape[] {
  const arrow = (grow: number) =>
    blob([
      [RING * 1.52 + grow, -0.62 - grow],
      [RING * 1.52 + grow, 0.62 + grow],
      [RING * 1.05, 0.44 + grow],
      [RING * 0.52 - grow * 1.6, 0.06],
      [RING * 0.52 - grow * 1.6, -0.06],
      [RING * 1.05, -0.44 - grow],
    ]);
  const arrows = (d: string, color: string) =>
    [0, 90, 180, 270].flatMap((a) => turned([fill(d, color)], a + deg));
  return [
    fill(hoop(RING - 0.82, RING + 0.42), 'aimInk'),
    ...arrows(arrow(0.24), 'aimInk'),
    fill(hoop(RING - 0.55, RING + 0.16), 'aim'),
    fill(hoop(RING - 0.55, RING - 0.36), 'aimHi'),
    ...arrows(arrow(0), 'aim'),
    ...arrows(oval(RING * 1.3, -0.16, 0.5, 0.14), 'aimHi'),
    fill(oval(0, 0, 0.62), 'aimInk'),
    fill(oval(0, 0, 0.38), 'aim'),
    fill(oval(-0.1, -0.12, 0.12), 'white'),
  ];
}

/** A closed shape of straight lines, and a line of ink through `points` with round ends. */
const poly = (points: readonly P[]) => flat(points);
const inkedShape = (d: string, color: string, width: number): PathShape => ({
  d,
  fill: color,
  stroke: { color: 'aimInk', width },
});
function strokes(points: readonly P[], w: number, color: string): PathShape[] {
  return points.slice(1).map((p, i) => {
    const [x0, y0] = points[i]!;
    const a = Math.atan2(p[1] - y0, p[0] - x0) / RAD;
    const cap = (x: number, y: number, from: number): P[] =>
      Array.from({ length: 7 }, (_, k) => {
        const t = (from + k * 30) * RAD;
        return [x + Math.cos(t) * (w / 2), y + Math.sin(t) * (w / 2)];
      });
    return fill(flat([...cap(p[0], p[1], a - 90), ...cap(x0, y0, a + 90)]), color);
  });
}

// ---------------------------------------------------------------------------------------------------------
// The marks on a locked foe, one drawing per mark by its rank on that foe (PropArt.stack): the first three draw a ring
// of red corner brackets round the middle of the body, each larger than the last, and every mark draws a diamond on a
// ladder up the first ring's right edge, so the diamonds count the shots coming and the rings stop at three. The ladder
// sits beside the body, level with its middle, clear of the overhead player tag, which starts above the head. Each
// squeezes in and out on a two-drawing loop (fxLock1 to fxLock5).

/** How many marks on one foe draw a ring; the rest draw only their diamond. */
export const LOCK_RINGS = 3;

/**
 * Where every ring's bottom brackets sit, below the middle of the foe's body: the ink ends 0.35 lower, still above the
 * feet of the shortest fighters, 5.5 below their middle. A mark can't know its foe's height, so the rings clear the
 * shortest and sit higher up the legs of taller foes.
 */
export const RING_BOTTOM = 5.1;

/**
 * Ring `rank`'s corner brackets: wider and taller each rank, growing only up and out, every bottom on RING_BOTTOM.
 * `squeeze` narrows the ring for the second drawing of its loop.
 */
export function lockRing(rank: number, squeeze: number): PathShape[] {
  const w = (5.2 + 1.5 * rank) * squeeze;
  const top = 7.6 + 1.6 * rank;
  const arm = 1.6;
  const corner = (sx: number, y: number, sy: number): P[] => [
    [sx * (w - arm), y],
    [sx * w, y],
    [sx * w, y - sy * arm],
  ];
  const corners = [
    corner(-1, -top, -1),
    corner(1, -top, -1),
    corner(1, RING_BOTTOM, 1),
    corner(-1, RING_BOTTOM, 1),
  ];
  return [
    ...corners.flatMap((c) => strokes(c, 0.7, 'aimInk')),
    ...corners.flatMap((c) => strokes(c, 0.38, 'aim')),
  ];
}

/**
 * Where the diamonds go: up the first ring's right edge, between its top and bottom corner brackets (their ink spans
 * 5.65 above the body's middle to 3.15 below it), so the ladder never meets them and stays below the overhead tag.
 */
export const LOCK_PIP = { x: 5.2, bottom: 2.25, step: 1.75, halfWidth: 0.6, halfHeight: 0.75 };

/** Diamond `rank` on the ladder; the first is the lowest, so the ladder shortens from the top as shots land. */
export function lockPip(rank: number, squeeze: number): PathShape {
  const { x, bottom, step, halfWidth, halfHeight } = LOCK_PIP;
  const y = bottom - step * rank;
  const [hw, hh] = [halfWidth * squeeze, halfHeight * squeeze];
  return inkedShape(
    poly([
      [x, y - hh],
      [x + hw, y],
      [x, y + hh],
      [x - hw, y],
    ]),
    'aim',
    0.15,
  );
}

const mark = (rank: number, squeeze: number): PathShape[] => [
  ...(rank < LOCK_RINGS ? lockRing(rank, squeeze) : []),
  lockPip(rank, squeeze === 1 ? 1 : 0.85),
];
const locks: Record<string, () => PathShape[]> = Object.fromEntries(
  [1, 2, 3, 4, 5].flatMap((n) => [
    [`fxLock${n}A`, () => mark(n - 1, 1)],
    [`fxLock${n}B`, () => mark(n - 1, 0.9)],
  ]),
);

// ---------------------------------------------------------------------------------------------------------
// The brother's spyglass, in its own space: the eyepiece at the origin, the lens end along +x. A brass toy
// telescope pulled out in three sections.

const spyglass = (): PathShape[] => {
  const section = (x0: number, x1: number, r: number) =>
    blob([
      [x0, -r * 0.86],
      [x0 + 0.1, -r],
      [x1 - 0.1, -r * 1.06],
      [x1, -r * 0.94],
      [x1, r * 0.94],
      [x1 - 0.1, r * 1.06],
      [x0 + 0.1, r],
      [x0, r * 0.86],
    ]);
  const BRASS = mat('buckle');
  return [
    ...shaded(section(0, 1.0, 0.3), BRASS, { ink: FINE, shade: 0.18, light: 0.08 }),
    ...shaded(section(0.85, 1.95, 0.4), BRASS, { ink: FINE, shade: 0.24, light: 0.1 }),
    ...shaded(section(1.8, 2.9, 0.52), mat('vest'), { ink: FINE, shade: 0.3, light: 0.12 }),
    fill(oval(2.9, 0, 0.25, 0.6), 'buckleInk'),
    fill(oval(2.9, 0, 0.15, 0.46), 'lens'),
    fill(oval(2.88, -0.16, 0.06, 0.16), 'white'),
  ];
};

// ---------------------------------------------------------------------------------------------------------
// The rocket they lob, flying along +x: the toy rocket the brother rides, lying on its side with its flame flickering
// behind it (volleyRocket), and the side special's grenade tumbling end over end.

const flyingRocket = (len: number, lick: number): PathShape[] => [
  ...turned(flame(len, 1.05, lick), 90, 1, -2.4, 0),
  ...turned(rocket(), 90, 0.82, -2.55, 0),
];

// ---------------------------------------------------------------------------------------------------------
// The burst where a shot comes down: Covering Fire's missile blast, radius 23, drawn at world scale. A white
// flash, then the orange boom with its yellow core and a ring of smoke puffs, then the smoke rolling out and
// thinning. Four drawings over the burst's 19 frames (fxBlast, 12 fps).

const R = BLAST.radius;
/** Puffs round the boom: angle, distance and size as fractions of the blast radius. */
const PUFFS: [number, number, number][] = [
  [-80, 0.62, 0.3],
  [-35, 0.7, 0.26],
  [10, 0.66, 0.3],
  [55, 0.72, 0.25],
  [100, 0.64, 0.28],
  [145, 0.7, 0.27],
  [190, 0.66, 0.3],
  [235, 0.7, 0.26],
];
const smoke = (grow: number, every = 1, size = 1): PathShape[] =>
  cloud(
    PUFFS.filter((_, i) => i % every === 0).map(([a, d, s]) => [
      r3(Math.cos(a * RAD) * R * d * grow),
      r3(Math.sin(a * RAD) * R * d * grow),
      r3(R * s * size),
    ]),
    0.5,
  );
/** The fireball: spikes of radius `r`, its yellow core `core` across and a white middle. */
const fireball = (r: number, core: number, deg: number, spikes = 13): PathShape[] => [
  fill(inked(burst(0, 0, r, 0.66, spikes, deg, r, 0.16), 0.5, 0.8), 'flameInk'),
  fill(burst(0, 0, r, 0.66, spikes, deg, r, 0.16), 'flame'),
  fill(burst(0, 0, r * 0.76, 0.68, spikes, deg + 14, r * 0.76, 0.14), 'flameHi'),
  fill(burst(0, 0, core, 0.7, 9, deg + 30, core, 0.1), 'white'),
];
/** The fireball rolling up into itself: lobes of flame, `r` across. */
const LOBES: [number, number, number][] = [
  [-100, 0.62, 0.42],
  [-48, 0.66, 0.36],
  [4, 0.6, 0.44],
  [52, 0.68, 0.34],
  [98, 0.6, 0.4],
  [150, 0.66, 0.36],
  [205, 0.6, 0.42],
  [0, 0, 0.62],
];
const rolling = (r: number, name: string, turn: number): PathShape[] =>
  cloud(
    LOBES.map(([a, d, s]) => [
      r3(Math.cos((a + turn) * RAD) * r * d),
      r3(Math.sin((a + turn) * RAD) * r * d),
      r3(r * s),
    ]),
    0.4,
    name,
  );

export const arsenalDrawings: Record<string, () => PathShape[]> = {
  fxReticleA: () => sight(0),
  fxReticleB: () => sight(30),
  fxReticleC: () => sight(60),
  ...locks,
  spyglass,
  volleyRocketA: () => flyingRocket(2.9, 0.24),
  volleyRocketB: () => flyingRocket(2.2, -0.26),
  volleyGrenadeA: () => grenade(),
  volleyGrenadeB: () => turned(grenade(), 90),
  volleyGrenadeC: () => turned(grenade(), 180),
  volleyGrenadeD: () => turned(grenade(), 270),
  fxBlastA: () => fireball(R * 0.66, R * 0.4, -80),
  fxBlastB: () => [...smoke(0.92), ...fireball(R * 0.98, R * 0.5, -86)],
  fxBlastC: () => [...smoke(1.08), ...rolling(R * 0.66, 'flame', 0), ...rolling(R * 0.36, 'star', 40)],
  fxBlastD: () => [...smoke(1.24, 1, 0.62), ...smoke(0.8, 3, 0.4)],
};
