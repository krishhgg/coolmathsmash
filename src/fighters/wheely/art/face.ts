import type { PathShape } from '../../../render/rig/types';
import { CABIN, HULL } from './body';
import { C, curve, ellipse, fill, glow, grad, poly, rad, taper, type Node, type Pt } from './draw';
import { flat, laid, onFront, type Lay, type View } from './model';

/**
 * Wheely's face: two eyes bulging out of the windscreen under steel shutters, wiper blades for brows, and the grille as
 * a mouth, its slats for teeth. All of it is drawn for a view, so the face turns with the car.
 */

export interface Look {
  /** Where the eyes look: -1 back to 1 ahead, -1 up to 1 down. */
  x: number;
  y: number;
  /** How far the upper shutter is down, 0 to 1, and its slope: positive lowers the inner corners. */
  lid?: number;
  tilt?: number;
  /** How far the lower lid is up. */
  low?: number;
  /** Sizes against the calm eye. */
  iris?: number;
  pupil?: number;
  wide?: number;
  tall?: number;
  /** The wipers: how far up from the eye, and their slope, positive drawing the inner ends down. Each eye may differ. */
  brow?: number;
  frown?: number;
  frownFar?: number;
  /** A drawing in place of the open eye. */
  as?: 'shut' | 'happy' | 'wince' | 'dazed';
  /** The near eye's own look, for a wink. */
  near?: Look;
  /** Which way round the daze's spiral has turned, in degrees. */
  turn?: number;
}

export const LOOKS: Record<string, Look> = {
  calm: { x: 0.35, y: 0.05, lid: 0.12, tilt: 6, brow: 0.1, frown: 4 },
  glance: { x: -0.45, y: 0.05, lid: 0.12, tilt: 6, brow: 0.14, frown: 2 },
  blink1: { x: 0.35, y: 0.05, lid: 0.45, tilt: 4, brow: 0.04, frown: 3 },
  blink2: { x: 0.35, y: 0.05, lid: 0.8, low: 0.1, brow: -0.06, frown: 2 },
  shut: { x: 0, y: 0, as: 'shut', brow: -0.12, frown: 6 },
  focus: { x: 0.75, y: 0.05, lid: 0.26, tilt: 12, low: 0.1, brow: -0.02, frown: 13 },
  angry: { x: 0.8, y: 0.12, lid: 0.32, tilt: 22, low: 0.14, pupil: 1.05, brow: -0.2, frown: 25 },
  shout: {
    x: 0.7,
    y: 0,
    lid: 0.16,
    tilt: 20,
    iris: 0.92,
    pupil: 0.85,
    wide: 1.04,
    tall: 1.04,
    brow: 0.02,
    frown: 24,
  },
  wide: { x: 0.2, y: 0, iris: 0.76, pupil: 0.62, wide: 1.06, tall: 1.1, brow: 0.55, frown: -10 },
  wince: { x: 0, y: 0, as: 'wince', brow: -0.05, frown: 16 },
  dazed: { x: 0, y: 0, as: 'dazed', lid: 0.2, tilt: -6, brow: 0.2, frown: -14, frownFar: 12 },
  up: { x: 0.4, y: -0.95, lid: 0.02, brow: 0.35, frown: 0 },
  down: { x: 0.55, y: 0.95, lid: 0.2, tilt: 6, brow: 0.12, frown: 6 },
  back: { x: -1, y: 0.1, lid: 0.16, tilt: 4, brow: 0.12, frown: 6, frownFar: -4 },
  scared: { x: 0.1, y: 0.35, iris: 0.74, pupil: 0.55, wide: 1.02, tall: 1.08, brow: 0.4, frown: -24 },
  happy: { x: 0, y: 0, as: 'happy', brow: 0.35, frown: -6 },
  wink: {
    x: 0.1,
    y: 0,
    lid: 0.06,
    pupil: 1.1,
    brow: 0.42,
    frown: -8,
    near: { x: 0, y: 0, as: 'happy', brow: -0.02, frown: 10 },
  },
  sly: { x: 0.8, y: 0.05, lid: 0.42, tilt: 8, low: 0.16, brow: -0.02, frown: 16, frownFar: -14 },
};

/** A rounded, slightly squared eye outline. */
function ball(cx: number, cy: number, rx: number, ry: number, count = 28): Pt[] {
  return Array.from({ length: count }, (_, i): Pt => {
    const a = (2 * Math.PI * i) / count;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const e = 2 / 2.35;
    return [cx + rx * Math.sign(c) * Math.abs(c) ** e, cy + ry * Math.sign(s) * Math.abs(s) ** e];
  });
}

