import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { fill, tint } from './body';
import {
  blob,
  brush,
  ellipse,
  grown,
  height,
  meet,
  oval,
  spanPath,
  spanPoints,
  type Pt,
  type Span,
} from './draw';

/**
 * Red Ball's face: everything he acts with. Two tall eyes pressed together, a heavy brow and a mouth pushed round to the
 * side he faces. The shapes share the ball's centre as their origin and are already turned towards +x.
 */

/** Where the tongue leaves the mouth. */
export const MOUTH: Pt = [2.75, 1.95];

/* ---------------------------------------------------------------- eyes */

interface Eye {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}
/** The near eye, and the far one, narrower as the ball turns away under it. */
const NEAR: Eye = { cx: -1.26, cy: -0.55, rx: 1.76, ry: 2.05 };
const FAR: Eye = { cx: 2.0, cy: -0.7, rx: 1.5, ry: 2.0 };
const EYE_INK = 0.27;

type Edge = (x: number) => number;

interface Look {
  /** Where the eyes point: 0, 0 is straight at the viewer; 1 is as far as the iris goes. */
  gaze: Pt;
  /** Upper and lower lids: heights across the face. Left out, that side of the eye is wide open. */
  upper?: Edge;
  lower?: Edge;
  /** Iris and pupil sizes. */
  iris?: number;
  pupil?: number;
  /** Grows both eyes about their middles, or the near and the far one apart. */
  size?: number | [number, number];
  /** Only one eye is open; the other is drawn some other way. */
  only?: 'near' | 'far';
  /** How deep the lid's shadow falls on the eye. */
  shade?: number;
  /** The upper lid's line, for an eye no brow sits on. */
  lash?: number;
}

/** Both eyes, back to front: the dent they sit in, ink, white, iris, pupil, the lid's shadow and two highlights. */
function pairOf(look: Look): PathShape[] {
  const { gaze, iris = 1.04, pupil = 0.62, upper, lower, size = 1, shade = 0.46, lash = 0 } = look;
  const sizes = typeof size === 'number' ? [size, size] : size;
  const opening = (e: Eye, k: number, grow: number): Span =>
    meet(oval(e.cx, e.cy, e.rx * k + grow, e.ry * k + grow, 2.12), {
      ...(upper ? { top: (x: number) => upper(x) - grow * 0.6 } : {}),
      ...(lower ? { bot: (x: number) => lower(x) + grow } : {}),
    });
  const pair = [
    { eye: NEAR, k: sizes[0]!, w: 1, name: 'near' },
    { eye: FAR, k: sizes[1]!, w: 0.9, name: 'far' },
  ]
    .filter(({ name }) => !look.only || look.only === name)
    .map(({ eye, k, w }) => ({
      eye,
      k,
      w,
      open: opening(eye, k, 0),
      ink: opening(eye, k, EYE_INK),
      x: eye.cx + gaze[0] * (eye.rx * k - iris * w * 0.72),
      y: eye.cy + gaze[1] * (eye.ry * k - iris * 0.8),
    }));
  type Drawn = (typeof pair)[number];
  const both = (d: (p: Drawn) => string) => pair.map(d).join('');
  const inEye = (p: Drawn, s: Span) => spanPath(meet(s, p.open));
  const y = pair[0]!.y;
  return [
    // The dent the eyes sit in. One shape per eye: where two overlap in one path the even-odd rule cuts a hole.
    ...pair.map((p) =>
      fill(
        spanPath(
          meet(oval(p.eye.cx + 0.1, p.eye.cy + 0.3, p.eye.rx * p.k + 0.4, p.eye.ry * p.k + 0.38), {
            ...(lower ? { bot: (x: number) => lower(x) + 0.66 } : {}),
          }),
        ),
        tint('shadow', 0.45),
      ),
    ),
    ...pair.flatMap((p) => [fill(spanPath(p.ink), 'eyeLine'), fill(spanPath(p.open), 'eyeWhite')]),
    fill(
      both((p) => inEye(p, oval(p.x, p.y, iris * p.w, iris * 1.06))),
      'irisLo',
    ),
    fill(
      both((p) => inEye(p, oval(p.x, p.y + 0.05, (iris - 0.13) * p.w, iris - 0.08))),
      {
        type: 'linear',
        x0: 0,
        y0: y - iris * 0.55,
        x1: 0,
        y1: y + iris,
        stops: [
          { offset: 0, color: 'irisLo' },
          { offset: 0.45, color: 'iris' },
          { offset: 1, color: 'irisHi' },
        ],
      },
    ),
    fill(
      both((p) => inEye(p, oval(p.x, p.y, pupil * p.w, pupil * 1.08))),
      'pupil',
    ),
    // The shadow the lid or the brow drops on the eye.
    fill(
      both((p) => spanPath(meet(p.open, { bot: (x) => p.open.top(x) + shade }))),
      tint('eyeLo', 0.6),
    ),
    fill(
      both((p) => {
        const hx = p.x - iris * 0.34 * p.w;
        const hy = Math.max(p.y - iris * 0.4, p.open.top(hx) + 0.36);
        return (
          inEye(p, oval(hx, hy, 0.33 * iris * p.w, 0.36 * iris)) +
          inEye(p, oval(p.x + iris * 0.42 * p.w, p.y + iris * 0.46, 0.16 * iris, 0.17 * iris))
        );
      }),
      'shine',
    ),
    ...(lash
      ? pair.map((p) => {
          const { x0, x1, top } = p.ink;
          const at = [0.03, 0.22, 0.5, 0.78, 0.97].map((u): Pt => {
            const x = x0 + (x1 - x0) * u;
            return [x, top(x) + 0.14];
          });
          return fill(brush(at, lash, 0.35, 0.35), 'eyeLine');
        })
      : []),
  ];
}

