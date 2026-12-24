import { band, inked, KEY_LIGHT, RIM_SIDE, SHADE_SIDE } from '../../../render/rig/shade';
import type { ArtSymbol, ColorRef, Paint, PathShape } from '../../../render/rig/types';
import { area, box, fade, line, lined, n, needle, placed } from './draw';
import { swoosh } from './fx';
import { arc, blob, capsule, ellipse, poly, type Pt } from './shapes';

/**
 * His construction gear, lit from the upper left like everything else: painted steel with chipped edges, turned steel,
 * hazard paint, sawn wood and a booster. Each prop is drawn in its own bone's space (y down).
 */

/** Paint worn through to steel along an edge: the bare metal, dark along its upper side. */
const chip = (x: number, y: number, w: number, h: number): PathShape[] => {
  const at = (dy: number) =>
    poly([
      [x, y + dy],
      [x + w * 0.3, y + dy + h * 0.15],
      [x + w * 0.55, y + dy - h * 0.1],
      [x + w, y + dy + h * 0.1],
      [x + w * 0.78, y + dy + h],
      [x + w * 0.42, y + dy + h * 0.7],
      [x + w * 0.16, y + dy + h * 0.9],
    ]);
  return [area(at(-0.06), 'steelLine'), area(at(0), 'steel')];
};
/** A domed bolt head with its shadow. */
const bolt = (x: number, y: number, r: number, ring: ColorRef = 'steelLine'): PathShape[] => [
  area(ellipse(x + r * 0.22, y + r * 0.28, r * 1.28, r * 1.28), ring),
  area(ellipse(x, y, r, r), 'steelLo'),
  area(ellipse(x - r * 0.12, y - r * 0.14, r * 0.78, r * 0.76), 'steel'),
  area(ellipse(x - r * 0.32, y - r * 0.38, r * 0.34, r * 0.24, -30), 'steelHi'),
];
/** Slanted hazard stripes across a band from (x0, y0) to (x1, y1), cut to it. */
function stripes(x0: number, y0: number, x1: number, y1: number, pitch: number, slant: number): PathShape[] {
  const out: PathShape[] = [];
  const cut = (x: number) => Math.max(x0, Math.min(x1, x));
  for (let x = x0 - slant; x < x1 + slant; x += pitch) {
    const w = pitch * 0.5;
    const [a, b, c, d] = [cut(x + slant), cut(x + slant + w), cut(x + w), cut(x)];
    if (b - a + (c - d) < 0.05) continue;
    // Where the band's end cuts a stripe short, its edge runs straight down that end.
    out.push(
      area(
        poly([
          [a, y0],
          [b, y0],
          [c, y1],
          [d, y1],
        ]),
        'hazardLo',
      ),
    );
  }
  return out;
}

/** The weighted outline, the shape itself and its shadow and light: for the small hard parts. */
function solid(
  d: string,
  [ink, base, lo, hi]: readonly [ColorRef, Paint, ColorRef, ColorRef],
  { thin = 0.18, thick = 0.32, shade = 0.3, light = 0.14, inset = 0.1, samples = 40 } = {},
): PathShape[] {
  return [
    area(inked(d, thin, thick, samples), ink),
    area(d, base),
    ...(shade ? [area(band(d, { towards: SHADE_SIDE, width: shade, spread: 100, samples }), lo)] : []),
    ...(light ? [area(band(d, { towards: KEY_LIGHT, width: light, spread: 62, inset, samples }), hi)] : []),
  ];
}
const STEEL = ['steelLine', 'steel', 'steelLo', 'steelHi'] as const;
const DARK_STEEL = ['steelLine', 'steelLo', 'steelLine', 'steel'] as const;
const RED = ['knobLine', 'knob', 'knobLo', 'knobHi'] as const;
const YELLOW = ['hazardLine', 'hazard', 'hazardSh', 'hazardHi'] as const;

