import type { PathShape } from '../../../render/rig/types';
import {
  FAR,
  FORE_ARM,
  NEAR,
  TURNS,
  boot,
  fist,
  forearm,
  palm,
  shin,
  thigh,
  upperArm,
  type Part,
  type Turn,
} from './body';
import { ellipse, poly, smooth, star, type P } from './shapes';

export { ANKLE, FORE_ARM, SHIN, THIGH, UPPER_ARM } from './body';

/** Outline width of the props. */
export const LINE = 0.13;

const fill = (d: string, color: string): PathShape => ({ d, fill: color });
const inked = (d: string, color: string, line: string, width = LINE): PathShape => ({
  d,
  fill: color,
  stroke: { color: line, width },
});
const H = FORE_ARM;

// ---------------------------------------------------------------------------------------------------------
// Laser Gun: a chunky retro ray gun in the near fist. It is drawn in "gun space" (x along the barrel from the hand
// centre, y down, as it looks aimed level to the right) and turned into forearm space, where the barrel runs down
// the forearm's +y axis past the hand and the top of the gun is the thumb side (+x).

const gun = (pts: readonly P[]): P[] =>
  pts.map((p) => (p.length === 3 ? [-p[1], H + p[0], p[2]] : [-p[1], H + p[0]]));

/** The muzzle tip in gun space: the bore's centre line is 1.45 above the hand. */
export const GUN_MUZZLE: readonly [number, number] = [4.75, -1.45];

/** Ray gun: domed housing with an energy window and a fin, ringed barrel, flared emitter, grip in the fist. */
function gunShapes(): PathShape[] {
  const bore = GUN_MUZZLE[1];
  const ring = (x: number): PathShape =>
    inked(
      smooth(
        gun([
          [x - 0.14, bore - 0.62, 0],
          [x + 0.14, bore - 0.62, 0],
          [x + 0.14, bore + 0.62, 0],
          [x - 0.14, bore + 0.62, 0],
        ]),
      ),
      'suit',
      'suitLine',
      0.08,
    );
  return [
    // Grip, slanting back through the fist; only its butt shows below the fingers.
    inked(
      smooth(
        gun([
          [-0.95, -0.9, 0],
          [0.55, -0.9, 0],
          [0.2, 1.75],
          [-0.15, 2.05, 0],
          [-1.2, 2.05, 0],
          [-1.4, 1.7],
        ]),
      ),
      'gunLo',
      'gunLine',
    ),
    fill(
      poly(
        gun([
          [-1.32, 1.62],
          [-0.12, 1.62],
          [-0.15, 2.0],
          [-1.22, 2.0],
        ]),
      ),
      'suit',
    ),
    // Fin, swept back off the top of the housing.
    inked(
      smooth(
        gun([
          [-0.9, -2.1, 0],
          [0.5, -2.1, 0],
          [-0.75, -2.95, 0],
          [-1.35, -3.05, 0],
        ]),
      ),
      'suit',
      'suitLine',
    ),
    // Barrel, rings and flared emitter.
    inked(
      smooth(
        gun([
          [1.0, bore - 0.42, 0],
          [3.9, bore - 0.42, 0],
          [3.9, bore + 0.42, 0],
          [1.0, bore + 0.42, 0],
        ]),
      ),
      'gun',
      'gunLine',
    ),
    fill(
      poly(
        gun([
          [1.0, bore + 0.12],
          [3.9, bore + 0.12],
          [3.9, bore + 0.4],
          [1.0, bore + 0.4],
        ]),
      ),
      'gunLo',
    ),
    fill(
      poly(
        gun([
          [1.2, bore - 0.3],
          [3.7, bore - 0.3],
          [3.7, bore - 0.18],
          [1.2, bore - 0.18],
        ]),
      ),
      'gunHi',
    ),
    ring(2.2),
    ring(3.0),
    inked(
      smooth(
        gun([
          [3.75, bore - 0.5, 0],
          [4.55, bore - 0.88],
          [4.75, bore - 0.82, 0],
          [4.75, bore + 0.82, 0],
          [4.55, bore + 0.88],
          [3.75, bore + 0.5, 0],
        ]),
      ),
      'gun',
      'gunLine',
    ),
    fill(
      smooth(
        gun([
          [3.8, bore + 0.2, 0],
          [4.7, bore + 0.45],
          [4.7, bore + 0.75, 0],
          [3.8, bore + 0.45, 0],
        ]),
      ),
      'gunLo',
    ),
    inked(ellipseIn(4.68, bore, 0.16, 0.6), 'laser', 'laserLine', 0.06),
    fill(ellipseIn(4.7, bore - 0.12, 0.07, 0.26), 'laserHi'),
    // Domed housing with its glowing energy window.
    inked(
      smooth(
        gun([
          [-1.75, -1.35],
          [-1.35, -2.2],
          [-0.2, -2.42],
          [1.05, -2.12],
          [1.45, -1.45],
          [1.15, -0.72],
          [-0.2, -0.55],
          [-1.4, -0.72],
        ]),
      ),
      'gun',
      'gunLine',
    ),
    fill(
      smooth(
        gun([
          [-1.55, -0.95],
          [-0.2, -0.78],
          [1.15, -0.9],
          [1.2, -0.72, 0],
          [-0.2, -0.58],
          [-1.35, -0.75],
        ]),
      ),
      'gunLo',
    ),
    inked(ellipseIn(-0.15, -1.5, 0.9, 0.45), 'laser', 'laserLine', 0.07),
    fill(ellipseIn(-0.4, -1.62, 0.42, 0.14), 'laserHi'),
    fill(ellipseIn(-0.95, -2.0, 0.3, 0.12), 'gunHi'),
  ];
}

