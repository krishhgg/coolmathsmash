import { KEY_LIGHT } from '../../../render/rig/shade';
import type { PathShape, SymbolLoop } from '../../../render/rig/types';
import { STOMP_BOXES, WAVE, WAVE_BOXES } from '../finalSmashData';
import {
  ellipse,
  fill,
  flip,
  ink,
  line,
  path,
  place,
  poly,
  quill,
  solid,
  stroke,
  strip,
  type Node,
  type Pt,
} from './draw';
import { drop } from './effects';
import { DOWN, HEAD, WEBBED } from './parts';

/**
 * Evolved Stomp's drawings (src/fighters/duck/finalSmash.ts): the same duckling grown up. He is his own rig three times
 * taller, with a mane swept off his head, a ruff over a deep chest, a fan of a tail, long flight feathers, talons and
 * a hooked beak. The two stomps' effects are drawn at world scale as the entities' props: a burst of water and
 * lightning over the slam's area, and the shockwave as a breaking wave as big as its hitboxes.
 */

const { cos, sin, PI } = Math;
const rad = (deg: number) => (deg * PI) / 180;

/** A long pointed feather with a dark tip, root at (x, y). */
const blade = (x: number, y: number, deg: number, len: number, w: number, bend: number): PathShape[] => {
  const nodes = place(quill(len, w, bend), deg, x, y);
  const tip = place(
    [
      [len * 0.62, -w * 0.4 + bend * 0.45],
      [len * 0.88, -w * 0.24 + bend * 0.8],
      [len, bend, 1],
      [len * 0.82, w * 0.3 + bend * 0.66],
      [len * 0.6, w * 0.4 + bend * 0.36],
      [len * 0.7, bend * 0.5],
    ],
    deg,
    x,
    y,
  );
  return [
    fill(ink(nodes, 0.18, 0.28), 'ring'),
    fill(path(nodes), 'body'),
    fill(path(tip), 'evoTip'),
    fill(strip(nodes, { towards: 52, width: w * 0.36, spread: 88, per: 2 }), 'bodyLo'),
    fill(
      line(
        [x, y],
        [x + cos(rad(deg)) * len * 0.3, y + sin(rad(deg)) * len * 0.3],
        [x + cos(rad(deg)) * len * 0.62, y + sin(rad(deg)) * len * 0.62],
        0.12,
        0.2,
      ),
      'bodyDeep',
    ),
  ];
};

/** The mane: long feathers from his brow to his nape, swept back (head bone, behind its outline). */
export const plume = (): PathShape[] => [
  ...blade(-2.1, 0.9, 160, 2.3, 1.05, -0.5),
  ...blade(-2.2, -0.2, 176, 2.9, 1.15, -0.6),
  ...blade(-1.8, -1.2, -164, 3.3, 1.2, -0.8),
  ...blade(-1.0, -1.9, -145, 3.3, 1.15, -1.0),
  ...blade(-0.1, -2.2, -124, 2.7, 1.0, -1.1),
  ...blade(0.8, -2.1, -102, 1.7, 0.8, -0.8),
];

/** The tail: a fan of long feathers (tail bone). */
export const evoTail = (): PathShape[] => [
  ...blade(0.2, 0.5, 168, 2.8, 1.15, 0.2),
  ...blade(0.2, 0.3, -174, 3.3, 1.2, 0.3),
  ...blade(0.2, 0.1, -157, 3.5, 1.2, 0.4),
  ...blade(0.3, -0.1, -140, 3.2, 1.1, 0.5),
];