/** A shut or squeezed eye: one bold stroke in the ink, over the dent. */
const shut = (points: readonly Pt[], width = 0.52): PathShape =>
  fill(brush(points, width, 0.28, 0.28), 'eyeLine');
/** The creases round a squeezed eye. */
const crease = (points: readonly Pt[], width = 0.24): PathShape =>
  fill(brush(points, width, 0.4, 0.4), 'groove');

/** The lid under the heavy brow: low at the bridge, lifting to the outside. */
const SCOWL = height([
  [-3.2, -1.95],
  [-1.3, -1.6],
  [0.42, -1.15],
  [1.9, -1.62],
  [3.6, -2.1],
]);
const FURY = height([
  [-3.2, -2.35],
  [-1.3, -1.55],
  [0.42, -0.62],
  [1.9, -1.45],
  [3.6, -2.35],
]);
/** The cheek pushed up by the smirk, under the far eye. */
const CHEEK = height([
  [-3.2, 1.75],
  [0.4, 1.3],
  [2, 0.98],
  [3.6, 0.45],
]);
const SQUINT = height([
  [-3.2, 0.45],
  [-1.3, 0.62],
  [0.4, 0.66],
  [2, 0.5],
  [3.6, 0.2],
]);
/** A heavy lid, half way down. */
const HEAVY = height([
  [-3.2, -0.5],
  [-1.3, -0.95],
  [0.4, -0.55],
  [2, -1.0],
  [3.6, -0.65],
]);

/** A spiral wound round (cx, cy). */
function spiral(cx: number, cy: number, r: number, turns: number, from: number): Pt[] {
  const steps = Math.round(turns * 8);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (i / steps) * turns * Math.PI * 2;
    const at = r * (0.1 + (0.9 * i) / steps);
    return [cx + Math.cos(a) * at, cy + Math.sin(a) * at] as Pt;
  });
}
const plain = (size: number | [number, number]) =>
  pairOf({ gaze: [0, 0], iris: 0.01, pupil: 0.001, size, shade: 0.3 }).filter((s) =>
    ['eyeLine', 'eyeWhite'].includes(s.fill as string),
  );
const dizzy = (from: number): PathShape[] => [
  ...plain([1.02, 0.86]),
  fill(brush(spiral(NEAR.cx, NEAR.cy, 1.42, 2.4, from), 0.3, 0.1, 0.08), 'iris'),
  fill(brush(spiral(FAR.cx, FAR.cy, 1.12, 2.2, from + 2), 0.27, 0.1, 0.08), 'iris'),
];

const NEAR_ARCH: Pt[] = [
  [-2.9, 0.15],
  [-2.3, -1.15],
  [-1.2, -1.75],
  [-0.2, -1.05],
  [0.2, 0.1],
];
const FAR_ARCH: Pt[] = [
  [0.85, 0.0],
  [1.2, -1.2],
  [2.1, -1.8],
  [3.0, -1.2],
  [3.4, -0.1],
];

