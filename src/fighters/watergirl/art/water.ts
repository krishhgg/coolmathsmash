import {
  TAU,
  circle,
  closed,
  crescent,
  drawings,
  fill,
  inner,
  lerp,
  ribbonPath,
  tearPath,
  type OutlinePt,
  type Pt,
  type Ribbon,
  type Tear,
} from '../../fireboy/art/effects';
import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { WAVE, WAVE_BOXES } from '../finalSmashData';

/**
 * Watergirl's water, in the same frames as Fireboy's fire so the clips they share place it the same way. A jet has its
 * round head on the origin (radius 3 at scale 1) and its tail running up -y to JET_TIP. A splash ball has radius 3.6 and
 * trails towards -x.
 *
 * Every piece is lit from the upper left as glass is: a deep blue far side, a pale band where the light comes through, a
 * cyan line of light inside the lower right edge and white glints on top. Where fire ends in points, water ends in round
 * drops.
 */

/** Drawings in a ripple. The ripple runs one of them along at a time and lands back on the first. */
const PHASES = [0, 1, 2, 3].map((i) => i / 4);
/** The same for the projectiles, which are seen for longer. */
const SIXTHS = [0, 1, 2, 3, 4, 5].map((i) => i / 6);
const POINTS = 8;

/** A drop flying towards `deg` (y down), its tail drawn out behind it. */
export const drop = (x: number, y: number, r: number, deg: number, tail = 2.1): Tear => ({
  x,
  y,
  r,
  deg,
  tail,
});

/** Drops with their outline, light and glint. */
export function dropShapes(drops: readonly Tear[], line: number): PathShape[] {
  return [
    ...fill('fxLine', ...drops.map((d) => tearPath(d, line))),
    ...fill('fx', ...drops.map((d) => tearPath(d))),
    ...fill('fxHot', ...drops.map((d) => circle(d.x - d.r * 0.15, d.y - d.r * 0.2, d.r * 0.62))),
    ...fill('fxCore', ...drops.map((d) => circle(d.x - d.r * 0.3, d.y - d.r * 0.38, d.r * 0.3))),
  ];
}

interface Stream {
  from: Pt;
  to: Pt;
  /** Half its width at the root and at the tip. */
  width: number;
  tip: number;
  sway: number;
  at: number;
}

/** A strand of running water. Swells run along it and it snakes a little more towards its tip. */
function strand({ from, to, width, tip, sway, at }: Stream, phase: number): Ribbon {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dy);
  const spine: Pt[] = [];
  const widths: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const s = i / (POINTS - 1);
    const bend = sway * s * Math.sin(TAU * (0.8 * s - phase + at));
    const swell = 1 + 0.16 * s * Math.sin(TAU * (1.5 * s - phase + at));
    spine.push([from[0] + dx * s - (dy / len) * bend, from[1] + dy * s + (dx / len) * bend]);
    widths.push(lerp(width, tip, s ** 0.8) * swell);
  }
  return { spine, widths };
}

/** `ribbon` moved `by` of its own width to its left as it runs (negative: to its right). */
function beside({ spine, widths }: Ribbon, by: number): Ribbon {
  return {
    spine: spine.map(([x, y], i): Pt => {
      const [a, b] = [spine[Math.max(0, i - 1)]!, spine[Math.min(spine.length - 1, i + 1)]!];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const k = (widths[i]! * by) / (Math.hypot(dx, dy) || 1);
      return [x + dy * k, y - dx * k];
    }),
    widths,
  };
}