/** The ruff: a deep chest in three overlapping rows of feathers (body bone, over the belly and under the head). */
const RUFF: Node[] = [
  [-1.9, -2.3],
  [-1.75, -0.6, 1],
  [-0.9, -0.62],
  [-0.5, 0.7, 1],
  [0.35, 0.4],
  [0.95, 1.55, 1],
  [1.6, 0.8],
  [2.5, 1.4, 1],
  [2.85, 0.35],
  [3.75, 0.25, 1],
  [3.35, -0.9],
  [3.45, -1.9],
  [2.4, -2.9],
  [0, -3.2],
];
const MIDDLE_ROW: Node[] = [
  [-1.84, -2.3],
  [-1.62, -1.25, 1],
  [-0.85, -1.2],
  [-0.4, -0.1, 1],
  [0.4, -0.35],
  [1.0, 0.72, 1],
  [1.6, 0.05],
  [2.35, 0.55, 1],
  [2.6, -0.45],
  [3.15, -0.6, 1],
  [2.95, -1.6],
  [2.2, -2.8],
  [0, -3.12],
];
const TOP_ROW: Node[] = [
  [-1.7, -2.4],
  [-1.3, -1.8, 1],
  [-0.65, -1.85],
  [-0.15, -0.9, 1],
  [0.55, -1.15],
  [1.1, -0.25, 1],
  [1.6, -0.85],
  [2.2, -0.45, 1],
  [2.4, -1.4],
  [2.6, -2.1],
  [2.0, -2.8],
  [0, -3.1],
];
export const ruff = (): PathShape[] => [
  fill(ink(RUFF, 0.18, 0.3), 'ring'),
  fill(path(RUFF), 'bodyLo'),
  fill(path(MIDDLE_ROW), 'body'),
  fill(path(TOP_ROW), 'bodyMid'),
];

/** The grown wing: an arm and five long flight feathers, for each way it can point. */
const FLIGHT: Node[] = [
  [0.7, -0.05],
  [0.25, -0.95],
  [-1.4, -1.3],
  [-3.2, -1.32],
  [-4.5, -1.12],
  [-5.3, -0.72, 1],
  [-4.5, -0.48],
  [-3.55, -0.42, 1],
  [-4.4, -0.22],
  [-5.15, 0.3, 1],
  [-4.3, 0.42],
  [-3.3, 0.28, 1],
  [-3.9, 0.55],
  [-4.5, 1.1, 1],
  [-3.6, 1.1],
  [-2.75, 0.82, 1],
  [-3.2, 1.2],
  [-3.6, 1.75, 1],
  [-2.7, 1.6],
  [-1.95, 1.18, 1],
  [-2.2, 1.5],
  [-2.35, 2.05, 1],
  [-1.5, 1.7],
  [-0.7, 1.1],
  [0.5, 0.6],
];
const FLIGHT_TIPS: Node[][] = [
  [
    [-4.3, -1.14, 1],
    [-5.24, -0.72, 1],
    [-4.35, -0.48, 1],
    [-4.7, -0.8],
  ],
  [
    [-4.35, -0.22, 1],
    [-5.08, 0.28, 1],
    [-4.15, 0.4, 1],
    [-4.5, 0.12],
  ],
  [
    [-3.86, 0.56, 1],
    [-4.42, 1.06, 1],
    [-3.55, 1.08, 1],
    [-3.85, 0.84],
  ],
  [
    [-3.18, 1.22, 1],
    [-3.52, 1.7, 1],
    [-2.8, 1.6, 1],
    [-3.05, 1.42],
  ],
  [
    [-2.18, 1.52, 1],
    [-2.3, 1.98, 1],
    [-1.65, 1.76, 1],
    [-1.92, 1.62],
  ],
];
/** Shadow along the trailing side and under each feather, or along the leading edge of a wing held up or down. */
const FLIGHT_TRAIL: Node[][] = [
  [
    [-4.35, -0.5, 1],
    [-3.55, -0.42, 1],
    [-4.1, -0.7],
    [-4.6, -0.68, 1],
  ],
  [
    [-4.1, 0.4, 1],
    [-3.3, 0.28, 1],
    [-3.8, 0.08],
    [-4.4, 0.16, 1],
  ],
  [
    [-3.55, 1.08, 1],
    [-2.75, 0.82, 1],
    [-3.2, 0.72],
    [-3.7, 0.9, 1],
  ],
  [
    [-2.75, 1.58, 1],
    [-1.95, 1.18, 1],
    [-2.4, 1.14],
    [-2.95, 1.44, 1],
  ],
  [
    [0.62, 0, 1],
    [0.5, 0.58],
    [-0.7, 1.1],
    [-1.65, 1.74, 1],
    [-1.3, 1.1],
    [-0.5, 0.6],
    [0.2, 0.3],
  ],
];
const FLIGHT_LEAD: Node[][] = [
  [
    [0.62, -0.12, 1],
    [0.25, -0.94],
    [-1.4, -1.3],
    [-3.2, -1.32],
    [-4.3, -1.14, 1],
    [-3.2, -0.98],
    [-1.4, -0.92],
    [0, -0.5],
  ],
];
const COVERT: Node[] = [
  [0.4, -0.1],
  [-0.1, -0.68],
  [-1.2, -0.82],
  [-2.3, -0.5, 1],
  [-1.7, -0.24],
  [-1.95, 0.22, 1],
  [-1.2, 0.3],
  [-0.9, 0.72, 1],
  [-0.1, 0.42],
];
export function evoWing(deg: number, up: boolean): PathShape[] {
  const s = up ? -1 : 1;
  const turned = (nodes: readonly Node[]) => (up ? flip(nodes) : [...nodes]);
  const all = (forms: readonly Node[][]) => forms.map((n) => path(turned(n))).join('');
  const nodes = turned(FLIGHT);
  return [
    fill(ink(nodes, 0.2, 0.32, 52 - deg), 'ring'),
    fill(path(nodes), 'body'),
    fill(all(FLIGHT_TIPS), 'evoTip'),
    fill(all(deg % 180 ? FLIGHT_LEAD : FLIGHT_TRAIL), 'bodyLo'),
    fill(
      line([-2.0, -0.42 * s], [-2.8, -0.48 * s], [-3.55, -0.42 * s], 0.2, 0.3) +
        line([-1.8, 0.1 * s], [-2.6, 0.24 * s], [-3.3, 0.28 * s], 0.2, 0.3) +
        line([-1.5, 0.5 * s], [-2.1, 0.68 * s], [-2.75, 0.82 * s], 0.2, 0.3) +
        line([-1.0, 0.82 * s], [-1.4, 1.0 * s], [-1.95, 1.18 * s], 0.2, 0.3),
      'ring',
    ),
    fill(path(turned(COVERT)), 'bodyMid'),
  ];
}