/** A steel tube across x from x0 to x1: dark at both edges, brightest left of the middle. */
const tube = (x0: number, x1: number): Paint =>
  fade(
    [x0, 0],
    [x1, 0],
    [0, 'steelLo'],
    [0.2, 'steel'],
    [0.36, 'steelHi'],
    [0.52, 'steel'],
    [0.84, 'steelLo'],
    [1, 'steel'],
  );

/* ---------------------------------------------------------------- the crane's girder */

/** The girder's length and half its height. */
export const GIRDER = 13;
const DEEP = 1.25;
/** How far below the crane's pivot the girder hangs (the pivot sits off screen above the stage). */
export const CABLE = 33;

/** A painted I-beam, its middle at the origin: flanges, a web set back in their shade, hazard ends, bolts and wear. */
function beam(): PathShape[] {
  const [x0, x1] = [-GIRDER / 2 - 0.6, GIRDER / 2];
  const [top, low] = [-DEEP, DEEP];
  const flange = 0.52;
  const plates = [-3.6, 0.0, 3.4];
  return [
    lined(box(x0 + 0.04, top + 0.06, x1 + 0.08, low + 0.12), 'girderLine', 'girderLine', 0.52),
    area(
      box(x0, top, x1, low),
      fade([0, top + flange], [0, low - flange], [0, 'girderLo'], [0.3, 'girder'], [1, 'girder']),
    ),
    // Hazard paint on the web at both ends.
    ...[
      [x0, x0 + 2.0],
      [x1 - 2.0, x1],
    ].flatMap(([a, b]) => [
      area(box(a!, top + flange, b!, low - flange), 'hazard'),
      ...stripes(a!, top + flange, b!, low - flange, 0.92, 0.5),
    ]),
    ...plates.flatMap((x) => [
      area(box(x - 0.52, top + flange, x + 0.66, low - flange), 'girderLo'),
      area(box(x - 0.56, top + flange, x + 0.48, low - flange), 'girder'),
      area(box(x - 0.56, top + flange, x - 0.44, low - flange), 'girderHi'),
      ...bolt(x - 0.04, -0.3, 0.19, 'girderLine'),
      ...bolt(x - 0.04, 0.36, 0.19, 'girderLine'),
    ]),
    // The top flange's shadow across the web, then both flanges with their lit upper edges.
    area(box(x0, top + flange, x1, top + flange + 0.2), 'girderLine'),
    area(box(x0, top, x1, top + flange), fade([0, top], [0, top + flange], [0, 'girderHi'], [1, 'girder'])),
    area(box(x0, top, x1, top + 0.13), 'girderGloss'),
    area(
      box(x0, low - flange, x1, low),
      fade([0, low - flange], [0, low], [0, 'girder'], [0.55, 'girderLo'], [1, 'girderLo']),
    ),
    area(box(x0, low - flange, x1, low - flange + 0.12), 'girderHi'),
    ...chip(-5.2, top, 1.0, 0.24),
    ...chip(1.3, top, 0.7, 0.2),
    ...chip(4.4, top + 0.02, 1.2, 0.27),
    ...chip(-2.3, low - 0.24, 0.9, 0.22),
    ...chip(5.4, low - flange, 0.7, 0.2),
  ];
}

/** A wire: its dark edge and a glint along the left of it. */
const wire = (d: string, width: number): PathShape[] => [
  line(d, 'steelLine', width),
  line(d, 'steel', width * 0.42),
];

