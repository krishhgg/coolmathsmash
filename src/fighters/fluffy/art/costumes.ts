import type { LinearGradient, PathShape } from '../../../render/rig/types';
import { ellipse, fill, pt, poly, rad, spline, stroke, type Pt } from './draw';
import { candy } from './effects';
import { tapered } from './face';

/** What each costume wears, on the ball's own bone: his middle is the origin and the top of his head is y -4.4. */

const INK = 0.5;
const shade = (hi: string, base: string, lo: string, a: Pt, b: Pt): LinearGradient => ({
  type: 'linear',
  x0: a[0],
  y0: a[1],
  x1: b[0],
  y1: b[1],
  stops: [
    { offset: 0, color: hi },
    { offset: 0.42, color: base },
    { offset: 1, color: lo },
  ],
});

/** A fat roll of white wool: bumps round a path, shaded underneath. */
function wool(centres: [number, number, number][]): PathShape[] {
  const all = centres.map(([x, y, r]) => ellipse(x, y, r, r)).join('');
  return [
    stroke(all, 'line', INK),
    fill(all, 'trimLo'),
    ...centres.map(([x, y, r]) => fill(ellipse(x - r * 0.16, y - r * 0.2, r * 0.82, r * 0.78), 'trim')),
  ];
}

const santaCrown = `M${pt([-3.7, -3.5])}C${pt([-3.9, -5.4])} ${pt([-2.6, -7.4])} ${pt([-0.6, -7.5])}C${pt([-0.1, -7.5])} ${pt([0.35, -7.3])} ${pt([0.6, -6.9])}C${pt([1.3, -6.1])} ${pt([1.25, -5.3])} ${pt([1.0, -4.2])}Z`;

const brim: Pt[] = [
  [-5.3, -3.05],
  [-3.9, -4.0],
  [-1.4, -4.55],
  [1.1, -4.75],
  [2.9, -4.75],
  [2.2, -3.95],
  [0.2, -3.2],
  [-2.2, -2.7],
  [-4.3, -2.55],
];
const cone = `M${pt([-3.75, -3.5])}C${pt([-2.9, -4.9])} ${pt([-1.9, -5.9])} ${pt([-1.05, -7.05])}C${pt([-0.5, -7.35])} ${pt([0.15, -7.3])} ${pt([0.65, -6.95])}C${pt([0.55, -6.1])} ${pt([0.65, -5.2])} ${pt([1.15, -4.55])}C${pt([-0.2, -3.5])} ${pt([-2.2, -3.1])} ${pt([-3.75, -3.5])}Z`;
const band = `M${pt([-3.72, -3.55])}C${pt([-3.45, -4.0])} ${pt([-3.1, -4.5])} ${pt([-2.72, -4.95])}C${pt([-1.6, -4.65])} ${pt([-0.4, -4.85])} ${pt([0.72, -5.4])}C${pt([0.8, -5.1])} ${pt([0.95, -4.8])} ${pt([1.12, -4.56])}C${pt([-0.2, -3.5])} ${pt([-2.2, -3.1])} ${pt([-3.72, -3.55])}Z`;

/** A leaf with a midrib, from the origin to `tip`. */
function leaf(tip: Pt, fat: number): PathShape[] {
  const l = Math.hypot(tip[0], tip[1]);
  const [ux, uy] = [tip[0] / l, tip[1] / l];
  const p = (u: number, v: number): Pt => [ux * u * l - uy * v, uy * u * l + ux * v];
  const d = `M${pt(p(-0.05, 0))}C${pt(p(0.15, -fat))} ${pt(p(0.65, -fat * 1.1))} ${pt(tip)}C${pt(p(0.75, fat * 0.9))} ${pt(p(0.25, fat))} ${pt(p(-0.05, 0))}Z`;
  const lit = `M${pt(p(0.08, -0.1))}C${pt(p(0.25, -fat * 0.78))} ${pt(p(0.62, -fat * 0.85))} ${pt(p(0.92, -0.03))}Z`;
  return [
    stroke(d, 'line', 0.55),
    fill(d, 'leaf'),
    fill(lit, 'leafHi'),
    fill(tapered(p(0.05, 0), p(0.5, -0.05), p(0.92, 0), 0.2, 0.3), 'leafLo'),
  ];
}

const small = (shapes: PathShape[], [x, y]: Pt, s: number): PathShape[] => {
  const move = (d: string) =>
    d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u: string, v: string) =>
      pt([Number(u) * s + x, Number(v) * s + y]),
    );
  return shapes.map((h) => ({
    ...h,
    d: move(h.d),
    ...(typeof h.fill === 'object' &&
      h.fill.type === 'linear' && {
        fill: {
          ...h.fill,
          x0: h.fill.x0 * s + x,
          y0: h.fill.y0 * s + y,
          x1: h.fill.x1 * s + x,
          y1: h.fill.y1 * s + y,
        },
      }),
  }));
};

