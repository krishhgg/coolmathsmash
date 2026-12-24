import type { PathShape } from '../../../render/rig/types';
import { TAU, ellipse, fill, pt, rad, spline, stroke, type Pt } from './draw';

/**
 * Fluffy's face: two huge glossy eyes, the front one overlapping the back one, lids that do most of the acting, and
 * a mouth for effort, pain and joy. Coordinates are the face bone's: the middle of his eyes.
 */

/** Where the face sits on the ball. */
export const FACE: Pt = [0.5, -1.05];

export interface Eye {
  at: Pt;
  rx: number;
  ry: number;
  /** 1 when its outer corner is on the right. */
  out: 1 | -1;
}

/** The back eye, and the bigger front one: he faces right. */
export const BACK: Eye = { at: [-1.75, 0.08], rx: 2.08, ry: 2.4, out: -1 };
export const FRONT: Eye = { at: [1.72, 0], rx: 2.24, ry: 2.56, out: 1 };

const RIM = 0.4;

/** The white: shaded under the upper lid and round the far edge, on an inked socket that shadows the fur. */
export function white({ at: [x, y], rx, ry }: Eye): PathShape[] {
  return [
    fill(ellipse(x + 0.16, y + 0.24, rx + 0.3, ry + 0.3), 'furDeep'),
    fill(ellipse(x, y, rx + 0.2, ry + 0.2), 'line'),
    fill(ellipse(x, y, rx, ry), {
      type: 'linear',
      x0: x - 0.4,
      y0: y - ry,
      x1: x + 0.5,
      y1: y + ry,
      stops: [
        { offset: 0, color: 'eyeShade' },
        { offset: 0.34, color: 'eye' },
        { offset: 0.8, color: 'eye' },
        { offset: 1, color: 'eyeShade' },
      ],
    }),
  ];
}

/** An iris and pupil about the origin: dark at the top, lit from below like glass, with two highlights. */
export function iris(size = 1, pupil = 1): PathShape[] {
  const r = 1.3;
  const k = r * size;
  const rays = [18, 42, 68, 95, 122, 146].map((deg) => {
    const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
    const [cx, sx] = [Math.cos(rad(deg + 9)), Math.sin(rad(deg + 9))];
    return `M${pt([c * k * 0.86, s * k * 0.9])}L${pt([cx * k * 0.86, sx * k * 0.9])}L${pt([c * k * 0.5, s * k * 0.52])}Z`;
  });
  return [
    fill(ellipse(0, 0, k, k * 1.06), 'irisDark'),
    fill(ellipse(0, 0.05 * k, k * 0.88, k * 0.94), {
      type: 'linear',
      x0: 0,
      y0: -k * 0.7,
      x1: 0,
      y1: k,
      stops: [
        { offset: 0, color: 'irisDark' },
        { offset: 0.45, color: 'iris' },
        { offset: 1, color: 'irisHi' },
      ],
    }),
    fill(rays.join(''), 'irisHi'),
    fill(ellipse(0.02, -0.03 * k, k * 0.6 * pupil, k * 0.66 * pupil), 'pupil'),
    fill(ellipse(-k * 0.36, -k * 0.42, k * 0.32, k * 0.36, -24), 'glint'),
    fill(ellipse(k * 0.38, k * 0.42, k * 0.15, k * 0.16), 'glint'),
  ];
}

/** Points round an eye from angle `a0` to `a1` (degrees, y down), grown by `by`. */
const arc = ({ at: [x, y], rx, ry }: Eye, a0: number, a1: number, by = 0, steps = 10): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = rad(a0 + ((a1 - a0) * i) / steps);
    return [x + (rx + by) * Math.cos(a), y + (ry + by) * Math.sin(a)];
  });

/** A stroke along the quadratic from `a` through `c` to `b`, thickest `w` in the middle and thin at the ends. */
export function tapered(a: Pt, c: Pt, b: Pt, w: number, ends = 0.15, steps = 8): string {
  const [one, two]: [Pt[], Pt[]] = [[], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const m = 1 - t;
    const p: Pt = [
      m * m * a[0] + 2 * m * t * c[0] + t * t * b[0],
      m * m * a[1] + 2 * m * t * c[1] + t * t * b[1],
    ];
    const [dx, dy] = [
      2 * m * (c[0] - a[0]) + 2 * t * (b[0] - c[0]),
      2 * m * (c[1] - a[1]) + 2 * t * (b[1] - c[1]),
    ];
    const l = Math.hypot(dx, dy) || 1;
    const h = (w / 2) * (ends + (1 - ends) * Math.sin(Math.PI * t) ** 0.8);
    one.push([p[0] - (dy / l) * h, p[1] + (dx / l) * h]);
    two.unshift([p[0] + (dy / l) * h, p[1] - (dx / l) * h]);
  }
  return spline([...one, ...two]);
}