/** The strike jet: a round head with a braid of two strands running back from it, and drops thrown off its sides. */
export const streams: PathShape[][] = PHASES.map((p) => {
  const main = strand({ from: [0, -0.4], to: [0, -10.6], width: 2.45, tip: 0.35, sway: 0.75, at: 0 }, p);
  const back = strand({ from: [0.4, -0.6], to: [0.9, -9.2], width: 1.95, tip: 0.5, sway: 1.6, at: 0.5 }, p);
  const line = 0.32;
  const r = 2.7;
  const flung = [
    drop(2.6 + p * 0.7, -4.6 - p * 3.4, 0.62 * (1 - 0.35 * p), -72),
    drop(-2.4 - ((p + 0.5) % 1) * 0.6, -6 - ((p + 0.5) % 1) * 3.4, 0.5 * (1 - 0.35 * ((p + 0.5) % 1)), -100),
  ];
  return [
    ...fill('fxLine', ribbonPath(back, line), ribbonPath(main, line), circle(0, 0, r + line)),
    ...fill('waterDeep', ribbonPath(back)),
    ...fill('fx', ribbonPath(main), circle(0, 0, r)),
    // The side away from the light, then the light coming through the water.
    ...fill(
      'waterDeep',
      crescent(0, 0, r, -35, 130, 1.05),
      ribbonPath(inner(beside(main, -0.62), 0.9, 0.36, 0.02)),
    ),
    ...fill('fxHot', ribbonPath(inner(beside(main, 0.22), 0.8, 0.46)), circle(-0.45, -0.2, 1.7)),
    ...fill('waterRim', crescent(0, 0, 2.35, 5, 105, 0.4)),
    ...fill(
      'fxCore',
      ribbonPath(inner(beside(main, 0.5), 0.6, 0.14, 0.08)),
      crescent(0, 0, 2.2, 145, 245, 0.7),
    ),
    ...fill('fxCore', circle(0.85, 1.05, 0.32)),
    ...dropShapes(flung, 0.26),
  ];
});

/** The splash ball: a drop of radius 3.6 with a wake that curls off it in two strands. */
export const splashes: PathShape[][] = SIXTHS.map((p) => {
  const r = 3.35;
  const wake = [
    strand({ from: [-0.2, 0.1], to: [-8.8, 0.2], width: 2.85, tip: 0.3, sway: 0.8, at: 0 }, p),
    strand({ from: [-0.6, -1.2], to: [-6.6, -2.8], width: 1.8, tip: 0.45, sway: 0.8, at: 0.4 }, p),
    strand({ from: [-0.6, 1.4], to: [-6, 2.8], width: 1.6, tip: 0.4, sway: 0.7, at: 0.75 }, p),
  ];
  const [main] = wake;
  const line = 0.36;
  const wobble = 0.12 * Math.sin(TAU * p);
  const flung = [
    drop(-7.2 - p * 1.6, -3.5 - p * 0.3, 0.55 * (1 - 0.4 * p), 185),
    drop(-6.6 - ((p + 0.5) % 1) * 1.6, 3.4, 0.48 * (1 - 0.4 * ((p + 0.5) % 1)), 175),
  ];
  return [
    ...fill('fxLine', ...wake.map((w) => ribbonPath(w, line)), circle(0, 0, r + line, r + line - wobble)),
    ...fill('waterDeep', ...wake.slice(1).map((w) => ribbonPath(w))),
    ...fill('fx', ribbonPath(main!), circle(0, 0, r, r - wobble)),
    ...fill('waterDeep', crescent(0, 0, r, -20, 150, 1.35, r - wobble)),
    ...fill('fxHot', ribbonPath(inner(beside(main!, -0.3), 0.72, 0.4)), circle(-0.3, -0.65, 2.1)),
    ...fill('waterRim', crescent(0, 0, r - 0.45, 10, 115, 0.5)),
    ...fill('fxCore', crescent(0, 0, r - 0.55, 185, 285, 0.95), circle(1.95, -1.55, 0.42)),
    ...fill('fxHot', circle(0.9, 1.3 - p * 0.5, 0.4), circle(-0.4, 1.9 - p * 0.3, 0.26)),
    ...dropShapes(flung, 0.26),
  ];
});

