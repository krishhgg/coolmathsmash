import type { ArtSymbol, Paint, PathShape } from '../../../render/rig/types';
import { CONVEYOR } from '../finalSmash';
import { KEY_LIGHT } from '../../../render/rig/shade';
import { SMOKE, billows, blob, drip, embers, flames } from './effects';
import { ellipse, inked, lit, moved, resize, rrect, shadow } from './parts';
import { bricks, voussoirs } from './props';

/**
 * Conveyor Oven's props (../finalSmash.ts), drawn from scratch: a dark ink outline under every fill, the shared light
 * from the upper left, and the fire, smoke, flour and cheese of effects.ts. The belt and the flour cloud are rig symbols on his effect
 * bones; the brick oven is the `papa-louie/oven` entity's flipbook, drawn over the fighters so it hides its catch.
 */

const n = (v: number) => String(Math.round(v * 1000) / 1000);
const line = (d: string, color: string, width: number): PathShape => ({ d, stroke: { color, width } });

/** A fill fading by `alpha` stops from the top (`y0`) to the bottom (`y1`). */
const fade = (color: string, y0: number, y1: number, top: number, bottom: number): Paint => ({
  type: 'linear',
  x0: 0,
  y0,
  x1: 0,
  y1,
  stops: [
    { offset: 0, color, alpha: top },
    { offset: 1, color, alpha: bottom },
  ],
});

// --- The belt -------------------------------------------------------------------------------------------

/** Belt length: from its near end, 4 units in front of Papa, past the catch's far edge 60 units out. */
export const BELT = { x: 4, length: 58, top: -1.0, bottom: 2.6 };
const R = (BELT.bottom - BELT.top) / 2;
/** Tread spacing on the belt's top run. */
const TREAD = 1.6;

/**
 * The pizza conveyor seen from the side, its near end at the origin and running down +x, the top of the belt just
 * above the floor line and its frame sunk into the floor: a black rubber belt round two steel end rollers, a red
 * side panel with bolts and a checked cream trim. `shift` moves the treads along the top run (the rolling loop).
 */
function beltDrawing(shift: number): PathShape[] {
  const L = BELT.length;
  const mid = (BELT.top + BELT.bottom) / 2;
  const treads: PathShape[] = [];
  for (let x = 2.2 + (((shift % TREAD) + TREAD) % TREAD); x < L - 2.2; x += TREAD)
    treads.push({
      d: `M${n(x)} ${n(BELT.top + 0.06)}L${n(x + 0.42)} ${n(BELT.top + 0.06)}L${n(x + 0.86)} ${n(BELT.top + 0.52)}L${n(x + 0.44)} ${n(BELT.top + 0.52)}Z`,
      fill: 'beltHi',
    });
  const spin = ((shift / TREAD) * Math.PI) / 2;
  const rollers = [R, L - R].flatMap((x): PathShape[] => {
    const drum = ellipse(x, mid, R - 0.38, R - 0.38);
    return [
      { d: drum, fill: 'steel', stroke: { color: 'line', width: 0.14 } },
      ...lit(drum, 'steel', shadow(0.42), [0.2, KEY_LIGHT, 60]),
      // Holes through the drum, turning with the belt.
      ...[0, 1, 2, 3].map((i): PathShape => {
        const a = spin + (i * Math.PI) / 2;
        return { d: ellipse(x + Math.cos(a) * 0.74, mid + Math.sin(a) * 0.74, 0.2, 0.2), fill: 'steelLo' };
      }),
      { d: ellipse(x, mid, 0.34, 0.34), fill: 'steelLo' },
      { d: ellipse(x - 0.06, mid - 0.08, 0.2, 0.2), fill: 'steelHi' },
    ];
  });
  const [x0, x1] = [R + 0.6, L - R - 0.6];
  const [y0, y1] = [BELT.top + 0.62, BELT.bottom - 0.5];
  const bolts: PathShape[] = [];
  const checks: PathShape[] = [];
  for (let x = 6.5; x < L - 5; x += 6.4)
    bolts.push(
      { d: ellipse(x, mid + 0.42, 0.27, 0.27), fill: 'steelLo' },
      { d: ellipse(x - 0.05, mid + 0.36, 0.17, 0.17), fill: 'steelHi' },
    );
  // A checked tablecloth's trim along the top of the panel.
  for (let x = x0 + 0.5; x < x1 - 1; x += 1.6)
    checks.push({ d: rrect(x, y0 + 0.14, x + 0.8, y0 + 0.5, 0.04), fill: 'trim' });
  return inked(
    [[rrect(0, BELT.top, L, BELT.bottom, R), 'belt']],
    [
      { d: rrect(x0, y0, x1, y1, 0.35), fill: 'beltFrame' },
      { d: rrect(x0, y1 - 0.62, x1, y1, 0.3), fill: 'beltFrameLo' },
      ...checks,
      { d: rrect(x0 + 0.3, y0 + 0.66, x1 - 0.3, y0 + 0.8, 0.07), fill: 'scarfHi' },
      ...bolts,
      ...treads,
      ...rollers,
    ],
  );
}

