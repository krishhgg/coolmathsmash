import type { PathShape } from '../../../render/rig/types';
import { ellipse, fill, ink, line, path, place, rad, solid, strip, stroke, type Node, type Pt } from './draw';

/**
 * The Duck's face, round the head bone's centre: one big blue eye whose lid and brow do most of the acting, a duck's
 * bill that opens, clenches and grins, and a cheek that puffs. A face is one drawing made of those parts.
 */

/** The eye: its middle and its half width and height. */
const EYE = { x: 0.92, y: -0.42, rx: 1.08, ry: 1.28 };

const onEye = (deg: number, by = 0): Pt => [
  EYE.x + (EYE.rx + by) * Math.cos(rad(deg)),
  EYE.y + (EYE.ry + by) * Math.sin(rad(deg)),
];

interface Look {
  /** Where the iris sits, from the middle of the eye. */
  at?: Pt;
  /** Size of the iris and of the pupil in it. */
  iris?: number;
  pupil?: number;
  /**
   * The upper lid's edge: how far down the eye it is at the back and at the front, 0 open and 1 shut, and how far it
   * bows down between.
   */
  lid?: readonly [back: number, front: number, bow?: number];
  /** How far up the lower lid is. */
  lower?: number;
}

/** An open eye: the white, the iris lit from below like glass, two highlights, and the lids over them. */
function eye({
  at = [0.3, 0.06],
  iris = 1,
  pupil = 1,
  lid = [0.1, 0.12],
  lower = 0,
}: Look = {}): PathShape[] {
  const { x, y, rx, ry } = EYE;
  const r = 0.86 * iris;
  const [cx, cy] = [x + at[0], y + at[1]];
  const height = (f: number, side: number): Pt => {
    const v = Math.max(-1, Math.min(1, 2 * f - 1));
    return [x + side * rx * Math.sqrt(1 - v * v), y + v * ry];
  };
  const [b, f] = [height(lid[0], -1), height(lid[1], 1)];
  const mid: Pt = [(b[0] + f[0]) / 2, (b[1] + f[1]) / 2 + (lid[2] ?? -0.5)];
  const out: PathShape[] = [
    fill(ellipse(x + 0.02, y + 0.06, rx + 0.2, ry + 0.2), 'line'),
    fill(ellipse(x, y, rx, ry), 'eye'),
    fill(ellipse(cx, cy, r, r * 1.1), 'irisLo'),
    fill(ellipse(cx, cy + 0.08 * r, r * 0.86, r * 0.96), {
      type: 'linear',
      x0: 0,
      y0: cy - r * 0.7,
      x1: 0,
      y1: cy + r,
      stops: [
        { offset: 0, color: 'irisLo' },
        { offset: 0.45, color: 'iris' },
        { offset: 1, color: 'irisHi' },
      ],
    }),
    fill(ellipse(cx + 0.04, cy, r * 0.52 * pupil, r * 0.6 * pupil), 'pupil'),
    fill(ellipse(cx - r * 0.34, cy - r * 0.44, r * 0.32, r * 0.36, -20), 'eye'),
    fill(ellipse(cx + r * 0.4, cy + r * 0.44, r * 0.14), 'eye'),
  ];
  // The lids: plumage from the brow down to the lash line, cutting off whatever of the iris is under it.
  const arc = (p: Pt, q: Pt, over: boolean): Pt[] => {
    let [a0, a1] = [p, q].map((e) => (Math.atan2((e[1] - y) / ry, (e[0] - x) / rx) * 180) / Math.PI) as [
      number,
      number,
    ];
    if (over && a1 < a0) a1 += 360;
    if (!over && a1 > a0) a1 -= 360;
    return Array.from({ length: 6 }, (_, i) => onEye(a0 + ((a1 - a0) * i) / 5, 0.03));
  };
  if (Math.max(lid[0], lid[1]) > 0.03) {
    const cap: Node[] = [[b[0], b[1], 1], ...arc(b, f, true).slice(1, -1), [f[0], f[1], 1], mid];
    out.push(fill(path(cap), 'bodyLid'));
  }
  if (lower > 0) {
    const [l, rr] = [height(1 - lower, -1), height(1 - lower, 1)];
    const under: Node[] = [
      [l[0], l[1], 1],
      ...arc(l, rr, false).slice(1, -1),
      [rr[0], rr[1], 1],
      [x, l[1] - 0.35],
    ];
    out.push(fill(path(under), 'body'), fill(line(l, [x, l[1] - 0.7], rr, 0.17, 0.5), 'line'));
  }
  out.push(stroke(ellipse(x, y, rx + 0.02, ry + 0.02), 'line', 0.2));
  // Wide open, the lid is up out of sight and its lashes with it.
  if (Math.max(lid[0], lid[1]) <= 0) return out;
  // The lash line, heavy, with a flick past the back corner.
  const c: Pt = [2 * mid[0] - (b[0] + f[0]) / 2, 2 * mid[1] - (b[1] + f[1]) / 2];
  out.push(
    fill(line([b[0] - 0.12, b[1] + 0.04], c, [f[0] + 0.1, f[1] + 0.02], 0.42, 0.55), 'line'),
    fill(
      path([
        [b[0] - 0.55, b[1] - 0.34, 1],
        [b[0] + 0.22, b[1] - 0.2],
        [b[0] + 0.1, b[1] + 0.2],
        [b[0] - 0.12, b[1] + 0.1],
      ]),
      'line',
    ),
  );
  return out;
}