export const eyes: Record<string, ArtSymbol> = {
  /** The signature look: lids down under the brow, eyes on the opponent, a cheek pushed up by the smirk. */
  eyesDetermined: pairOf({ gaze: [0.62, 0.12], upper: SCOWL, lower: CHEEK }),
  eyesDeterminedUp: pairOf({ gaze: [0.5, -0.5], upper: (x) => SCOWL(x) - 0.12 }),
  eyesDeterminedDown: pairOf({ gaze: [0.5, 0.62], upper: SCOWL }),
  /** The hit itself: lids slammed into a V, small hard irises. */
  eyesFurious: pairOf({ gaze: [0.55, 0.05], upper: FURY, lower: CHEEK, iris: 0.86, pupil: 0.42 }),
  /** Straining against a weight: one eye screwed shut, the other squinting up at it. */
  eyesStrain: [
    ...pairOf({
      gaze: [0.35, -0.6],
      only: 'far',
      upper: (x) => SCOWL(x) - 0.1,
      lower: SQUINT,
      iris: 0.8,
      pupil: 0.42,
    }),
    shut(
      [
        [-3.05, -1.35],
        [-1.6, -1.02],
        [-0.2, -0.5],
      ],
      0.58,
    ),
    shut(
      [
        [-0.2, -0.5],
        [-1.6, -0.1],
        [-2.9, 0.35],
      ],
      0.58,
    ),
    crease([
      [-3.75, -0.85],
      [-3.2, -0.5],
      [-2.55, -0.45],
    ]),
    crease([
      [-2.6, 0.95],
      [-1.6, 0.75],
      [-0.6, 0.35],
    ]),
  ],
  eyesOpen: pairOf({ gaze: [0.45, 0.05], lash: 0.42 }),
  eyesUp: pairOf({ gaze: [0.4, -0.75], lash: 0.42, lower: (x) => CHEEK(x) + 0.1 }),
  eyesDown: pairOf({ gaze: [0.4, 0.75], lash: 0.42 }),
  /** Shocked: the whites swell and the irises shrink to dots. */
  eyesWide: pairOf({
    gaze: [0.2, -0.05],
    size: [1.13, 1.12],
    iris: 0.62,
    pupil: 0.36,
    shade: 0.2,
    lash: 0.3,
  }),
  /** Dazed or worn out: lids half down, eyes drifting. */
  eyesDazed: pairOf({ gaze: [0.15, 0.25], upper: HEAVY, shade: 0.4, lash: 0.5 }),
  eyesDizzy0: dizzy(0),
  eyesDizzy1: dizzy(2.1),
  eyesDizzy2: dizzy(4.2),
  eyesDizzy: { loop: ['eyesDizzy0', 'eyesDizzy1', 'eyesDizzy2'], fps: 10 },
  /** Shut with glee. */
  eyesShut: [shut(NEAR_ARCH, 0.6), shut(FAR_ARCH, 0.56)],
  /** A wink: the far eye open, the near one shut. */
  eyesWink: [
    ...pairOf({ gaze: [0.5, -0.05], only: 'far', lash: 0.42, lower: CHEEK }),
    shut(
      [
        [-2.95, -0.75],
        [-1.9, -0.1],
        [-0.8, -0.15],
        [0.15, -0.95],
      ],
      0.56,
    ),
    crease([
      [-3.35, -0.35],
      [-2.9, 0.1],
      [-2.3, 0.3],
    ]),
  ],
  eyesBlink: [
    shut([
      [-2.95, -0.55],
      [-1.95, -0.02],
      [-0.75, 0.0],
      [0.25, -0.5],
    ]),
    shut(
      [
        [0.75, -0.62],
        [1.55, -0.12],
        [2.55, -0.16],
        [3.42, -0.7],
      ],
      0.48,
    ),
  ],
  /** Squeezed shut in pain: > <. */
  eyesHurt: [
    shut(
      [
        [-3.0, -1.75],
        [-1.6, -1.2],
        [-0.15, -0.55],
      ],
      0.6,
    ),
    shut(
      [
        [-0.15, -0.55],
        [-1.6, -0.12],
        [-2.9, 0.55],
      ],
      0.6,
    ),
    shut(
      [
        [3.55, -1.9],
        [2.3, -1.3],
        [1.0, -0.65],
      ],
      0.56,
    ),
    shut(
      [
        [1.0, -0.65],
        [2.3, -0.25],
        [3.45, 0.4],
      ],
      0.56,
    ),
    crease([
      [-3.6, -0.95],
      [-3.1, -0.62],
      [-2.4, -0.55],
    ]),
    crease([
      [3.95, -0.95],
      [3.5, -0.75],
      [2.95, -0.72],
    ]),
  ],
};