/** Foam: blobs merged into one bank with a single outline, each shaded on its lower right. */
function foam(blobs: readonly (readonly [number, number, number])[], line: number): PathShape[] {
  return [
    ...fill('fxLine', ...blobs.map(([x, y, r]) => circle(x, y, r + line))),
    ...fill('waterFoam', ...blobs.map(([x, y, r]) => circle(x, y, r))),
    ...fill('fxCore', ...blobs.map(([x, y, r]) => circle(x - r * 0.16, y - r * 0.18, r * 0.8))),
  ];
}

/** The crest's box (fire1) in the drawing, y down: its centre and radius. */
const CREST = { x: WAVE_BOXES[0]!.x, y: -WAVE_BOXES[0]!.y, r: WAVE_BOXES[0]!.radius };
/** How far the crest's foam stands out past the crest's box: half a unit. */
const FOAM_OUT = 0.5;
const FOAM_LINE = 0.35;

/**
 * Where the wave meets the floor in its drawing (y down from its centre): its back foot, and the floor line, as far
 * below its centre as the entity rides over the floor (WAVE.y), so it stands on the floor in a match.
 */
export const WAVE_FOOT = { back: 11.4, base: WAVE.y };
const BODY_LINE = 0.7;
/** The body's base, half an outline above the floor so the ink rests on it. */
const SOLE = WAVE_FOOT.base - BODY_LINE / 2;

/** The middle of the barrel, which the water curls round. */
const BARREL: Pt = [6.6, 0.6];

/** A streak of water running up the wave's back and over into the barrel, `r` out from its middle. */
function curl(r: number, a0: number, a1: number, width: number): Ribbon {
  const steps = 7;
  const spine = Array.from({ length: steps }, (_, i): Pt => {
    const a = (lerp(a0, a1, i / (steps - 1)) * Math.PI) / 180;
    return [BARREL[0] + Math.cos(a) * r * 1.08, BARREL[1] + Math.sin(a) * r];
  });
  return { spine, widths: spine.map((_, i) => width * Math.sin((Math.PI * i) / (steps - 1))) };
}

/**
 * Tidal Wave's wave (src/fighters/watergirl/finalSmash.ts), at world scale round the entity's centre, which rides 13
 * units over the floor, drawn inside its two radius-16 boxes (WAVE_BOXES): the curling crest fills fire1's box, 3 up,
 * and the body fire2's, 3 down, along the floor. Its front, the lip and the froth, and its top, the foam cap, stay on
 * the boxes' edges, so a fighter the drawing reaches is one the wave can hit (art/index.test.ts). `p` (0-1) runs the
 * water up its back, over the crest and off the lip.
 */
