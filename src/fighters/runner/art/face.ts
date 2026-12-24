import type { PathShape } from '../../../render/rig/types';
import { onSkin } from './body';
import { blob, crease, ellipse, n, taper, type Pts } from './shapes';

/**
 * The Runner's faces: one huge cat's eye and a small mouth (body space). The lids do the acting. Each face is one
 * symbol, so a clip changes her mood with a single swap.
 */

/** The eye's middle and radii: three-quarters on, and facing the camera. */
interface Eye {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
export const SIDE: Eye = { x: 1.6, y: -0.72, rx: 1.58, ry: 1.78 };
export const FRONT: Eye = { x: 0, y: -0.78, rx: 1.72, ry: 1.78 };

/** Points along the eye's rim, grown by `by`, from `a0` to `a1` degrees (0 right, 90 down). */
function rim({ x, y, rx, ry }: Eye, by: number, a0: number, a1: number, count = 11): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / (count - 1)) * Math.PI) / 180;
    return [x + (rx + by) * Math.cos(a), y + (ry + by) * Math.sin(a)];
  });
}

/** A lid's edge across the eye: how high it sits at the back and front corners and how far its middle bows down. */
interface Lid {
  back: number;
  front: number;
  bow: number;
}

/** The lid edge as points from the back corner to the front one, meeting the rim (grown by `by`). */
function lidEdge(eye: Eye, lid: Lid, by: number): [number, number][] {
  const onRim = (v: number, side: 1 | -1): [number, number] => {
    const t = Math.max(-0.999, Math.min(0.999, v));
    return [eye.x + side * (eye.rx + by) * Math.sqrt(1 - t * t), eye.y + (eye.ry + by) * t];
  };
  const [a, b] = [onRim(lid.back, -1), onRim(lid.front, 1)];
  return Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + lid.bow * eye.ry * 4 * t * (1 - t)] as [
      number,
      number,
    ];
  });
}

