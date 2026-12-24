import { KEY_LIGHT, RIM_SIDE, SHADE_SIDE } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';
import { fill, ink, line, path, place, quill, solid, strip, type Material, type Node, type Pt } from './draw';

/**
 * The Duck's body: a big soft head flowing down a short neck into a puffed-out chest, a round belly and a perky tail,
 * on short orange legs with webbed feet. Every part sits round its bone's origin, facing right, y down, in rig units
 * (he stands 11 tall). His face is in face.ts, his wings in wings.ts.
 */

/** Half the size of the belly and the head, for whatever sits on them. */
export const BODY_R = 2.9;
export const HEAD_R = 2.7;
/** Hip to knee, knee to ankle, and how far the ankle sits above the sole. */
export const THIGH = 1.15;
export const SHIN = 1.2;
export const ANKLE = 0.62;

export const DOWN: Material = { line: 'ring', base: 'body', shade: 'bodyLo', light: 'bodyHi' };
export const WEBBED: Material = { line: 'legLine', base: 'leg', shade: 'legLo', light: 'legHi' };

/**
 * Plumage lit from the upper left. The middle of every part is the same flat color, so the head, the neck and the
 * body run into each other with no seam.
 */
const plumage = (x: number, y: number, r: number): Paint => ({
  type: 'radial',
  cx: x,
  cy: y,
  r,
  stops: [
    { offset: 0, color: 'bodyHi' },
    { offset: 0.28, color: 'bodyMid' },
    { offset: 0.62, color: 'body' },
    { offset: 1, color: 'body' },
  ],
});

/** Loose tufts of down breaking a form's edge: where each is rooted, its angle, length, width and bend. */
type Tuft = readonly [x: number, y: number, deg: number, len: number, w: number, bend: number];
const tufts = (specs: readonly Tuft[]) =>
  specs.map(([x, y, deg, len, w, bend]) => place(quill(len, w, bend), deg, x, y));
/** A form's outline with its tufts, and its plumage under any shading. */
const outlined = (form: Node[], loose: Node[][]): PathShape[] => [
  fill(ink(form, 0.2, 0.36), 'ring'),
  ...loose.map((t) => fill(ink(t, 0.2, 0.3), 'ring')),
];

/** The body: the back of the neck, the rump, a round belly and the chest he sticks out. */
export const BODY: Node[] = [
  [-1.75, -2.2],
  [-2.6, -1.1],
  [-2.92, 0.15],
  [-2.65, 1.25],
  [-1.7, 2.12],
  [-0.1, 2.48],
  [1.55, 2.12],
  [2.62, 1.05],
  [3.0, -0.35],
  [2.75, -1.5],
  [1.6, -2.5],
  [0, -2.8],
];
const LOOSE = tufts([
  [2.4, -0.75, 56, 1.3, 0.95, -0.2],
  [2.0, 0.6, 74, 1.1, 0.85, -0.15],
  [-2.15, 0.95, 144, 1.2, 0.95, -0.25],
]);
export const bodyLine: PathShape[] = outlined(BODY, LOOSE);

/** Little scallops of down on the chest and the belly. */
const fleck = (x: number, y: number, s: number, deg: number): string => {
  const [a, c, b] = place(
    [
      [-0.5, -0.12],
      [0.02, 0.42],
      [0.5, -0.18],
    ],
    deg,
    x,
    y,
    s,
  ) as [Node, Node, Node];
  return line([a[0], a[1]], [c[0], c[1]], [b[0], b[1]], 0.2 * s, 0.1);
};

