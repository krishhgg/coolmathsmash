import type { PathShape } from '../../../render/rig/types';
import { arc, blob, fill, flat, oval, pen, within, type Pt } from './ink';

/**
 * The brothers' eyes. Each kid has his own size and color, and the lids and brows do the acting. Every eye is drawn the
 * same way: a white in the shade of the hat or hair, an iris lit from below, a pupil and two highlights, then the lids
 * and the lash line.
 */

export interface Eye {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Which side of this eye the nose is on. */
  nose: 1 | -1;
}

/** A lid's edge: its height at the nose end and at the outer end (-1 the top of the eye, 1 the bottom), and its bow. */
export type Lid = readonly [nose: number, outer: number, bow?: number];

export interface Look {
  /** Where he looks, in parts of the eye's radius. */
  look?: Pt;
  /** The iris' size against the eye, and the pupil's against the iris. */
  iris?: number;
  pupil?: number;
  upper?: Lid;
  lower?: Lid;
  /** The palette key the iris colors start with. */
  color: string;
  /** The skin over the eye. */
  lid?: string;
  weight?: number;
  shine?: number;
}

const onRim = ({ x, y, rx, ry }: Eye, v: number, side: number, by: number): Pt => {
  const t = Math.max(-0.995, Math.min(0.995, v));
  return [x + side * (rx + by) * Math.sqrt(1 - t * t), y + (ry + by) * t];
};

/** The lid's edge from the eye's left corner to its right one. */
function edge(eye: Eye, [nose, outer, bow = 0]: Lid, by: number): Pt[] {
  const [l, r] = eye.nose === 1 ? [outer, nose] : [nose, outer];
  const [a, b] = [onRim(eye, l, -1, by), onRim(eye, r, 1, by)];
  return Array.from({ length: 7 }, (_, i): Pt => {
    const t = i / 6;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + bow * eye.ry * 4 * t * (1 - t)];
  });
}

const angle = (v: number, side: 1 | -1) => {
  const a = (Math.asin(Math.max(-0.995, Math.min(0.995, v))) * 180) / Math.PI;
  return side === 1 ? a : 180 - a;
};

export function eyeball(eye: Eye, o: Look): PathShape[] {
  const { x, y, rx, ry } = eye;
  const {
    look = [0.12, 0.02],
    iris = 0.66,
    pupil = 0.56,
    color,
    lid = 'skinLo',
    weight = 0.3,
    shine = 1,
  } = o;
  const [ix, iy] = [x + look[0] * rx, y + look[1] * ry];
  const [irx, iry] = [Math.max(rx, ry * 0.72) * iris, ry * iris];
  const clip = (d: string) => within(d, x, y, rx, ry);
  const out: PathShape[] = [
    fill(oval(x, y, rx + 0.11, ry + 0.11), 'line'),
    fill(oval(x, y, rx, ry), 'eye'),
    fill(clip(oval(x, y - ry * 0.78, rx * 1.1, ry * 0.62)), 'eyeLo'),
    fill(clip(oval(ix, iy, irx, iry)), `${color}Lo`),
    fill(clip(oval(ix + irx * 0.04, iy + iry * 0.2, irx * 0.78, iry * 0.74)), color),
    fill(clip(oval(ix + irx * 0.06, iy + iry * 0.52, irx * 0.52, iry * 0.36)), `${color}Hi`),
    fill(clip(oval(ix, iy, irx * pupil, iry * pupil * 1.05)), 'pupil'),
    fill(oval(ix - irx * 0.36, iy - iry * 0.42, rx * 0.25 * shine, ry * 0.23 * shine, -25), 'white'),
    fill(oval(ix + irx * 0.4, iy + iry * 0.42, rx * 0.12 * shine, ry * 0.11 * shine), 'white'),
  ];
  const sides = (l: Lid): [number, number] => (eye.nose === 1 ? [l[1], l[0]] : [l[0], l[1]]);
  if (o.lower) {
    const line = edge(eye, o.lower, 0.13);
    const [l, r] = sides(o.lower);
    out.push(
      fill(flat([...line, ...arc(x, y, rx + 0.15, ry + 0.15, angle(r, 1), angle(l, -1), 10)]), 'skin'),
    );
    out.push(pen(edge(eye, o.lower, 0.2), weight * 0.55, 'line', [0.35, 0.35]));
  }
  const top: Lid = o.upper ?? [-0.86, -0.86, -0.2];
  const [l, r] = sides(top);
  if (o.upper) {
    const line = edge(eye, top, 0.13);
    out.push(
      fill(flat([...line, ...arc(x, y, rx + 0.16, ry + 0.16, angle(r, 1), angle(l, -1) - 360, 12)]), lid),
    );
  }
  out.push(pen(edge(eye, top, 0.12), weight, 'line', [0.3, 0.3]));
  return out;
}

