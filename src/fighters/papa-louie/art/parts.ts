import { KEY_LIGHT, SHADE_SIDE, band } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';

/**
 * Papa Louie's parts, drawn from scratch in the Flipline Flash style: round shapes with a dark brown ink line,
 * lit as docs/art-style.md describes. Each part sits in its bone's space (y down); limbs and the paddle hang
 * down the bone's +y axis from its origin.
 */

const K = 0.5523;
/** A number as a path writes it, to three decimals. */
export const n = (v: number) => String(Math.round(v * 1000) / 1000);

/** Ink width: the outline shows this far outside every part. */
export const LINE = 0.32;
/**
 * How much of a limb's outline is a filled shape. The rest is a stroke (`limbLine`). His clips set him on the floor by
 * the shapes and leave a stroke's width out (`poseBounds`), so a wider line has to be a stroke or it moves his feet.
 */
const SOLID = 0.2;

export function ellipse(x: number, y: number, rx: number, ry: number): string {
  return [
    `M${n(x + rx)} ${n(y)}`,
    `C${n(x + rx)} ${n(y + K * ry)} ${n(x + K * rx)} ${n(y + ry)} ${n(x)} ${n(y + ry)}`,
    `C${n(x - K * rx)} ${n(y + ry)} ${n(x - rx)} ${n(y + K * ry)} ${n(x - rx)} ${n(y)}`,
    `C${n(x - rx)} ${n(y - K * ry)} ${n(x - K * rx)} ${n(y - ry)} ${n(x)} ${n(y - ry)}`,
    `C${n(x + K * rx)} ${n(y - ry)} ${n(x + rx)} ${n(y - K * ry)} ${n(x + rx)} ${n(y)}Z`,
  ].join('');
}

/** Closed capsule from (x, y0) radius r0 to (x, y1) radius r1. Its far end is round, or flatter with `end` under 1. */
export function tube(x: number, y0: number, y1: number, r0: number, r1: number, end = 1): string {
  const [k, far] = [n(y1 + K * r1 * end), n(y1 + r1 * end)];
  return [
    `M${n(x + r0)} ${n(y0)}`,
    `L${n(x + r1)} ${n(y1)}`,
    `C${n(x + r1)} ${k} ${n(x + K * r1)} ${far} ${n(x)} ${far}`,
    `C${n(x - K * r1)} ${far} ${n(x - r1)} ${k} ${n(x - r1)} ${n(y1)}`,
    `L${n(x - r0)} ${n(y0)}`,
    `C${n(x - r0)} ${n(y0 - K * r0)} ${n(x - K * r0)} ${n(y0 - r0)} ${n(x)} ${n(y0 - r0)}`,
    `C${n(x + K * r0)} ${n(y0 - r0)} ${n(x + r0)} ${n(y0 - K * r0)} ${n(x + r0)} ${n(y0)}Z`,
  ].join('');
}

/** Rounded rectangle. */
export function rrect(x0: number, y0: number, x1: number, y1: number, r: number): string {
  const k = r * (1 - K);
  return [
    `M${n(x0 + r)} ${n(y0)}L${n(x1 - r)} ${n(y0)}C${n(x1 - k)} ${n(y0)} ${n(x1)} ${n(y0 + k)} ${n(x1)} ${n(y0 + r)}`,
    `L${n(x1)} ${n(y1 - r)}C${n(x1)} ${n(y1 - k)} ${n(x1 - k)} ${n(y1)} ${n(x1 - r)} ${n(y1)}`,
    `L${n(x0 + r)} ${n(y1)}C${n(x0 + k)} ${n(y1)} ${n(x0)} ${n(y1 - k)} ${n(x0)} ${n(y1 - r)}`,
    `L${n(x0)} ${n(y0 + r)}C${n(x0)} ${n(y0 + k)} ${n(x0 + k)} ${n(y0)} ${n(x0 + r)} ${n(y0)}Z`,
  ].join('');
}

/** Path data mirrored left to right (x -> -x). Paths here use absolute M, L, C and Z only. */
export function mirror(d: string): string {
  return transform(d, (x, y) => [-x, y]);
}

/** Path data moved by (dx, dy) and scaled by s about the origin first. */
export function place(d: string, dx: number, dy: number, s = 1): string {
  return transform(d, (x, y) => [x * s + dx, y * s + dy]);
}