/** The girder on its cable, the crane's pivot at the origin: the hook block, a sling to two shackles and the beam. */
const girderHung = (): PathShape[] => {
  const at = (x: number, y: number) => `${n(x)} ${n(CABLE + y)}`;
  const block = blob([
    [-0.62, CABLE - 4.7, true],
    [0.62, CABLE - 4.7, true],
    [0.82, CABLE - 4.1],
    [0.55, CABLE - 3.4, true],
    [-0.55, CABLE - 3.4, true],
    [-0.82, CABLE - 4.1],
  ]);
  const hook = `M${at(0, -3.4)}C${at(0.1, -3.05)} ${at(0.62, -2.9)} ${at(0.52, -2.45)}C${at(0.4, -2.02)} ${at(-0.35, -2.02)} ${at(-0.45, -2.5)}`;
  return [
    ...wire(`M0 0L0 ${CABLE - 4.6}`, 0.34),
    ...wire(`M${at(0, -2.35)}L${at(-4.2, -1.3)}M${at(0, -2.35)}L${at(4.2, -1.3)}`, 0.3),
    line(hook, 'steelLine', 0.62),
    line(hook, 'steel', 0.32),
    ...solid(block, YELLOW, { shade: 0.35, light: 0.12 }),
    ...bolt(0, CABLE - 4.05, 0.24, 'hazardLine'),
    ...beam().map((s) => moved(s, 0, CABLE)),
    ...[-4.2, 4.2].flatMap((x) => [
      ...solid(
        blob([
          [x - 0.36, CABLE - 1.12, true],
          [x - 0.3, CABLE - 1.6],
          [x, CABLE - 1.78],
          [x + 0.3, CABLE - 1.6],
          [x + 0.36, CABLE - 1.12, true],
        ]),
        STEEL,
        { thin: 0.14, thick: 0.22, shade: 0.2, light: 0.1, samples: 28 },
      ),
    ]),
  ];
};
/** A shape moved by (x, y), its fade with it. */
function moved(s: PathShape, x: number, y: number): PathShape {
  const f = s.fill;
  const fill =
    f && typeof f !== 'string' && f.type === 'linear'
      ? { ...f, x0: f.x0 + x, x1: f.x1 + x, y0: f.y0 + y, y1: f.y1 + y }
      : f;
  return { ...s, d: placed(s.d, x, y), ...(fill && { fill }) };
}
/** The beam's swing, round the crane's pivot at the origin. */
const girderSmear = () => swoosh(CABLE - 1.35, CABLE + 1.35, 124, 88);

/* ---------------------------------------------------------------- the lever */

/** The lever's box on the ground, its pivot at the origin's middle and 1.3 up. */
const leverBase = (): PathShape[] => {
  const shell = poly([
    [-1.28, -1.3],
    [1.28, -1.3],
    [1.45, 0],
    [-1.45, 0],
  ]);
  return [
    lined(shell, 'hazardLine', 'hazardLine', 0.42),
    area(shell, 'hazard'),
    ...[-1.02, -0.1, 0.82].map((x) =>
      area(
        poly([
          [x, -0.98],
          [x + 0.42, -0.98],
          [x + 0.12, -0.12],
          [x - 0.34, -0.12],
        ]),
        'hazardLo',
      ),
    ),
    area(
      poly([
        [-1.28, -1.3],
        [1.28, -1.3],
        [1.32, -0.98],
        [-1.32, -0.98],
      ]),
      'hazardHi',
    ),
    area(
      poly([
        [1.0, -0.98],
        [1.32, -0.98],
        [1.45, 0],
        [1.1, 0],
      ]),
      'hazardSh',
    ),
    area(box(-1.44, -0.13, 1.44, 0), 'hazardSh'),
    ...solid(ellipse(0, -1.3, 0.5, 0.26), DARK_STEEL, {
      thin: 0.12,
      thick: 0.18,
      shade: 0,
      light: 0.1,
      samples: 24,
    }),
    ...bolt(-1.05, -0.55, 0.13, 'hazardLine'),
    ...bolt(1.12, -0.55, 0.13, 'hazardLine'),
  ];
};
/** The lever's rod, up from the pivot at the origin, and its ball grip `LEVER` along it. */
export const LEVER = 3.4;
const leverHandle = (): PathShape[] => {
  const ball = ellipse(0, -LEVER, 0.58, 0.58);
  return [
    area(inked(capsule([0, 0], [0, -LEVER], 0.22, 0.2), 0.14, 0.22, 28), 'steelLine'),
    area(capsule([0, 0], [0, -LEVER], 0.22, 0.2), tube(-0.22, 0.22)),
    area(box(-0.3, -LEVER + 0.5, 0.3, -LEVER + 0.78), 'steelLine'),
    ...solid(ball, RED, { thin: 0.16, thick: 0.26, shade: 0.42, light: 0, samples: 32 }),
    area(ellipse(-0.2, -LEVER - 0.23, 0.2, 0.13, -32), 'steelHi'),
  ];
};