/** The belt standing still, and three drawings a third of a tread apart for the rolling loops. */
export const beltStill = beltDrawing(0);
const beltSteps = [0, 1, 2].map((i) => beltDrawing((i * TREAD) / 3));

// --- The flour cloud ------------------------------------------------------------------------------------

/** Where the flour cloud's bone sits, from Papa's feet: just in front of the belt's near end. */
export const FLOUR_X = 6;

/**
 * A cloud from x0 to x1 standing on `bottom`: its top edge rises from `low` at the ends to `high` in the middle in
 * billows `step` apart (shifted by `phase` of a step) puffing out by `amp`. Its silhouette is one path, so its
 * translucent fill never doubles up where billows overlap. `lit` is the light on the billows, a rim `rim` thick that
 * runs along the top of each and tapers away at its ends.
 */
function cloud(
  x0: number,
  x1: number,
  low: number,
  high: number,
  bottom: number,
  step: number,
  amp: number,
  phase: number,
  rim: number,
): { d: string; lit: string[] } {
  const top = (x: number) =>
    low + (high - low) * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)))) ** 0.6;
  const xs: number[] = [x0];
  for (let x = x0 + step * (0.4 + phase * 0.6); x < x1 - step * 0.5; x += step) xs.push(x);
  xs.push(x1);
  let d = `M${n(x0)} ${n(bottom)}C${n(x0 - 1.6)} ${n(bottom)} ${n(x0 - 1.8)} ${n(top(x0))} ${n(x0)} ${n(top(x0))}`;
  const lit: string[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i]!;
    const b = xs[i + 1]!;
    const bump = amp * (0.7 + 0.3 * Math.sin(i * 2.3 + phase * 6.3)) * Math.min(1, (b - a) / step);
    const [up, over] = [top(a) - bump * 1.3, top(b) - bump * 1.3];
    d += `C${n(a)} ${n(up)} ${n(b)} ${n(over)} ${n(b)} ${n(top(b))}`;
    // Back the way it came a little lower, and further in on the side away from the light.
    lit.push(
      `M${n(a)} ${n(top(a))}C${n(a)} ${n(up)} ${n(b)} ${n(over)} ${n(b)} ${n(top(b))}C${n(b - rim * 0.4)} ${n(over + rim * 1.1)} ${n(a + rim * 1.6)} ${n(up + rim * 1.9)} ${n(a)} ${n(top(a))}Z`,
    );
  }
  d += `C${n(x1 + 1.8)} ${n(top(x1))} ${n(x1 + 1.6)} ${n(bottom)} ${n(x1)} ${n(bottom)}Z`;
  return { d, lit };
}

/**
 * The cloud of flour the belt throws up as it lurches into motion, from its bone (on the floor, FLOUR_X in front of
 * Papa) down +x along the belt, rising over House of Boom's box line, 11 up from 16 to 47 forward (moves are y up, the
 * rig y down). Translucent, so the foes on the belt show through it. `k` (0-2) picks the billow drawing.
 */