function transform(d: string, f: (x: number, y: number) => [number, number]): string {
  const tokens = d.match(/[MLCZ]|-?[0-9.]+(?:e-?d+)?/g) ?? [];
  let out = '';
  for (let i = 0; i < tokens.length;) {
    const t = tokens[i]!;
    if (/[MLCZ]/.test(t)) {
      out += t;
      i++;
      continue;
    }
    const [x, y] = f(Number(t), Number(tokens[i + 1]));
    out += (/[0-9]$/.test(out) ? ' ' : '') + n(x) + ' ' + n(y);
    i += 2;
  }
  return out;
}

/** A fill moved along with its shape: a gradient's light has to stay where it was on the form. */
function shift(paint: Paint, f: (x: number, y: number) => [number, number], scale: number): Paint {
  if (typeof paint === 'string') return paint;
  if (paint.type === 'radial') {
    const [cx, cy] = f(paint.cx, paint.cy);
    return { ...paint, cx, cy, r: paint.r * scale };
  }
  const [[x0, y0], [x1, y1]] = [f(paint.x0, paint.y0), f(paint.x1, paint.y1)];
  return { ...paint, x0, y0, x1, y1 };
}

/** Shapes stretched about the origin by (sx, sy), keeping their ink widths. */
export function resize(shapes: PathShape[], sx: number, sy = sx): PathShape[] {
  const f = (x: number, y: number): [number, number] => [x * sx, y * sy];
  return shapes.map((p) => ({
    ...p,
    d: transform(p.d, f),
    ...(p.fill ? { fill: shift(p.fill, f, (sx + sy) / 2) } : {}),
  }));
}

/** Shapes placed by (dx, dy) and scaled by s (outlines thicken with s). */
export function moved(shapes: PathShape[], dx: number, dy: number, s = 1): PathShape[] {
  return shapes.map((p) => ({
    ...p,
    d: place(p.d, dx, dy, s),
    ...(p.fill ? { fill: shift(p.fill, (x, y) => [x * s + dx, y * s + dy], s) } : {}),
    ...(p.stroke ? { stroke: { ...p.stroke, width: p.stroke.width * s } } : {}),
  }));
}

/**
 * Shapes inked the Flash way: every outline goes under every fill, so the pieces of one part (a skull and its
 * ear, a blade and its handle) join without seams and only the silhouette is outlined. Details go on top.
 */
export function inked(shapes: [string, Paint][], details: PathShape[] = [], width = LINE): PathShape[] {
  return [
    ...shapes.map(([d]) => ({ d, stroke: { color: 'line', width: width * 2 } })),
    ...shapes.map(([d, fill]) => ({ d, fill })),
    ...details,
  ];
}

/** One strip of light or shadow: its width, then the side it faces and how far round it reaches, both in degrees. */
type Strip = readonly [width: number, towards: number, spread: number];

/**
 * The shared light on one filled shape, to go over it as details (src/render/rig/shade.ts): its shadow (`Lo`) and
 * highlight (`Hi`). `key` is the shape's palette key. Aim a strip away from an edge that joins another part.
 */
export const lit = (d: string, key: string, shade: Strip, light?: Strip): PathShape[] => [
  { d: band(d, { width: shade[0], towards: shade[1], spread: shade[2] }), fill: `${key}Lo` },
  ...(light ? [{ d: strip(d, light, 0.7), fill: `${key}Hi` }] : []),
];
/** A strip that sits inside the edge by `inset` times its width. */
const strip = (d: string, [width, towards, spread]: Strip, inset: number) =>
  band(d, { width, towards, spread, inset: width * inset });
/** The shadow of most parts: lower right, this wide. */
export const shadow = (width: number): Strip => [width, SHADE_SIDE, 100];
/** A highlight on the left edge only, for a part whose top edge joins the one above it. */
const fromLeft = (width: number): Strip => [width, -160, 45];

/**
 * A flat part's color as soft light: `key` as far as `hold` of the way out from (x, y), then on to its shadow color at
 * `reach`. With `from` it starts from that color instead. Put (x, y) outside the form then, or the form's own highlight
 * won't show over it.
 */
const soft = (
  key: string,
  [x, y]: readonly [number, number],
  reach: number,
  hold = 0.4,
  from = key,
): Paint => ({
  type: 'radial',
  cx: x,
  cy: y,
  r: reach,
  stops: [
    { offset: 0, color: from },
    { offset: hold, color: key },
    { offset: 1, color: `${key}Lo` },
  ],
});

