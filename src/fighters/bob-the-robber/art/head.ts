import type { PathShape } from '../../../render/rig/types';
import { blob, crease, ellipse, fill, glow, model, sheer, sides, taper, type P } from './shapes';

/**
 * Bob's head and his faces (head space: the middle of the face is the origin). The mask does the acting. Its eye holes
 * tilt, its brows push its top edge up under the cap or down over the eyes, and his lids and mouth follow.
 */

export type View = 'front' | '3q';

// The bare head -----------------------------------------------------------------------------------------------

const FACE_3Q: P[] = [
  [0.1, -3.0],
  [2.1, -2.55],
  [3.1, -1.3],
  [3.22, -0.1],
  [3.24, 0.85],
  [2.92, 1.78],
  [2.12, 2.58],
  [0.95, 2.95],
  [-0.4, 2.86],
  [-1.72, 2.32],
  [-2.68, 1.36],
  [-3.1, 0.2],
  [-3.15, -1.1],
  [-2.2, -2.5],
];
const FACE_FRONT: P[] = [
  [0, -3.0],
  [2.2, -2.5],
  [3.18, -1.1],
  [3.24, 0.4],
  [2.86, 1.6],
  [1.94, 2.5],
  [0.7, 2.93],
  [-0.7, 2.93],
  [-1.94, 2.5],
  [-2.86, 1.6],
  [-3.24, 0.4],
  [-3.18, -1.1],
  [-2.2, -2.5],
];

const SKIN = { base: 'skin', lo: 'skinLo', hi: 'skinHi', rim: 'rim' };

/** An ear at (x, y), its fold on the side `flip` points to. */
function ear(x: number, y: number, flip: 1 | -1): PathShape[] {
  const at = (px: number, py: number): P => [x + px * flip, y + py];
  return [
    ...model(ellipse(x, y, 0.74, 0.95, -10 * flip), { ...SKIN, ink: [0.18, 0.3], shade: 0.3 }),
    fill(
      blob([at(-0.36, -0.42), at(0.12, -0.52), at(0.34, -0.1), at(0.2, 0.42), at(-0.12, 0.44), at(-0.02, 0)]),
      'skinDp',
    ),
    crease([at(-0.44, -0.3), at(-0.16, -0.66), at(0.24, -0.6), at(0.46, -0.2)], 0.14, 'skinHi'),
  ];
}

export const head3q = (): PathShape[] => [
  ...model(blob(FACE_3Q), { ...SKIN, ink: [0.2, 0.4], shade: 0.72, edge: 0.16, samples: 30 }),
  // The nose and the mask keep the light off the middle of his face.
  fill(
    blob([
      [0.4, 1.1],
      [1.4, 1.34],
      [2.4, 1.02],
      [2.2, 1.34],
      [1.3, 1.62],
      [0.62, 1.44],
    ]),
    'skinLo',
  ),
  fill(
    blob([
      [-2.35, 0.95],
      [-1.75, 0.75],
      [-1.05, 1.0],
      [-1.1, 1.4],
      [-1.7, 1.6],
      [-2.2, 1.4],
    ]),
    'skinHi',
  ),
  ...ear(-2.62, 0.5, 1),
];

export const headFront = (): PathShape[] => [
  ...ear(-3.2, 0.42, -1),
  ...ear(3.2, 0.42, 1),
  ...model(blob(FACE_FRONT), { ...SKIN, ink: [0.2, 0.4], shade: 0.7, edge: 0.16, samples: 30 }),
  fill(
    blob([
      [-0.75, 1.1],
      [0.2, 1.36],
      [0.95, 1.08],
      [0.8, 1.4],
      [0.1, 1.64],
      [-0.55, 1.42],
    ]),
    'skinLo',
  ),
  fill(
    blob([
      [-2.6, 0.95],
      [-2.0, 0.82],
      [-1.45, 1.05],
      [-1.5, 1.4],
      [-2.05, 1.58],
      [-2.5, 1.36],
    ]),
    'skinHi',
  ),
];