function flourDrawing(k: number): PathShape[] {
  const phase = k / 3;
  const back = cloud(0, 52, -6.5, -14.2, -0.2, 6.5, 2.6, phase, 0.42);
  const front = cloud(3, 49, -4.5, -8.5, -0.2, 5.5, 1.6, 1 - phase, 0.32);
  const motes = Array.from({ length: 14 }, (_, i): PathShape => {
    const t = (i * 0.618 + phase * 0.3) % 1;
    const r = 0.13 + (i % 3) * 0.05;
    const y = -9.5 - 8.5 * Math.sin(Math.PI * t) - ((i * 7) % 5) * 0.5 - phase;
    return { d: ellipse(1 + 50 * t, y, r, r), fill: 'flourHi' };
  });
  return [
    { d: back.d, fill: fade('flour', -17, 0, 0.72, 0.2) },
    ...back.lit.map((d) => ({ d, fill: 'flourHi' })),
    { d: front.d, fill: fade('flourHi', -10, 0, 0.56, 0.05) },
    ...front.lit.map((d) => ({ d, fill: 'flour' })),
    ...motes,
  ];
}

const flourSteps = [0, 1, 2].map(flourDrawing);

// --- The brick oven -------------------------------------------------------------------------------------

/** The oven's size, about its floor centre: wide and tall enough to hide a held foe from Papa's hands outwards. */
export const OVEN = { half: 8.5, wall: -10.5, top: -19.5, mouth: 4.4, mouthTop: -8.8 };

/** An arch from x0 to x1 standing on `base`, its crown at `top`. */
function arch(x0: number, x1: number, base: number, top: number): string {
  const r = (x1 - x0) / 2;
  const c = x0 + r;
  const spring = top + r * 0.85;
  return `M${n(x0)} ${n(base)}L${n(x0)} ${n(spring)}C${n(x0)} ${n(spring - r * 0.9)} ${n(c - r * 0.55)} ${n(top)} ${n(c)} ${n(top)}C${n(c + r * 0.55)} ${n(top)} ${n(x1)} ${n(spring - r * 0.9)} ${n(x1)} ${n(spring)}L${n(x1)} ${n(base)}Z`;
}

const HEARTH = -1.4;
const dome = `M${-OVEN.half} ${HEARTH}L${-OVEN.half} ${OVEN.wall}C${-OVEN.half} -15.4 -4.7 ${OVEN.top} 0 ${OVEN.top}C4.7 ${OVEN.top} ${OVEN.half} -15.4 ${OVEN.half} ${OVEN.wall}L${OVEN.half} ${HEARTH}Z`;
const chimney = rrect(2.7, -23.2, 5.7, -15, 0.3);
const chimneyCap = rrect(2.2, -24.1, 6.2, -22.7, 0.35);
const hearth = rrect(-9.8, HEARTH - 0.3, 9.8, 0.35, 0.45);
const rim = arch(-OVEN.mouth - 1.3, OVEN.mouth + 1.3, HEARTH, OVEN.mouthTop - 1.3);
const mouth = arch(-OVEN.mouth, OVEN.mouth, HEARTH, OVEN.mouthTop);

/** Mortar lines: courses round the dome, with staggered joints. */
const mortar: PathShape[] = (() => {
  const out: PathShape[] = [];
  const courses = [-4.2, -7.2, -10.4, -13.4, -16.2, -18.3];
  courses.forEach((y, i) => {
    const half =
      y > OVEN.wall
        ? OVEN.half
        : OVEN.half * Math.sqrt(Math.max(0, 1 - ((y - OVEN.wall) / (OVEN.top - OVEN.wall)) ** 2));
    const inner = y > OVEN.mouthTop - 1.6 ? OVEN.mouth + 1.5 : 0;
    const segs = inner
      ? [
          [-half + 0.3, -inner],
          [inner, half - 0.3],
        ]
      : [[-half + 0.3, half - 0.3]];
    for (const [a, b] of segs) out.push(line(`M${n(a!)} ${n(y)}L${n(b!)} ${n(y)}`, 'brickLo', 0.13));
    const below = i ? courses[i - 1]! : HEARTH;
    for (let x = -half + 1.6 + (i % 2) * 1.6; x < half - 0.8; x += 3.2) {
      if (inner && Math.abs(x) < inner) continue;
      out.push(line(`M${n(x)} ${n(below - 0.1)}L${n(x)} ${n(y + 0.1)}`, 'brickLo', 0.12));
    }
  });
  return out;
})();

/** A glow round (x, y), `r` out, from `color` at `alpha` to nothing. */
const glow = (x: number, y: number, r: number, color: string, alpha: number): PathShape => ({
  d: ellipse(x, y, r, r),
  fill: {
    type: 'radial',
    cx: x,
    cy: y,
    r,
    stops: [
      { offset: 0, color, alpha },
      { offset: 1, color, alpha: 0 },
    ],
  },
});