/**
 * The outline of a limb segment, behind its fill. The stroke runs down both sides and round the near end. The next part
 * covers the far end at the elbow, knee and ankle, so it stops there. A `wrist` shows whenever the hand bends, so there
 * the stroke goes all the way round. Its far end is one curve and not two, because with fewer corners Pixi still draws
 * the limb in one call with the parts next to it. That end is a little flat, or it would show past his fist where the
 * arm stretches.
 */
const limbLine = (len: number, r0: number, r1: number, end = 1, wrist = false): PathShape[] => {
  const [a, b, k] = [n(r0 + SOLID), n(r1 + SOLID), n(K * (r0 + SOLID))];
  const far = n(len + 0.9 * (4 / 3) * (r1 + SOLID));
  return [
    { d: tube(0, 0, len, r0 + SOLID, r1 + SOLID, end), fill: 'line' },
    {
      d:
        `M${b} ${n(len)}L${a} 0C${a} -${k} ${k} -${a} 0 -${a}C-${k} -${a} -${a} -${k} -${a} 0L-${b} ${n(len)}` +
        (wrist ? `C-${b} ${far} ${b} ${far} ${b} ${n(len)}Z` : ''),
      stroke: { color: 'line', width: (LINE - SOLID) * 2 },
    },
  ];
};

const line = (d: string, color = 'line', width = 0.12): PathShape => ({ d, stroke: { color, width } });

/** A shape with its own outline on top of whatever it overlaps (a nose on a face). */
const outlined = (d: string, fill: Paint, width = 0.14): PathShape => ({
  d,
  fill,
  stroke: { color: 'line', width },
});

// --- Legs and shoes --------------------------------------------------------------------------------------

export const THIGH = 1.1;
export const SHIN = 1.1;
const LEG_R = 0.62;

/** The shaded side of a limb hanging down: along the shaft, clear of the round ends that cover its joints. */
const SHAFT = 14;

/** A blue trouser segment from the origin down +y, as an outline symbol and a fill symbol (no seam at the knee). */
function legPart(len: number, r0: number, r1: number) {
  return {
    line: limbLine(len, r0, r1),
    fill: [
      { d: tube(0, 0, len, r0, r1), fill: 'pants' },
      ...lit(tube(0, 0, len, r0, r1), 'pants', [r1 * 0.7, SHAFT, 62]),
    ],
  } satisfies { line: PathShape[]; fill: PathShape[] };
}
export const thigh = legPart(THIGH, LEG_R, LEG_R * 0.95);
export const shin = legPart(SHIN, LEG_R * 0.95, LEG_R * 0.85);

/** His big brown shoe: the ankle at the origin, the sole 1 unit below it, the round toe pointing forward. */
export const shoe = inked(
  [
    [
      'M-0.95 0.1C-1.35 0.4 -1.3 1 -0.8 1L1.95 1C2.75 1 2.9 0.3 2.3 -0.1C1.75 -0.45 0.75 -0.55 0.15 -0.45C-0.35 -0.4 -0.75 -0.2 -0.95 0.1Z',
      'shoe',
    ],
  ],
  [
    {
      d: 'M-1.12 0.7L2.68 0.7C2.58 0.92 2.3 1 1.95 1L-0.8 1C-1.02 0.98 -1.15 0.88 -1.12 0.7Z',
      fill: 'shoeLo',
    },
    { d: ellipse(1.55, 0.02, 0.5, 0.17), fill: 'shoeHi' },
    line('M-0.35 -0.32C0 -0.05 0.25 0.05 0.55 0.02', 'shoeLo', 0.1),
  ],
);

// --- Body ------------------------------------------------------------------------------------------------

const COAT =
  'M-2.32 0.38C-2.22 -0.65 -1.89 -1.6 -1.71 -2.8C-1.58 -3.7 -1.61 -4.8 -0.87 -5.18C-0.32 -5.46 0.64 -5.28 1.2 -4.96C1.77 -4.62 1.65 -3.67 1.96 -2.8C2.23 -1.93 2.6 -0.89 2.69 0.42C1.05 0.83 -0.78 0.83 -2.32 0.38Z';
