import { transformPath } from '../../../render/rig/geometry';
import { SHADE_SIDE, band } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';
import { box, fade, needle, placed, placedAll, polar, star } from './draw';
import { billow } from './fx';
import { spiralBand } from './parts';
import { jet } from './props';
import { LINE, blob, capsule, ellipse, ink, inkedFill, poly, type Pt } from './shapes';

/**
 * Shell Ship, the Final Smash (src/fighters/snailbob/finalSmash.ts): Snail Bob's spaceship and its effects, drawn from
 * scratch in his games' Flash look like his Rocket Hover booster and crane remote. It is a stubby steel rocket with a
 * red nose and fins and a yellow and black hazard band, a porthole, a laser cannon under the nose, and a snail-shell
 * dome on its back in his costume's shell colours. Every drawing is in its own bone's space (y down), the ship
 * facing right with its middle at the origin.
 */

const fill = (d: string, paint: Paint): PathShape => ({ d, fill: paint });

/** The hull's length from the nozzle's lip to the nose tip, for the clips. */
export const SHIP_NOSE = 12.6;
export const SHIP_TAIL = -13.6;
/** The laser cannon's muzzle, in ship space. */
export const MUZZLE: Pt = [10.3, 4.35];

const HULL = blob([
  [-12, -2.7, true],
  [-8, -3.75],
  [0, -3.95],
  [7, -3.05],
  [11.2, -1.25],
  [SHIP_NOSE, 0.3],
  [11, 1.85],
  [6.5, 3.2],
  [0, 3.7],
  [-8, 3.5],
  [-12, 2.6, true],
]);
const NOSE = blob([
  [7.3, -2.95, true],
  [9.6, -2.25],
  [11.2, -1.25],
  [SHIP_NOSE, 0.3],
  [11, 1.85],
  [9.4, 2.6],
  [7.1, 3.15, true],
  [7.75, 1.6],
  [7.95, 0.1],
  [7.75, -1.5],
]);
const TOP_FIN = blob([
  [-6.4, -3.7, true],
  [-8.6, -6.1],
  [-11.2, -8.6],
  [-12.9, -8.8, true],
  [-12.7, -7.2],
  [-11.6, -2.8, true],
]);
const LOW_FIN = blob([
  [-6.8, 3.45, true],
  [-9.4, 5.8],
  [-11.8, 7.7],
  [-13.2, 7.7, true],
  [-12.8, 6.1],
  [-11.7, 2.6, true],
]);
const NOZZLE = poly([
  [-11.9, -2.15],
  [SHIP_TAIL, -2.9],
  [SHIP_TAIL, 2.9],
  [-11.9, 2.15],
]);
/** The hazard band round the hull behind the dome, cut to the hull's height there. */
const BAND: [number, number] = [-6.4, -4.7];
/** One of the band's black stripes, slanting across it from `y` on its back edge. */
const bandStripe = (y: number): string =>
  poly([
    [BAND[0], y],
    [BAND[1], y - 0.75],
    [BAND[1], y - 0.05],
    [BAND[0], y + 0.7],
  ]);
/** The snail-shell dome over the cockpit, sitting on the hull's back. */
const DOME = blob([
  [-8.4, -3.45, true],
  [-8.1, -6.6],
  [-6, -9.15],
  [-2.6, -10.25],
  [0.8, -9.45],
  [3.1, -7.1],
  [4.1, -3.5, true],
]);
const domePaint: Paint = {
  type: 'radial',
  cx: -0.6,
  cy: -8.6,
  r: 8,
  stops: [
    { offset: 0, color: 'shellHi' },
    { offset: 0.45, color: 'shell' },
    { offset: 1, color: 'shellLo' },
  ],
};
/** The ridged rim where the dome meets the hull, like the lip of his own shell. */
const RIM = blob([
  [-8.9, -3.1, true],
  [-8.6, -4.25],
  [-2.2, -4.55],
  [4.4, -4.15],
  [4.6, -3.05, true],
  [-2.2, -3.4],
]);
const PORT: Pt = [3.4, -0.35];