/** The fire inside the open mouth, over its bed of coals, at `phase` (0-1) of its flicker. */
const fire = (phase: number): PathShape[] => [
  { d: mouth, fill: 'ovenDark' },
  glow(0, HEARTH - 1.6, 4.3, 'flame', 0.6),
  ...[-2.9, -1.2, 0.6, 2.4].map((x, i): PathShape => ({
    d: ellipse(x, HEARTH - 0.3, 1.1, 0.42),
    fill: i % 2 ? 'flakesLo' : 'ironLo',
  })),
  ...flames(
    [
      [-2.5, 1.9, 3.1, -0.4],
      [2.6, 1.8, 2.8, 0.4],
      [-0.9, 2, 4.4, 0.2],
      [1, 1.9, 5.2, -0.1],
    ],
    HEARTH,
    phase,
  ),
  ...embers([
    [-3, -6.4 - phase, 0.16],
    [2.8, -5.6 - phase, 0.2],
    [0.2, -8 + phase, 0.13],
  ]),
];

/** The iron door over the mouth: strap hinges, a handle, and a round window onto the fire, `heat` (1-2) as hot. */
function door(heat: number): PathShape[] {
  const d = arch(-OVEN.mouth - 0.3, OVEN.mouth + 0.3, HEARTH, OVEN.mouthTop - 0.3);
  const w = 1.5;
  const y = -5.4;
  return [
    ...inked(
      [[d, 'iron']],
      [
        ...lit(d, 'iron', shadow(1.3), [0.32, KEY_LIGHT, 60]),
        ...[-3.1, -7.1].flatMap((at): PathShape[] => [
          {
            d: `M4.5 ${n(at - 0.36)}L1.5 ${n(at - 0.2)}C0.9 ${n(at - 0.16)} 0.9 ${n(at + 0.16)} 1.5 ${n(at + 0.2)}L4.5 ${n(at + 0.36)}Z`,
            fill: 'ironLo',
          },
          { d: ellipse(3.8, at, 0.2, 0.2), fill: 'ironHi' },
          { d: ellipse(2.4, at, 0.16, 0.16), fill: 'ironHi' },
        ]),
        { d: ellipse(0, y, w + 0.5, w + 0.5), fill: 'ironLo' },
        { d: ellipse(-0.08, y - 0.1, w + 0.34, w + 0.34), fill: 'ironHi' },
        { d: ellipse(0, y, w, w), fill: 'ovenDark' },
        {
          d: `M${n(-w * 0.92)} ${n(y + 0.62)}C${n(-w * 0.6)} ${n(y - 0.9 * heat)} ${n(-w * 0.3)} ${n(y + 0.1)} 0 ${n(y - 0.85 * heat)}C${n(w * 0.3)} ${n(y)} ${n(w * 0.7)} ${n(y - 0.7 * heat)} ${n(w * 0.92)} ${n(y + 0.62)}C${n(w * 0.6)} ${n(y + w * 1.08)} ${n(-w * 0.6)} ${n(y + w * 1.08)} ${n(-w * 0.92)} ${n(y + 0.62)}Z`,
          fill: 'flame',
        },
        {
          d: `M${n(-w * 0.62)} ${n(y + 0.8)}C${n(-w * 0.3)} ${n(y - 0.3 * heat)} ${n(w * 0.25)} ${n(y - 0.3 * heat)} ${n(w * 0.62)} ${n(y + 0.8)}C${n(w * 0.4)} ${n(y + w * 0.94)} ${n(-w * 0.4)} ${n(y + w * 0.94)} ${n(-w * 0.62)} ${n(y + 0.8)}Z`,
          fill: 'flameHi',
        },
        // A glint across the glass, and the handle.
        { d: 'M-1.1 -5.7C-0.9 -6.3 -0.5 -6.6 0 -6.7C-0.4 -6.4 -0.7 -6 -0.8 -5.5Z', fill: 'flourHi' },
        { d: rrect(-3.7, -6.6, -3.1, -4.1, 0.3), fill: 'ironLo' },
        { d: rrect(-3.66, -6.5, -3.36, -4.3, 0.15), fill: 'ironHi' },
      ],
      0.16,
    ),
    ...(heat > 1 ? [glow(0, y + 0.2, 3.4 * heat, 'flameHi', 0.42)] : []),
  ];
}