/** Talons: the webbed foot grown long, with a black claw on every toe. Flat on the floor, and spread for the stamp. */
const claw = (x: number, y: number, deg: number, s = 1): PathShape[] => {
  const nodes = place(
    [
      [-0.1, -0.3],
      [0.45, -0.24],
      [0.92, 0.2, 1],
      [0.35, 0.2],
      [-0.1, 0.24],
    ],
    deg,
    x,
    y,
    s,
  );
  return [fill(ink(nodes, 0.1, 0.12), 'legLine'), fill(path(nodes), 'claw')];
};
export const evoFoot = (): PathShape[] => [
  ...claw(-0.62, 0.02, 160, 0.7),
  ...solid(
    [
      [-0.75, 0.36],
      [-0.5, -0.1],
      [-0.1, -0.5],
      [0.45, -0.3],
      [1.1, -0.12],
      [1.75, -0.12],
      [2.05, 0.08],
      [1.98, 0.38],
      [0.6, 0.38],
    ],
    WEBBED,
    { shade: 0.24, light: 0.1, ink: [0.2, 0.24] },
  ),
  ...claw(1.12, 0.12, 0, 0.62),
  ...claw(1.85, 0.08, -2, 0.72),
  fill(line([-0.3, -0.12], [0.1, 0.05], [0.5, -0.1], 0.14, 0.2), 'legLo'),
];