/** Shut to one heavy line: `up` arches it for joy, otherwise it rests with a lash at the back. */
function shut(up: boolean): PathShape[] {
  const { x, y } = EYE;
  const h = up ? y + 0.35 : y + 0.3;
  return [
    fill(line([x - 1.05, h], [x, h + (up ? -1.9 : 1.15)], [x + 1.0, h], 0.46, 0.4), 'line'),
    ...(up
      ? []
      : [fill(line([x - 0.95, h + 0.1], [x - 1.2, h + 0.25], [x - 1.42, h + 0.2], 0.24, 0.3), 'line')]),
  ];
}

/** Squeezed shut in pain, the crease pointing at his beak. */
const squeezed = (): PathShape[] => {
  const { x, y } = EYE;
  return [
    fill(line([x - 0.98, y - 1.2], [x - 0.1, y - 1.5], [x + 0.75, y - 1.05], 0.24, 0.2), 'bodyLo'),
    fill(
      path([
        [x - 0.98, y - 0.85, 1],
        [x + 0.1, y - 0.5],
        [x + 0.98, y + 0.08],
        [x + 0.1, y + 0.62],
        [x - 0.98, y + 0.95, 1],
        [x - 0.2, y + 0.4],
        [x + 0.26, y + 0.06, 1],
        [x - 0.2, y - 0.26],
      ]),
      'line',
    ),
  ];
};

/** Seeing stars: the iris gone, a spiral in its place. */
function dizzy(): PathShape[] {
  const { x, y, rx, ry } = EYE;
  const turns: Node[] = Array.from({ length: 13 }, (_, i): Node => {
    const a = i * 52 - 90;
    const k = 0.08 + 0.072 * i;
    return [x + rx * k * 0.92 * Math.cos(rad(a)), y + ry * k * 0.86 * Math.sin(rad(a))];
  });
  return [
    fill(ellipse(x + 0.02, y + 0.06, rx + 0.2, ry + 0.2), 'line'),
    fill(ellipse(x, y, rx, ry), 'eye'),
    stroke(path(turns, false), 'irisLo', 0.24),
    stroke(ellipse(x, y, rx, ry), 'line', 0.2),
  ];
}

/** The brow: a thick dash of darker down over the eye. `tilt` drops the end by the beak, `lift` raises all of it. */
const brow = (tilt: number, lift = 0, w = 0.5): PathShape[] => {
  const nodes = place(
    [
      [-1.05, 0.05],
      [-0.4, -0.3],
      [0.5, -0.32],
      [1.05, 0.02],
      [0.5, 0.2],
      [-0.4, 0.16],
    ],
    tilt,
    0.98,
    -2.0 - lift,
    1,
    w / 0.5,
  );
  return [fill(path(nodes), 'line')];
};