/* ---------------------------------------------------------------- the crane's magnet */

/** A horseshoe magnet on its cable, the catch point at the origin between its poles, crackling. */
const magnet = (): PathShape[] => {
  const shoe = poly([
    ...arc(0, -0.6, 2.0, 2.0, 180, 360, 20),
    [2.0, 0.4],
    [1.0, 0.4],
    ...arc(0, -0.6, 1.0, 0.95, 360, 180, 14),
    [-1.0, 0.4],
    [-2.0, 0.4],
  ]);
  const pole = (x: number) => box(x, 0.4, x + 1.0, 1.25);
  const spark = (pts: readonly Pt[]): PathShape[] => [
    line(poly(pts, false), 'smearLo', 0.3),
    line(poly(pts, false), 'smear', 0.13),
  ];
  const cap = poly([
    [-0.62, -3.35],
    [0.62, -3.35],
    [0.82, -2.35],
    [-0.82, -2.35],
  ]);
  return [
    ...wire('M0 -3.2L0 -40', 0.32),
    lined(shoe, 'knobLine', 'knobLine', 0.5),
    ...[-2.0, 1.0].flatMap((x) => [
      lined(pole(x), 'steelLine', 'steelLine', 0.5),
      area(pole(x), tube(x, x + 1.0)),
    ]),
    area(shoe, 'knob'),
    area(band(shoe, { towards: SHADE_SIDE, width: 0.42, spread: 96, samples: 96 }), 'knobLo'),
    // The light lies along the outside of the bend, and a cool edge down the right leg.
    area(poly([...arc(0, -0.6, 1.8, 1.8, 196, 262, 10), ...arc(0, -0.6, 1.52, 1.5, 258, 200, 10)]), 'knobHi'),
    area(
      poly([
        ...arc(0, -0.6, 1.93, 1.93, 330, 360, 6),
        [1.93, 0.4],
        [1.8, 0.4],
        ...arc(0, -0.6, 1.8, 1.8, 360, 334, 6),
      ]),
      'propRim',
    ),
    ...[-2.0, 1.0].map((x) => area(box(x, 0.4, x + 1.0, 0.54), 'steelLine')),
    ...solid(cap, YELLOW, { thin: 0.16, thick: 0.26, shade: 0.35, light: 0.12, samples: 40 }),
    ...bolt(0, -2.82, 0.2, 'hazardLine'),
    ...spark([
      [-1.5, 1.5],
      [-1.25, 1.95],
      [-1.6, 2.15],
      [-1.3, 2.65],
    ]),
    ...spark([
      [1.5, 1.5],
      [1.72, 1.9],
      [1.38, 2.2],
      [1.62, 2.7],
    ]),
    ...spark([
      [-0.75, 0.95],
      [-0.3, 0.7],
      [0.1, 1.1],
      [0.75, 0.85],
    ]),
  ];
};

/* ---------------------------------------------------------------- the crane remote */