/** The part of the closed shape `pts` on the side of the line through (x, y) with slope `deg` that `keep` names. */
function cutAt(pts: readonly Pt[], x: number, y: number, deg: number, keep: 'above' | 'below'): Pt[] {
  const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const side = (p: Pt) => ((p[1] - y) * c - (p[0] - x) * s) * (keep === 'above' ? -1 : 1);
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    const [a, b] = [side(p), side(q)];
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0)
      out.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}

/** The part of `pts` inside the convex shape `inside`. */
function clip(pts: readonly Pt[], inside: readonly Pt[]): Pt[] {
  let out = [...pts];
  inside.forEach((a, i) => {
    const b = inside[(i + 1) % inside.length]!;
    out = out.length
      ? cutAt(out, a[0], a[1], (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, 'below')
      : out;
  });
  return out;
}

interface Eye {
  x: number;
  y: number;
  rx: number;
  ry: number;
  near: boolean;
}

/** Where the eyes sit in `view`: they keep some width however far he turns away. */
export function sockets(view: View): Eye[] {
  if (view.yaw < -8) return [];
  const facing = Math.max(0.42, Math.sin(rad(Math.max(0, view.yaw))));
  const wide = 0.5 + 0.5 * facing;
  const at = (u: number) => {
    const [x0, y0] = flat(onFront(CABIN, 0, 7.6), view);
    const [x, y] = flat(onFront(CABIN, -u, 7.6), view);
    // Turned away, the pair would close up into one, so they are held apart.
    return [
      x0 + (x - x0) * Math.max(1, facing / Math.max(0.3, Math.sin(rad(Math.max(4, view.yaw))))),
      y0 + (y - y0) * 0.8,
    ] as const;
  };
  const [[xn, yn], [xf, yf]] = [at(-1.5), at(1.5)];
  return [
    { x: xf, y: yf, rx: 1.24 * wide, ry: 1.66, near: false },
    { x: xn, y: yn + 0.02, rx: 1.52 * wide, ry: 1.78, near: true },
  ];
}

/** A wiper blade over the eye: rubber with a steel spine. */
function brow(e: Eye, look: Look): PathShape[] {
  const slope = e.near ? (look.frown ?? 0) : -(look.frownFar ?? look.frown ?? 0);
  const tall = look.tall ?? 1;
  const y = e.y - e.ry * tall - 0.12 - (look.brow ?? 0);
  const x = e.x + (e.near ? 0.06 : -0.02);
  const half = e.rx * (e.near ? 1.12 : 1.14);
  const [c, s] = [Math.cos(rad(slope)), Math.sin(rad(slope))];
  const at = (u: number, v: number): Pt => [x + u * half * c - v * s, y + u * half * s + v * c];
  const line = (dv: number, k = 1): Pt[] =>
    [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => at(u * k, dv + 0.2 * u * u - 0.1));
  return [
    fill(taper(line(0), 0.78, 0.55, e.near ? 0.62 : 0.38), 'browLine'),
    fill(taper(line(0), 0.5, 0.5, e.near ? 0.62 : 0.38), 'brow'),
    fill(taper(line(-0.1, 0.72), 0.15, 0.2), 'browHi'),
  ];
}

function eye(e: Eye, look: Look): PathShape[] {
  const [rx, ry] = [e.rx * (look.wide ?? 1), e.ry * (look.tall ?? 1)];
  const { x, y } = e;
  const shape = ball(x, y, rx, ry);
  const rim = (g: number) => curve(ball(x, y, rx + g, ry + g));
  const out: PathShape[] = [fill(rim(0.2), 'eyeLine')];
  if (look.as === 'shut' || look.as === 'happy' || look.as === 'wince') {
    // The shutter is right down: painted steel with its slats, and the line the lids meet along.
    out.push(
      fill(rim(0), 'lidHi'),
      fill(poly(cutAt(shape, x, y + ry * 0.62, -8, 'below')), 'lid'),
      fill(poly(cutAt(shape, x, y - ry * 0.42, -14, 'above')), 'lidShut'),
    );
    const seam = (list: Pt[], thick: number, peak = 0.5) =>
      out.push(fill(taper(list, thick, 0.35, peak), 'eyeLine'));
    if (look.as === 'shut')
      seam(
        [-1, -0.5, 0, 0.5, 1].map((u): Pt => [x + u * rx * 0.96, y + ry * (0.42 - 0.24 * u * u)]),
        0.46,
      );
    if (look.as === 'happy')
      seam(
        [-1, -0.55, 0, 0.55, 1].map((u): Pt => [x + u * rx * 0.86, y + ry * (-0.26 + 0.62 * u * u)]),
        0.54,
      );
    if (look.as === 'wince') {
      const k = e.near ? 1 : -1;
      const [tip, tail] = [x + k * rx * 0.56, x - k * rx * 0.72];
      out.push(
        fill(
          taper(
            [
              [tail, y - ry * 0.46],
              [(tip + tail) / 2, y - ry * 0.2],
              [tip, y + ry * 0.04],
            ],
            0.54,
            0.4,
            0.7,
          ),
          'eyeLine',
        ),
        fill(
          taper(
            [
              [tail, y + ry * 0.5],
              [(tip + tail) / 2, y + ry * 0.28],
              [tip, y + ry * 0.04],
            ],
            0.54,
            0.4,
            0.7,
          ),
          'eyeLine',
        ),
      );
    }
    return out;
  }
  out.push(fill(rim(0), grad([0, y - ry], [0, y + ry], [0, 'eyeLo'], [0.38, 'white'], [1, 'white'])));
  const lid = look.lid ?? 0;
  const lidY = y - ry + 2 * ry * lid;
  const slope = (look.tilt ?? 0) * (e.near ? 1 : -1);
  if (look.as === 'dazed') {
    const p: Pt[] = Array.from({ length: 26 }, (_, i): Pt => {
      const a = rad((look.turn ?? 0) + i * 34);
      const r = 0.12 + (i / 25) * 0.86;
      return [x + rx * r * Math.cos(a), y + 0.08 + ry * r * 0.86 * Math.sin(a)];
    });
    out.push(fill(taper(p, 0.26, 0.5), 'irisLo'));
  } else {
    const size = look.iris ?? 1;
    const [ix, iy] = [x + (0.05 + 0.34 * look.x) * rx, y + ry * (0.08 + 0.34 * look.y)];
    const [a, b] = [rx * 0.6 * size, ry * 0.58 * size];
    const inside = (cx: number, cy: number, w: number, h: number) =>
      curve(clip(ball(cx, cy, w, h, 22), shape));
    const pupil = (look.pupil ?? 1) * 0.56;
    out.push(
      fill(inside(ix, iy, a + 0.07, b + 0.07), 'irisLine'),
      fill(
        inside(ix, iy, a, b),
        glow(ix, iy + b * 0.55, b * 1.5, [0, 'irisHi'], [0.45, 'iris'], [1, 'irisLo']),
      ),
      fill(inside(ix + a * 0.04, iy, a * pupil, b * pupil), 'pupil'),
      fill(ellipse(ix - a * 0.36, iy - b * 0.42, a * 0.31, b * 0.27, -12), 'white'),
      fill(ellipse(ix + a * 0.4, iy + b * 0.46, a * 0.14, b * 0.12), 'white'),
    );
  }
  // The shade the lid throws, then the lid itself.
  if (lid > 0.02) {
    const shade = cutAt(cutAt(shape, x, lidY + 0.3, slope, 'above'), x, lidY - 0.3, slope, 'below');
    if (shade.length > 2)
      out.push(
        fill(
          poly(shade),
          grad([0, lidY - 0.2], [0, lidY + 0.32], [0, 'lidShade', 0.55], [1, 'lidShade', 0.28]),
        ),
      );
    const cover = cutAt(shape, x, lidY, slope, 'above');
    if (cover.length > 2) {
      const [c, s] = [Math.cos(rad(slope)), Math.sin(rad(slope))];
      const lip = [-1, -0.5, 0, 0.5, 1].map((u): Pt => [x + u * rx * 1.03 * c, lidY + u * rx * 1.03 * s]);
      out.push(fill(poly(cover), 'lid'));
      const light = cutAt(cover, x, lidY - 0.34, slope, 'above');
      if (light.length > 2) out.push(fill(poly(light), 'lidHi'));
      out.push(fill(taper(lip, 0.26, 0.6), 'eyeLine'));
    }
  }
  const low = look.low ?? 0;
  if (low > 0) {
    const cover = cutAt(shape, x, y + ry - 2 * ry * low, -slope * 0.4, 'below');
    if (cover.length > 2) out.push(fill(poly(cover), 'lid'));
    const at = y + ry - 2 * ry * low;
    out.push(
      fill(
        taper(
          [-1, 0, 1].map((u): Pt => [x + u * rx * 0.9, at + 0.02]),
          0.16,
          0.5,
        ),
        'eyeLine',
      ),
    );
  }
  return out;
}

/** The point on the windscreen the eyes are drawn about, on the car. */
export const GAZE = onFront(CABIN, 0, 7.6);
/** The point on the nose the mouth and the bumper are drawn about. */
export const NOSE = onFront(HULL, 0, 2.6);

/** Both eyes and their brows. */
export function eyes(look: Look, view: View): PathShape[] {
  const [far, near] = sockets(view);
  const winking = look.near ?? look;
  return far && near
    ? [...eye(far, look), ...eye(near, winking), ...brow(far, look), ...brow(near, winking)]
    : [];
}

// ---------------------------------------------------------------- the mouth

/** A mouth: its middle and half width on the nose, its upper and lower edges across it (-1 to 1), and what is in it. */
interface Mouth {
  u: number;
  y: number;
  w: number;
  top: (t: number) => number;
  low: (t: number) => number;
  /** Slats right across it, a row of teeth along the top, or two rows clenched together. */
  teeth?: 'slats' | 'row' | 'clench';
  tongue?: boolean;
}

const bow = (t: number) => 1 - t * t;
const MOUTHS: Record<string, Mouth> = {
  /** A sure little grin: the shape his grille has when he is parked. */
  smile: {
    u: -0.3,
    y: 3.5,
    w: 2.5,
    top: (t) => -0.5 * bow(t) + 0.14 * t,
    low: (t) => -1.62 * bow(t) ** 0.72 + 0.14 * t,
    teeth: 'slats',
  },
  /** Teeth clenched, corners down. */
  grit: {
    u: -0.3,
    y: 2.75,
    w: 2.45,
    top: (t) => 0.62 * bow(t) ** 0.4 - 0.2 * t * t,
    low: (t) => -0.62 * bow(t) ** 0.4 - 0.2 * t * t,
    teeth: 'clench',
  },
  /** Wide open. */
  shout: {
    u: -0.3,
    y: 3.2,
    w: 2.5,
    top: (t) => 0.82 * bow(t) ** 0.45,
    low: (t) => -1.42 * bow(t) ** 0.55,
    teeth: 'row',
    tongue: true,
  },
  /** A round yelp. */
  yelp: {
    u: -0.1,
    y: 2.9,
    w: 1.25,
    top: (t) => 0.9 * bow(t) ** 0.5,
    low: (t) => -1.0 * bow(t) ** 0.5,
    tongue: true,
  },
  /** A crooked grimace. */
  ouch: {
    u: -0.3,
    y: 2.85,
    w: 2.3,
    top: (t) => (0.6 + 0.2 * Math.sin(5 * t)) * bow(t) ** 0.4,
    low: (t) => (-0.62 + 0.2 * Math.sin(5 * t)) * bow(t) ** 0.4,
    teeth: 'clench',
  },
  /** The big winning grin. */
  grin: {
    u: -0.35,
    y: 3.75,
    w: 2.65,
    top: (t) => -0.3 * bow(t),
    low: (t) => -2.05 * bow(t) ** 0.62,
    teeth: 'row',
    tongue: true,
  },
  /** Shut tight: a pressed line. */
  press: {
    u: -0.35,
    y: 2.85,
    w: 1.9,
    top: (t) => 0.24 * bow(t) ** 0.5 - 0.16 * t * t,
    low: (t) => -0.26 * bow(t) ** 0.5 - 0.16 * t * t,
    teeth: 'slats',
  },
  /** Dazed: hanging open on one side. */
  daze: {
    u: -0.2,
    y: 2.95,
    w: 2.0,
    top: (t) => 0.4 * bow(t) ** 0.5 + 0.22 * t,
    low: (t) => (-0.75 - 0.35 * t) * bow(t) ** 0.5 + 0.22 * t,
    teeth: 'row',
    tongue: true,
  },
};
export const MOUTH_NAMES = Object.keys(MOUTHS);

const nose: Lay = (u, y) => onFront(HULL, -u, y);

export function mouth(kind: string, view: View): PathShape[] {
  const m = MOUTHS[kind]!;
  if (view.yaw < 8) return [];
  const at = (t: number, y: number): Node => [m.u + m.w * t, m.y + y];
  const T = Array.from({ length: 13 }, (_, i) => -1 + i / 6);
  /** The opening between two edges, `g` bigger all round. */
  const between = (
    top: (t: number) => number,
    low: (t: number) => number,
    g = 0,
    from = -1,
    to = 1,
  ): string | null => {
    const ts = T.map((t) => from + ((t + 1) / 2) * (to - from));
    const side = g / m.w;
    const wide = (t: number) => t * (1 + side);
    const p = laid(
      [
        ...ts.map((t, i): Node =>
          i === 0 || i === ts.length - 1
            ? C(at(wide(t), top(t) + g)[0], at(wide(t), top(t) + g)[1])
            : at(wide(t), top(t) + g),
        ),
        ...[...ts]
          .reverse()
          .map((t, i): Node =>
            i === 0 || i === ts.length - 1
              ? C(at(wide(t), low(t) - g)[0], at(wide(t), low(t) - g)[1])
              : at(wide(t), low(t) - g),
          ),
      ],
      nose,
      view,
      true,
      1,
    );
    return p && curve(p);
  };
  const part = (d: string | null, color: PathShape['fill']): PathShape[] =>
    d && color ? [fill(d, color)] : [];
  const { top, low } = m;
  const gap = (t: number) => top(t) - low(t);
  const out = [
    ...part(between(top, low, 0.4), 'line'),
    ...part(between(top, low, 0.2), 'chrome'),
    ...part(
      between(
        (t) => top(t) + 0.2,
        (t) => Math.max(top(t) - 0.02, low(t)),
        0,
      ),
      'chromeHi',
    ),
    ...part(between(top, low, 0.02), 'mouthLine'),
    ...part(
      between(
        (t) => top(t) - 0.06,
        (t) => low(t) + 0.06,
        0,
        -0.97,
        0.97,
      ),
      'mouth',
    ),
  ];
  if (m.tongue)
    out.push(
      ...part(
        between(
          (t) => low(t) + Math.min(gap(t) * 0.5, 0.2 + 0.62 * bow((t - 0.1) / 0.75)),
          (t) => low(t) + 0.06,
          0,
          -0.62,
          0.76,
        ),
        'tongue',
      ),
      ...part(
        between(
          (t) => low(t) + Math.min(gap(t) * 0.44, 0.1 + 0.5 * bow((t - 0.05) / 0.5)),
          (t) => low(t) + Math.min(gap(t) * 0.3, 0.3 * bow((t - 0.05) / 0.5)),
          0,
          -0.36,
          0.4,
        ),
        'tongueHi',
      ),
    );
  const tooth = (from: number, to: number, hi: (t: number) => number, lo: (t: number) => number) => {
    const ts = [from, (from + to) / 2, to];
    const p = laid(
      [
        ...ts.map((t) => C(...(at(t, hi(t)) as Pt))),
        ...[...ts].reverse().map((t) => C(...(at(t, lo(t)) as Pt))),
      ],
      nose,
      view,
      true,
      1,
    );
    return p ? curve(p) : '';
  };
  const row = (
    count: number,
    hi: (t: number) => number,
    lo: (t: number) => number,
    air = 0.022,
    edge = 0.94,
  ) => {
    const step = (2 * edge) / count;
    return Array.from({ length: count }, (_, i) =>
      tooth(-edge + i * step + air, -edge + (i + 1) * step - air, hi, lo),
    ).join('');
  };
  if (m.teeth === 'slats') {
    out.push(
      fill(
        row(
          7,
          (t) => top(t) - 0.1,
          (t) => low(t) + 0.12,
          0.035,
        ),
        'tooth',
      ),
    );
    out.push(
      fill(
        row(
          7,
          (t) => low(t) + gap(t) * 0.36,
          (t) => low(t) + 0.12,
          0.035,
        ),
        'toothLo',
      ),
    );
  }
  if (m.teeth === 'row') {
    const bite = (t: number) => top(t) - Math.min(0.62, gap(t) * 0.42);
    out.push(
      fill(
        row(7, (t) => top(t) - 0.07, bite),
        'tooth',
      ),
      fill(
        row(7, (t) => bite(t) + 0.16, bite),
        'toothLo',
      ),
    );
  }
  if (m.teeth === 'clench') {
    const mid = (t: number) => (top(t) + low(t)) / 2;
    out.push(
      fill(
        row(
          7,
          (t) => top(t) - 0.08,
          (t) => mid(t) + 0.035,
        ) +
          row(
            7,
            (t) => mid(t) - 0.035,
            (t) => low(t) + 0.08,
          ),
        'tooth',
      ),
      fill(
        row(
          7,
          (t) => low(t) + gap(t) * 0.24,
          (t) => low(t) + 0.08,
        ),
        'toothLo',
      ),
    );
  }
  return out;
}