/** The white chef's coat: the hips at the origin, the shoulders 5 up, the round belly forward (+x). */
export const torso = resize(
  inked(
    [[COAT, soft('coat', [-1.1, -4.4], 7)]],
    [
      ...lit(COAT, 'coat', shadow(1.15)),
      { d: strip(COAT, [0.14, 12, 46], 0.4), fill: 'coatRim' },
      line('M0.24 -5.1C0.47 -3.4 0.52 -1.66 0.88 0.62', 'coatLo', 0.13),
      ...[
        [0.09, -4.1],
        [0.16, -3.05],
        [0.22, -2.02],
        [0.32, -0.97],
      ].map(([x, y]) => outlined(ellipse(x!, y!, 0.17, 0.17), 'button', 0.06)),
    ],
  ),
  0.94,
  0.98,
);

const APRON =
  'M-2.26 -0.69C-0.78 -0.32 1.19 -0.33 2.53 -0.78L2.47 -0.17C2.37 0.03 2.04 0.1 1.75 0.17C1.94 0.6 2.18 1.39 2.11 1.8C1.68 2.09 0.92 2.01 0.4 1.84C-0.17 1.99 -0.87 1.9 -1.25 1.62C-1.59 1.75 -1.97 1.51 -2.15 1.27C-2.15 0.69 -1.94 0.18 -1.95 -0.02C-2.09 -0.13 -2.25 -0.35 -2.26 -0.69Z';
/** The red apron tied round his middle, with the bow's tail flying behind. Origin at the hips. */
export const apron = inked(
  [
    [APRON, soft('apron', [-1.3, -0.5], 5, 0.35)],
    ['M-2.11 -0.59C-2.85 -0.55 -3.18 -0.02 -3.16 0.48C-2.74 0.13 -2.39 0.19 -2.08 -0.14Z', 'apron'],
  ],
  [
    ...lit(APRON, 'apron', shadow(0.45), fromLeft(0.16)),
    line('M-1.95 -0.02C-0.72 0.33 0.71 0.42 1.75 0.17', 'apronLo', 0.12),
    line('M0.4 0.31C0.24 0.89 0.37 1.32 0.4 1.84', 'apronLo', 0.14),
  ],
);

const JEANS = 'M-2.13 -0.4C-0.85 -0.06 1.21 -0.13 2.4 -0.47L2.44 0.37C1.27 0.7 -0.52 0.73 -2.11 0.4Z';
const BELT = 'M-2.15 -0.6C-0.84 -0.25 1.28 -0.31 2.44 -0.66L2.42 -0.27C0.98 0.12 -0.78 0.1 -2.14 -0.23Z';
export const royWaist = inked(
  [
    [JEANS, 'pants'],
    [BELT, 'apron'],
  ],
  [
    ...lit(JEANS, 'pants', [0.4, 10, 60]),
    { d: BELT, fill: 'apron' },
    ...lit(BELT, 'apron', shadow(0.12)),
    line('M1.55 0.04C1.51 0.25 1.41 0.39 1.22 0.49', 'pantsLo', 0.1),
  ],
);

const SCARF = 'M-1.25 -0.35C-0.4 0.1 0.6 0.1 1.45 -0.35L1.6 0.3C0.7 0.85 -0.45 0.85 -1.3 0.35Z';
/** The red neckerchief, knotted at the front with two tails. Origin where the neck meets the coat. */
export const scarf = inked(
  [
    [SCARF, 'scarf'],
    ['M1 0.45L0.5 1.6L1.2 1.3Z', 'scarf'],
    ['M1.35 0.45L2.05 1.5L2.3 0.85Z', 'scarf'],
    [ellipse(1.18, 0.38, 0.46, 0.38), 'scarf'],
  ],
  [
    ...lit(SCARF, 'scarf', shadow(0.3), fromLeft(0.1)),
    { d: ellipse(1.18, 0.38, 0.46, 0.38), fill: 'scarf' },
    { d: ellipse(1.28, 0.5, 0.24, 0.17), fill: 'scarfLo' },
  ],
);

// --- Head ------------------------------------------------------------------------------------------------

const SKULL =
  'M0 -1.75C0.95 -1.75 1.45 -1 1.45 0C1.45 0.9 0.85 1.45 0.05 1.45C-0.8 1.45 -1.35 0.9 -1.35 0C-1.35 -1 -0.9 -1.75 0 -1.75Z';
/**
 * His tall bald egg of a head, centred on the origin, turned three-quarters to the right like Flipline's art: no
 * nose or ears drawn, just the dot eyes, high arched brows and the moustache doing all the work.
 */