/** His grown face: a hard brow, a burning eye and a hooked, notched beak, shut or roaring. */
const UPPER: Node[] = [
  [1.65, 0.5],
  [1.8, -0.42],
  [2.7, -0.78],
  [3.7, -0.5],
  [4.5, 0.12],
  [4.62, 0.98, 1],
  [4.05, 0.66],
  [3.55, 0.86, 1],
  [3.1, 0.58],
  [2.6, 0.78, 1],
  [2.2, 0.56],
];
const UPPER_LO: Node[] = [
  [1.72, 0.44, 1],
  [2.3, 0.14],
  [3.2, 0.12],
  [4.0, 0.28],
  [4.36, 0.1, 1],
  [4.58, 0.92, 1],
  [4.05, 0.66],
  [3.55, 0.84, 1],
  [3.1, 0.58],
  [2.6, 0.76, 1],
  [2.2, 0.56],
];
const LOWER: Node[] = [
  [1.7, 0.5],
  [2.8, 0.66],
  [3.72, 0.72],
  [3.5, 1.24],
  [2.7, 1.5],
  [1.95, 1.3],
];
const about = (nodes: readonly Node[], deg: number) =>
  place(
    nodes.map(([x, y, k]): Node => [x - 1.95, y - 0.5, k ?? 0]),
    deg,
    1.95,
    0.5,
  );
export function evoFace(up: number, down: number): PathShape[] {
  const beak = { line: 'beakLine', base: 'beak', shade: 'beakLo', light: 'beakHi' };
  const [a] = about([[3.6, 0.6]], -up);
  const [b] = about([[3.4, 0.7]], down);
  const throat: Node[] = [
    [1.6, 0.5],
    [2.3, 0.1],
    [a![0], a![1], 1],
    [b![0], b![1], 1],
    [2.25, 1.0],
  ];
  const eye: Node[] = [
    [-0.25, -1.25, 1],
    [0.9, -0.95],
    [2.0, -0.32, 1],
    [1.35, 0.42],
    [0.35, 0.3],
    [-0.1, -0.4],
  ];
  return [
    fill(ink(eye, 0.22, 0.26), 'line'),
    fill(path(eye), 'eye'),
    fill(ellipse(1.12, -0.28, 0.56, 0.62), 'irisLo'),
    fill(ellipse(1.12, -0.2, 0.46, 0.5), 'irisHi'),
    fill(ellipse(1.16, -0.26, 0.17, 0.42), 'pupil'),
    fill(ellipse(0.86, -0.5, 0.17), 'eye'),
    fill(
      path([
        [-0.75, -1.95, 1],
        [0.7, -1.62],
        [2.25, -0.62, 1],
        [2.05, -0.2],
        [0.8, -0.88],
        [-0.4, -1.3],
      ]),
      'line',
    ),
    fill(line([-0.35, 0.72], [0.4, 0.95], [1.1, 0.7], 0.2, 0.1), 'bodyDeep'),
    ...(up + down > 4 ? [fill(ink(throat, 0.16, 0.2), 'beakLine'), fill(path(throat), 'mouth')] : []),
    ...solid(
      about(LOWER, down),
      { ...beak, base: 'beakLo', shade: 'beakDeep' },
      { shade: 0.3, ink: [0.2, 0.28] },
    ),
    ...(up + down > 4
      ? [
          fill(
            path(
              about(
                [
                  [2.2, 0.62],
                  [2.7, 0.24],
                  [3.3, 0.4],
                  [3.5, 0.7],
                  [2.7, 0.78],
                ],
                down - 4,
              ),
            ),
            'tongue',
          ),
        ]
      : []),
    fill(ink(about(UPPER, -up), 0.2, 0.28), 'beakLine'),
    fill(path(about(UPPER, -up)), 'beak'),
    fill(path(about(UPPER_LO, -up)), 'beakLo'),
    fill(strip(about(UPPER, -up), { towards: KEY_LIGHT, width: 0.18, spread: 60, inset: 0.15 }), 'beakHi'),
    fill(ellipse(2.72 - up * 0.012, -0.2 - up * 0.02, 0.24, 0.1, 24 - up), 'beakLine'),
    fill(line([1.9, -0.55 - up * 0.004], [1.62, 0.3], [1.72, 1.1], 0.22, 0.3), 'beakLine'),
  ];
}

/** Down either side of his cheek, over the seam between his head and the mane. */
export const evoHead = (head: PathShape[]): PathShape[] => [
  ...head,
  fill(strip(HEAD, { towards: 150, width: 0.7, spread: 60 }), 'bodyLo'),
];