/** The ship itself, without its exhaust. */
const hull = (): PathShape[] => [
  { d: TOP_FIN, fill: 'knob', stroke: { color: 'knobLine', width: LINE * 1.6 } },
  fill(band(TOP_FIN, { towards: SHADE_SIDE, width: 0.8, spread: 95 }), 'knobLo'),
  { d: LOW_FIN, fill: 'knob', stroke: { color: 'knobLine', width: LINE * 1.6 } },
  fill(band(LOW_FIN, { towards: SHADE_SIDE, width: 0.8, spread: 95 }), 'knobLo'),
  {
    d: NOZZLE,
    fill: fade([0, -2.9], [0, 2.9], [0, 'steelLo'], [0.3, 'steel'], [0.6, 'steelLo'], [1, 'steelLine']),
    stroke: { color: 'steelLine', width: LINE * 1.6 },
  },
  ink(`M${SHIP_TAIL} -2.9L${SHIP_TAIL} 2.9`, LINE * 1.4),
  inkedFill(capsule([4.4, 3.45], [9.8, 4.35], 0.7, 0.62), 'steelLo', LINE * 1.4),
  {
    d: HULL,
    fill: fade(
      [0, -3.95],
      [0, 3.7],
      [0, 'steel'],
      [0.2, 'steelHi'],
      [0.45, 'steel'],
      [0.85, 'steelLo'],
      [1, 'steel'],
    ),
    stroke: { color: 'steelLine', width: LINE * 2.2 },
  },
  fill(
    poly([
      [BAND[0], -3.75],
      [BAND[1], -3.85],
      [BAND[1], 3.65],
      [BAND[0], 3.55],
    ]),
    'hazard',
  ),
  ...[-2.8, -1.2, 0.4, 2.0].map((y) => fill(bandStripe(y), 'hazardLo')),
  ink(`M${BAND[0]} -3.75L${BAND[0]} 3.55M${BAND[1]} -3.85L${BAND[1]} 3.65`, LINE * 0.8),
  { d: NOSE, fill: 'knob', stroke: { color: 'knobLine', width: LINE * 1.2 } },
  fill(band(NOSE, { towards: SHADE_SIDE, width: 1.3, spread: 95 }), 'knobLo'),
  fill(ellipse(9.6, -1.4, 1.2, 0.38, 22), 'gloss'),
  inkedFill(ellipse(PORT[0], PORT[1], 2.05, 2.05), 'steelLo', LINE * 1.4),
  {
    d: ellipse(PORT[0], PORT[1], 1.45, 1.45),
    fill: {
      type: 'radial',
      cx: PORT[0] - 0.5,
      cy: PORT[1] - 0.6,
      r: 2,
      stops: [
        { offset: 0, color: 'glassHi' },
        { offset: 1, color: 'glass' },
      ],
    },
  },
  fill(ellipse(PORT[0] - 0.55, PORT[1] - 0.55, 0.55, 0.3, -35), 'gloss'),
  ...[-10.6, -2.6, 0.2, 6.2].map((x) => inkedFill(ellipse(x, 1.0, 0.2, 0.2), 'steel', LINE * 0.5)),
  inkedFill(ellipse(MUZZLE[0], MUZZLE[1], 0.55, 0.55), 'laser', LINE * 0.8),
  fill(ellipse(-1.2, -2.35, 3.2, 0.34, 1), 'gloss'),
  inkedFill(DOME, domePaint, LINE * 2),
  ...placedAll(spiralBand(0.15, 2.75, 0.35, 1.15, 1.6, 70), -2.3, -6.55, 0.95),
  fill(ellipse(0.6, -8.4, 1.25, 0.42, 32), 'gloss'),
  inkedFill(RIM, 'lip', LINE * 1.4),
];