export const head = inked(
  [[SKULL, soft('skin', [-2, -2.6], 5.6, 0.5, 'skinHi')]],
  [
    ...lit(SKULL, 'skin', shadow(0.5)),
    { d: strip(SKULL, [0.1, 16, 42], 0.4), fill: 'rim' },
    { d: ellipse(-0.25, -1.2, 0.55, 0.26), fill: 'skinHi' },
  ],
);

/** The thin neck between his collar and his chin, from the neck bone up. */
export const neckSkin = inked(
  [[tube(0, 0.1, -1.5, 0.3, 0.32), 'skin']],
  [{ d: tube(0.14, 0, -1.3, 0.13, 0.13), fill: 'skinLo' }],
);

const EYES = [0.2, 0.85];
const EYE_Y = -0.1;

/** Arched brows high on the forehead: each a crescent, thick in the middle. `tilt` lifts the inner ends (+) or drops them (-). */
function browArcs(tilt = 0, lift = 0): PathShape[] {
  return EYES.map((x, i) => {
    const inner = i === 0 ? 1 : -1;
    const yIn = -0.95 - lift - tilt * 0.25;
    const yOut = -0.95 - lift + tilt * 0.25;
    const [yl, yr] = inner === 1 ? [yOut, yIn] : [yIn, yOut];
    const top = -1.45 - lift;
    return {
      d: `M${n(x - 0.36)} ${n(yl)}C${n(x - 0.27)} ${n(top - 0.05)} ${n(x + 0.27)} ${n(top - 0.05)} ${n(x + 0.36)} ${n(yr)}C${n(x + 0.18)} ${n(top + 0.24)} ${n(x - 0.18)} ${n(top + 0.24)} ${n(x - 0.36)} ${n(yl)}Z`,
      fill: 'brow',
      stroke: { color: 'brow', width: 0.06 },
    };
  });
}

/** Small round eyes: a thin white ring round a big black pupil, as Flipline draws them. */
function eyes(look = 0.05, open = 1, up = 0): PathShape[] {
  return EYES.flatMap((x) => [
    outlined(ellipse(x, EYE_Y, 0.22, 0.3 * open), 'eyeWhite', 0.07),
    { d: ellipse(x + look, EYE_Y - up, 0.15, 0.22 * open), fill: 'eye' },
    { d: ellipse(x + look + 0.04, EYE_Y - up - 0.07 * open, 0.04, 0.05), fill: 'eyeWhite' },
  ]);
}
const shut = (): PathShape[] =>
  EYES.map((x) =>
    line(
      `M${n(x - 0.2)} ${n(EYE_Y)}C${n(x - 0.07)} ${n(EYE_Y + 0.12)} ${n(x + 0.07)} ${n(EYE_Y + 0.12)} ${n(x + 0.2)} ${n(EYE_Y)}`,
      'eye',
      0.1,
    ),
  );
const squint: PathShape[] = EYES.map((x, i) =>
  line(
    i === 0
      ? `M${n(x - 0.2)} ${n(EYE_Y - 0.18)}L${n(x + 0.18)} ${n(EYE_Y)}L${n(x - 0.2)} ${n(EYE_Y + 0.18)}`
      : `M${n(x + 0.2)} ${n(EYE_Y - 0.18)}L${n(x - 0.18)} ${n(EYE_Y)}L${n(x + 0.2)} ${n(EYE_Y + 0.18)}`,
    'eye',
    0.1,
  ),
);
const dazed: PathShape[] = EYES.flatMap((x) => [
  outlined(ellipse(x, EYE_Y, 0.22, 0.28), 'eyeWhite', 0.07),
  line(
    `M${n(x - 0.1)} ${n(EYE_Y - 0.08)}C${n(x - 0.03)} ${n(EYE_Y - 0.22)} ${n(x + 0.14)} ${n(EYE_Y - 0.12)} ${n(x + 0.08)} ${n(EYE_Y + 0.02)}C${n(x + 0.03)} ${n(EYE_Y + 0.15)} ${n(x - 0.14)} ${n(EYE_Y + 0.08)} ${n(x - 0.07)} ${n(EYE_Y - 0.02)}`,
    'eye',
    0.06,
  ),
]);