export const waves: PathShape[][] = SIXTHS.map((p) => {
  const lip = 0.3 * Math.sin(TAU * p);
  const k = (at: number) => 0.3 * Math.sin(TAU * (p + at));
  const body = closed([
    [-WAVE_FOOT.back - 1, SOLE, 'tip'],
    [-14, 5],
    [-14.9, -3.4],
    [-11.8, -11.6],
    [-5.4, -16.7],
    [1.4, -18],
    [8.6, -16],
    [13.6, -11],
    [15.4 + lip, -5.6],
    [12.6 + lip, -1.2, 'tip'],
    [11.6, -5],
    [8.6, -6.8],
    [5.2, -4.8],
    [4, 0.6],
    [5.8, 6],
    [9, 9.8],
    [12.6, SOLE - 0.5],
    [12, SOLE, 'tip'],
  ]);
  /** Light through the thin water under the crest, on the side of the key light. */
  const lit = closed([
    [-10.6, SOLE - 1.6, 'tip'],
    [-12.9, 3.6],
    [-13.3, -3.8],
    [-10.2, -10.8],
    [-4.6, -15],
    [1.8, -16.1],
    [8.4, -14],
    [12.6, -9.4, 'tip'],
    [6.6, -11.4],
    [0.6, -10.8],
    [-4.4, -6.6],
    [-6.8, 0],
    [-7.6, 6.4],
  ]);
  /** The deep back wall of the barrel, and the shadow where the face runs down into the trough. */
  const barrel = closed([
    [11.8 + lip, -3.2, 'tip'],
    [10.4, -6.2],
    [7.6, -7.2],
    [4.2, -5.2],
    [2.8, 0.4],
    [4.6, 6.2],
    [8.6, 10.4, 'tip'],
    [6.8, 5.4],
    [6.6, 0.4],
    [8.2, -3.2],
  ]);
  const trough = closed([
    [-6.4, SOLE - 0.7, 'tip'],
    [-3.6, 7],
    [-1.4, 1],
    [1, -3.6, 'tip'],
    [1.2, 2.6],
    [3.4, 7.6],
    [7.6, SOLE - 1.4],
    [10, SOLE - 0.7, 'tip'],
  ]);
  const run = (at: number) => 205 + 70 * ((p + at) % 1);
  /** Foam round the crest's box, each blob standing FOAM_OUT past its edge whatever its size. */
  const capped = (deg: number, r: number): [number, number, number] => {
    const a = (deg * Math.PI) / 180;
    const d = CREST.r + FOAM_OUT - r - FOAM_LINE;
    return [CREST.x + Math.cos(a) * d, CREST.y + Math.sin(a) * d, r];
  };
  const crest: [number, number, number][] = [
    capped(-150, 0.9 + k(0)),
    capped(-139, 1.4 + k(0.3)),
    capped(-124, 1.9 + k(0.6)),
    capped(-107, 2.3 + k(0.9)),
    capped(-88, 2.5 + k(0.2)),
    capped(-69, 2.6 + k(0.5)),
    capped(-50, 2.4 + k(0.8)),
    capped(-33, 2.1 + k(0.1)),
    capped(-18, 1.7 + k(0.4)),
    capped(-6, 1.2 + k(0.7) * 0.6),
  ];
  /** The claws of water the lip breaks into. */
  const claws = [0, 1, 2].map((i): Ribbon => {
    const [x, y] = [14.3 - i * 1.9 + lip, -5.4 - i * 0.5];
    const len = 3.6 - i * 0.7 + 0.5 * Math.sin(TAU * (p + i / 3));
    return {
      spine: [
        [x, y],
        [x - 0.5, y + len * 0.4],
        [x - 1.4, y + len * 0.75],
        [x - 2.5, y + len],
      ],
      widths: [1.15, 0.95, 0.6, 0],
    };
  });
  /** A foam blob `r` round at `x`, resting on the floor line. */
  const resting = (x: number, r: number): [number, number, number] => [x, WAVE_FOOT.base - r - FOAM_LINE, r];
  const base = [
    resting(12, 0.8 + k(0) * 0.4),
    resting(10.4, 1.3 + k(0.3)),
    resting(8, 1.5 + k(0.6)),
    resting(5.6, 1.1 + k(0.9)),
    resting(-9, 0.9 + k(0.2)),
    resting(-11.2, 1.1 + k(0.5)),
  ];
  const drips = [0, 1, 2].map((i) => {
    const t = (p + i / 3) % 1;
    return drop(11.4 - i * 1.6 + lip, -0.6 + t * 7, 0.75 * (1 - 0.4 * t), 95 + i * 8);
  });
  return [
    { d: body, fill: 'fx', stroke: { color: 'fxLine', width: BODY_LINE } },
    ...fill('waterDeep', trough),
    ...fill('fxHot', lit),
    ...fill('fxLine', barrel),
    ...fill('waterDeep', ribbonPath(curl(5.6, 150, 262, 0.8)), ribbonPath(curl(3.9, 120, 250, 0.5))),
    // Water running up the back and over the crest.
    ...fill(
      'fx',
      ribbonPath(curl(15, run(0) - 50, run(0) + 10, 0.55)),
      ribbonPath(curl(12, run(0.5) - 60, run(0.5), 0.6)),
    ),
    ...fill(
      'waterRim',
      ribbonPath(curl(8.6, run(0.2) - 65, run(0.2) + 5, 0.5)),
      ribbonPath(curl(10.2, run(0.7) - 50, run(0.7) + 15, 0.4)),
    ),
    ...fill(
      'fxCore',
      ribbonPath(curl(17.6, 192, 226, 0.5)),
      ribbonPath(curl(13.6, run(0.35) - 26, run(0.35) + 4, 0.45)),
    ),
    ...fill('fxLine', ...claws.map((c) => ribbonPath(c, FOAM_LINE))),
    ...foam(crest, FOAM_LINE),
    ...fill('fxCore', ...claws.map((c) => ribbonPath(c))),
    ...foam(base, FOAM_LINE),
    ...dropShapes(drips, 0.28),
  ];
});