/** The booster's jet (props.ts) out of the ship's nozzle, `len` long and `w` half-wide there, its tip `lean` off centre. */
const exhaust = (len: number, w: number, lean: number): PathShape[] =>
  jet(len, w, lean).map(({ d, fill: paint }) => {
    // Turned a quarter clockwise, so it points back along -x, and moved to the nozzle's lip.
    const back = (x: number, y: number): Pt => [SHIP_TAIL + 0.2 - y, x];
    const turned = transformPath(d, { a: 0, b: 1, c: -1, d: 0, tx: SHIP_TAIL + 0.2, ty: 0 });
    if (typeof paint !== 'object' || paint.type !== 'radial') return { d: turned, fill: paint! };
    const [cx, cy] = back(paint.cx, paint.cy);
    return { d: turned, fill: { ...paint, cx, cy } };
  });

/** The ship with its exhaust: three cels for the flame's flicker. */
const ship1 = (): PathShape[] => [...exhaust(7.5, 2.2, 0.3), ...hull()];
const ship2 = (): PathShape[] => [...exhaust(9.2, 2.4, -0.45), ...hull()];
const ship3 = (): PathShape[] => [...exhaust(6.4, 2.05, 0.1), ...hull()];

/** How far behind the nozzle the swoop's streak reaches. */
export const TRAIL = 40;
/**
 * The swoop through the stage: the ship at full thrust, with a long white streak behind it, bright at the ship and
 * fading out at the far end, and speed lines over and under it.
 */
const streak = (len: number, h: number): string =>
  blob([
    [SHIP_TAIL + 1, -h, true],
    [SHIP_TAIL - len * 0.45, -h * 0.66],
    [SHIP_TAIL - len, 0, true],
    [SHIP_TAIL - len * 0.45, h * 0.66],
    [SHIP_TAIL + 1, h, true],
  ]);
const shipSwoop = (): PathShape[] => [
  {
    d: streak(TRAIL, 4.6),
    fill: fade(
      [SHIP_TAIL - TRAIL, 0],
      [SHIP_TAIL, 0],
      [0, 'smearLo', 0],
      [0.55, 'smearLo', 0.55],
      [1, 'smearLo', 0.9],
    ),
  },
  {
    d: streak(TRAIL * 0.8, 2.7),
    fill: fade(
      [SHIP_TAIL - TRAIL * 0.8, 0],
      [SHIP_TAIL, 0],
      [0, 'smear', 0],
      [0.5, 'smear', 0.7],
      [1, 'smear', 1],
    ),
  },
  ...(
    [
      [-26, -5.5, -4, -6.2, 0.5],
      [-22, 5.6, -2, 6.3, 0.5],
      [-35, 2.4, -14, 2.9, 0.34],
      [-31, -2.6, -11, -3.0, 0.34],
    ] as const
  ).flatMap(([x0, y0, x1, y1, w]) => [
    fill(needle([SHIP_TAIL + x0, y0], [SHIP_TAIL + x1, y1], w + 0.24), 'smearLo'),
    fill(needle([SHIP_TAIL + x0 + 1, y0], [SHIP_TAIL + x1, y1], w), 'smear'),
  ]),
  ...exhaust(10.5, 2.6, 0),
  ...hull(),
];

/** The laser's length in its own space: the clips stretch it (sx) to reach the target. */
export const BEAM = 10;
/**
 * The laser: a cyan beam from the muzzle at the origin along +x, BEAM long, white-hot down the middle, with a flare
 * round the muzzle. The clips turn and stretch it onto the victim.
 */
const beamPath = (h: number): string =>
  blob([
    [0, -h * 0.78, true],
    [BEAM, -h, true],
    [BEAM, h, true],
    [0, h * 0.78, true],
  ]);
const laser = (): PathShape[] => [
  {
    d: box(0, -2.3, BEAM, 2.3),
    fill: fade(
      [0, -2.3],
      [0, 2.3],
      [0, 'laserLo', 0],
      [0.35, 'laserLo', 0.5],
      [0.65, 'laserLo', 0.5],
      [1, 'laserLo', 0],
    ),
  },
  fill(beamPath(1.3), 'laserLo'),
  fill(beamPath(0.92), 'laser'),
  fill(beamPath(0.4), 'laserHi'),
];