export const faces: Record<string, PathShape[]> = {
  face: [...eyes(), ...browArcs()],
  faceBlink: [...shut(), ...browArcs()],
  faceAngry: [...eyes(0.06, 0.85), ...browArcs(-1, -0.08)],
  faceHurt: [...squint, ...browArcs(1)],
  faceWorried: [...eyes(-0.01, 1.05), ...browArcs(1, 0.05)],
  faceDazed: [...dazed, ...browArcs(1)],
  faceBack: [...eyes(-0.07), ...browArcs()],
  faceUp: [...eyes(0.03, 1, 0.07), ...browArcs(0, 0.1)],
};

/** The great black handlebar moustache, centred under his eyes, each side drooping and then curling up. */
const STACHE_R =
  'M0 -0.3C0.4 -0.83 0.89 -0.65 1.18 -0.13C1.52 0.49 2.09 0.58 2.39 0.14C2.33 0.91 1.58 1.11 1.03 0.91C0.52 0.73 0.25 0.49 0 0.29Z';
const STACHE_L = mirror(STACHE_R);
const stacheShapes = (): PathShape[] => [
  { d: STACHE_R + STACHE_L, fill: 'stache', stroke: { color: 'stache', width: 0.1 } },
  line('M0.31 -0.23C0.67 -0.51 0.94 -0.19 1.16 0.2C1.33 0.49 1.57 0.59 1.8 0.59', 'stacheHi', 0.08),
  line(mirror('M0.31 -0.23C0.67 -0.51 0.94 -0.19 1.16 0.2C1.33 0.49 1.57 0.59 1.8 0.59'), 'stacheHi', 0.08),
];
export const stache = stacheShapes();
/** Mouth wide open under the moustache (shouting, hurt). */
export const stacheShout: PathShape[] = [
  outlined('M-0.5 0.3C-0.45 1.2 0.45 1.2 0.5 0.3Z', 'mouth', 0.1),
  { d: 'M-0.28 0.88C-0.1 0.74 0.12 0.74 0.3 0.88C0.14 1.04 -0.14 1.04 -0.28 0.88Z', fill: 'tongue' },
  ...stacheShapes(),
];
/** A gritted grin under the moustache (effort). */
export const stacheGrit: PathShape[] = [
  outlined('M-0.55 0.35C-0.28 0.75 0.28 0.75 0.55 0.35C0.28 0.5 -0.28 0.5 -0.55 0.35Z', 'eyeWhite', 0.08),
  ...stacheShapes(),
];

const TOQUE_BAND =
  'M-1.44 0.23C-1.59 -0.52 -1.84 -1.11 -2.06 -1.89L0.34 -2.35C0.68 -1.54 1.09 -0.7 1.37 -0.19C0.52 0.24 -0.38 0.47 -1.44 0.23Z';
const TOQUE_PUFF =
  'M-2.02 -1.45C-2.57 -1.26 -3.36 -1.54 -3.1 -2.18C-3.94 -2.3 -4.02 -3.24 -3.42 -3.62C-2.83 -4.03 -1.88 -3.99 -1.2 -3.28C-1 -3.83 -0.19 -4.01 0.29 -3.69C0.63 -3.48 0.74 -3.09 0.6 -2.83C1.18 -3.1 1.87 -2.64 1.68 -2.11C1.55 -1.67 0.9 -1.45 0.41 -1.63C0.18 -2.07 -0.03 -2.27 -0.26 -2.27C-0.96 -2.3 -1.86 -1.9 -2.02 -1.45Z';
/** The chef's toque: its band sits on the head at the origin, the puff rises above it. */
export const hat = resize(
  inked(
    [
      [TOQUE_BAND, soft('hat', [-1.6, -1.5], 3.8)],
      [TOQUE_PUFF, soft('hat', [-2.2, -3], 5)],
    ],
    [
      ...lit(TOQUE_BAND, 'hat', shadow(0.7)),
      ...lit(TOQUE_PUFF, 'hat', shadow(0.62)),
      line('M-1.2 -3.28C-1.31 -2.96 -1.26 -2.74 -1.11 -2.53', 'hatLo', 0.13),
      line('M0.6 -2.83C0.49 -2.6 0.27 -2.39 0.06 -2.32', 'hatLo', 0.13),
      line('M-1.52 -1.86L-1.07 -0.42M-0.88 -2.04L-0.44 -0.48M-0.26 -2.14L0.24 -0.58', 'hatLo', 0.11),
    ],
  ),
  0.88,
  0.79,
);