/** The remote, gripped at the origin: a scuffed yellow pendant with a rubber grip, two buttons and an antenna. */
function remote(pressed: boolean): PathShape[] {
  const body = blob([
    [-0.78, 0.45, true],
    [-0.88, -1.2],
    [-0.78, -2.75, true],
    [0.78, -2.75, true],
    [0.88, -1.2],
    [0.78, 0.45, true],
  ]);
  const grip = poly([
    [-0.86, -0.4],
    [0.86, -0.4],
    [0.78, 0.45],
    [-0.78, 0.45],
  ]);
  const mast = capsule([0.42, -2.7], [0.62, -4.3], 0.15, 0.11);
  return [
    area(inked(mast, 0.12, 0.18, 24), 'steelLine'),
    area(mast, 'steelLo'),
    area(needle([0.55, -4.2], [0.38, -2.8], 0.12), 'steelHi'),
    ...solid(ellipse(0.63, -4.42, 0.31, 0.31), RED, {
      thin: 0.12,
      thick: 0.18,
      shade: 0.2,
      light: 0,
      samples: 24,
    }),
    area(ellipse(0.54, -4.53, 0.1, 0.07, -30), 'steelHi'),
    lined(body, 'hazardLine', 'hazardLine', 0.42),
    area(body, 'hazard'),
    area(band(body, { towards: SHADE_SIDE, width: 0.4, spread: 98, samples: 56 }), 'hazardSh'),
    area(band(body, { towards: KEY_LIGHT, width: 0.17, spread: 70, inset: 0.09, samples: 56 }), 'hazardHi'),
    area(grip, 'hazardLo'),
    ...[-0.2, 0.02, 0.24].map((y) => line(`M-0.6 ${y}L0.6 ${y}`, 'steelLine', 0.09)),
    ...chip(0.28, -2.75, 0.42, 0.2),
    area(ellipse(0.05, -1.78, 0.68, 0.66), 'hazardSh'),
    area(ellipse(0, -1.85, 0.62, 0.6), 'hazardLo'),
    ...(pressed
      ? [area(ellipse(0, -1.78, 0.48, 0.34), 'knobLo'), area(ellipse(-0.02, -1.82, 0.4, 0.24), 'knob')]
      : [
          area(ellipse(0, -1.88, 0.5, 0.5), 'knobLo'),
          area(ellipse(-0.04, -2.0, 0.46, 0.44), 'knob'),
          area(ellipse(-0.17, -2.17, 0.19, 0.12, -28), 'steelHi'),
        ]),
    area(ellipse(0, -0.8, 0.31, 0.29), 'hazardLo'),
    area(ellipse(0, -0.82, 0.22, 0.2), 'slimeLo'),
    area(ellipse(-0.04, -0.86, 0.15, 0.13), 'slime'),
  ];
}

/* ---------------------------------------------------------------- Rocket Hover's booster */

/** The booster's height from the base of its canister (the rocket bone) to the tip of its nose. */
export const ROCKET = 5.0;
const R = 1.0;
/** A swept fin on one side, lit on the left one's face and shaded on the right. */
const fin = (side: 1 | -1): PathShape[] =>
  solid(
    blob([
      [side * 0.88, -1.8, true],
      [side * 1.6, -1.0],
      [side * 2.0, -0.2],
      [side * 1.98, 0.62, true],
      [side * 1.5, 0.22],
      [side * 0.85, 0.08, true],
    ]),
    RED,
    { shade: side > 0 ? 0.45 : 0.22, light: side > 0 ? 0 : 0.16, samples: 40 },
  );