export interface Lid {
  /** How far down the upper lid is at the outer and inner corners: 0 open, 1 shut. */
  outer: number;
  inner: number;
  /** How far up the lower lid is. */
  lower?: number;
  /** How far the lid's edge bows down in the middle, in units. */
  bow?: number;
}

/**
 * An eye's lids: the fur over the top of it down to a heavy lash line that flicks past the outer corner, the lower lid,
 * and the eye's rim. The rim is drawn here, over the iris, so an iris at the edge is cut off by it.
 */
export function lids(eye: Eye, { outer, inner, lower = 0, bow = 0.5 }: Lid): PathShape[] {
  const {
    at: [x, y],
    rx,
    ry,
    out,
  } = eye;
  const edge = (f: number, side: number): Pt => {
    const v = Math.max(-1, Math.min(1, -1 + 2 * f));
    return [x + side * rx * Math.sqrt(1 - v * v), y + v * ry];
  };
  const deg = ([px, py]: Pt) => (Math.atan2((py - y) / ry, (px - x) / rx) * 360) / TAU;
  const shapes: PathShape[] = [stroke(ellipse(x, y, rx, ry), 'line', RIM)];
  if (lower > 0) {
    const [l, r] = [edge(1 - lower, -1), edge(1 - lower, 1)];
    const c: Pt = [x, l[1] - 0.9 * lower - 0.25];
    const below = arc(eye, deg(r), deg(l), 0.04);
    shapes.push(
      fill(`M${pt(l)}Q${pt(c)} ${pt(r)}L${below.map(pt).join('L')}Z`, 'furLight'),
      fill(tapered(l, c, r, 0.3, 0.5), 'line'),
    );
  }
  const [o, i] = [edge(Math.max(0.03, outer), out), edge(Math.max(0.03, inner), -out)];
  const c: Pt = [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2 + bow * 2];
  const [left, right] = out > 0 ? [i, o] : [o, i];
  let [a0, a1] = [deg(left), deg(right)];
  if (a0 > 0) a0 -= 360;
  if (a1 > 0 && a1 - a0 > 360) a1 -= 360;
  if (Math.max(outer, inner) > 0.05) {
    const cap = `M${arc(eye, a0, a1, 0.04, 14).map(pt).join('L')}Q${pt(c)} ${pt(left)}Z`;
    shapes.push(
      fill(cap, {
        type: 'linear',
        x0: x - 1,
        y0: y - ry,
        x1: x + 0.4,
        y1: Math.max(o[1], i[1]) + bow,
        stops: [
          { offset: 0, color: 'furHi' },
          { offset: 0.45, color: 'furLight' },
          { offset: 1, color: 'fur' },
        ],
      }),
      stroke(`M${arc(eye, a0, a1, 0, 14).map(pt).join('L')}`, 'line', RIM),
    );
  }
  // The lash: from the inner corner, along the lid, and out past the outer corner.
  const flick: Pt = [o[0] + out * 0.55, o[1] - 0.32];
  shapes.push(
    fill(tapered(i, c, o, 0.52, 0.7), 'line'),
    fill(tapered([o[0] - out * 0.35, o[1] + 0.12], [o[0] + out * 0.1, o[1] + 0.05], flick, 0.5, 0.2), 'line'),
  );
  return shapes;
}