const CHUTE =
  'M-3.2 0.2C-3.6 -1.8 -1.8 -3.4 0 -3.4C1.8 -3.4 3.6 -1.8 3.2 0.2C2.3 -0.3 1.6 0.3 1 -0.1C0.4 0.35 -0.4 0.35 -1 -0.1C-1.6 0.3 -2.3 -0.3 -3.2 0.2Z';
/** The toque held overhead and puffed out like a parachute: his glide in When Pizzas Attack!. */
export const hatChute = inked(
  [[CHUTE, soft('hat', [-1.6, -2.6], 6.5)]],
  [
    ...lit(CHUTE, 'hat', shadow(0.8)),
    line('M-1 -0.1C-0.9 -1.2 -0.6 -2.2 -0.1 -3.3', 'hatLo', 0.12),
    line('M1 -0.1C1 -1.2 0.9 -2.3 0.6 -3.3', 'hatLo', 0.12),
  ],
);

const CAP_CROWN = 'M-1.65 0.09C-1.75 -1.54 -0.72 -2.5 0.55 -2.16C1.48 -1.93 1.83 -0.95 1.5 -0.19Z';
const CAP_PEAK = 'M0.08 -0.27C1 -1.08 2.48 -0.9 3.05 -0.35C3.51 0.1 2.46 0.49 1.19 0.27Z';
export const cap = moved(
  inked(
    [
      [CAP_CROWN, soft('hat', [-0.6, -1.4], 4)],
      [CAP_PEAK, 'scarf'],
    ],
    [
      ...lit(CAP_CROWN, 'hat', shadow(0.75), [0.16, KEY_LIGHT, 45]),
      line('M0.55 -2.16C0.97 -1.76 1.04 -1.29 1.02 -0.71', 'hatLo'),
      { d: ellipse(0.44, -1.19, 0.35, 0.32), fill: 'eyeWhite' },
      // The peak again, over the crown's shadow.
      { d: CAP_PEAK, fill: 'scarf' },
      ...lit(CAP_PEAK, 'scarf', shadow(0.3), [0.12, KEY_LIGHT, 55]),
    ],
  ),
  0.22,
  0.48,
);

const TRICORNE =
  'M-2.7 -0.8C-1.96 -1.13 -1.53 -2.38 -0.91 -2.47C-0.44 -2.52 -0.15 -2.04 0.14 -2.03C0.63 -2.16 0.94 -2.55 1.47 -2.21C1.91 -1.94 2.08 -1.21 2.76 -0.91C2.41 0.12 1.07 0.5 0 0.42C-0.95 0.44 -2.43 0.17 -2.7 -0.8Z';
export const captainHat = moved(
  inked(
    [[TRICORNE, soft('hat', [-1.4, -1.7], 5)]],
    [
      ...lit(TRICORNE, 'hat', shadow(0.6), [0.16, KEY_LIGHT, 50]),
      line('M-2.33 -0.68C-1.77 0.02 -0.66 0.23 0 0.15C0.85 0.24 1.92 -0.11 2.4 -0.8', 'button', 0.22),
      { d: ellipse(0.22, -1.09, 0.31, 0.37), fill: 'coat' },
    ],
  ),
  0.14,
  0.31,
);

// --- Arms and hands ---------------------------------------------------------------------------------------

export const UPPER_ARM = 1.9;
export const FORE_ARM = 1.55;
const ARM_R = 0.55;

/**
 * A white sleeve segment down +y, as an outline symbol and a fill symbol. `shaded` is the side its shadow is on and
 * `end` how round its far end is.
 */
function sleevePart(len: number, r0: number, r1: number, cuff: boolean, shaded = SHAFT, end = 1) {
  const d = tube(0, 0, len, r0, r1, end);
  return {
    line: limbLine(len, r0, r1, end, cuff),
    fill: [
      { d, fill: 'coat' },
      ...lit(d, 'coat', [r1 * 0.75, shaded, 62]),
      ...(cuff ? [{ d: tube(0, len - 0.2, len, r1 + 0.02, r1 + 0.04), fill: 'coatLo' }] : []),
    ],
  } satisfies { line: PathShape[]; fill: PathShape[] };
}
/**
 * His arm stretches up to four times its length to reach, and a round elbow would stretch into a black loop. The round
 * end of the forearm lies over the same joint, so this end is nearly flat.
 */