/** The booster, nose up: turned steel, a red nose, a hazard band, straps and a scorched nozzle. */
const rocket = (): PathShape[] => {
  const can = blob([
    [-R, 0.05, true],
    [-R * 1.04, -2.6],
    [-R * 0.86, -3.7],
    [0, -ROCKET],
    [R * 0.86, -3.7],
    [R * 1.04, -2.6],
    [R, 0.05, true],
  ]);
  const nose = blob([
    [-R * 0.95, -3.35, true],
    [-R * 0.62, -4.28],
    [0, -ROCKET + 0.02],
    [R * 0.62, -4.28],
    [R * 0.95, -3.35, true],
    [0, -3.12],
  ]);
  const nozzle = poly([
    [-0.6, 0],
    [0.6, 0],
    [0.92, 0.85],
    [-0.92, 0.85],
  ]);
  return [
    ...fin(-1),
    ...fin(1),
    lined(nozzle, 'steelLine', 'steelLine', 0.36),
    area(nozzle, tube(-0.92, 0.92)),
    area(box(-0.86, 0.55, 0.86, 0.85), 'steelLine'),
    area(ellipse(0, 0.83, 0.62, 0.13), 'flame'),
    area(inked(can, 0.2, 0.34, 56), 'steelLine'),
    area(can, tube(-R * 1.04, R * 1.04)),
    area(nose, 'knob'),
    area(band(nose, { towards: SHADE_SIDE, width: 0.5, spread: 96, samples: 48 }), 'knobLo'),
    area(needle([-0.12, -4.75], [-0.55, -3.55], 0.24), 'knobHi'),
    line('M-0.95 -3.35Q0 -3.1 0.95 -3.35', 'steelLine', 0.16),
    area(box(-R * 1.03, -2.3, R * 1.03, -1.4), 'hazard'),
    ...stripes(-R * 1.03, -2.3, R * 1.03, -1.4, 0.78, 0.42),
    area(box(-R * 1.03, -2.3, R * 1.03, -2.17), 'hazardHi'),
    area(
      box(0.62, -2.3, R * 1.03, -1.4),
      fade([0.5, 0], [1.03, 0], [0, 'steelLine', 0], [1, 'steelLine', 0.55]),
    ),
    line(`M${n(-R)} -2.3L${n(R)} -2.3M${n(-R)} -1.4L${n(R)} -1.4`, 'steelLine', 0.13),
    ...bolt(-0.66, -0.35, 0.11),
    ...bolt(0.66, -0.35, 0.11),
    ...bolt(-0.7, -2.72, 0.1),
    ...bolt(0.7, -2.72, 0.1),
    area(band(can, { towards: RIM_SIDE, width: 0.13, spread: 40, inset: 0.05, samples: 56 }), 'propRim'),
  ];
};

/**
 * A jet of flame hanging from the origin: `len` long, `w` half across at its mouth, its tip `lean` to one side. A
 * loose glow round it, three skins of heat and two tongues torn off the sides.
 */
export function jet(len: number, w: number, lean: number): PathShape[] {
  const tongue = (s: number, tip: number): string =>
    blob([
      [-w * s * 0.9, 0, true],
      [-w * s * 1.16, len * tip * 0.24],
      [-w * s * 0.72 + lean * 0.2, len * tip * 0.6],
      [lean * s, len * tip, true],
      [w * s * 0.72 + lean * 0.35, len * tip * 0.54],
      [w * s * 1.16, len * tip * 0.24],
      [w * s * 0.9, 0, true],
    ]);
  const lick = (side: 1 | -1, y: number, h: number) =>
    blob([
      [side * w * 0.75, y * len, true],
      [side * w * 1.35, (y + h * 0.42) * len],
      [side * w * 1.2 + lean * 0.4, (y + h) * len, true],
      [side * w * 0.62, (y + h * 0.5) * len],
    ]);
  return [
    {
      d: ellipse(lean * 0.3, len * 0.36, w * 2.3, len * 0.56),
      fill: {
        type: 'radial',
        cx: lean * 0.3,
        cy: len * 0.36,
        r: Math.max(w * 2.3, len * 0.56),
        stops: [
          { offset: 0, color: 'flame', alpha: 0.42 },
          { offset: 0.55, color: 'flameLo', alpha: 0.14 },
          { offset: 1, color: 'flameLo', alpha: 0 },
        ],
      },
    },
    area(lick(-1, 0.3, 0.4), 'flameLo'),
    area(lick(1, 0.22, 0.36), 'flameLo'),
    area(tongue(1, 1), 'flameLo'),
    area(tongue(0.78, 0.82), 'flame'),
    area(tongue(0.52, 0.6), 'flameHi'),
    area(tongue(0.28, 0.36), 'flameCore'),
  ];
}

/* ---------------------------------------------------------------- Crate Drop's crate */