/** An eye shut in a curve: `up` for a laugh (an arch), down for a blink or sleep. */
export const shut = ({ x, y, rx, ry }: Eye, up: boolean, weight = 0.34): PathShape[] => [
  pen(
    up
      ? arc(x, y + ry * 0.35, rx * 1.12, ry * 0.8, 180, 360, 8)
      : arc(x, y - ry * 0.12, rx * 1.1, ry * 0.5, 180, 0, 8),
    weight,
    'line',
    [0.35, 0.35],
  ),
];

/** Screwed shut: two strokes meeting in a point beside the nose. */
export const wince = ({ x, y, rx, ry, nose }: Eye, weight = 0.36): PathShape[] => {
  const tip: Pt = [x + nose * rx * 0.75, y + 0.04];
  return [
    pen([[x - nose * rx * 0.9, y - ry * 0.62], [x, y - ry * 0.26], tip], weight, 'line', [0.25, 0.8]),
    pen([[x - nose * rx * 0.9, y + ry * 0.6], [x, y + ry * 0.3], tip], weight, 'line', [0.25, 0.8]),
  ];
};

/** A spinning-head eye: a spiral on a dull white. */
export function spiral({ x, y, rx, ry }: Eye): PathShape[] {
  const turns = Array.from({ length: 19 }, (_, i): Pt => {
    const a = i * 0.62;
    const k = 0.06 + (i / 18) * 0.7;
    return [x + rx * k * Math.cos(a), y + ry * k * Math.sin(a)];
  });
  return [
    fill(oval(x, y, rx + 0.15, ry + 0.15), 'line'),
    fill(oval(x, y, rx, ry), 'eye'),
    fill(within(oval(x, y - ry * 0.7, rx * 1.1, ry * 0.6), x, y, rx, ry), 'eyeLo'),
    ...turns
      .slice(1)
      .map((p, i) =>
        pen([turns[i]!, [(turns[i]![0] + p[0]) / 2, (turns[i]![1] + p[1]) / 2], p], 0.15, 'line', [1, 1]),
      ),
  ];
}

/** A brow: `nose` and `outer` are its ends' heights, `bow` how far its middle arches up. */
export function brow(
  eye: Eye,
  y: number,
  nose: number,
  outer: number,
  bow: number,
  weight: number,
  color: string,
) {
  const [l, r] = eye.nose === 1 ? [outer, nose] : [nose, outer];
  const w = eye.rx * 1.08;
  return pen(
    [
      [eye.x - w, y + l],
      [eye.x - w * 0.35, y + l * 0.65 + r * 0.35 - bow],
      [eye.x + w * 0.35, y + l * 0.35 + r * 0.65 - bow],
      [eye.x + w, y + r],
    ],
    weight,
    color,
    [0.55, 0.55],
  );
}

/** An open mouth: lip line, dark inside, teeth along the top if `teeth`, and a tongue. */
export function mouth(
  shape: readonly Pt[],
  o: {
    teeth?: readonly Pt[];
    gap?: readonly [number, number, number, number];
    tongue?: readonly [number, number, number, number];
    line?: number;
  } = {},
): PathShape[] {
  const cx = shape.reduce((a, p) => a + p[0], 0) / shape.length;
  const cy = shape.reduce((a, p) => a + p[1], 0) / shape.length;
  const by = o.line ?? 0.16;
  const grown = shape.map(([x, y]): Pt => {
    const len = Math.hypot(x - cx, y - cy) || 1;
    return [x + ((x - cx) / len) * by, y + ((y - cy) / len) * by];
  });
  return [
    fill(blob(grown), 'line'),
    fill(blob(shape), 'mouth'),
    ...(o.tongue
      ? [
          fill(oval(...o.tongue), 'tongue'),
          fill(
            oval(o.tongue[0] - 0.08, o.tongue[1] - o.tongue[3] * 0.4, o.tongue[2] * 0.5, o.tongue[3] * 0.3),
            'tongueHi',
          ),
        ]
      : []),
    ...(o.teeth ? [fill(blob(o.teeth), 'teeth')] : []),
    ...(o.gap
      ? [
          fill(
            flat([
              [o.gap[0], o.gap[1]],
              [o.gap[0] + o.gap[2], o.gap[1]],
              [o.gap[0] + o.gap[2] * 0.85, o.gap[1] + o.gap[3]],
              [o.gap[0] + o.gap[2] * 0.15, o.gap[1] + o.gap[3]],
            ]),
            'mouth',
          ),
        ]
      : []),
  ];
}