const bodyShade: PathShape[] = [
  fill(LOOSE.map((t) => path(t)).join(''), 'bodyLo'),
  fill(path(BODY), {
    type: 'radial',
    cx: -1.15,
    cy: -0.75,
    r: 2.1,
    stops: [
      { offset: 0, color: 'bodyMid' },
      { offset: 1, color: 'body' },
    ],
  }),
  fill(strip(BODY, { towards: SHADE_SIDE + 14, width: 1.5, spread: 100 }), {
    type: 'linear',
    x0: 0,
    y0: 0,
    x1: 1.6,
    y1: 2.4,
    stops: [
      { offset: 0, color: 'bodyLo' },
      { offset: 0.55, color: 'bodyLo' },
      { offset: 1, color: 'bodyDeep' },
    ],
  }),
];
const bodyMarks: PathShape[] = [
  fill([fleck(0.35, 1.0, 1, 8), fleck(1.6, 0.35, 0.9, -14), fleck(-0.95, 1.35, 0.8, 20)].join(''), 'bodyLo'),
  fill(strip(BODY, { towards: 178, width: 0.36, spread: 44, inset: 0.32 }), 'bodyHi'),
  fill(strip(BODY, { towards: RIM_SIDE + 6, width: 0.2, spread: 34, inset: 0.1 }), 'rim'),
];
/** The shadow his chin drops on his chest. */
const chin: PathShape = fill(
  path([
    [-0.9, -0.75, 1],
    [0.5, -0.18],
    [1.95, -0.42],
    [2.9, -1.25, 1],
    [2.2, -1.9],
    [0.6, -1.4],
  ]),
  'bodyLo',
);
/**
 * The belly for a head stretched away from it, where the shadow of his chin would stay behind like an orange cap
 * (`neckShadow` in poses.ts). The neck carries its own shadow, which follows the head.
 */
export const bodyBare: PathShape[] = [...bodyShade, ...bodyMarks];
export const body: PathShape[] = [...bodyShade, chin, ...bodyMarks];

/**
 * The neck, one unit long along +x from the chest to the head, stretched between them on every frame (finish.ts), so
 * he stays one soft body however far his head reaches.
 */
const NECK: Node[] = [
  [-0.12, -2.35],
  [0.4, -1.75],
  [1.0, -1.95],
  [1.12, 0],
  [1.0, 1.95],
  [0.4, 1.75],
  [-0.12, 2.35],
  [-0.2, 0],
];
export const neckLine: PathShape[] = [
  fill(path(NECK.map(([x, y, k]): Node => [x, y + Math.sign(y) * (y > 0 ? 0.2 : 0.34), k])), 'ring'),
];
export const neck: PathShape[] = [fill(path(NECK), 'body')];
/** The neck stretched out, with its own light: his throat in shadow and a shine along the nape. */
export const neckLong: PathShape[] = [
  fill(path(NECK), 'body'),
  fill(
    path([
      [-0.15, 2.3, 1],
      [0.4, 1.75],
      [1.02, 1.95, 1],
      [1.02, 0.85],
      [0.4, 0.8],
      [-0.1, 0.55, 1],
    ]),
    'bodyLo',
  ),
  fill(line([0.02, -1.62], [0.45, -1.2], [0.95, -1.35], 0.4, 0.2), 'bodyHi'),
];

/** The head: full cheeks, a rounded crown, and two tufts of down at the nape. */
export const HEAD: Node[] = [
  [-0.25, -2.66],
  [1.2, -2.4],
  [2.3, -1.35],
  [2.66, 0.05],
  [2.3, 1.45],
  [1.1, 2.42],
  [-0.5, 2.62],
  [-1.85, 2.12],
  [-2.66, 0.95],
  [-2.72, -0.4],
  [-2.0, -1.85],
];
const NAPE = tufts([
  [-1.7, 1.35, 158, 1.45, 1.1, -0.2],
  [-2.1, 0.25, 172, 1.15, 0.95, -0.18],
]);
export const headLine: PathShape[] = outlined(HEAD, NAPE);
export const head: PathShape[] = [
  fill(NAPE.map((t) => path(t)).join(''), 'body'),
  fill(path(HEAD), plumage(-0.95, -1.35, 3.2)),
  fill(strip(HEAD, { towards: 44, width: 0.9, spread: 76 }), 'bodyLo'),
  fill(strip(HEAD, { towards: KEY_LIGHT, width: 0.36, spread: 44, inset: 0.32 }), 'bodyHi'),
  fill(strip(HEAD, { towards: 24, width: 0.18, spread: 34, inset: 0.1 }), 'rim'),
];