/** Smoke billowing out of the chimney, `k` steps into its rise: plain, or in the color of what went in (SMOKE). */
function smoke(k: number, of = 'smoke', s = 1): PathShape[] {
  const at: [number, number, number][] = [
    [4.2, -25.4, 1],
    [5.2, -26.5, 1.2],
    [3.6, -27.4, 1.35],
    [5.4, -28.8, 1.5],
    [3.9, -30, 1.15],
  ];
  return billows(
    at.map(([x, y, r], i) => [x + ((k + i) % 2) * 0.4, y - k * 0.7, r * s] as const),
    SMOKE[of],
    0.14,
  );
}

/** The oven itself: hearth, dome, mortar, chimney and the stone rim round the mouth. */
const body: PathShape[] = inked(
  [
    [hearth, 'stone'],
    [chimney, 'brick'],
    [chimneyCap, 'stone'],
    [dome, 'brick'],
  ],
  [
    ...bricks(
      [
        [2.9, -21.9, true],
        [4, -20.7, false],
        [2.9, -19.4, false],
      ],
      1.3,
      0.85,
    ),
    { d: rrect(4.6, -22.7, 5.7, -15.2, 0.2), fill: 'brickLo' },
    { d: dome, fill: 'brick' },
    // Bricks fired a little lighter or darker than the rest, on the courses of the mortar.
    ...bricks(
      [
        [-8.3, -7, true],
        [-6.7, -4, false],
        [-8.2, -10.2, false],
        [-5.1, -10.2, true],
        [-1.9, -13.2, false],
        [-6.5, -13.2, true],
        [-4.9, -15.9, true],
        [1.4, -13.2, false],
        [-1.7, -16.1, true],
        [4.5, -10.2, false],
        [6, -4, false],
      ],
      2.7,
      2.5,
    ),
    ...mortar,
    ...lit(dome, 'brick', [2.3, 4, 64], [0.62, KEY_LIGHT, 52]),
    ...lit(hearth, 'stone', shadow(0.5), [0.2, -90, 60]),
    ...lit(chimneyCap, 'stone', shadow(0.4), [0.2, -90, 60]),
  ],
);
const rimShapes: PathShape[] = inked(
  [[rim, 'stoneLo']],
  [
    ...voussoirs(OVEN.mouthTop + OVEN.mouth * 0.85, OVEN.mouth + 0.05, OVEN.mouth + 1.2, 9, 0.98),
    ...[0, 1].flatMap((i) => {
      const y = HEARTH - 0.1 - i * 1.85;
      return [
        { d: rrect(-OVEN.mouth - 1.2, y - 1.7, -OVEN.mouth, y, 0.12), fill: 'stoneHi' },
        { d: rrect(OVEN.mouth, y - 1.7, OVEN.mouth + 1.2, y, 0.12), fill: 'stoneLo' },
      ];
    }),
  ],
  0.14,
);

/** The oven open, its fire burning in the mouth. */
const open = (k: number): PathShape[] => [...body, ...rimShapes, ...fire(k / 3)];
/** The oven shut, baking. */
const shut = (glow: number): PathShape[] => [...body, ...rimShapes, ...door(glow)];

/**
 * The blast: the door flung open against the oven's front, and a fireball bursting out of the mouth forwards with
 * flame tongues licking out of it. `k` (0-1) grows it.
 */