interface Bill {
  /** How far each half swings open, in degrees. */
  up?: number;
  down?: number;
  /** 'grin' curls the corner of the mouth up into the cheek, 'grit' shows clenched ridges, 'pout' turns it down. */
  mouth?: 'grin' | 'grit' | 'pout';
  tongue?: boolean;
}
const HINGE: Pt = [1.95, 0.55];
const UPPER: Node[] = [
  [1.72, 0.55],
  [1.9, -0.28],
  [2.62, -0.52],
  [3.2, -0.16],
  [3.72, -0.04],
  [4.04, 0.2],
  [3.88, 0.52],
  [3.0, 0.68],
];
const LOWER: Node[] = [
  [1.75, 0.5],
  [2.8, 0.62],
  [3.55, 0.56],
  [3.5, 0.98],
  [2.85, 1.3],
  [2.05, 1.18],
];
const turnAbout = (nodes: readonly Node[], deg: number): Node[] => {
  const [hx, hy] = HINGE;
  return place(
    nodes.map(([x, y, k]): Node => [x - hx, y - hy, k]),
    deg,
    hx,
    hy,
  );
};
const BEAK = { line: 'beakLine', base: 'beak', shade: 'beakLo', light: 'beakHi' };

/** The bill: two halves on a hinge at the cheek, a nostril, and the mouth between them. */
function bill({ up = 0, down = 0, mouth = 'grin', tongue = false }: Bill = {}): PathShape[] {
  const [upper, lower] = [turnAbout(UPPER, -up), turnAbout(LOWER, down)];
  const [hx, hy] = HINGE;
  const out: PathShape[] = [];
  const open = up + down > 4;
  if (open) {
    const [a, b] = [turnAbout([[3.4, 0.6]], -up)[0]!, turnAbout([[3.25, 0.62]], down)[0]!];
    const throat: Node[] = [
      [hx - 0.35, hy],
      [hx + 0.4, hy - 0.4],
      [a[0], a[1], 1],
      [b[0], b[1], 1],
      [hx + 0.3, hy + 0.5],
    ];
    out.push(fill(ink(throat, 0.16, 0.2), 'beakLine'), fill(path(throat), 'mouth'));
  }
  out.push(...solid(lower, { ...BEAK, base: 'beakLo', shade: 'beakDeep' }, { shade: 0.3, ink: [0.2, 0.28] }));
  if (open && tongue) {
    const lick = turnAbout(
      [
        [2.2, 0.62],
        [2.6, 0.3],
        [3.2, 0.32],
        [3.45, 0.58],
        [3.1, 0.7],
        [2.5, 0.74],
      ],
      down - 5,
    );
    out.push(fill(path(lick), 'tongue'));
  }
  out.push(...solid(upper, BEAK, { shade: 0.34, light: 0.16, ink: [0.2, 0.28] }));
  const [nostril] = turnAbout([[2.72, -0.06]], -up);
  out.push(fill(ellipse(nostril![0], nostril![1], 0.2, 0.1, 22 - up), 'beakLine'));
  if (!open) {
    const curl: Record<NonNullable<Bill['mouth']>, [Pt, Pt, Pt]> = {
      grin: [
        [1.75, 0.72],
        [2.5, 0.78],
        [3.7, 0.54],
      ],
      grit: [
        [1.62, 0.5],
        [2.6, 0.72],
        [3.7, 0.55],
      ],
      pout: [
        [1.62, 1.12],
        [2.2, 0.45],
        [3.7, 0.6],
      ],
    };
    out.push(fill(line(...curl[mouth], 0.24, 0.35), 'beakLine'));
    if (mouth === 'grin')
      out.push(fill(line([1.22, 0.42], [1.2, 1.12], [1.85, 1.02], 0.24, 0.3), 'beakLine'));
    if (mouth === 'grit')
      out.push(
        fill(
          [2.3, 2.7, 3.1].map((x) => line([x, 0.34], [x + 0.04, 0.6], [x, 0.9], 0.16, 0.4)).join(''),
          'beakLine',
        ),
      );
  } else {
    // The corner of the mouth, dug into the cheek.
    out.push(
      fill(line([hx - 0.3, hy - 0.42], [hx - 0.52, hy + 0.05], [hx - 0.24, hy + 0.5], 0.2, 0.3), 'beakLine'),
    );
  }
  return out;
}

/** A warm patch on the cheek. */
const blush: PathShape = fill(ellipse(0.35, 1.3, 0.72, 0.5), {
  type: 'radial',
  cx: 0.35,
  cy: 1.3,
  r: 0.72,
  stops: [
    { offset: 0, color: 'blush', alpha: 0.75 },
    { offset: 1, color: 'blush', alpha: 0 },
  ],
});