/** Three soft feathers standing up off his crown, on a bone of their own so they lag and bounce. */
const tuftOf = (
  spec: readonly (readonly [deg: number, len: number, w: number, bend: number])[],
): PathShape[] =>
  spec.flatMap(([deg, len, w, bend]) =>
    solid(place(quill(len, w, bend, 0), deg, 0, 0), DOWN, { shade: 0.3, light: 0.14 }),
  );
export const tuft: PathShape[] = tuftOf([
  [-158, 1.2, 0.72, 0.4],
  [-76, 0.8, 0.62, 0.3],
  [-118, 1.3, 0.8, -0.35],
]);

/** The tail: three soft feathers turned up off his rump, root at the origin. */
const TAIL: Node[] = [
  [0.7, 0.85],
  [-0.45, 0.8],
  [-1.3, 0.5],
  [-1.58, 0.16],
  [-1.32, -0.08],
  [-0.92, -0.06, 1],
  [-1.42, -0.42],
  [-1.6, -0.88],
  [-1.24, -1.02],
  [-0.74, -0.7, 1],
  [-1.0, -1.2],
  [-0.86, -1.62],
  [-0.42, -1.46],
  [0.15, -0.9],
  [0.75, -0.5],
];
const TAIL_LO: Node[][] = [
  [
    [0.7, 0.85],
    [-0.45, 0.8],
    [-1.3, 0.5],
    [-1.55, 0.2, 1],
    [-0.9, 0.36],
    [0.1, 0.3],
  ],
  [
    [-1.4, -0.44, 1],
    [-0.92, -0.06, 1],
    [-0.35, -0.12, 1],
    [-0.85, -0.4],
  ],
  [
    [-0.98, -1.18, 1],
    [-0.74, -0.7, 1],
    [-0.2, -0.62, 1],
    [-0.62, -0.98],
  ],
];
export const tail: PathShape[] = [
  ...solid(TAIL, DOWN, { ink: [0.2, 0.32], shade: 0 }),
  fill(TAIL_LO.map((n) => path(n)).join(''), 'bodyLo'),
];

/** The thigh: a drumstick of down over the knee, hip at the origin. */
const THIGH_FORM: Node[] = [
  [-0.9, -0.3],
  [-0.78, 0.75],
  [-0.42, 1.42],
  [0.12, 1.5],
  [0.62, 1.05],
  [0.95, 0.3],
  [0.8, -0.5],
];
export const thigh: PathShape[] = solid(THIGH_FORM, DOWN, { shade: 0.5 });
/** The shin, from the knee down to the ankle. */
const SHIN_FORM: Node[] = [
  [-0.3, -0.2],
  [-0.26, 0.6],
  [-0.32, 1.3],
  [0.32, 1.3],
  [0.27, 0.6],
  [0.32, -0.2],
];
export const shin: PathShape[] = solid(SHIN_FORM, WEBBED, { shade: 0.26, ink: [0.2, 0.26] });

/** A foot flat on the floor, ankle at the origin: a heel spur, a high instep and three round toes with web between. */
const sole = ANKLE - 0.24;
const FOOT: Node[] = [
  [-0.72, sole - 0.06],
  [-0.42, 0.0],
  [-0.08, -0.36],
  [0.36, -0.22],
  [1.0, -0.06],
  [1.7, -0.04],
  [2.04, 0.14],
  [1.94, sole],
  [0.6, sole],
];
export const foot: PathShape[] = [
  ...solid(FOOT, WEBBED, { shade: 0.2, light: 0.1, ink: [0.2, 0.24] }),
  fill(
    line([1.12, 0.12], [1.32, 0.18], [1.42, sole], 0.16, 0.3) +
      line([0.52, 0.08], [0.7, 0.18], [0.78, sole], 0.14, 0.3),
    'legLine',
  ),
];