/** A soft light of radius `r` round the origin, gone at its edge. */
const glow = (r: number, color: string): PathShape => ({
  d: ellipse(0, 0, r, r),
  fill: {
    type: 'radial',
    cx: 0,
    cy: 0,
    r,
    stops: [
      { offset: 0, color, alpha: 0.75 },
      { offset: 1, color, alpha: 0 },
    ],
  },
});
/** The laser charging at the muzzle (origin): a cyan ball with sparks, scaled up by the clips as it builds. */
const charge = (): PathShape[] => [
  glow(2.5, 'laser'),
  fill(star([2.1, 1.3], 6, 0.72, -78), 'laserLo'),
  fill(star([1.8, 1.1], 6, 0.66, -78), 'laser'),
  fill(ellipse(0, 0, 0.8, 0.8), 'laserHi'),
];

/** Where the laser lands: a cyan splash at the origin. */
const zap = (): PathShape[] => [
  glow(4.8, 'laser'),
  fill(star([4.3, 2.6, 3.6, 2.3], 9, 1.5), 'laserLo'),
  fill(star([3.8, 2.2, 3.1, 1.95], 9, 1.25), 'laser'),
  fill(star([2.3, 1.4, 1.9, 1.2], 9, 0.85), 'laserHi'),
  ...[-150, -35, 25, 140].map((deg) => fill(needle(polar(5.6, deg), polar(3.6, deg), 0.4), 'laser')),
];

/**
 * The final blast, centred on the origin: a Flash-style explosion, a jagged orange star over a red one with a pale
 * hot core and puffs of smoke round it, about 14 units across.
 */
const shipBlast = (): PathShape[] => [
  ...billow(
    [18, 74, 128, 182, 240, 300].map((deg, i) => [...polar(5.3, deg), 2.2 + (i % 2) * 0.45] as const),
    0.36,
  ),
  glow(8.6, 'flame'),
  fill(star([8.4, 5.6, 7.2, 5.2], 11, 3.9, -96), 'powLine'),
  fill(star([7.9, 5.2, 6.7, 4.8], 11, 3.7, -96), 'flameLo'),
  fill(star([6.4, 4.2, 5.4, 3.9], 11, 3.0, -96), 'flame'),
  fill(star([4.7, 3.1, 4.0, 2.9], 11, 2.2, -96), 'flameHi'),
  fill(star([2.9, 1.9, 2.4, 1.8], 11, 1.35, -96), 'flameCore'),
  ...[-148, -118, -62, -24, 34, 150].map((deg, i) =>
    fill(needle(polar(9.6 - (i % 2), deg), polar(7.4, deg), 0.5), 'flameHi'),
  ),
];

/** The blast going out: a loose cloud opening up, lit from inside by the last of the fire, and embers. */
const shipBlastFade = (): PathShape[] => [
  ...billow(
    [
      [-3.9, 1.6, 2.5],
      [3.7, 1.9, 2.4],
      [-1.4, -2.9, 2.7],
      [1.7, -2.5, 2.6],
      [-5.0, -2.4, 1.9],
      [5.0, -2.0, 2.0],
      [0.0, 1.4, 2.1],
    ],
    0.36,
  ),
  glow(4.6, 'flame'),
  ...(
    [
      [-6.4, -6.2, 1.0],
      [6.8, -5.4, 0.85],
      [0.8, 5.6, 0.8],
      [-7.2, 3.6, 0.7],
      [2.6, -7.0, 0.6],
    ] as const
  ).flatMap(([x, y, r]) => [
    fill(placed(star([r * 1.35, r], 4, r * 0.42, 10), x, y), 'flameLo'),
    fill(placed(star([r, r * 0.7], 4, r * 0.3, 10), x, y), 'flameHi'),
  ]),
];

/** The ship and everything it fires, each drawn on its first use. */
export const shipSymbols = {
  ship1,
  ship2,
  ship3,
  shipSwoop,
  laser,
  charge,
  zap,
  shipBlast,
  shipBlastFade,
};