/** An ellipse at gun-space (x, y), its `rx` along the barrel. */
function ellipseIn(x: number, y: number, rx: number, ry: number): string {
  return ellipse(-y, H + x, ry, rx);
}

// ---------------------------------------------------------------------------------------------------------
// Coin Magnet: a red horseshoe magnet gripped by its bend in the near fist, prongs forward, silver poles at the tips.
// Drawn in gun space, like the ray gun.

/** The point between the pole tips in gun space, where the coins arrive. */
export const MAGNET_POLES: readonly [number, number] = [4.5, 0];

/** The horseshoe: outer edge round the bend from the top tip to the bottom tip, then back along the inner edge. */
const HORSESHOE: P[] = [
  [4.5, -1.75, 0],
  [2.4, -1.8],
  [0.8, -1.7],
  [-0.2, -1.32],
  [-0.72, -0.62],
  [-0.85, 0],
  [-0.72, 0.62],
  [-0.2, 1.32],
  [0.8, 1.7],
  [2.4, 1.8],
  [4.5, 1.75, 0],
  [4.5, 0.62, 0],
  [2.4, 0.62],
  [1.55, 0.55],
  [1.1, 0.32],
  [0.95, 0],
  [1.1, -0.32],
  [1.55, -0.55],
  [2.4, -0.62],
  [4.5, -0.62, 0],
];

function magnetShapes(): PathShape[] {
  const pole = (y0: number, y1: number): PathShape[] => [
    inked(
      poly(
        gun([
          [3.45, y0],
          [4.5, y0],
          [4.5, y1],
          [3.45, y1],
        ]),
      ),
      'gun',
      'gunLine',
      0.09,
    ),
    fill(
      poly(
        gun([
          [3.55, y0 + 0.14],
          [4.4, y0 + 0.14],
          [4.4, y0 + 0.32],
          [3.55, y0 + 0.32],
        ]),
      ),
      'gunHi',
    ),
  ];
  return [
    inked(smooth(gun(HORSESHOE)), 'magnet', 'magnetLine'),
    // Shade along the lower edge of each prong and round the bend's underside.
    fill(
      smooth(
        gun([
          [3.45, 1.75, 0],
          [2.4, 1.8],
          [0.8, 1.7],
          [-0.2, 1.32],
          [-0.72, 0.62],
          [-0.5, 0.62],
          [0.1, 1.12],
          [0.9, 1.42],
          [2.4, 1.45],
          [3.45, 1.4, 0],
        ]),
      ),
      'magnetLo',
    ),
    fill(
      smooth(
        gun([
          [3.45, -0.62, 0],
          [2.4, -0.62],
          [1.55, -0.55],
          [1.75, -0.86],
          [2.4, -0.92],
          [3.45, -0.92, 0],
        ]),
      ),
      'magnetLo',
    ),
    fill(
      smooth(
        gun([
          [0.9, -1.5],
          [2.6, -1.58],
          [2.6, -1.4],
          [0.9, -1.3],
        ]),
      ),
      'magnetHi',
    ),
    ...pole(-1.75, -0.62),
    ...pole(0.62, 1.75),
  ];
}