/** The foot spread wide, as he shows it in kicks, stomps and the dive: three toes and the web between them. */
const SPREAD: Node[] = [
  [-0.4, -0.2],
  [0.4, -0.5],
  [1.5, -1.15],
  [1.98, -1.12],
  [2.02, -0.72],
  [1.78, -0.36, 1],
  [2.3, -0.24],
  [2.52, 0.04],
  [2.3, 0.3],
  [1.78, 0.4, 1],
  [2.0, 0.76],
  [1.92, 1.14],
  [1.46, 1.14],
  [0.4, 0.5],
  [-0.4, 0.22],
];
const SPREAD_LO: Node[][] = [
  [
    [-0.36, 0.16, 1],
    [0.4, 0.5],
    [1.46, 1.14],
    [1.92, 1.14],
    [2.0, 0.78, 1],
    [1.6, 0.84],
    [0.6, 0.28],
  ],
  [
    [1.78, 0.4, 1],
    [2.3, 0.3],
    [2.52, 0.06, 1],
    [2.1, 0.12],
  ],
  [
    [1.99, -1.0, 1],
    [2.02, -0.72],
    [1.78, -0.36, 1],
    [1.76, -0.7],
  ],
];
export const footWeb: PathShape[] = [
  ...solid(SPREAD, WEBBED, { shade: 0, light: 0.14, ink: [0.22, 0.26] }),
  fill(SPREAD_LO.map((n) => path(n)).join(''), 'legLo'),
  fill(
    line([0.4, -0.28], [1.1, -0.6], [1.62, -0.88], 0.2, 0.2) +
      line([0.45, 0], [1.2, 0], [2.05, 0.03], 0.22, 0.2) +
      line([0.4, 0.28], [1.1, 0.6], [1.56, 0.86], 0.2, 0.2),
    'legLo',
  ),
];

/** The foot hanging loose in the air, toes folded together and trailing. */
const LIMP: Node[] = [
  [-0.42, -0.16],
  [0.1, -0.36],
  [0.95, -0.42],
  [1.72, -0.28],
  [2.12, 0.02],
  [1.84, 0.3],
  [0.95, 0.34],
  [0.05, 0.34],
  [-0.4, 0.2],
];
export const footLimp: PathShape[] = [
  ...solid(LIMP, WEBBED, { shade: 0.24, light: 0.1, ink: [0.2, 0.24] }),
  fill(line([0.7, 0.02], [1.3, 0.02], [1.86, 0.06], 0.16, 0.2), 'legLine'),
];

/** One fluffed-up feather pointing out from the belly's centre at `deg`, its root hidden under the belly. */
const TUFTS: [number, number][] = [
  [142, 0.95],
  [170, 1.2],
  [198, 1.05],
  [226, 1.2],
  [254, 1.0],
  [282, 0.85],
];
/**
 * Ruffled feathers standing up round his back: three drawings with each one turned and stretched a little differently,
 * for Running Ram's charge to flicker through on the match clock.
 */
const ruffle = (turn: number[], grow: number[]): PathShape[] =>
  TUFTS.flatMap(([deg, len], i) => {
    const a = deg + turn[i % turn.length]!;
    const root: Pt = [Math.cos((a * Math.PI) / 180) * 2.1, Math.sin((a * Math.PI) / 180) * 2.1];
    return solid(place(quill(2.1 * len * grow[i % grow.length]!, 1.25, 0.25), a, root[0], root[1]), DOWN, {
      shade: 0.45,
    });
  });
export const ruffles = (): Record<string, PathShape[]> => ({
  ruffleA: ruffle([0, 6, -4], [1, 0.9, 1.1]),
  ruffleB: ruffle([-6, -2, 5], [1.12, 1, 0.92]),
  ruffleC: ruffle([5, -5, 1], [0.92, 1.12, 1]),
});