export const upperArm = sleevePart(UPPER_ARM, ARM_R, ARM_R * 0.92, false, SHAFT, 0.28);
export const foreArm = sleevePart(FORE_ARM, ARM_R * 0.92, ARM_R * 0.85, true);
/** The front one mostly points forward or up, holding the paddle, so its lower right side is the other one. */
export const foreArmFront = sleevePart(FORE_ARM, ARM_R * 0.92, ARM_R * 0.85, true, 180);

/** An open glove-less hand: the wrist at the origin, fingers down +y, thumb on the +x side. */
export const handOpen = inked(
  [
    [ellipse(0, 0.55, 0.62, 0.58), 'skin'],
    [tube(-0.38, 0.75, 1.15, 0.19, 0.17), 'skin'],
    [tube(0, 0.8, 1.32, 0.2, 0.18), 'skin'],
    [tube(0.38, 0.75, 1.18, 0.19, 0.17), 'skin'],
    ['M0.4 0.3C0.85 0.1 1.15 0.3 1 0.6C0.9 0.78 0.62 0.75 0.5 0.65Z', 'skin'],
  ],
  [{ d: ellipse(0.2, 0.68, 0.25, 0.2), fill: 'skinLo' }],
);

/** A closed fist (also his grip on the paddle's handle). */
export const fist = inked(
  [
    [ellipse(0, 0.6, 0.66, 0.6), 'skin'],
    ['M0.45 0.25C0.9 0.25 1.05 0.6 0.85 0.85C0.7 1 0.45 0.95 0.35 0.8Z', 'skin'],
  ],
  [
    line('M-0.45 0.95C-0.2 1.1 0.15 1.1 0.35 0.95', 'skinLo', 0.1),
    line('M-0.55 0.65C-0.3 0.8 0 0.8 0.2 0.7', 'skinLo', 0.08),
  ],
);

// --- Paddle and props ------------------------------------------------------------------------------------

/** Distance from his grip to the far end of the paddle's blade. */
export const PADDLE = 8.6;

/**
 * The wooden pizza peel: gripped at the origin, the handle and then the blade running down +y. He holds it blade up in
 * most poses, so its light edge is on the side that faces the key light once it is turned over.
 */
export const paddle = inked(
  [
    [rrect(-0.32, -0.75, 0.32, 3, 0.3), 'wood'],
    ['M-0.32 2.7L0.32 2.7L1 3.45L-1 3.45Z', 'wood'],
    [
      'M-0.95 3.3C-1.65 3.35 -2.1 3.65 -2.1 4.35L-2.1 7.4C-2.1 8.2 -1.6 8.6 -0.9 8.6L0.9 8.6C1.6 8.6 2.1 8.2 2.1 7.4L2.1 4.35C2.1 3.65 1.65 3.35 0.95 3.3Z',
      {
        type: 'linear',
        x0: 3.6,
        y0: 9.6,
        x1: -1.2,
        y1: 4.6,
        stops: [
          { offset: 0, color: 'woodHi' },
          { offset: 0.65, color: 'wood' },
          { offset: 1, color: 'wood' },
        ],
      },
    ],
  ],
  [
    {
      d: 'M-2.1 4.35C-2.1 3.65 -1.65 3.35 -0.95 3.3C-1.35 3.7 -1.5 4.3 -1.5 5L-1.5 7.6C-1.5 8.1 -1.35 8.4 -1.1 8.6L-0.9 8.6C-1.6 8.6 -2.1 8.2 -2.1 7.4Z',
      fill: 'woodLo',
    },
    {
      d: 'M2.1 4.35C2.1 3.65 1.65 3.35 0.95 3.3C1.35 3.7 1.55 4.3 1.55 5L1.55 7.6C1.55 8.1 1.4 8.4 1.1 8.6L0.9 8.6C1.6 8.6 2.1 8.2 2.1 7.4Z',
      fill: 'woodHi',
    },
    line('M-0.75 4.2C-0.85 5.5 -0.65 6.8 -0.8 8.1', 'grain', 0.08),
    line('M0.35 3.9C0.25 5.4 0.45 6.6 0.3 8.25', 'grain', 0.08),
    line('M1.05 4.6C1.15 5.6 1 6.6 1.1 7.6', 'grain', 0.07),
    { d: ellipse(0, -0.4, 0.13, 0.13), fill: 'line' },
  ],
);

/** The top of the shaker's inked chrome cap, above its centre: where Parmesan Shaker's spray comes out (props.ts). */
export const SHAKER_TIP = 1.45;