/** Muzzle flash, drawn in fx space at the muzzle: a cyan burst with a long spike along +x and a white core. */
export const muzzleFlash: PathShape[] = [
  inked(
    smooth(
      [
        [-0.35, -0.55, 0],
        [0.15, -1.05, 0],
        [0.45, -0.45, 0],
        [2.4, 0, 0],
        [0.45, 0.45, 0],
        [0.15, 1.05, 0],
        [-0.35, 0.55, 0],
        [-0.15, 0, 0],
      ],
      true,
    ),
    'laser',
    'laserLine',
    0.07,
  ),
  fill(ellipse(0.25, 0, 0.5, 0.36), 'laserHi'),
];

/**
 * The laser bolt, in its own space: its head (the hit's centre) on the origin, a flat-ended streak trailing back
 * 6 units to -x, with a white core. Two frames flicker the glow.
 */
function bolt(glow: number): PathShape[] {
  return [
    inked(
      smooth([
        [0.95, 0],
        [0.55, -0.72 * glow],
        [-2.5, -0.62 * glow, 0],
        [-6, -0.3, 0],
        [-6, 0.3, 0],
        [-2.5, 0.62 * glow, 0],
        [0.55, 0.72 * glow],
      ]),
      'laser',
      'laserLine',
      0.09,
    ),
    fill(
      smooth([
        [0.6, 0],
        [0.3, -0.3],
        [-2.6, -0.24, 0],
        [-5.2, -0.1, 0],
        [-5.2, 0.1, 0],
        [-2.6, 0.24, 0],
        [0.3, 0.3],
      ]),
      'laserHi',
    ),
  ];
}

export const laserBolt = { laserBolt0: bolt(1), laserBolt1: bolt(0.85) };

/**
 * Upgraded Laser's bolt, in its own space: a big round head (the hit's centre on the origin) on a fat streak trailing
 * back 11 units, a white core and a coin-gold rim. Half as tall as the 5.5 hit radius, as the laser's bolt is to its
 * 1.44. Two frames flicker the glow.
 */
function megaBolt(glow: number): PathShape[] {
  return [
    inked(
      smooth([
        [3.3, 0],
        [2.5, -2.5 * glow],
        [0, -2.85 * glow],
        [-4.5, -1.7 * glow, 0],
        [-11, -0.5, 0],
        [-11, 0.5, 0],
        [-4.5, 1.7 * glow, 0],
        [0, 2.85 * glow],
        [2.5, 2.5 * glow],
      ]),
      'laser',
      'coinLo',
      0.2,
    ),
    fill(
      smooth([
        [2.3, 0],
        [1.5, -1.45 * glow],
        [-1.5, -1.3 * glow],
        [-8.5, -0.2, 0],
        [-8.5, 0.2, 0],
        [-1.5, 1.3 * glow],
        [1.5, 1.45 * glow],
      ]),
      'laserHi',
    ),
  ];
}

export const megaLaserBolt = { megaBolt0: megaBolt(1), megaBolt1: megaBolt(0.88) };

/** Limb drawings, by symbol name: each is lit for every quarter turn of its bone, and has one outline for all of them. */
const LIMBS: Record<string, Part> = {
  upperArm: upperArm(NEAR),
  upperArmFar: upperArm(FAR),
  fist: forearm(NEAR, fist()),
  fistFar: forearm(FAR, fist()),
  palm: forearm(NEAR, palm()),
  palmFar: forearm(FAR, palm()),
  thigh: thigh(NEAR),
  thighFar: thigh(FAR),
  shin: shin(NEAR),
  shinFar: shin(FAR),
};
const FIST = fist();
const held = (prop: PathShape[]): Part =>
  forearm(NEAR, (skin, turn) => [...prop, ...FIST(skin, turn)]);