/**
 * The swell she raises while she powers up: a mound of water on the floor round her feet (origin on the floor, y down,
 * about 13 wide and 4 high at scale 1) with a foam rim, a ring spreading over it and drops rising off it.
 */
export const swells: PathShape[][] = PHASES.map((p) => {
  const h = (at: number) => 0.3 * Math.sin(TAU * (p + at));
  const top: OutlinePt[] = [
    [-6.8, 0.3, 'tip'],
    [-5.6, -1.7 + h(0)],
    [-3.6, -3.1 + h(0.25)],
    [-1.2, -3.5 + h(0.5)],
    [1.4, -3.7 + h(0.75)],
    [3.9, -3 + h(0)],
    [5.8, -1.6 + h(0.25)],
    [6.8, 0.3, 'tip'],
  ];
  const rim: [number, number, number][] = top.slice(1, -1).flatMap(([x, y], i) => {
    const r = 0.62 + 0.16 * Math.sin(TAU * (p + i * 0.37));
    return [
      [x, y + 0.25, r] as [number, number, number],
      [x + 1.05, y + 0.1, r * 0.72] as [number, number, number],
    ];
  });
  const rising = [
    [-5, 0, 0.46],
    [-1.9, 0.35, 0.36],
    [2.2, 0.6, 0.42],
    [5, 0.85, 0.5],
  ].map(([x, at, r]) => {
    const t = (p + at!) % 1;
    return drop(x! * (1 + 0.12 * t), -4.1 - t * 3.6, r! * (1 - 0.45 * t), -90, 1.8);
  });
  const ring = 2 + p * 3;
  return [
    { d: closed(top), fill: 'fx', stroke: { color: 'fxLine', width: 0.36 } },
    ...fill('waterDeep', crescent(0.6, -0.4, 5.6, -30, 130, 1.1, 0.7)),
    ...fill('fxHot', circle(-1, -1.75, 3.9, 0.95)),
    ...fill('fx', circle(-0.9, -1.65, ring * 0.72, ring * 0.17)),
    ...fill('fxHot', circle(-0.9, -1.62, ring * 0.72 - 0.4, Math.max(0.1, ring * 0.17 - 0.14))),
    ...fill('fxCore', circle(-3, -2.05, 0.95, 0.2), circle(-1.5, -2.3, 0.35, 0.13)),
    ...foam(rim, 0.22),
    ...dropShapes(rising, 0.2),
  ];
});

/** The water in her symbol table, under the names of Fireboy's fire so the clips they share draw it. */
export const waterSymbols: Record<string, ArtSymbol> = {
  ...drawings('fxJet', streams, 24),
  ...drawings('fxBall', splashes, 30),
  fxFlame: { loop: PHASES.map((_, i) => `fxJet${i}`), fps: 20 },
  /** Tidal Wave, the Final Smash's wave at world scale. */
  ...drawings('fxWave', waves, 15),
  /** The swell of water she raises round her feet while Tidal Wave powers up. */
  ...drawings('fxSwell', swells, 12),
};