const line = (pts: Pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('');

/** The angle on the rim (degrees) of a point `v` of the way down the eye, on the front (1) or back (-1) side. */
const angle = (v: number, side: 1 | -1) => {
  const a = (Math.asin(Math.max(-0.999, Math.min(0.999, v))) * 180) / Math.PI;
  return side === 1 ? a : 180 - a;
};

/** How far the lids reach past the ball, so they cover its dark edge. */
const HOOD = 0.3;

/** The upper lid: a hood of skin over the top of the eye, creased above, with a heavy lash line along its edge. */
function upperLid(eye: Eye, lid: Lid, weight = 0.5): PathShape[] {
  const edge = lidEdge(eye, lid, HOOD);
  const [a0, a1] = [angle(lid.back, -1), angle(lid.front, 1) + 360];
  const over = rim(eye, HOOD, a1 - 360, a0 - 360, 13);
  const lash = lidEdge(eye, lid, 0.46);
  /** A lid barely showing has no room for its highlight. */
  const low = (lid.back + lid.front) / 2 + lid.bow > -0.6;
  return [
    { d: line([...edge, ...over]) + 'Z', fill: 'lid' },
    ...(low ? [{ d: taper(rim(eye, 0.02, a0 + 16, 262, 7), 0.24), fill: 'skinHi' }] : []),
    { d: taper(rim(eye, HOOD, a0 + 4, a1 - 4, 11), low ? 0.2 : 0.15), fill: 'line' },
    { d: taper(lash, weight), fill: 'line' },
    { d: taper(lidEdge(eye, { ...lid, bow: lid.bow + 0.05 }, 0.2), weight * 0.7), fill: 'line' },
  ];
}

/** The skin over a wide open eye, raised in a soft arch. */
const raised = (eye: Eye): PathShape[] => [{ d: taper(rim(eye, 0.62, 222, 318, 9), 0.24), fill: 'line' }];

/** The lower lid pushed up: a smile, or a squint. */
function lowerLid(eye: Eye, lid: Lid, weight = 0.32): PathShape[] {
  const edge = lidEdge(eye, lid, HOOD);
  const under = rim(eye, HOOD, angle(lid.front, 1), angle(lid.back, -1), 13);
  return [
    { d: line([...edge, ...under]) + 'Z', fill: 'lidLo' },
    {
      d: taper(rim(eye, HOOD, angle(lid.front, 1) + 12, angle(lid.back, -1) - 12, 9), 0.15),
      fill: 'skinDeep',
    },
    { d: taper(lidEdge(eye, lid, 0.42), weight), fill: 'line' },
  ];
}

interface Look {
  /** The slit's width: 1 at ease, less when she's fierce, more when she's startled or happy. */
  pupil?: number;
  /** Where she looks, in units. */
  look?: readonly [number, number];
  /** Burning (a smash), at rest, or gone out (hurt, dazed). */
  light?: 'hot' | 'calm' | 'dim';
  upper?: Lid;
  lower?: Lid;
}

/** The eye: a dark rim, a deep green ball lit from below, a slit pupil, two highlights and the lids over it. */
function eyeOf(eye: Eye, { pupil = 1, look = [0, 0], light = 'calm', upper, lower }: Look): PathShape[] {
  const { x, y, rx, ry } = eye;
  const [px, py] = [x + 0.12 + look[0], y + look[1]];
  const key = (name: string) => (light === 'dim' ? `${name}Dim` : name);
  const slit = (w: number, h: number) =>
    `M${n(px)} ${n(py - h)}C${n(px + w)} ${n(py - h * 0.45)} ${n(px + w)} ${n(py + h * 0.45)} ${n(px)} ${n(py + h)}C${n(px - w)} ${n(py + h * 0.45)} ${n(px - w)} ${n(py - h * 0.45)} ${n(px)} ${n(py - h)}Z`;
  /** Light from below, pooled in the bottom of the ball. */
  const pool = (k: number, lift: number) =>
    blob([
      [x - rx * k, y + ry * (0.12 - lift)],
      [x - rx * k * 0.5, y + ry * (0.34 - lift)],
      [x + 0.1, y + ry * (0.42 - lift)],
      [x + rx * k * 0.55, y + ry * (0.32 - lift)],
      [x + rx * k, y + ry * (0.08 - lift)],
      [x + rx * k * 0.82, y + ry * k * 0.6],
      [x, y + ry * k * 0.97],
      [x - rx * k * 0.82, y + ry * k * 0.6],
    ]);
  const out: PathShape[] = [
    // The rim: a hairline under the ball, heavy over the top.
    { d: ellipse(x, y - 0.1, rx + 0.24, ry + 0.26), fill: 'line' },
    { d: ellipse(x, y, rx, ry), fill: key('eyeLo') },
    { d: ellipse(x + 0.04, y + 0.16, rx * 0.86, ry * 0.86), fill: key('eye') },
    { d: pool(0.8, light === 'hot' ? 0.34 : 0), fill: key('eyeHi') },
  ];
  if (light === 'hot') out.push({ d: pool(0.62, 0.1), fill: 'eyeHot' });
  // Fibres in the iris, fanned round the slit.
  for (const a of [-155, -128, -52, -25, 12, 38, 142, 168]) {
    const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    const at = (k: number) => [x + rx * k * c, y + ry * k * s] as const;
    out.push(crease([at(0.36), at(0.56), at(0.78)], 0.11, key('eyeFib')));
  }
  // The lid's shadow across the top of the ball.
  out.push({
    d:
      line([
        ...rim(eye, 0, 184, 356, 13),
        [x + rx * 0.5, y - ry * 0.5],
        [x, y - ry * 0.6],
        [x - rx * 0.5, y - ry * 0.5],
      ]) + 'Z',
    fill: key('eyeLo'),
  });
  out.push({ d: slit(0.62 * pupil, ry * 0.8), fill: 'pupil' });
  if (light === 'dim') out.push({ d: ellipse(x - rx * 0.42, y - ry * 0.42, 0.3, 0.25, -30), fill: 'white' });
  else {
    out.push({ d: ellipse(x - rx * 0.42, y - ry * 0.4, 0.46, 0.4, -30), fill: 'white' });
    out.push({ d: ellipse(x + rx * 0.44, y + ry * 0.46, 0.22, 0.18, -30), fill: 'white' });
  }
  if (lower) out.push(...lowerLid(eye, lower));
  if (upper) out.push(...upperLid(eye, upper));
  return out;
}

/** Her open eye on its own, `rx` by `ry` at (x, y): in the dark of the crate. */
export const eyeAt = (x: number, y: number, rx: number, ry: number): PathShape[] =>
  eyeOf({ x, y, rx, ry }, { pupil: 0.7, light: 'hot' });

/** The eye's light on her cheek: rings of tinted skin, brighter when it burns. */
function cheekGlow(eye: Eye, hot: boolean): PathShape[] {
  const ring = (by: number, drop: number): PathShape['d'] =>
    blob(onSkin(rim({ ...eye, y: eye.y + drop }, by, 0, 345, 24), 0.42));
  return hot
    ? [
        { d: ring(1.15, 0.1), fill: 'cheek1' },
        { d: ring(0.72, 0.06), fill: 'cheek2' },
      ]
    : [{ d: ring(0.42, 0.42), fill: 'cheek1' }];
}

/** Shut: the lid all the way down, its lash line sagging in a soft curve. */
function shut(eye: Eye, happy = false): PathShape[] {
  const { x, y, rx, ry } = eye;
  const bow = happy ? -1 : 1;
  const mid = y + ry * (happy ? 0.25 : 0.3);
  const arc = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [x - rx - 0.2 + (2 * rx + 0.4) * t, mid + bow * ry * 1.5 * (t * (1 - t) - 0.12)] as const;
  });
  return [
    { d: ellipse(x, y, rx + 0.2, ry + 0.14), fill: 'lidLo' },
    { d: ellipse(x - 0.12, y - 0.14, rx + 0.02, ry - 0.06), fill: 'lid' },
    { d: taper(rim(eye, -0.24, 192, 268, 7), 0.26), fill: 'skinHi' },
    { d: taper(arc, 0.56), fill: 'line' },
  ];
}