/** Half the crate's side, as the engine's CRATE_RADIUS: the drawing fills the entity's 10-unit body. */
const CRATE = 5;
const FRAME = 1.2;

/** A sawn board, lit along its upper left edges and dark along the lower right, with grain down its length. */
function board(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  grain: readonly [number, number, number][],
): PathShape[] {
  const flat = x1 - x0 > y1 - y0;
  return [
    lined(box(x0, y0, x1, y1), 'wood', 'woodLine', 0.2),
    area(box(x0 + 0.06, y0 + 0.06, x1 - 0.06, y0 + (flat ? 0.24 : 0.16)), 'woodHi'),
    area(box(x0 + 0.06, y0 + 0.06, x0 + (flat ? 0.14 : 0.24), y1 - 0.06), 'woodHi'),
    area(box(x0 + 0.06, y1 - (flat ? 0.24 : 0.14), x1 - 0.06, y1 - 0.06), 'woodLo'),
    area(box(x1 - (flat ? 0.14 : 0.24), y0 + 0.06, x1 - 0.06, y1 - 0.06), 'woodLo'),
    ...grain.map(([across, from, to]) =>
      area(
        flat
          ? needle(
              [x0 + (x1 - x0) * from, y0 + (y1 - y0) * across],
              [x0 + (x1 - x0) * to, y0 + (y1 - y0) * across],
              0.11,
            )
          : needle(
              [x0 + (x1 - x0) * across, y0 + (y1 - y0) * from],
              [x0 + (x1 - x0) * across, y0 + (y1 - y0) * to],
              0.11,
            ),
        'woodLo',
      ),
    ),
  ];
}

/**
 * Crate Drop's crate, centred on the origin: planks set back in the shade of a sawn frame, a brace nailed across them,
 * a hazard band, steel corners and a stencil of two arrows.
 */