/** The name of `symbol` lit for its bone turned `turn` degrees. */
export const litName = (symbol: string, turn: Turn): string => (turn ? `${symbol}@${turn}` : symbol);

/** Symbols that have a drawing for every quarter turn (`litName`). */
export const LIT = new Set([...Object.keys(LIMBS), 'boot', 'bootFar']);

export const limbs: Record<string, PathShape[]> = Object.fromEntries([
  ...Object.entries(LIMBS).flatMap(([name, part]) => [
    [`${name}Line`, part.line],
    ...TURNS.map((turn) => [litName(name, turn), part.fill(turn)]),
  ]),
  ...TURNS.flatMap((turn) => [
    [litName('boot', turn), boot(NEAR, turn)],
    [litName('bootFar', turn), boot(FAR, turn)],
  ]),
  // The gun and the magnet are held out ahead, so their arm is only drawn lit for that.
  ...Object.entries({ gun: held(gunShapes()), magnet: held(magnetShapes()) }).flatMap(([name, part]) => [
    [`${name}Line`, part.line],
    [name, part.fill(270)],
  ]),
]);

// ---------------------------------------------------------------------------------------------------------
// Strike effects, drawn in the effect bones' space.

/** Impact burst: an eight-point white star with a yellow core, radius 1 at scale 1. */
export const impact: PathShape[] = [
  inked(star(0, 0, 1, 0.46, 8, -90), 'hit', 'hitLine', 0.06),
  fill(star(0, 0, 0.6, 0.3, 8, -68), 'hitHi'),
];

/**
 * A motion smear: its blunt front edge on the origin, tapering to a point at x = 1 and fading out, half-width 1.
 * Scale x by the trail's length and y by its half-width.
 */
export const smear: PathShape[] = [
  {
    d: smooth([
      [0, -1, 0],
      [0.35, -0.72],
      [1, 0, 0],
      [0.35, 0.72],
      [0, 1, 0],
      [-0.05, 0],
    ]),
    fill: {
      type: 'linear',
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 0,
      stops: [
        { offset: 0, color: 'smear', alpha: 0.9 },
        { offset: 0.55, color: 'smear', alpha: 0.45 },
        { offset: 1, color: 'smear', alpha: 0 },
      ],
    },
  },
  {
    d: smooth([
      [0, -0.4, 0],
      [0.5, -0.2],
      [0.8, 0, 0],
      [0.5, 0.2],
      [0, 0.4, 0],
    ]),
    fill: {
      type: 'linear',
      x0: 0,
      y0: 0,
      x1: 0.8,
      y1: 0,
      stops: [
        { offset: 0, color: 'smearHi', alpha: 0.9 },
        { offset: 1, color: 'smearHi', alpha: 0 },
      ],
    },
  },
];

const ARC: P[] = [];
for (let i = 0; i <= 10; i++) {
  const a = ((-150 + i * 15) * Math.PI) / 180;
  ARC.push([Math.cos(a), Math.sin(a)]);
}
for (let i = 10; i >= 0; i--) {
  const a = ((-150 + i * 15) * Math.PI) / 180;
  const r = 1 - 0.42 * (i / 10) ** 1.5;
  ARC.push([Math.cos(a) * r, Math.sin(a) * r]);
}

/** A swing swoosh: a crescent around the unit circle from -150 deg (thin tail) to 0 deg (thick head), clockwise. */
export const swoosh: PathShape[] = [
  { d: poly(ARC), fill: 'smear', stroke: { color: 'smearLine', width: 0.03 } },
  {
    d: poly(ARC.map(([x, y], i) => (i <= 10 ? [x * 0.93, y * 0.93] : [x * 1.02, y * 1.02]))),
    fill: 'smearHi',
  },
];