/** An eye shut to one line: `smile` curves it up for joy, otherwise it rests like a sleeper's. */
export function shut(eye: Eye, smile: boolean): PathShape[] {
  const {
    at: [x, y],
    rx,
    ry,
    out,
  } = eye;
  const [h, bend] = smile ? [y + 0.55, -2.5] : [y + 0.75, 1.5];
  const [a, b]: [Pt, Pt] = [
    [x - rx * 0.8, h],
    [x + rx * 0.8, h],
  ];
  const lashes = smile
    ? ''
    : tapered(
        [x + out * rx * 0.62, h + 0.3],
        [x + out * rx * 0.85, h + 0.42],
        [x + out * (rx * 0.85 + 0.5), h + 0.62],
        0.34,
        0.2,
      );
  return [
    fill(ellipse(x, y, rx + 0.2, ry + 0.2), 'line'),
    fill(ellipse(x, y, rx, ry), {
      type: 'linear',
      x0: x - 1.2,
      y0: y - ry,
      x1: x + 1.2,
      y1: y + ry,
      stops: [
        { offset: 0, color: 'furHi' },
        { offset: 0.4, color: 'furLight' },
        { offset: 1, color: 'fur' },
      ],
    }),
    fill(tapered(a, [x, h + bend], b, 0.62, 0.45) + lashes, 'line'),
  ];
}

/** Squeezed shut in pain: a chevron pointing at his nose, with the skin creased round it. */
export function squeezed(eye: Eye): PathShape[] {
  const {
    at: [x, y],
    rx,
    ry,
    out,
  } = eye;
  const tip: Pt = [x - out * rx * 0.5, y + 0.05];
  const arm = (s: number): Pt => [x + out * rx * 0.62, y + s * ry * 0.42];
  return [
    ...shut(eye, false).slice(0, 2),
    fill(
      tapered([x - rx * 0.5, y - ry * 0.62], [x, y - ry * 0.86], [x + rx * 0.5, y - ry * 0.62], 0.28),
      'furDark',
    ),
    fill(
      tapered([x - rx * 0.5, y + ry * 0.66], [x, y + ry * 0.88], [x + rx * 0.5, y + ry * 0.66], 0.28),
      'furDark',
    ),
    fill(
      `M${pt(arm(-1))}Q${pt([x, y - ry * 0.28])} ${pt([tip[0] - out * 0.12, tip[1]])}Q${pt([x, y + ry * 0.28])} ${pt(arm(1))}Q${pt([x + out * 0.35, y + ry * 0.2])} ${pt([tip[0] + out * 0.62, tip[1]])}Q${pt([x + out * 0.35, y - ry * 0.2])} ${pt(arm(-1))}Z`,
      'line',
    ),
  ];
}

/** The middle of his mouth, on the bib under his eyes. */
export const MOUTH: Pt = [0.15, 3.3];
const M = (x: number, y: number): Pt => [MOUTH[0] + x, MOUTH[1] + y];
const path = (points: Pt[], close = true) => spline(points, close);

/** A pointed little tooth hanging from (x, y), or standing on it when `h` is negative. */
const fang = (x: number, y: number, w = 0.42, h = 0.5) =>
  `M${pt(M(x - w / 2, y))}Q${pt(M(x - w * 0.12, y + h * 0.9))} ${pt(M(x + 0.03, y + h))}Q${pt(M(x + w * 0.3, y + h * 0.6))} ${pt(M(x + w / 2, y))}Z`;

/** Content: a short crooked smile with one fang over the lip. */
const smile: PathShape[] = [
  fill(fang(0.52, 0.06, 0.44, 0.52), 'line'),
  fill(fang(0.52, 0.04, 0.26, 0.34), 'tooth'),
  fill(tapered(M(-1.05, -0.18), M(0, 0.62), M(1.15, -0.32), 0.38, 0.35), 'line'),
];

/** An open mouth: `edge` round the outside, the tongue at the bottom, and teeth. */
const open = (edge: Pt[], tongue: string, teeth: string[]): PathShape[] => {
  const d = path(edge);
  return [
    stroke(d, 'line', 0.44),
    fill(d, 'mouth'),
    fill(tongue, 'tongue'),
    ...teeth.map((t) => fill(t, 'tooth')),
  ];
};