// The mask ----------------------------------------------------------------------------------------------------

const MASK: Record<View, P[]> = {
  '3q': [
    [-3.22, -1.95],
    [0, -2.3],
    [3.12, -1.95],
    [3.34, -0.95],
    [3.22, -0.06],
    [2.78, 0.52],
    [1.98, 0.76],
    [1.36, 0.42],
    [0.8, -0.1],
    [0.3, 0.46],
    [-0.46, 0.84],
    [-1.36, 0.68],
    [-1.98, 0.06],
    [-2.42, -0.5],
    [-3.18, -0.72],
  ],
  front: [
    [-3.3, -1.95],
    [0, -2.25],
    [3.3, -1.95],
    [3.42, -1.0],
    [3.16, -0.3],
    [2.5, 0.46],
    [1.44, 0.82],
    [0.6, 0.44],
    [0, -0.1],
    [-0.6, 0.44],
    [-1.44, 0.82],
    [-2.5, 0.46],
    [-3.16, -0.3],
    [-3.42, -1.0],
  ],
};

/** The bare mask, with the cap's shadow along its top. */
function mask(view: View): PathShape[] {
  const d = blob(MASK[view], 0.95);
  return [
    ...model(d, {
      base: 'mask',
      lo: 'maskLo',
      rim: 'rimLo',
      ink: [0.14, 0.24],
      shade: 0.42,
      edge: 0.13,
      samples: 32,
    }),
    fill(
      sides(
        [
          [-3.1, -1.9],
          [0, -2.15],
          [3.1, -1.9],
        ],
        [
          [3.2, -1.36],
          [1.6, -1.6],
          [0, -1.66],
          [-1.6, -1.6],
          [-3.1, -1.36],
        ],
      ),
      'maskLo',
    ),
  ];
}

// Eyes --------------------------------------------------------------------------------------------------------