function blast(k: number): PathShape[] {
  const s = 1 + k * 0.25;
  const flung = rrect(OVEN.mouth + 1.2, OVEN.mouthTop - 0.3, OVEN.mouth + 2.4, HEARTH - 0.1, 0.4);
  // Rolling lobes, small at the mouth and big at the front, hotter towards their middle.
  const lobes = [
    [4.4, -5.2, 2.6],
    [7.6, -8.6, 3.3],
    [8, -3.9, 2.6],
    [11.4 * s, -10.4, 3.7],
    [12, -4.6, 3.2],
    [15.6 * s, -8.2, 3.8],
    [15.2 * s, -4.4, 3],
    [18.6 * s, -5.9, 2.7],
  ] as const;
  const layer = (fill: string, grow: number, dx: number): PathShape[] =>
    lobes.map(([x, y, r]) => ({
      d: ellipse(
        x - dx,
        Math.min(y, HEARTH - Math.max(0.2, r * grow)),
        Math.max(0.2, r * grow),
        Math.max(0.2, r * grow * 0.95),
      ),
      fill,
    }));
  // The jet at its heart, from the mouth out to the front, `w` as wide: it bulges as it rolls.
  const plume = (w: number) => {
    const out = 3.6 + 14.2 * s * (0.55 + 0.45 * w);
    const spine: [number, number, number][] = [
      [3.4, -4, 1.3],
      [6.6, -6.2, 2.7],
      [9.2, -6.6, 2.3],
      [11.8 * s, -7.8, 3.5],
      [out - 2.4, -7, 2.4],
    ];
    const top = spine.map(([x, y, r]) => [x, y - r * w] as const);
    const low = spine.map(([x, y, r]) => [x, Math.min(HEARTH - 0.6, y + r * w * 0.95)] as const);
    return blob([...top, [out, -6.4], ...low.reverse()]);
  };
  // Tongues whipping off the top and the front of it.
  const licks = [
    [9, -11.2, 1.7, 3.6 + k * 1.4, -28],
    [13.6 * s, -13, 1.9, 4.2 + k * 1.6, 12],
    [17.6 * s, -10.6, 1.8, 4 + k * 1.4, 44],
    [20.2 * s, -7, 1.6, 3.6 + k, 74],
  ].map(([x, y, w, h, turn]): string => {
    const a = (turn! * Math.PI) / 180;
    const at = (u: number, v: number) =>
      `${n(x! + u * Math.cos(a) + v * Math.sin(a))} ${n(y! + u * Math.sin(a) - v * Math.cos(a))}`;
    return `M${at(-w!, -1.2)}C${at(-w! * 0.9, h! * 0.4)} ${at(-w! * 0.1, h! * 0.5)} ${at(w! * 0.3, h!)}C${at(w! * 0.5, h! * 0.6)} ${at(w!, h! * 0.4)} ${at(w!, -1.2)}Z`;
  });
  return [
    ...body,
    ...rimShapes,
    { d: mouth, fill: 'ovenDark' },
    ...inked(
      [[flung, 'iron']],
      [
        {
          d: rrect(OVEN.mouth + 1.75, OVEN.mouthTop + 0.6, OVEN.mouth + 2.4, HEARTH - 0.4, 0.3),
          fill: 'ironLo',
        },
        {
          d: rrect(OVEN.mouth + 1.32, OVEN.mouthTop + 0.1, OVEN.mouth + 1.55, HEARTH - 0.6, 0.1),
          fill: 'ironHi',
        },
      ],
      0.14,
    ),
    ...layer('flakesLo', 1.09, 0),
    ...licks.map((d) => ({ d, fill: 'flameLo' })),
    ...layer('flameLo', 1, 0),
    ...layer('flame', 0.84, 0.3),
    { d: plume(1), fill: 'flameHi' },
    { d: plume(0.6), fill: 'flameCore' },
    ...embers([
      [8 * s, -15.6 - k, 0.34],
      [16.4 * s, -16.4 - k, 0.28],
      [21.6 * s, -11.6 - k, 0.38],
      [23 * s, -5.4, 0.24],
      [12 * s, -17.8 - k, 0.18],
      [24 * s, -8.6 - k, 0.18],
    ]),
  ];
}

/** Rising out of the floor and sinking back: the oven squashed or stretched about its floor centre. */
const squash = (shapes: PathShape[], sx: number, sy: number): PathShape[] => resize(shapes, sx, sy);
/** A rumble: the oven nudged sideways and squeezed a little. */
const rumble = (shapes: PathShape[], dx: number, s: number): PathShape[] =>
  moved(resize(shapes, 1 + s, 1 - s), dx, 0);