export const mouths = {
  mouthSmile: smile,
  /** Teeth clenched. */
  mouthGrit: [
    stroke(
      path([
        M(-1.2, -0.38),
        M(0, -0.5),
        M(1.25, -0.52),
        M(1.42, 0.05),
        M(1.1, 0.5),
        M(0, 0.52),
        M(-1.05, 0.42),
        M(-1.35, 0),
      ]),
      'line',
      0.42,
    ),
    fill(
      path([
        M(-1.2, -0.38),
        M(0, -0.5),
        M(1.25, -0.52),
        M(1.42, 0.05),
        M(1.1, 0.5),
        M(0, 0.52),
        M(-1.05, 0.42),
        M(-1.35, 0),
      ]),
      'tooth',
    ),
    fill(tapered(M(-1.3, 0.05), M(0, 0.06), M(1.4, -0.02), 0.17, 0.6), 'line'),
    fill(
      [-0.72, -0.08, 0.6].map((x) => tapered(M(x, -0.46), M(x + 0.03, 0), M(x, 0.46), 0.14, 0.7)).join(''),
      'line',
    ),
  ],
  /** A yell, for the big swings. */
  mouthYell: open(
    [
      M(-1.05, -0.62),
      M(0.1, -0.78),
      M(1.3, -0.75),
      M(1.45, 0.05),
      M(0.9, 1.0),
      M(0.05, 1.18),
      M(-0.75, 0.85),
      M(-1.2, 0.1),
    ],
    path([M(-0.62, 0.72), M(0.1, 0.38), M(0.85, 0.72), M(0.6, 1.0), M(0.05, 1.1), M(-0.5, 0.92)]),
    [fang(-0.62, -0.68, 0.44, 0.5), fang(0.92, -0.76, 0.46, 0.54)],
  ),
  mouthO: open(
    [M(0.1, -0.62), M(0.68, -0.2), M(0.62, 0.55), M(0.1, 0.88), M(-0.46, 0.55), M(-0.5, -0.2)],
    ellipse(MOUTH[0] + 0.1, MOUTH[1] + 0.52, 0.4, 0.26),
    [],
  ),
  /** Joy: wide open, tongue out of the way of two fangs. */
  mouthGrin: open(
    [
      M(-1.5, -0.62),
      M(-0.4, -0.38),
      M(0.6, -0.42),
      M(1.65, -0.78),
      M(1.4, 0.35),
      M(0.65, 1.05),
      M(-0.25, 1.05),
      M(-1.1, 0.4),
    ],
    path([M(-0.7, 0.62), M(0.1, 0.32), M(0.95, 0.58), M(0.6, 0.95), M(0, 1.02), M(-0.45, 0.88)]),
    [fang(-0.72, -0.5, 0.42, 0.5), fang(1.0, -0.58, 0.44, 0.52)],
  ),
  /** Pain: a crooked open mouth, lower on one side. */
  mouthHurt: open(
    [
      M(-1.15, 0.1),
      M(-0.5, -0.42),
      M(0.2, -0.3),
      M(0.85, -0.68),
      M(1.35, -0.3),
      M(1.2, 0.45),
      M(0.4, 0.62),
      M(-0.35, 0.95),
      M(-1.05, 0.7),
    ],
    path([M(-0.6, 0.62), M(0.1, 0.22), M(0.75, 0.3), M(0.3, 0.55), M(-0.3, 0.8)]),
    [fang(0.72, -0.56, 0.4, 0.42)],
  ),
  /** Set and determined: a short slanted line with a fang. */
  mouthSet: [
    fill(fang(0.62, -0.02, 0.44, 0.52), 'line'),
    fill(fang(0.62, -0.04, 0.26, 0.34), 'tooth'),
    fill(tapered(M(-0.85, 0.12), M(0.1, -0.12), M(1.1, 0.02), 0.38, 0.4), 'line'),
  ],
  /** Seeing stars: a loose wavy line with the tongue out. */
  mouthWobble: [
    stroke(ellipse(MOUTH[0] + 0.55, MOUTH[1] + 0.42, 0.36, 0.46, -10), 'line', 0.34),
    fill(ellipse(MOUTH[0] + 0.55, MOUTH[1] + 0.42, 0.36, 0.46, -10), 'tongue'),
    fill(
      tapered(M(-1.1, 0.1), M(-0.6, -0.5), M(-0.05, 0.02), 0.34, 0.6) +
        tapered(M(-0.1, 0), M(0.5, 0.45), M(1.15, -0.1), 0.34, 0.6),
      'line',
    ),
  ],
  mouthSad: [fill(tapered(M(-0.9, 0.42), M(0.05, -0.55), M(1.0, 0.3), 0.38, 0.35), 'line')],
} satisfies Record<string, PathShape[]>;

/** Dizzy: a spiral in place of the iris. */
export const spiral: PathShape[] = (() => {
  const points = Array.from({ length: 26 }, (_, k): Pt => {
    const [a, r] = [k * 0.62, 0.08 + k * 0.05];
    return [r * Math.cos(a) - 0.2, r * Math.sin(a) + 0.05];
  });
  return [stroke(spline(points, false), 'irisDark', 0.24)];
})();