/** Cheeks blown out round like a balloon, for spitting and holding his breath. */
const PUFFED: Node[] = [
  [0.0, 0.35],
  [1.3, -0.1],
  [2.5, 0.35],
  [2.85, 1.35],
  [2.1, 2.4],
  [0.7, 2.6],
  [-0.3, 1.7],
];
const puffed = (): PathShape[] => [
  fill(path(PUFFED), 'body'),
  fill(strip(PUFFED, { towards: 60, width: 0.7, spread: 90 }), 'bodyLo'),
  fill(strip(PUFFED, { towards: 60, width: 0.22, spread: 128, inset: -0.2 }), 'ring'),
  fill(ellipse(0.8, 0.75, 0.42, 0.24, -30), 'bodyHi'),
];

/** Two tears squeezed out of a shut eye. */
const tears = (): PathShape[] =>
  (
    [
      [-0.5, 0.75, 0.42, 150],
      [0.05, 1.35, 0.32, 120],
    ] as const
  ).flatMap(([x, y, s, deg]) => {
    const drop = place(
      [
        [1.5, 0, 1],
        [0.2, 0.62],
        [-0.7, 0],
        [0.2, -0.62],
      ],
      deg + 180,
      x,
      y,
      s,
    );
    return [fill(ink(drop, 0.12, 0.14), 'waterLine'), fill(path(drop), 'water')];
  });

const cocky: Look = { lid: [0.2, 0.3, -0.34], at: [0.32, 0.1] };
const fierce: Look = { lid: [0.1, 0.52, -0.08], at: [0.34, 0.14], iris: 0.94 };

/** Every face, by name. Clips pick them through the swap sets in poses.ts. */
export const faces: Record<string, () => PathShape[]> = {
  /** Calm: chin up, lid half down, one corner of his mouth curled. He has already won. */
  face: () => [...eye(cocky), ...brow(9, 0.05), blush, ...bill()],
  faceUp: () => [...eye({ lid: [0.08, 0.14], at: [0.24, -0.3] }), ...brow(-6, 0.22), blush, ...bill()],
  faceDown: () => [
    ...eye({ lid: [0.24, 0.34, -0.3], at: [0.28, 0.42] }),
    ...brow(6),
    blush,
    ...bill({ mouth: 'pout' }),
  ],
  faceBlink: () => [...shut(false), ...brow(4, -0.05), blush, ...bill()],
  faceAngry: () => [...eye(fierce), ...brow(24, -0.24, 0.58), ...bill({ mouth: 'grit' })],
  /** Snapping at something: the beak half open behind a hard stare. */
  facePeck: () => [...eye(fierce), ...brow(26, -0.26, 0.6), ...bill({ up: 10, down: 16 })],
  /** The war quack. */
  faceShout: () => [
    ...eye({ lid: [0.04, 0.4, -0.12], at: [0.3, 0.04], iris: 0.9, pupil: 0.85 }),
    ...brow(26, -0.14, 0.64),
    ...bill({ up: 20, down: 30, tongue: true }),
  ],
  faceHurt: () => [...squeezed(), ...tears(), ...bill({ up: 14, down: 26, tongue: true })],
  faceDizzy: () => [...dizzy(), ...brow(-16, 0.2), ...bill({ up: 6, down: 20, tongue: true })],
  /** Thrilled. */
  faceHappy: () => [...shut(true), ...brow(-4, 0.2), blush, ...bill({ up: 16, down: 26, tongue: true })],
  /** Wide awake with fright: the iris shrunk to a dot. */
  faceShock: () => [
    ...eye({ lid: [0, 0], at: [0.22, 0], iris: 0.62, pupil: 0.8 }),
    ...brow(-14, 0.42),
    ...bill({ up: 8, down: 22, tongue: true }),
  ],
  /** Straining, one eye half shut and the beak clenched. */
  faceStrain: () => [
    ...eye({ lid: [0.34, 0.6, 0], at: [0.3, 0.1], iris: 0.92, lower: 0.2 }),
    ...brow(22, -0.3, 0.6),
    ...bill({ mouth: 'grit' }),
  ],
  facePuff: () => [
    ...eye({ ...fierce, lid: [0.06, 0.3, -0.2] }),
    ...brow(14, -0.02),
    ...puffed(),
    ...bill({ mouth: 'pout' }),
  ],
  /** The evil costume's resting stare. */
  faceEvil: () => [
    ...eye({ lid: [0.18, 0.6, -0.02], at: [0.34, 0.14], iris: 0.86, pupil: 0.8 }),
    ...brow(27, -0.32, 0.64),
    ...bill(),
  ],
};