type Circle = readonly [x: number, y: number, r: number];

/** Moves a point that is outside every circle, each shrunk by `inset`, onto the nearest edge. */
function within(circles: readonly Circle[], [x, y]: Pt, inset: number): Pt {
  let best: Pt = [x, y];
  let near = Infinity;
  for (const [cx, cy, r] of circles) {
    const d = Math.hypot(x - cx, y - cy);
    const over = d - (r - inset);
    if (over <= 0) return [x, y];
    if (over < near) {
      near = over;
      best = [cx + ((x - cx) * (r - inset)) / d, cy + ((y - cy) * (r - inset)) / d];
    }
  }
  return best;
}

/** The slam's hitboxes as circles in the burst's drawing (y down, from his feet), back to front. */
const SLAM: Circle[] = STOMP_BOXES.map((b): Circle => [b.x, -b.y, b.radius]).sort((a, b) => a[0] - b[0]);

/**
 * The slam's dome: the outline of its three circles, each shrunk by `inset` so whatever is drawn on that outline stays
 * `inset` inside them. A bubble of force from 7 behind his feet to 75 in front and 50 up, resting on the floor.
 */
function dome(inset: number): string {
  const circles = SLAM.map(([x, y, r]): Circle => [x, y, r - inset]);
  const [mx, my] = [(circles[0]![0] + circles.at(-1)![0]) / 2, circles[0]![1]];
  const covered = (x: number, y: number, skip: number) =>
    circles.some(([cx, cy, r], i) => i !== skip && Math.hypot(x - cx, y - cy) < r - 1e-9);
  const pts: Pt[] = circles.flatMap(([cx, cy, r], i) =>
    Array.from({ length: 64 }, (_, k): Pt => [
      cx + r * cos((k * PI) / 32),
      cy + r * sin((k * PI) / 32),
    ]).filter(([x, y]) => !covered(x, y, i)),
  );
  // Where neighbouring circles cross, so the outline turns its corners on them rather than cutting across.
  for (let i = 1; i < circles.length; i++) {
    const [ax, ay, r] = circles[i - 1]!;
    const [bx] = circles[i]!;
    const h = Math.sqrt(r * r - ((bx - ax) / 2) ** 2);
    pts.push([(ax + bx) / 2, ay - h], [(ax + bx) / 2, ay + h]);
  }
  const around = ([x, y]: Pt) => Math.atan2(y - my, x - mx);
  return poly(pts.sort((a, b) => around(a) - around(b)));
}

/** The dome filled with a flash of water light, clear at its back edge where he stands. */
const flash = (inset: number, a: number): PathShape =>
  fill(dome(inset), {
    type: 'radial',
    cx: 38,
    cy: -14,
    r: 46,
    stops: [
      { offset: 0, color: 'waterHi', alpha: a },
      { offset: 0.4, color: 'water', alpha: a * 0.6 },
      { offset: 0.85, color: 'waterLo', alpha: a * 0.16 },
      { offset: 1, color: 'waterLo', alpha: 0 },
    ],
  });
/** The dome's rim, a bright ring with ink outside it, kept inside the circles. */
const rim = (inset: number, w: number): PathShape[] => [
  stroke(dome(inset), 'waterLine', w),
  stroke(dome(inset + w * 0.5), 'waterHi', w * 0.5),
];