/* ---------------------------------------------------------------- brows */

/** A brow: a solid shape between its top and bottom edges, with the light catching its upper edge. */
const brow = (top: readonly Pt[], bottom: readonly Pt[], glint: readonly Pt[]): PathShape[] => [
  fill(blob([...top, ...bottom]), 'brow'),
  fill(brush(glint, 0.22, 0.45, 0.45), 'browHi'),
];
/** One thick brow stroke from end to end, for the brows that come apart. */
const stroke = (points: readonly Pt[], width: number, taperIn = 0.35, taperOut = 0.35): PathShape =>
  fill(brush(points, width, taperIn, taperOut), 'brow');

export const brows: Record<string, ArtSymbol> = {
  /** One heavy brow over both eyes, pinched down in the middle. */
  browAngry: brow(
    [
      [-3.5, -1.86],
      [-2.65, -2.78],
      [-1.1, -2.74],
      [0.42, -2.02],
      [1.75, -2.8],
      [2.95, -3.02],
      [3.72, -2.35],
    ],
    [
      [2.95, -2.02],
      [1.85, -1.62],
      [0.42, -0.72],
      [-1.15, -1.56],
      [-2.4, -1.84],
    ],
    [
      [-2.75, -2.44],
      [-1.2, -2.42],
      [0.15, -1.84],
    ],
  ),
  /** Slammed down for the hit. */
  browFurious: brow(
    [
      [-3.6, -2.5],
      [-2.8, -3.2],
      [-1.0, -2.6],
      [0.42, -1.72],
      [1.7, -2.72],
      [3.05, -3.42],
      [3.75, -2.75],
    ],
    [
      [3.0, -2.35],
      [1.85, -1.55],
      [0.42, -0.2],
      [-1.15, -1.5],
      [-2.5, -2.28],
    ],
    [
      [-2.75, -2.85],
      [-1.1, -2.28],
      [0.15, -1.5],
    ],
  ),
  /** Worried: inner ends up. */
  browWorried: [
    stroke(
      [
        [-3.0, -2.05],
        [-1.6, -2.75],
        [-0.25, -3.6],
      ],
      0.78,
      0.45,
      0.25,
    ),
    stroke(
      [
        [1.0, -3.85],
        [2.3, -3.15],
        [3.6, -2.55],
      ],
      0.72,
      0.25,
      0.45,
    ),
  ],
  /** Up in surprise. */
  browRaised: [
    stroke(
      [
        [-2.6, -2.75],
        [-1.35, -3.5],
        [0.05, -3.4],
      ],
      0.72,
    ),
    stroke(
      [
        [0.95, -3.62],
        [2.2, -3.92],
        [3.4, -3.1],
      ],
      0.66,
    ),
  ],
  /** One down, one up: showing off. */
  browCocky: [
    stroke(
      [
        [-3.3, -2.35],
        [-1.6, -2.55],
        [0.35, -1.7],
      ],
      0.92,
      0.4,
      0.2,
    ),
    stroke(
      [
        [0.8, -3.3],
        [2.1, -3.85],
        [3.5, -2.95],
      ],
      0.82,
      0.25,
      0.45,
    ),
  ],
  /** Easy arcs over a happy face. */
  browHappy: [
    stroke(
      [
        [-2.6, -2.62],
        [-1.4, -3.26],
        [-0.15, -3.02],
      ],
      0.62,
    ),
    stroke(
      [
        [1.0, -3.2],
        [2.2, -3.52],
        [3.35, -2.75],
      ],
      0.58,
    ),
  ],
};

/* ---------------------------------------------------------------- mouths */

interface Mouth {
  /** The corners, left and right. */
  from: Pt;
  to: Pt;
  /** How far the top edge sags (or arches, below 0) and how deep the mouth opens under it. */
  sag?: number;
  depth: number;
  /** Where the mouth is deepest, 0 to 1 along it. */
  peak?: number;
  /** Heights of the upper and lower teeth. */
  upper?: number;
  lower?: number;
  /** Lines between the teeth. */
  gaps?: readonly number[];
  tongue?: boolean;
  /** Clenched: the teeth fill it, with the bite line this far down (0 to 1). */
  bite?: number;
}