/** Clenched shut in pain: the lids folded into a point. */
function clenched(eye: Eye): PathShape[] {
  const { x, y, rx, ry } = eye;
  return [
    { d: ellipse(x, y, rx + 0.1, ry - 0.2), fill: 'lidLo' },
    { d: ellipse(x - 0.12, y - 0.2, rx - 0.1, ry - 0.45), fill: 'lid' },
    {
      d: `M${n(x - rx * 0.95)} ${n(y - ry * 0.62)}Q${n(x + rx * 0.2)} ${n(y - ry * 0.36)} ${n(x + rx * 0.92)} ${n(y + 0.08)}Q${n(x + rx * 0.2)} ${n(y + ry * 0.44)} ${n(x - rx * 0.95)} ${n(y + ry * 0.62)}Q${n(x - rx * 0.1)} ${n(y + ry * 0.16)} ${n(x + rx * 0.26)} ${n(y + 0.04)}Q${n(x - rx * 0.1)} ${n(y - ry * 0.16)} ${n(x - rx * 0.95)} ${n(y - ry * 0.62)}Z`,
      fill: 'line',
    },
  ];
}

/** Knocked silly: the pupil a loose spiral in a dull eye. */
function dazed(eye: Eye): PathShape[] {
  const { x, y, rx, ry } = eye;
  const spiral = Array.from({ length: 22 }, (_, i) => {
    const a = i * 0.62;
    const k = 0.1 + (i / 21) * 0.62;
    return `${i ? 'L' : 'M'}${n(x + rx * k * Math.cos(a))} ${n(y + 0.1 + ry * k * Math.sin(a))}`;
  }).join('');
  return [
    { d: ellipse(x, y - 0.1, rx + 0.24, ry + 0.26), fill: 'line' },
    { d: ellipse(x, y, rx, ry), fill: 'eyeLoDim' },
    { d: ellipse(x + 0.04, y + 0.14, rx * 0.88, ry * 0.88), fill: 'eyeDim' },
    { d: spiral, stroke: { color: 'pupil', width: 0.26 } },
    ...upperLid(eye, { back: -0.5, front: -0.3, bow: 0.06 }),
  ];
}

/** A closed mouth: a line through three points with a dimple at its front end. */
function lips(pts: Pts, width = 0.34, dimple = true): PathShape[] {
  const [x, y] = pts.at(-1)!;
  return [
    { d: taper(pts, width), fill: 'line' },
    ...(dimple
      ? [
          crease(
            [
              [x - 0.1, y - 0.3],
              [x + 0.12, y - 0.02],
              [x + 0.02, y + 0.26],
            ],
            0.2,
          ),
        ]
      : []),
  ];
}

/** An open mouth: its dark inside, the tongue, and a lip line round it. */
function open(shape: Pts, tongue: readonly [number, number, number, number, number]): PathShape[] {
  const d = blob(shape);
  const [tx, ty, trx, tryy, rot] = tongue;
  return [
    { d: blob(grown(shape, 0.24)), fill: 'line' },
    { d, fill: 'mouth' },
    { d: ellipse(tx, ty, trx, tryy, rot), fill: 'tongue' },
    { d: ellipse(tx - trx * 0.25, ty - tryy * 0.35, trx * 0.45, tryy * 0.3, rot), fill: 'tongueHi' },
  ];
}

/** `pts` moved out from their middle by `by`. */
function grown(pts: Pts, by: number): Pts {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(([x, y]) => {
    const len = Math.hypot(x - cx, y - cy) || 1;
    return [x + ((x - cx) / len) * by, y + ((y - cy) / len) * by] as const;
  });
}

const SMILE = lips([
  [0.95, 1.86],
  [1.5, 2.12],
  [2.2, 2.12],
  [2.95, 1.72],
]);
const SMILE_FRONT = lips(
  [
    [-1.0, 1.78],
    [-0.45, 2.06],
    [0.45, 2.06],
    [1.0, 1.78],
  ],
  0.34,
  false,
);