interface Spot {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
/** Each eye hole, left then right on screen. */
export const EYES: Record<View, readonly [Spot, Spot]> = {
  '3q': [
    { x: -0.62, y: -0.42, rx: 1.02, ry: 0.94 },
    { x: 1.96, y: -0.44, rx: 0.84, ry: 0.9 },
  ],
  front: [
    { x: -1.34, y: -0.42, rx: 0.98, ry: 0.94 },
    { x: 1.34, y: -0.42, rx: 0.98, ry: 0.94 },
  ],
};

/** How an eye is held. Pairs run from its outer corner to the one by the nose; heights run 0 (top) to 1 (bottom). */
interface Look {
  /** The mask pulled down across the top of the hole. */
  cut?: readonly [number, number];
  /** His own lid under it, and how far its middle bows up. */
  lid: readonly [number, number];
  arch?: number;
  /** The lower lid pushed up from below. */
  low?: number;
  /** Where he looks, in units, the same for both eyes. */
  look?: P;
  /** The iris's size, 1 at rest. */
  iris?: number;
  /** How high the brow sits over each end of the hole. */
  brow: readonly [number, number];
  size?: number;
}

type Edge = (x: number) => number;

/** The part of the span x0 to x1 between two edges. Where they cross it closes to nothing. */
function between(x0: number, x1: number, top: Edge, bottom: Edge): string {
  const xs = Array.from(
    { length: 7 },
    (_, i) => (x0 + x1) / 2 - ((x1 - x0) / 2) * Math.cos((Math.PI * i) / 6),
  );
  const over = xs.map((x): P => [x, Math.min(top(x), bottom(x))]);
  const under = xs.map((x): P => [x, bottom(x)]);
  return sides(over, under.reverse());
}

function eye({ x, y, rx, ry }: Spot, inner: 1 | -1, look: Look): PathShape[] {
  const {
    cut = [-0.2, -0.2],
    lid,
    arch = 0.05,
    low = 0,
    look: at = [0.24, 0],
    iris = 1,
    brow,
    size = 1,
  } = look;
  const [w, h] = [rx * size, ry * size];
  const round =
    (by: number, side: 1 | -1): Edge =>
    (px) => {
      const u = Math.min(1, Math.abs(px - x) / (w + by));
      return y + side * (h + by) * Math.sqrt(1 - u * u);
    };
  /** A straight run from the outer end's height to the inner end's, bowed up by `bow`. */
  const run =
    ([a, b]: readonly [number, number], bow = 0): Edge =>
    (px) => {
      const t = Math.max(0, Math.min(1, 0.5 + (inner * (px - x)) / (2 * w)));
      return y - h + 2 * h * (a + (b - a) * t - bow * 4 * t * (1 - t));
    };
  const cutLine = run(cut);
  const hole: Edge = (px) => Math.max(round(0, -1)(px), cutLine(px));
  const lidLine = run(lid, arch);
  const top: Edge = (px) => Math.max(hole(px), lidLine(px));
  const lowLine = run([1 - low, 1 - low], 0.1);
  const bottom: Edge = (px) => Math.min(round(0, 1)(px), low ? lowLine(px) : Infinity);
  const [x0, x1] = [x - w, x + w];
  const [ix, iy] = [x + at[0], y + at[1]];
  /** A round part of the eye, kept inside the lids. */
  const kept = (cx: number, cy: number, r: number): string =>
    blob(
      Array.from({ length: 10 }, (_, i): P => {
        const a = (i / 10) * Math.PI * 2;
        const px = Math.max(x0 + 0.04, Math.min(x1 - 0.04, cx + r * Math.cos(a)));
        return [px, Math.max(top(px), Math.min(bottom(px), cy + r * 1.06 * Math.sin(a)))];
      }),
      0.9,
    );
  const lash = Array.from({ length: 7 }, (_, i): P => {
    const px = x0 - 0.08 + ((x1 - x0 + 0.16) * i) / 6;
    return [px, Math.min(top(Math.max(x0, Math.min(x1, px))), bottom(px) + 0.02)];
  });
  const under = Array.from({ length: 5 }, (_, i): P => {
    const px = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / 4;
    return [px, bottom(px)];
  });
  const r = 0.52 * iris;
  const browAt = (t: number, dy: number): P => [
    x + inner * (-1.12 + 2.24 * t) * w,
    y - h - 0.24 + brow[0] + (brow[1] - brow[0]) * t - 0.2 * Math.sin(Math.PI * t) + dy,
  ];
  const ridge = (dy: number) => [0, 0.25, 0.5, 0.75, 1].map((t) => browAt(t, dy));
  return [
    // The hole in the mask, his skin behind it, and the eye between his lids.
    fill(
      between(
        x0 - 0.15,
        x1 + 0.15,
        (px) => Math.max(round(0.15, -1)(px), cutLine(px) - 0.15),
        round(0.15, 1),
      ),
      'line',
    ),
    fill(between(x0, x1, hole, round(0, 1)), 'skinLo'),
    fill(between(x0, x1, top, bottom), 'eye'),
    fill(
      between(x0 + 0.05, x1 - 0.05, top, (px) => Math.min(bottom(px), top(px) + 0.26)),
      'eyeLo',
    ),
    fill(kept(ix, iy, r), 'irisLo'),
    fill(kept(ix, iy + 0.04, r * 0.8), 'iris'),
    fill(kept(ix, iy + r * 0.42, r * 0.5), 'irisHi'),
    fill(kept(ix, iy, r * 0.54), 'pupil'),
    fill(ellipse(ix - r * 0.36, Math.max(iy - r * 0.4, top(ix - r * 0.36) + 0.16), 0.17, 0.15), 'eye'),
    fill(ellipse(ix + r * 0.42, iy + r * 0.44, 0.08, 0.07), 'eye'),
    fill(taper(lash, 0.3, 0.5, 0.35), 'line'),
    ...(low ? [fill(taper(under, 0.13, 0.5, 0.2), 'line')] : []),
    // The brow, a ridge in the cloth with its shadow under it.
    fill(taper(ridge(0.12), 0.34, 0.6), 'maskLo'),
    fill(taper(ridge(0), 0.36, 0.6), 'maskHi'),
  ];
}

/** An eye that isn't open: his lids filling the hole, with `lines` drawn over them. */
function shut(
  { x, y, rx, ry }: Spot,
  inner: 1 | -1,
  brow: readonly [number, number],
  lines: PathShape[],
): PathShape[] {
  const ridge = (dy: number) =>
    [0, 0.33, 0.66, 1].map((t): P => [
      x + inner * (-1.12 + 2.24 * t) * rx,
      y - ry - 0.2 + brow[0] + (brow[1] - brow[0]) * t - 0.18 * Math.sin(Math.PI * t) + dy,
    ]);
  return [
    fill(ellipse(x, y, rx + 0.13, ry * 0.86 + 0.13), 'line'),
    fill(ellipse(x, y, rx, ry * 0.86), 'skinLo'),
    fill(ellipse(x - 0.1, y - 0.12, rx * 0.8, ry * 0.58), 'skin'),
    ...lines,
    fill(taper(ridge(0.12), 0.34, 0.6), 'maskLo'),
    fill(taper(ridge(0), 0.36, 0.6), 'maskHi'),
  ];
}

const pair = (view: View, draw: (spot: Spot, inner: 1 | -1) => PathShape[]): PathShape[] => [
  ...draw(EYES[view][0], 1),
  ...draw(EYES[view][1], -1),
];

const open =
  (look: Look) =>
  (view: View): PathShape[] =>
    pair(view, (spot, inner) => eye(spot, inner, look));

/** Closed in a blink or, bowed the other way, in a laugh. */
const closed =
  (happy: boolean) =>
  (view: View): PathShape[] =>
    pair(view, (spot, inner) => {
      const { x, y, rx } = spot;
      const s = happy ? -1 : 1;
      const arc: P[] = [-1, -0.5, 0, 0.5, 1].map((t) => [
        x + rx * 0.86 * t,
        y + 0.12 + s * 0.36 * (1 - t * t) - s * 0.1,
      ]);
      return shut(spot, inner, happy ? [-0.16, -0.2] : [0, 0], [fill(taper(arc, 0.32, 0.5, 0.2), 'line')]);
    });

/** Screwed shut: each eye a > or a < with the folds beside it. */
const clenched = (view: View): PathShape[] =>
  pair(view, (spot, inner) => {
    const { x, y, rx } = spot;
    const w = rx * 0.72;
    const v: P[] = [
      [x - inner * w, y - 0.46],
      [x + inner * w * 0.2, y - 0.2],
      [x + inner * w * 0.9, y + 0.04],
    ];
    const u: P[] = [
      [x + inner * w * 0.9, y + 0.02],
      [x + inner * w * 0.1, y + 0.22],
      [x - inner * w, y + 0.44],
    ];
    return shut(
      spot,
      inner,
      [0.02, 0.36],
      [fill(taper(v, 0.32, 0.7), 'line'), fill(taper(u, 0.28, 0.3), 'line')],
    );
  });

/** Knocked silly: one eye big and one small, rolling apart. */
const rolling = (view: View): PathShape[] => {
  const [a, b] = EYES[view];
  return [
    ...eye(a, 1, { lid: [0.12, 0.2], look: [-0.24, 0.3], iris: 0.72, brow: [-0.12, -0.3] }),
    ...eye(b, -1, { lid: [0.36, 0.26], look: [0.26, -0.18], iris: 0.72, brow: [0.12, -0.02] }),
  ];
};

/** Only the lit slits of his eyes, for the dark. */
const glowing = (view: View, halo: boolean): PathShape[] =>
  pair(view, ({ x, y, rx, ry }, inner) => {
    const slit = (k: number) =>
      sides(
        [
          [x - inner * rx * k, y - 0.34 * k],
          [x, y - 0.12 * k],
          [x + inner * rx * k, y + 0.16 * k],
        ],
        [
          [x + inner * rx * k * 0.7, y + 0.44 * k],
          [x, y + 0.56 * k],
          [x - inner * rx * k * 0.75, y + 0.3 * k],
        ],
      );
    return [
      ...(halo
        ? [
            fill(
              ellipse(x, y + 0.12, rx * 1.7, ry * 1.3),
              glow(x, y + 0.12, rx * 1.7, [
                [0, 'glow', 0.6],
                [0.45, 'glow', 0.26],
                [1, 'glow', 0],
              ]),
            ),
          ]
        : []),
      fill(slit(1), 'glow'),
      fill(slit(0.62), 'eye'),
    ];
  });

const LOOKS = {
  /** At ease: half-lidded, watching ahead. */
  sly: open({ lid: [0.33, 0.28], look: [0.3, 0.08], low: 0.08, brow: [-0.04, 0.06] }),
  /** The same with one brow up, for a grin. */
  cocky: (view: View): PathShape[] => [
    ...eye(EYES[view][0], 1, { lid: [0.22, 0.24], look: [0.32, 0.04], low: 0.14, brow: [-0.22, -0.12] }),
    ...eye(EYES[view][1], -1, { lid: [0.42, 0.46], look: [0.24, 0.12], low: 0.16, brow: [0.06, 0.18] }),
  ],
  /** Watching his back: the eyes slide to their corners. */
  glance: open({ lid: [0.3, 0.3], look: [-0.46, 0.02], low: 0.12, brow: [-0.04, 0] }),
  angry: open({
    cut: [0.06, 0.42],
    lid: [0.12, 0.46],
    look: [0.26, 0.14],
    low: 0.12,
    brow: [0.02, 0.62],
    iris: 0.92,
  }),
  fierce: open({
    cut: [0, 0.34],
    lid: [0.02, 0.36],
    look: [0.24, 0.08],
    brow: [-0.08, 0.5],
    iris: 0.84,
    size: 1.04,
  }),
  wide: open({ lid: [-0.1, -0.1], look: [0.14, 0], brow: [-0.26, -0.34], iris: 0.66, size: 1.08 }),
  blink: closed(false),
  happy: closed(true),
  hurt: clenched,
  dazed: rolling,
  sneak: open({ lid: [0.34, 0.4], look: [-0.42, 0.08], low: 0.2, brow: [0.04, 0.14] }),
};

// Nose and mouth ----------------------------------------------------------------------------------------------

function nose(view: View): PathShape[] {
  const x = view === '3q' ? 1.24 : 0;
  return [
    ...model(ellipse(x, 0.66, 0.74, 0.6), { ...SKIN, ink: [0.14, 0.26], shade: 0.32, samples: 12 }),
    fill(ellipse(x - 0.26, 0.44, 0.24, 0.15, -20), 'skinHi'),
  ];
}

/** Every mouth is drawn for the three-quarter view, round x 1; the front view moves it to the middle. */
type Move = (points: readonly (readonly [number, number])[]) => P[];

/** An open mouth: its lip line, the dark inside, and what shows in it. */
const lips = (d: string, inside: PathShape[]): PathShape[] => [
  ...model(d, { base: 'mouth', ink: [0.16, 0.22], samples: 12 }),
  ...inside,
];
/** The crease a mouth pushes into the cheek. */
const cheek = (at: Move, x: number, y: number, s: 1 | -1 = 1): PathShape =>
  crease(
    at([
      [x - 0.12 * s, y - 0.34],
      [x + 0.14 * s, y - 0.06],
      [x + 0.06 * s, y + 0.26],
    ]),
    0.17,
    'line',
  );

const MOUTHS: Record<string, (at: Move) => PathShape[]> = {
  /** One corner up. */
  smirk: (at) => [
    fill(
      taper(
        at([
          [-0.5, 1.7],
          [0.24, 2.06],
          [1.16, 2.08],
          [2.0, 1.76],
          [2.56, 1.22],
        ]),
        0.28,
        0.6,
        0.12,
      ),
      'line',
    ),
    crease(
      at([
        [2.36, 1.08],
        [2.58, 1.2],
        [2.74, 1.42],
      ]),
      0.16,
      'line',
    ),
    crease(
      at([
        [0.62, 2.46],
        [1.1, 2.52],
        [1.5, 2.42],
      ]),
      0.13,
      'skinDp',
    ),
  ],
  flat: (at) => [
    fill(
      taper(
        at([
          [0.0, 2.02],
          [0.6, 1.9],
          [1.3, 2.04],
          [2.0, 1.86],
        ]),
        0.26,
        0.5,
        0.2,
      ),
      'line',
    ),
  ],
  /** All his teeth, one corner higher. */
  grin: (at) => {
    const top = at([
      [-0.5, 1.5],
      [0.5, 1.74],
      [1.6, 1.62],
      [2.62, 1.06],
    ]);
    const low = at([
      [2.44, 1.78],
      [1.72, 2.32],
      [0.6, 2.46],
      [-0.18, 2.12],
    ]);
    return [
      ...lips(sides(top, low), [
        fill(
          sides(
            top,
            at([
              [2.4, 1.7],
              [1.66, 2.18],
              [0.6, 2.32],
              [-0.14, 2.04],
            ]),
          ),
          'eye',
        ),
        fill(
          sides(
            at([
              [2.52, 1.42],
              [1.7, 1.94],
              [0.56, 2.08],
              [-0.34, 1.78],
            ]),
            at([
              [-0.18, 2.12],
              [0.6, 2.46],
              [1.72, 2.32],
              [2.44, 1.78],
            ]).reverse(),
          ),
          'eyeLo',
        ),
        crease(
          at([
            [2.5, 1.42],
            [1.66, 1.94],
            [0.56, 2.08],
            [-0.34, 1.78],
          ]),
          0.1,
        ),
        ...[0.18, 0.86, 1.52, 2.1].map((x, i) =>
          crease(
            at([
              [x, 1.62 - i * 0.06],
              [x + 0.03, 1.95 - i * 0.04],
              [x, 2.36 - i * 0.12],
            ]),
            0.08,
          ),
        ),
      ]),
      cheek(at, 2.66, 1.06),
      cheek(at, -0.56, 1.5, -1),
    ];
  },
  /** Teeth clenched with the effort. */
  grit: (at) => {
    const top = at([
      [-0.32, 1.6],
      [0.4, 1.5],
      [1.5, 1.46],
      [2.36, 1.4],
    ]);
    const low = at([
      [2.42, 2.16],
      [1.6, 2.4],
      [0.5, 2.44],
      [-0.3, 2.3],
    ]);
    return [
      ...lips(sides(top, low), [
        fill(sides(top, low), 'eye'),
        fill(
          sides(
            at([
              [-0.3, 1.98],
              [0.5, 1.98],
              [1.6, 1.94],
              [2.4, 1.8],
            ]),
            low,
          ),
          'eyeLo',
        ),
        crease(
          at([
            [-0.34, 1.96],
            [0.5, 1.98],
            [1.6, 1.94],
            [2.42, 1.8],
          ]),
          0.12,
        ),
        ...[0.2, 0.82, 1.42, 1.96].map((x) =>
          crease(
            at([
              [x, 1.48],
              [x + 0.03, 1.95],
              [x, 2.42],
            ]),
            0.09,
          ),
        ),
      ]),
      cheek(at, 2.62, 1.62),
      cheek(at, -0.58, 1.8, -1),
    ];
  },
  /** A battle cry. */
  shout: (at) => {
    const top = at([
      [-0.24, 1.56],
      [0.5, 1.36],
      [1.5, 1.32],
      [2.36, 1.42],
    ]);
    const low = at([
      [2.34, 2.02],
      [1.76, 2.62],
      [0.9, 2.74],
      [0.12, 2.5],
      [-0.26, 1.98],
    ]);
    return [
      ...lips(sides(top, low), [
        fill(
          sides(
            top,
            at([
              [2.24, 1.66],
              [1.5, 1.7],
              [0.5, 1.74],
              [-0.14, 1.78],
            ]),
          ),
          'eye',
        ),
        fill(
          blob(
            at([
              [0.24, 2.4],
              [0.8, 2.14],
              [1.5, 2.12],
              [1.94, 2.34],
              [1.5, 2.6],
              [0.9, 2.66],
            ]),
          ),
          'tongue',
        ),
        crease(
          at([
            [0.82, 2.24],
            [1.2, 2.3],
            [1.56, 2.22],
          ]),
          0.12,
          'tongueHi',
        ),
      ]),
      cheek(at, 2.66, 1.5),
    ];
  },
  /** Caught one: a crooked yelp. */
  yelp: (at) => {
    const top = at([
      [-0.1, 1.9],
      [0.5, 1.5],
      [1.4, 1.42],
      [2.2, 1.66],
    ]);
    const low = at([
      [2.1, 2.22],
      [1.4, 2.62],
      [0.6, 2.62],
      [0.04, 2.42],
    ]);
    return lips(sides(top, low), [
      fill(
        sides(
          top,
          at([
            [2.08, 1.78],
            [1.4, 1.72],
            [0.6, 1.82],
            [0.06, 2.06],
          ]),
        ),
        'eye',
      ),
      fill(
        blob(
          at([
            [0.5, 2.5],
            [0.94, 2.16],
            [1.56, 2.14],
            [1.84, 2.32],
            [1.4, 2.54],
            [0.8, 2.58],
          ]),
        ),
        'tongue',
      ),
    ]);
  },
  /** Laughing at the job he has just pulled. */
  laugh: (at) => {
    const top = at([
      [-0.62, 1.38],
      [0.4, 1.62],
      [1.6, 1.54],
      [2.66, 1.04],
    ]);
    const low = at([
      [2.48, 1.86],
      [1.8, 2.52],
      [0.9, 2.72],
      [0.0, 2.44],
      [-0.5, 1.88],
    ]);
    return [
      ...lips(sides(top, low), [
        fill(
          sides(
            top,
            at([
              [2.54, 1.48],
              [1.6, 1.96],
              [0.4, 2.02],
              [-0.5, 1.72],
            ]),
          ),
          'eye',
        ),
        fill(
          blob(
            at([
              [0.2, 2.42],
              [0.8, 2.22],
              [1.5, 2.2],
              [1.9, 2.34],
              [1.4, 2.58],
              [0.8, 2.64],
            ]),
          ),
          'tongue',
        ),
        crease(
          at([
            [0.84, 2.32],
            [1.2, 2.36],
            [1.54, 2.3],
          ]),
          0.1,
          'tongueHi',
        ),
      ]),
      cheek(at, 2.7, 1.04),
      cheek(at, -0.68, 1.36, -1),
    ];
  },
  gasp: (at) =>
    lips(
      blob(
        at([
          [0.62, 1.92],
          [1.12, 1.6],
          [1.62, 1.86],
          [1.66, 2.3],
          [1.16, 2.58],
          [0.66, 2.36],
        ]),
      ),
      [
        fill(
          blob(
            at([
              [0.8, 2.34],
              [1.14, 2.2],
              [1.5, 2.3],
              [1.16, 2.5],
            ]),
          ),
          'tongue',
        ),
      ],
    ),
  /** Lips pursed behind a finger. */
  shush: (at) => [
    ...lips(
      blob(
        at([
          [0.98, 2.0],
          [1.26, 1.8],
          [1.54, 1.98],
          [1.28, 2.24],
        ]),
      ),
      [],
    ),
    crease(
      at([
        [0.72, 1.78],
        [0.78, 2.02],
        [0.72, 2.26],
      ]),
      0.12,
      'skinDp',
    ),
    crease(
      at([
        [1.86, 1.76],
        [1.78, 2.0],
        [1.86, 2.24],
      ]),
      0.12,
      'skinDp',
    ),
  ],
  /** A wobble with the tongue lolling out of it. */
  woozy: (at) => [
    fill(
      taper(
        at([
          [-0.1, 1.86],
          [0.4, 2.08],
          [0.95, 1.84],
          [1.5, 2.08],
          [2.1, 1.84],
        ]),
        0.26,
        0.5,
        0.3,
      ),
      'line',
    ),
    ...model(
      blob(
        at([
          [1.0, 1.98],
          [1.6, 2.02],
          [1.66, 2.42],
          [1.34, 2.62],
          [1.04, 2.44],
        ]),
      ),
      {
        base: 'tongue',
        lo: 'mouth',
        ink: [0.12, 0.16],
        shade: 0.16,
        samples: 12,
      },
    ),
  ],
};

const MOVES: Record<View, Move> = {
  '3q': (points) => points.map(([x, y]) => [x, y] as const),
  front: (points) => points.map(([x, y]) => [(x - 1.05) * 1.04, y] as const),
};

const face = (view: View, look: keyof typeof LOOKS, mouth: string): PathShape[] => [
  ...mask(view),
  ...LOOKS[look](view),
  ...nose(view),
  ...MOUTHS[mouth]!(MOVES[view]),
];

/** Two warm patches where a laugh or a shout reddens his cheeks. */
const flushed = (view: View): PathShape[] =>
  (view === '3q' ? [-1.42, 2.72] : [-2.1, 2.1]).map((x) =>
    fill(ellipse(x, 1.42, 0.52, 0.34), sheer('blush', 0.55)),
  );

export const faces: Record<string, () => PathShape[]> = {
  faceFront: () => face('front', 'sly', 'smirk'),
  faceFrontBlink: () => face('front', 'blink', 'smirk'),
  faceFrontGrin: () => face('front', 'cocky', 'grin'),
  faceFrontHurt: () => face('front', 'hurt', 'yelp'),
  faceFrontStrain: () => face('front', 'hurt', 'grit'),
  faceFrontDazed: () => face('front', 'dazed', 'woozy'),
  faceFrontWide: () => face('front', 'wide', 'gasp'),
  faceFrontAngry: () => face('front', 'angry', 'grit'),
  faceFrontShout: () => face('front', 'fierce', 'shout'),
  face3q: () => face('3q', 'sly', 'smirk'),
  face3qBlink: () => face('3q', 'blink', 'smirk'),
  face3qGlance: () => face('3q', 'glance', 'smirk'),
  face3qAngry: () => face('3q', 'angry', 'grit'),
  face3qFocus: () => face('3q', 'angry', 'flat'),
  face3qShout: () => face('3q', 'fierce', 'shout'),
  face3qGrin: () => face('3q', 'cocky', 'grin'),
  face3qLaugh: () => [...flushed('3q'), ...face('3q', 'happy', 'laugh')],
  face3qHurt: () => face('3q', 'hurt', 'yelp'),
  face3qStrain: () => face('3q', 'hurt', 'grit'),
  face3qWide: () => face('3q', 'wide', 'gasp'),
  face3qDazed: () => face('3q', 'dazed', 'woozy'),
  face3qShush: () => face('3q', 'sneak', 'shush'),
  /** Only his eyes, glowing in the dark: drawn over the shadow he hides in (Shadow Step). */
  face3qShadow: () => glowing('3q', true),
};