export const costumes: Record<string, PathShape[]> = {
  /** Christmas: a felt cap folded over at the top, on a roll of wool. Its end hangs from a bone of its own. */
  santaHat: [
    stroke(santaCrown, 'line', INK),
    fill(santaCrown, shade('hatHi', 'hat', 'hatLo', [-3.2, -7], [0.9, -4.2])),
    fill(
      tapered([-1.5, -6.9], [-0.9, -5.9], [-1.1, -4.6], 0.5, 0.1) +
        tapered([-0.1, -6.8], [0.4, -5.9], [0.1, -4.9], 0.42, 0.1),
      'hatLo',
    ),
    ...wool([
      [-3.75, -3.15, 0.85],
      [-2.55, -3.6, 0.92],
      [-1.25, -3.92, 0.95],
      [0.1, -4.12, 0.92],
      [1.25, -4.2, 0.78],
    ]),
  ],
  /** The cap's soft end and its bobble, hanging from the fold. */
  santaTip: (() => {
    const d = `M${pt([-0.75, -0.55])}C${pt([0.4, -0.95])} ${pt([1.7, -0.35])} ${pt([2.35, 1.2])}L${pt([1.3, 1.55])}C${pt([0.9, 0.85])} ${pt([0.2, 0.6])} ${pt([-0.75, 0.75])}Z`;
    return [
      stroke(d, 'line', INK),
      fill(d, shade('hatHi', 'hat', 'hatLo', [0, -0.8], [1.2, 1.5])),
      ...wool([[1.95, 2.05, 0.95]]),
    ];
  })(),
  /** Halloween: a crooked witch's hat with a buckled band. */
  witchHat: [
    stroke(spline(brim), 'line', INK),
    fill(spline(brim), shade('hatHi', 'hat', 'hatLo', [-3, -5], [0, -2.4])),
    stroke(cone, 'line', 0.4),
    fill(cone, shade('hatHi', 'hat', 'hatLo', [-3.4, -6], [0.6, -4])),
    fill(band, shade('bandHi', 'band', 'bandLo', [-3.2, -4.6], [0.7, -3.6])),
    fill(tapered([-2.74, -4.95], [-1.1, -4.6], [0.74, -5.42], 0.2, 0.7), 'line'),
    fill(
      poly([
        [-1.95, -4.82],
        [-0.55, -4.95],
        [-0.42, -3.62],
        [-1.85, -3.4],
      ]),
      'line',
    ),
    fill(
      poly([
        [-1.75, -4.62],
        [-0.73, -4.72],
        [-0.62, -3.78],
        [-1.66, -3.6],
      ]),
      'brass',
    ),
    fill(
      poly([
        [-1.42, -4.34],
        [-1.0, -4.38],
        [-0.94, -4.0],
        [-1.36, -3.93],
      ]),
      'line',
    ),
    fill(
      poly([
        [-1.75, -4.62],
        [-0.73, -4.72],
        [-0.76, -4.56],
        [-1.62, -4.47],
      ]),
      'brassHi',
    ),
  ],
  /** The hat's bent point, on a bone of its own. */
  witchTip: (() => {
    const d = `M${pt([-0.95, 0.35])}C${pt([-0.75, -0.5])} ${pt([-0.45, -1.1])} ${pt([0.35, -1.45])}C${pt([1.0, -1.7])} ${pt([1.75, -1.6])} ${pt([2.35, -1.15])}C${pt([1.5, -0.95])} ${pt([0.95, -0.5])} ${pt([0.75, 0.4])}C${pt([0.2, 0.6])} ${pt([-0.5, 0.55])} ${pt([-0.95, 0.35])}Z`;
    return [stroke(d, 'line', INK), fill(d, shade('hatHi', 'hat', 'hatLo', [-0.6, -0.9], [1.2, 0.2]))];
  })(),
  /** Catch the Candy: a peppermint pinned over his ear, its wrapper twisted into a bow. */
  candyPin: (() => {
    const at: Pt = [-3.35, -3.15];
    const wing = (deg: number) => {
      const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
      const p = (u: number, v: number): Pt => [at[0] + c * u - s * v, at[1] + s * u + c * v];
      return `M${pt(p(0.6, -0.2))}L${pt(p(2.15, -0.95))}Q${pt(p(1.9, -0.35))} ${pt(p(2.3, 0))}Q${pt(p(1.9, 0.35))} ${pt(p(2.15, 0.95))}L${pt(p(0.6, 0.2))}Z`;
    };
    const wings = wing(-38) + wing(142);
    return [
      stroke(wings, 'line', 0.46),
      fill(wings, 'candyHi'),
      fill(tapered([at[0] - 1.6, at[1] + 1.25], at, [at[0] + 1.6, at[1] - 1.25], 0.5, 0.5), 'candy'),
      ...small(candy(20), at, 0.56),
    ];
  })(),
  /** Lime: two leaves on a stalk where his locks were. */
  leafBig: leaf([-1.3, -3.0], 1.15),
  leafSmall: leaf([-2.6, -1.3], 0.95),
};