/** An open mouth: its ink, the dark inside, tongue, teeth cut to the opening, and the lip's shadow under it. */
function mouth(m: Mouth): PathShape[] {
  const { from, to, sag = 0.3, depth, peak = 0.5, upper = 0, lower = 0, gaps = [] } = m;
  const w = to[0] - from[0];
  const u = (x: number) => Math.min(1, Math.max(0, (x - from[0]) / w));
  const top: Edge = (x) => from[1] + (to[1] - from[1]) * u(x) + sag * 4 * u(x) * (1 - u(x));
  /** 0 at the corners, 1 at the peak, full and round between them. */
  const full: Edge = (x) => {
    const t = u(x) < peak ? u(x) / peak : (1 - u(x)) / (1 - peak);
    return Math.max(0, 1 - (1 - t) ** 2.3) ** 0.62;
  };
  const bot: Edge = (x) => top(x) + depth * full(x);
  const open: Span = { x0: from[0], x1: to[0], top, bot };
  const edge = spanPoints(open);
  const ink = grown(edge, 0.3);
  const mid = (from[0] + to[0]) / 2 + (peak - 0.5) * w;
  const deep = top(mid) + depth;
  const parts: PathShape[] = [
    fill(blob(ink.map(([x, y]): Pt => [x + 0.06, y + 0.34])), tint('shadow', 0.45)),
    fill(blob(ink), 'line'),
    fill(spanPath(open), 'mouthIn'),
  ];
  if (m.tongue) {
    const lick = oval(mid + 0.1, deep + depth * 0.08, w * 0.34, depth * 0.44);
    parts.push(
      fill(spanPath(meet(lick, open)), 'tongue'),
      fill(spanPath(meet(oval(mid - 0.1, deep - depth * 0.2, w * 0.16, depth * 0.07), open)), 'tongueHi'),
    );
  }
  const rows: string[] = [];
  if (m.bite !== undefined) rows.push(spanPath(open));
  if (upper) rows.push(spanPath(meet(open, { bot: (x) => top(x) + upper * (0.55 + 0.45 * full(x)) })));
  if (lower) rows.push(spanPath(meet(open, { top: (x) => bot(x) - lower * full(x) })));
  if (rows.length) parts.push(fill(rows.join(''), 'teeth'));
  if (m.bite !== undefined) {
    const at = m.bite;
    const across: Pt[] = [0.02, 0.27, 0.5, 0.73, 0.98].map((k) => {
      const x = from[0] + w * k;
      return [x, top(x) + (bot(x) - top(x)) * at];
    });
    parts.push(fill(brush(across, 0.2, 0.1, 0.1), 'line'));
  }
  for (const g of gaps) {
    const x = from[0] + w * g;
    const end = m.bite !== undefined ? bot(x) : top(x) + upper;
    parts.push(
      fill(
        brush(
          [
            [x, top(x)],
            [x + 0.03, (top(x) + end) / 2],
            [x, end],
          ],
          0.15,
          0,
          m.bite !== undefined ? 0 : 0.4,
        ),
        m.bite !== undefined ? 'line' : 'toothLo',
      ),
    );
  }
  return parts;
}
/** The fold at the corner of a mouth. */
const fold = (points: readonly Pt[], width = 0.32): PathShape => fill(brush(points, width, 0.4, 0.4), 'line');