const crate = (): PathShape[] => {
  const c = CRATE;
  const i = c - FRAME;
  const planks: [number, number, Paint][] = [
    [-i, -1.25, 'woodMid'],
    [-1.25, 1.3, 'wood'],
    [1.3, i, 'woodMid'],
  ];
  const brace = (dx: number, dy: number) =>
    poly([
      [-i + dx, i - 1.15 + dy],
      [-i + dx, i + dy],
      [-i + 1.15 + dx, i + dy],
      [i + dx, -i + 1.15 + dy],
      [i + dx, -i + dy],
      [i - 1.15 + dx, -i + dy],
    ]);
  const corner = (sx: 1 | -1, sy: 1 | -1): PathShape[] => {
    const p = (x: number, y: number): Pt => [sx * x, sy * y];
    const plate = poly([
      p(c, c),
      p(c - 2.1, c),
      p(c - 1.85, c - 0.95),
      p(c - 0.95, c - 0.95),
      p(c - 0.95, c - 1.85),
      p(c, c - 2.1),
    ]);
    return [
      lined(plate, 'steelLo', 'steelLine', 0.22),
      area(
        poly([
          p(c - 0.1, c - 0.1),
          p(c - 1.95, c - 0.1),
          p(c - 1.78, c - 0.8),
          p(c - 0.8, c - 0.8),
          p(c - 0.8, c - 1.78),
          p(c - 0.1, c - 1.95),
        ]),
        sx + sy < 0
          ? 'steel'
          : sx + sy > 0
            ? 'steelLo'
            : fade([-c, -c], [c, c], [0.4, 'steel'], [0.6, 'steelLo']),
      ),
      ...bolt(sx * (c - 0.48), sy * (c - 0.48), 0.2),
      ...bolt(sx * (c - 1.48), sy * (c - 0.5), 0.14),
      ...bolt(sx * (c - 0.5), sy * (c - 1.48), 0.14),
    ];
  };
  const arrow = (x: number) =>
    poly([
      [x, 1.35],
      [x + 0.52, 2.0],
      [x + 0.2, 2.0],
      [x + 0.2, 2.75],
      [x - 0.2, 2.75],
      [x - 0.2, 2.0],
      [x - 0.52, 2.0],
    ]);
  return [
    lined(box(-c, -c, c, c), 'woodLine', 'woodLine', 0.55),
    ...planks.flatMap(([y0, y1, paint]) => [
      area(box(-i, y0, i, y1), paint),
      area(box(-i, y0 + 0.08, i, y0 + 0.2), 'woodHi'),
      area(box(-i, y1 - 0.14, i, y1), 'woodLine'),
    ]),
    ...(
      [
        [-2.9, 0.2, -2.1],
        [-0.6, 2.6, -2.75],
        [-3.3, -1.4, 0.55],
        [1.0, 3.3, -0.35],
        [-2.6, -0.2, 2.3],
        [0.9, 3.4, 3.2],
      ] as const
    ).map(([a, b, y]) => area(needle([a, y], [b, y], 0.13), 'woodLo')),
    // A knot in the middle plank.
    area(ellipse(-2.35, 0.1, 0.34, 0.22), 'woodLo'),
    area(ellipse(-2.35, 0.1, 0.15, 0.09), 'woodLine'),
    // The frame's shadow on the planks, from the light above and to the left.
    area(
      poly([
        [-i, -i],
        [i, -i],
        [i, -i + 0.62],
        [-i + 0.4, -i + 0.62],
        [-i + 0.4, i],
        [-i, i],
      ]),
      'woodShadow',
    ),
    area(brace(0.02, 0.34), 'woodShadow'),
    lined(brace(0, 0), 'wood', 'woodLine', 0.2),
    area(
      poly([
        [-i + 0.05, i - 1.1],
        [i - 1.1, -i + 0.05],
        [i - 0.82, -i + 0.05],
        [-i + 0.05, i - 0.82],
      ]),
      'woodHi',
    ),
    area(
      poly([
        [-i + 0.9, i - 0.05],
        [i - 0.05, -i + 0.9],
        [i - 0.05, -i + 1.1],
        [-i + 1.1, i - 0.05],
      ]),
      'woodLo',
    ),
    area(needle([-2.2, 2.35], [0.9, -0.75], 0.12), 'woodLo'),
    ...[arrow(1.75), arrow(3.05)].map((d) => area(d, 'woodLine')),
    area(box(1.2, 2.95, 3.6, 3.12), 'woodLine'),
    ...board(-c, -c + 1, -i, c, [
      [0.55, 0.2, 0.75],
      [0.8, 0.45, 0.9],
    ]),
    ...board(i, -c + 1, c, c, [
      [0.4, 0.15, 0.6],
      [0.65, 0.5, 0.92],
    ]),
    ...board(-i, i, i, c, [
      [0.45, 0.08, 0.5],
      [0.62, 0.42, 0.94],
    ]),
    lined(box(-c, -c, c, -i), 'hazard', 'woodLine', 0.2),
    ...stripes(-c, -c, c, -i, 2.0, 1.0),
    area(box(-c, -c, c, -c + 0.2), 'hazardHi'),
    area(box(-c, -i - 0.24, c, -i), fade([0, -i - 0.24], [0, -i], [0, 'woodLine', 0], [1, 'woodLine', 0.55])),
    ...chip(-1.9, -c + 0.02, 1.0, 0.3),
    ...chip(1.5, -i - 0.36, 0.8, 0.28),
    ...corner(-1, -1),
    ...corner(1, -1),
    ...corner(-1, 1),
    ...corner(1, 1),
    line(box(-c, -c, c, c), 'woodLine', 0.5),
  ];
};

export const propSymbols: Record<string, () => ArtSymbol> = {
  girderHung,
  girderSmear,
  leverBase,
  leverHandle,
  magnet,
  remote: () => remote(false),
  remotePressed: () => remote(true),
  rocket,
  flame1: () => jet(5.6, 0.95, 0.3),
  flame2: () => jet(6.7, 1.05, -0.4),
  flame3: () => jet(4.9, 0.9, 0.05),
  crate,
};