/** The effort shout: wide, square at the top, dropping towards the front. */
const YELL = open(
  [
    [0.55, 1.62],
    [1.7, 1.5],
    [3.05, 1.32],
    [3.3, 1.9],
    [2.75, 2.75],
    [1.75, 2.98],
    [0.85, 2.52],
  ],
  [1.9, 2.62, 0.72, 0.36, -10],
);
const GRIN = open(
  [
    [0.75, 1.62],
    [1.8, 1.82],
    [3.15, 1.36],
    [2.95, 2.18],
    [2.05, 2.78],
    [1.15, 2.5],
  ],
  [1.98, 2.46, 0.56, 0.3, -14],
);
const GRIN_FRONT = open(
  [
    [-1.3, 1.5],
    [0, 1.74],
    [1.3, 1.5],
    [0.92, 2.38],
    [0, 2.76],
    [-0.92, 2.38],
  ],
  [0, 2.42, 0.58, 0.3, 0],
);
const OW = open(
  [
    [1.15, 1.8],
    [1.95, 1.48],
    [2.8, 1.62],
    [2.95, 2.3],
    [2.3, 2.7],
    [1.4, 2.6],
  ],
  [2.05, 2.36, 0.48, 0.26, -6],
);
const GASP_FRONT = open(
  [
    [-0.62, 1.85],
    [0, 1.6],
    [0.62, 1.85],
    [0.6, 2.4],
    [0, 2.66],
    [-0.6, 2.4],
  ],
  [0.05, 2.4, 0.4, 0.2, 0],
);

/** Set teeth behind a curled lip, for the wind-ups and the block. */
const GRIT: PathShape[] = [
  crease(
    [
      [0.85, 1.98],
      [1.55, 2.06],
      [2.35, 1.98],
      [3.1, 1.52],
    ],
    0.46,
  ),
  crease(
    [
      [2.86, 1.2],
      [3.2, 1.46],
      [3.18, 1.86],
    ],
    0.26,
  ),
];

const RELAXED: Lid = { back: -0.5, front: -0.42, bow: -0.2 };
const FIERCE: Lid = { back: -0.62, front: -0.02, bow: -0.04 };
const FIERCE_LOW: Lid = { back: 0.82, front: 0.62, bow: -0.06 };

export const faces: Record<string, PathShape[]> = {
  /** At ease: eye wide under a soft lid, half a smile. */
  face: [...cheekGlow(SIDE, false), ...eyeOf(SIDE, { upper: RELAXED }), ...SMILE],
  /** Halfway into and out of a blink. */
  faceHalf: [
    ...cheekGlow(SIDE, false),
    ...eyeOf(SIDE, { upper: { back: 0.05, front: 0.1, bow: 0.1 } }),
    ...SMILE,
  ],
  faceBlink: [...shut(SIDE), ...SMILE],
  /** Set on the job: the lid pulled down hard towards the front, the slit thin. */
  faceAngry: [
    ...cheekGlow(SIDE, false),
    ...eyeOf(SIDE, { pupil: 0.62, look: [0.12, 0.1], upper: FIERCE, lower: FIERCE_LOW }),
    ...GRIT,
  ],
  /** The big effort: the eye blazes and lights her whole cheek. */
  faceShout: [
    ...cheekGlow(SIDE, true),
    ...eyeOf(SIDE, {
      pupil: 0.55,
      look: [0.14, 0.06],
      light: 'hot',
      upper: { ...FIERCE, back: -0.74, front: -0.16 },
    }),
    ...YELL,
  ],
  faceHurt: [...clenched(SIDE), ...OW],
  /** Startled: the lid gone, the slit shrunk to a line, the light in the eye nearly out. */
  faceScared: [
    ...eyeOf(SIDE, { pupil: 0.45, look: [-0.05, -0.05], light: 'dim' }),
    ...raised(SIDE),
    ...open(
      [
        [1.45, 1.85],
        [2.05, 1.62],
        [2.6, 1.8],
        [2.6, 2.4],
        [2.0, 2.62],
        [1.45, 2.42],
      ],
      [2.04, 2.42, 0.36, 0.18, 0],
    ),
  ],
  faceHappy: [
    ...cheekGlow(SIDE, true),
    ...eyeOf(SIDE, {
      pupil: 1.5,
      look: [0, -0.1],
      lower: { back: 0.62, front: 0.56, bow: -0.1 },
    }),
    ...raised(SIDE),
    ...GRIN,
  ],
  faceFront: [...cheekGlow(FRONT, false), ...eyeOf(FRONT, { upper: RELAXED }), ...SMILE_FRONT],
  faceFrontHappy: [
    ...cheekGlow(FRONT, true),
    ...eyeOf(FRONT, {
      pupil: 1.5,
      look: [0, -0.1],
      lower: { back: 0.6, front: 0.6, bow: -0.1 },
    }),
    ...raised(FRONT),
    ...GRIN_FRONT,
  ],
  faceFrontDizzy: [...dazed(FRONT), ...GASP_FRONT],
  faceBack: [],
};