export const mouths: Record<string, ArtSymbol> = {
  /** The signature smirk: one long stroke up the far cheek, closed off by its fold. */
  mouthSmirk: [
    fill(
      brush(
        [
          [0.5, 3.42],
          [2.0, 3.4],
          [3.15, 2.8],
          [3.85, 1.85],
        ],
        0.36,
        0.5,
        0.4,
      ),
      tint('shadow', 0.5),
    ),
    fill(
      brush(
        [
          [-0.1, 2.72],
          [1.6, 2.98],
          [2.95, 2.42],
          [3.8, 1.42],
        ],
        0.54,
        0.5,
        0.14,
      ),
      'line',
    ),
    fold(
      [
        [3.22, 1.2],
        [3.8, 1.26],
        [4.2, 1.72],
      ],
      0.36,
    ),
  ],
  /** The smirk with teeth in it: winning, and he knows it. */
  mouthGrin: [
    ...mouth({
      from: [0.35, 2.15],
      to: [3.95, 1.15],
      sag: 0.62,
      depth: 1.25,
      peak: 0.62,
      bite: 0.52,
      gaps: [0.27, 0.46, 0.64, 0.81],
    }),
    fold([
      [3.45, 0.72],
      [4.02, 0.92],
      [4.28, 1.45],
    ]),
  ],
  mouthSmile: [
    fill(
      brush(
        [
          [-1.15, 1.95],
          [0.35, 3.0],
          [2.1, 3.0],
          [3.5, 1.85],
        ],
        0.52,
        0.22,
        0.22,
      ),
      'line',
    ),
    fold(
      [
        [3.0, 1.5],
        [3.5, 1.52],
        [3.92, 1.92],
      ],
      0.32,
    ),
  ],
  /** Laughing out loud. */
  mouthHappy: mouth({
    from: [-1.5, 1.55],
    to: [3.75, 1.3],
    sag: 0.42,
    depth: 2.35,
    upper: 0.72,
    gaps: [0.3, 0.5, 0.7],
    tongue: true,
  }),
  /** A shout on the way up. */
  mouthWhee: mouth({
    from: [-0.35, 1.7],
    to: [3.45, 1.45],
    sag: 0.3,
    depth: 1.95,
    upper: 0.55,
    tongue: true,
  }),
  /** Clenched teeth: effort. */
  mouthGrit: mouth({
    from: [-0.1, 2.2],
    to: [3.85, 1.6],
    sag: -0.12,
    depth: 1.3,
    bite: 0.5,
    gaps: [0.22, 0.41, 0.6, 0.79],
  }),
  /** Clenched and pulled down at the corners: holding on. */
  mouthStrain: mouth({
    from: [0.1, 2.65],
    to: [3.6, 2.35],
    sag: -0.62,
    depth: 1.12,
    bite: 0.5,
    gaps: [0.22, 0.41, 0.6, 0.79],
  }),
  /** The battle cry that goes with a smash. */
  mouthRoar: mouth({
    from: [-0.55, 1.75],
    to: [4.0, 1.2],
    sag: -0.05,
    depth: 2.7,
    peak: 0.55,
    upper: 0.66,
    lower: 0.5,
    gaps: [0.26, 0.45, 0.64, 0.82],
    tongue: true,
  }),
  /** A small round gasp. */
  mouthOpen: [
    fill(ellipse(1.75, 2.72, 1.3, 1.42, 6), 'line'),
    fill(ellipse(1.75, 2.68, 0.98, 1.12, 6), 'mouthIn'),
    fill(spanPath(meet(oval(1.75, 3.55, 0.8, 0.5), oval(1.75, 2.68, 0.98, 1.12))), 'tongue'),
  ],
  /** Pain: the mouth knocked sideways, both rows of teeth showing. */
  mouthHurt: mouth({
    from: [-0.3, 2.5],
    to: [3.7, 1.85],
    sag: -0.75,
    depth: 2.05,
    peak: 0.4,
    upper: 0.5,
    lower: 0.5,
    tongue: true,
  }),
  /** The mouth the tongue comes out of. */
  mouthLick: mouth({
    from: [1.05, 1.5],
    to: [4.05, 1.05],
    sag: 0.05,
    depth: 1.9,
    peak: 0.55,
    upper: 0.5,
  }),
  /** A wobbly line: dizzy, worried, held. */
  mouthFrown: [
    fill(
      brush(
        [
          [-0.3, 2.9],
          [0.55, 2.3],
          [1.4, 2.85],
          [2.35, 2.2],
          [3.4, 2.6],
        ],
        0.46,
        0.2,
        0.2,
      ),
      'line',
    ),
  ],
  /** Cheeks full, lips tight. */
  mouthPuffed: [
    fill(
      brush(
        [
          [1.5, 2.35],
          [2.3, 2.05],
          [3.1, 2.2],
        ],
        0.56,
        0.2,
        0.2,
      ),
      'line',
    ),
    fold([
      [0.7, 1.55],
      [0.35, 2.35],
      [0.75, 3.15],
    ]),
    fold([
      [3.75, 1.25],
      [4.1, 1.95],
      [3.85, 2.6],
    ]),
  ],
  /** Ptoo. */
  mouthSpit: [
    fill(ellipse(3.05, 1.95, 0.95, 0.86), 'line'),
    fill(ellipse(3.1, 1.95, 0.62, 0.55), 'mouthIn'),
    fold([
      [1.75, 1.35],
      [1.45, 2.0],
      [1.8, 2.7],
    ]),
  ],
};