/** A bolt from `from` heading `deg`, `len` long, `w` thick at its root: the slam's paralysis. */
function bolt(from: Pt, deg: number, len: number, w: number, kink: number): PathShape[] {
  const spine: Pt[] = [
    [0, 0],
    [len * 0.26, kink * len * 0.12],
    [len * 0.42, -kink * len * 0.05],
    [len * 0.7, kink * len * 0.1],
    [len * 0.8, -kink * len * 0.02],
    [len, kink * len * 0.03],
  ];
  // Each side of the spine moved out along the line that splits its corner, thinning towards the tip.
  const form = (k: number): Node[] => {
    const side = (sign: number) =>
      spine.slice(0, -1).map(([x, y], i): Node => {
        const [a, b] = [spine[Math.max(0, i - 1)]!, spine[i + 1]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const out = sign * k * w * (1 - i / 5.4);
        return [x + (-(b[1] - a[1]) / l) * out, y + ((b[0] - a[0]) / l) * out, 1];
      });
    return [...side(-1), [spine.at(-1)![0], spine.at(-1)![1], 1], ...side(1).reverse()];
  };
  const bent = (k: number) => poly(place(form(k), deg, from[0], from[1]).map(([x, y]): Pt => [x, y]));
  return [fill(bent(1.5), 'line'), fill(bent(1), 'star'), fill(bent(0.4), 'starCore')];
}
const bolts = (spokes: [number, number][], w: number) =>
  spokes.flatMap(([a, len], i) => bolt([18, -5], a, len, w, i % 2 ? 1 : -1));

/** How high the curtain's foot sits, clear of the notches between the circles. */
const FLOOR = 4.3;
/**
 * A curtain of water thrown up along the floor under the dome: columns `h` high (one number each) that lean out from the
 * middle, with drops breaking off their tips. Everything stays inside the slam's circles.
 */
function curtain(heights: readonly number[], w: number, drops: number): PathShape[] {
  const step = 40 / (heights.length - 1);
  // A low curtain's foot sits lower, so the ends of it don't fold over.
  const foot = Math.min(FLOOR, heights[0]! * 0.72);
  const nodes: Node[] = [[14, -foot]];
  heights.forEach((h, i) => {
    const x = 14 + i * step;
    const lean = (i / (heights.length - 1) - 0.5) * h * 0.55;
    nodes.push(
      [x + lean * 0.5 - w * 0.4, -h * 0.55 - 2],
      [x + lean, -h - 2, 1],
      [x + lean * 0.5 + w * 0.4, -h * 0.55 - 2],
    );
    if (i < heights.length - 1) nodes.push([x + step / 2, -foot - Math.min(h, heights[i + 1]!) * 0.22]);
  });
  nodes.push([54, -foot]);
  const safe = nodes.map(([x, y, k]): Node => {
    const [u, v] = within(SLAM, [x, y], 1.6);
    return [u, v, k ?? 0];
  });
  return [
    fill(ink(safe, 0.6, 0.85), 'waterLine'),
    fill(path(safe), {
      type: 'linear',
      x0: 0,
      y0: -Math.max(...heights) - 2,
      x1: 0,
      y1: 0,
      stops: [
        { offset: 0, color: 'waterHi' },
        { offset: 0.35, color: 'water' },
        { offset: 1, color: 'waterLo' },
      ],
    }),
    fill(
      heights
        .map((h, i) => {
          const x = 14 + i * step;
          const lean = (i / (heights.length - 1) - 0.5) * h * 0.55;
          const at = (up: number, across: number): Pt =>
            within(SLAM, [x + lean * up + across * w, -h * up - 2], 2.8);
          return line(at(0.86, 0), at(0.6, -0.12), at(0.36, -0.24), 0.7 + w * 0.09, 0.2);
        })
        .join(''),
      'waterHi',
    ),
    ...heights.flatMap((h, i) => {
      if (i % 2 === (drops > 1 ? 2 : 0) || !drops) return [];
      const x = 14 + i * step + (i / (heights.length - 1) - 0.5) * h * 0.75;
      const [u, v] = within(SLAM, [x, -h - 7], 5);
      return drop(u, v, 1.1, -90 + (i - heights.length / 2) * 8, 0.45);
    }),
  ];
}

/**
 * The burst, drawn for the entity's 23 frames as six drawings (the first for three frames, the rest for four): a flash
 * fills the slam's dome with paralysing bolts on its five active frames, then a curtain of water leaps up along the
 * floor, hangs, and falls. Every drawing stays inside the circles (index.test.ts).
 */
const bursts: (() => PathShape[])[] = [
  () => [
    flash(1.9, 0.95),
    ...rim(2, 1.6),
    ...curtain([6, 9, 11, 9, 6], 7, 0),
    ...bolts(
      [
        [-92, 34],
        [-70, 38],
        [-48, 40],
        [-28, 42],
        [-12, 40],
      ],
      1.5,
    ),
  ],
  () => [
    flash(1.3, 0.7),
    ...rim(1.4, 1.2),
    ...curtain([12, 18, 23, 20, 12], 8, 1),
    ...bolts(
      [
        [-82, 36],
        [-58, 40],
        [-36, 42],
        [-18, 42],
      ],
      1.3,
    ),
  ],
  () => [
    flash(0.9, 0.36),
    ...rim(0.9, 0.8),
    ...curtain([15, 25, 31, 27, 16], 8, 1),
    ...bolts(
      [
        [-74, 30],
        [-44, 34],
        [-22, 36],
      ],
      0.9,
    ),
  ],
  () => [...rim(0.6, 0.4), ...curtain([13, 24, 32, 26, 14], 6.5, 2)],
  () => curtain([8, 15, 22, 16, 9], 5.4, 2),
  () => curtain([4, 7, 9, 7, 5], 3.4, 2),
];
export const burstSymbols: Record<string, () => PathShape[]> = Object.fromEntries(
  bursts.map((make, i) => [`fxBurst${i}`, make]),
);
/** Plays once over the burst's life (STOMP.lifetime, 23 frames): six drawings at 15 a second. */
export const fxBurst: SymbolLoop = { loop: bursts.map((_, i) => `fxBurst${i}`), fps: 15 };

/** The shockwave's hitboxes as circles in its drawing (y down, centre at the origin, floor WAVE.radius below). */
const SURF: Circle[] = WAVE_BOXES.map((b): Circle => [b.x, WAVE.radius - b.y, b.radius]);

/** How far forward the hitboxes reach at drawing height `y` (y down), each shrunk by `inset` first. */
const frontAt = (y: number, inset = 0): number =>
  Math.max(
    ...SURF.map(([cx, cy, r]) =>
      Math.abs(y - cy) < r - inset ? cx + Math.sqrt((r - inset) ** 2 - (y - cy) ** 2) : -Infinity,
    ),
  );

/**
 * The shockwave at world scale round its centre (y down, the floor WAVE.radius below it), drawn inside its hitboxes so
 * nobody sees it reach them before it hits: a breaking wave as tall as the 35% boxes, its lip curling over the 45% one,
 * with a band of shock along the boxes' own front edge. `j` churns the foam and the drops for the three drawings; `g`
 * below 1 draws the wave still rising, shrunk towards the floor under its middle.
 */
function waveDrawing(j: number, g = 1): PathShape[] {
  const f = WAVE.radius;
  const w = (i: number) => sin(rad(j * 120 + i * 67)) * 0.8;
  // Still rising, it stays back over the big boxes behind the front one.
  const PIVOT = g < 1 ? -20 : 5;
  const at = (x: number, y: number): Pt => [PIVOT + (x - PIVOT) * g, f + (y - f) * g];
  /** Nodes as (x, height above the floor), kept `inset` inside the boxes, then shrunk while it rises. */
  const form = (nodes: readonly Node[], inset: number): Node[] =>
    nodes.map(([x, h, k]): Node => {
      const [u, v] = within(SURF, [x, f - h], inset);
      const [p, q] = at(u, v);
      return [p, q, k ?? 0];
    });
  const steps = 14;
  const foot = 2.8 + (1 - g) * 6;
  const ys = Array.from({ length: steps + 1 }, (_, i) => f - foot - (i / steps) * (40 - foot));
  const outer = ys.map((y): Pt => [frontAt(y, 0.6), y]);
  const inner = ys.map((y, i): Pt => [frontAt(y, 0.6) - 5 * sin((PI * i) / steps), y]);
  const shock = poly([...outer, ...inner.reverse()].map(([x, y]) => at(x, y)));
  const surf = form(
    [
      [-32, 2.2, 1],
      [-26, 9 + w(0)],
      [-18, 20 + w(1)],
      [-9, 33 + w(2)],
      [2, 43 + w(3)],
      [14, 45.5],
      [24, 40 + w(1)],
      [28.5, 31, 1],
      [21, 34 + w(4)],
      [14, 31],
      [11, 22 + w(5)],
      [15, 12],
      [24, 6],
      [29.5, 4.2, 1],
      [24.5, 3.6],
      [18.2, 7],
      [11, 2.6],
      [-4, 1.6],
    ],
    1.7,
  );
  const inside = form(
    [
      [-26, 3.4, 1],
      [-14, 15 + w(3)],
      [-4, 28],
      [6, 38 + w(2)],
      [15, 41],
      [21, 38.4, 1],
      [10, 36],
      [3, 26 + w(1)],
      [2, 14],
      [8, 3.6, 1],
    ],
    2.5,
  );
  const foam: [number, number, number][] = [
    [27, 32.5 + w(0), 3.1],
    [22.5, 38 + w(2), 3.6],
    [15, 42 + w(4) * 0.6, 3.4],
    [27.5, 5.6 + w(1) * 0.6, 3.2],
    [21, 6 + w(3), 3.6],
    [13, 5.6 + w(5), 3.2],
    [-24, 6 + w(2), 3],
  ];
  const puffs = foam.map(([x, h, r], i): [number, number, number] => {
    const size = r + w(i + 1) * 0.4;
    const [u, v] = within(SURF, [x, f - h], size + 1.1);
    const [p, q] = at(u, v);
    return [p, q, size * g];
  });
  const spray: [number, number, number, number][] = [
    [-20, 27, 1.2, -140],
    [-10, 40, 1.4, -120],
    [31, 21, 1.1, 60],
    [24, 24, 1.3, 80],
  ];
  return [
    fill(shock, 'star'),
    stroke(shock, 'waterLine', 0.8),
    fill(ink(surf, 0.7, 0.95), 'waterLine'),
    fill(path(surf), {
      type: 'linear',
      x0: -20,
      y0: at(0, f - 44)[1],
      x1: 8,
      y1: f,
      stops: [
        { offset: 0, color: 'waterHi' },
        { offset: 0.3, color: 'water' },
        { offset: 1, color: 'waterLo' },
      ],
    }),
    fill(path(inside), 'waterLo'),
    fill(strip(surf, { towards: -140, width: 1.6 * g, spread: 60, inset: 0.8 * g, per: 2 }), 'waterHi'),
    ...puffs.map(([x, y, r]) => fill(ellipse(x, y, r + 0.7), 'waterLine')),
    ...puffs.map(([x, y, r]) => fill(ellipse(x, y, r), 'puffShade')),
    ...puffs.map(([x, y, r]) => fill(ellipse(x - r * 0.14, y - r * 0.18, r * 0.8), 'puff')),
    ...(g === 1
      ? spray.flatMap(([x, h, r, deg], i) => {
          const [u, v] = within(SURF, [x + w(i) * 1.6, f - h - w(i + 2)], 3.6);
          return drop(u, v, r, deg + j * 12, 0.4);
        })
      : []),
  ];
}

export const waveSymbols: Record<string, () => PathShape[]> = {
  fxWaveRise0: () => waveDrawing(0, 0.4),
  fxWaveRise1: () => waveDrawing(1, 0.7),
  fxWave0: () => waveDrawing(0),
  fxWave1: () => waveDrawing(1),
  fxWave2: () => waveDrawing(2),
};
/**
 * The shockwave over its life at 15 drawings a second: the wave rises out of the floor over its first frames, as it
 * pulls away from the Duck's feet, then churns through three drawings. A prop's loop counts from age 1, so its ages
 * 1 to WAVE.lifetime (64) reach drawing floor(64 / 4) = 16: the loop has 17, and never wraps back to the first.
 */
export const fxWave: SymbolLoop = {
  loop: [
    'fxWaveRise0',
    'fxWaveRise1',
    ...Array.from({ length: Math.floor(WAVE.lifetime / 4) + 1 - 2 }, (_, i) => `fxWave${i % 3}`),
  ],
  fps: 15,
};