const drawings: Record<string, PathShape[]> = {
  ovenRise0: squash(open(0), 1.3, 0.22),
  ovenRise1: squash(open(1), 0.88, 1.14),
  ovenRise2: squash(open(0), 1.04, 0.96),
  ovenOpen0: open(0),
  ovenOpen1: open(1),
  ovenOpen2: open(2),
  ovenSlam: squash(shut(1), 1.06, 0.93),
  ovenShut: shut(1),
  ovenPepper: [...shut(1.2), ...smoke(0, 'pepper', 0.9)],
  // Melted cheese runs over the chimney's cap.
  ovenCheese: [
    ...shut(1.2),
    ...smoke(1, 'cheese', 0.9),
    ...drip(2.9, -24, 0.9, 2.6),
    ...drip(4.3, -24, 1.1, 4.2),
    ...drip(5.6, -24, 0.8, 1.9),
  ],
  ovenBake0: [...rumble(shut(1.3), -0.15, 0.01), ...smoke(0)],
  ovenBake1: [...rumble(shut(1.5), 0.15, -0.01), ...smoke(1)],
  ovenBake2: [...shut(1.4), ...smoke(2)],
  ovenShake0: [...rumble(shut(1.8), -0.45, 0.025), ...smoke(1, 'smoke', 1.2)],
  ovenShake1: [...rumble(shut(2), 0.45, -0.02), ...smoke(2, 'smoke', 1.3)],
  ovenBlast0: blast(0),
  ovenBlast1: blast(1),
  ovenSmoky: [...open(1), ...smoke(2, 'smoke', 1.4)],
  ovenSink0: squash(open(0), 1.1, 0.6),
  ovenSink1: squash(open(0), 1.3, 0.22),
  ovenGone: [],
};

/**
 * The oven's timeline over its age, which is the cinematic's frame (it is put out on frame 1): it bursts up, burns
 * open while the belt brings the catch in, slams shut on CONVEYOR.inOven, puffs Papa's pepper and Parmesan out of the
 * chimney, bakes and rumbles harder and harder, bursts open on CONVEYOR.blast, smokes and sinks away.
 */
function timeline(): string[] {
  const out: string[] = [];
  const put = (to: number, name: string | ((age: number) => string)) => {
    for (let age = out.length; age <= to; age++) out.push(typeof name === 'string' ? name : name(age));
  };
  const { inOven, blast: boom } = CONVEYOR;
  put(2, 'ovenRise0');
  put(4, 'ovenRise1');
  put(6, 'ovenRise2');
  put(inOven - 1, (a) => `ovenOpen${Math.floor(a / 4) % 3}`);
  put(inOven + 1, 'ovenSlam');
  put(TOPPINGS.pepper.lands - 1, 'ovenShut');
  put(TOPPINGS.pepper.lands + 5, 'ovenPepper');
  put(TOPPINGS.cheese.lands - 1, 'ovenShut');
  put(TOPPINGS.cheese.lands + 5, 'ovenCheese');
  put(boom - 13, (a) => `ovenBake${Math.floor(a / 5) % 3}`);
  put(boom - 1, (a) => `ovenShake${Math.floor(a / 2) % 2}`);
  put(boom + 7, (a) => (Math.floor((a - boom) / 2) % 2 ? 'ovenBlast1' : 'ovenBlast0'));
  put(boom + 15, 'ovenSmoky');
  put(boom + 18, 'ovenSink0');
  put(boom + 21, 'ovenSink1');
  put(CONVEYOR.cinematicFaf, 'ovenGone');
  return out;
}

/** The frames Papa lobs each topping and the frame it drops into the chimney (art/finalSmash.ts throws them). */
export const TOPPINGS = {
  pepper: { toss: 40, lands: 50 },
  cheese: { toss: 56, lands: 66 },
};

/** Where the chimney's mouth is, from the oven's floor centre (rig y down). */
export const CHIMNEY: [number, number] = [4.2, -24.1];

export const conveyorSymbols: Record<string, ArtSymbol> = {
  beltStill,
  beltStep0: beltSteps[0]!,
  beltStep1: beltSteps[1]!,
  beltStep2: beltSteps[2]!,
  /** The treads running forwards, away from Papa (the jolt), at 20 fps: a third of a tread every 3 frames. */
  beltFwd: { loop: ['beltStep0', 'beltStep1', 'beltStep2'], fps: 20 },
  /** The treads running back towards him (the catch riding in). */
  beltBack: { loop: ['beltStep2', 'beltStep1', 'beltStep0'], fps: 20 },
  flour0: flourSteps[0]!,
  flour1: flourSteps[1]!,
  flour2: flourSteps[2]!,
  /** The flour billowing, at 12 fps. */
  flour: { loop: ['flour0', 'flour1', 'flour2'], fps: 12 },
  ...drawings,
  /** The oven's whole cinematic, one drawing per frame of its age (fps 60 on the entity's age). */
  ovenFlipbook: { loop: timeline(), fps: 60 },
};
