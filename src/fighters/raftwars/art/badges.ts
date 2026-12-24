import type { PathShape } from '../../../render/rig/types';
import { hat } from './big';
import { FINE, blob, fill, flat, mat, oval, pen, shaded, type Pt } from './ink';

/**
 * What each costume wears on the front of the hat, in head space: a hibiscus at sunset, a scallop shell for the lagoon,
 * a head torch at night and a pair of cherries.
 */

const BADGE = mat('badge');
const LEAF = mat('leaf');
const RAD = Math.PI / 180;

/** A pointed leaf from (x, y), `len` long towards `deg`. */
function leaf(x: number, y: number, len: number, deg: number): PathShape[] {
  const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  const to = (u: number, v: number): Pt => [x + (u * c - v * s) * len, y + (u * s + v * c) * len];
  return [
    ...shaded(blob([to(0, 0), to(0.4, -0.27), to(1, 0), to(0.4, 0.27)]), LEAF, {
      ink: FINE,
      shade: 0.14,
      light: 0,
    }),
    pen([to(0.12, 0), to(0.45, 0.02), to(0.8, 0)], 0.09, 'leafInk'),
  ];
}

function hibiscus(): PathShape[] {
  const [x, y] = [1.3, -4.62];
  const petal = (deg: number): string => {
    const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
    const to = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
    return blob([to(0.05, 0), to(0.5, -0.42), to(0.98, -0.34), to(0.9, 0), to(0.98, 0.34), to(0.5, 0.42)]);
  };
  const turns = [-90, -18, 54, 126, 198];
  return [
    ...leaf(x + 0.3, y + 0.3, 1.35, 28),
    ...leaf(x - 0.3, y + 0.2, 1.3, 160),
    ...turns.flatMap((deg) => shaded(petal(deg), BADGE, { ink: FINE, shade: 0.24, light: 0.1 })),
    ...turns.map((deg) => {
      const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
      return pen(
        [
          [x + c * 0.12, y + s * 0.12],
          [x + c * 0.36, y + s * 0.36],
          [x + c * 0.62, y + s * 0.62],
        ],
        0.16,
        'badgeLo',
        [1, 0],
      );
    }),
    // The stamen, dusted with pollen.
    pen(
      [
        [x, y],
        [x + 0.28, y - 0.2],
        [x + 0.62, y - 0.5],
      ],
      0.2,
      'badgeInk',
      [0.8, 0.8],
    ),
    fill(oval(x + 0.62, y - 0.5, 0.17), 'badgeInk'),
    fill(oval(x + 0.6, y - 0.52, 0.11), 'buckle'),
    fill(oval(x + 0.02, y, 0.15), 'buckle'),
  ];
}

function scallop(): PathShape[] {
  const [x, y] = [1.25, -3.98];
  const rim = [200, 218, 236, 254, 272, 290, 308, 326, 344];
  const fan = blob([
    [x - 0.24, y + 0.06],
    ...rim.map((deg, i): Pt => {
      const r = i % 2 ? 1.2 : 1.08;
      return [x + Math.cos(deg * RAD) * r * 0.98, y + Math.sin(deg * RAD) * r];
    }),
    [x + 0.24, y + 0.06],
  ]);
  const foot = blob([
    [x - 0.5, y + 0.02],
    [x - 0.2, y - 0.16],
    [x + 0.2, y - 0.16],
    [x + 0.5, y + 0.02],
    [x + 0.3, y + 0.22],
    [x - 0.3, y + 0.22],
  ]);
  return [
    ...shaded(fan, BADGE, { ink: [0.15, 0.24], shade: 0.3, light: 0.12 }),
    ...[218, 236, 254, 272, 290, 308, 326].map((deg) =>
      pen(
        [
          [x + Math.cos(deg * RAD) * 0.2, y + Math.sin(deg * RAD) * 0.2],
          [x + Math.cos(deg * RAD) * 0.6, y + Math.sin(deg * RAD) * 0.6],
          [x + Math.cos(deg * RAD) * 0.96, y + Math.sin(deg * RAD) * 0.98],
        ],
        0.13,
        'badgeLo',
        [0.3, 0.8],
      ),
    ),
    ...shaded(foot, BADGE, { ink: FINE, shade: 0.12, light: 0 }),
  ];
}

function torch(): PathShape[] {
  const [x, y] = [1.62, -4.52];
  const glow = (r: number): PathShape => ({
    d: oval(x + 0.18, y, r),
    fill: {
      type: 'radial',
      cx: x + 0.18,
      cy: y,
      r,
      stops: [
        { offset: 0, color: 'badgeHi', alpha: 0.75 },
        { offset: 0.5, color: 'badge', alpha: 0.3 },
        { offset: 1, color: 'badge', alpha: 0 },
      ],
    },
  });
  const ray = (deg: number, r0: number, r1: number) => {
    const at = (r: number, by: number): Pt => [
      x + 0.18 + Math.cos((deg + by) * RAD) * r,
      y + Math.sin((deg + by) * RAD) * r,
    ];
    return fill(flat([at(r0, -9), at(r1, 0), at(r0, 9)]), 'badgeHi');
  };
  return [
    glow(1.75),
    ...shaded(oval(x - 0.12, y, 0.72, 0.8), mat('nozzle'), { ink: [0.16, 0.26], shade: 0.26, light: 0.1 }),
    fill(oval(x + 0.18, y, 0.62, 0.7), 'badgeInk'),
    fill(oval(x + 0.18, y, 0.5, 0.58), 'badge'),
    fill(oval(x + 0.14, y - 0.06, 0.34, 0.4), 'badgeHi'),
    fill(oval(x + 0.1, y - 0.14, 0.16, 0.2), 'white'),
    ...[-62, -20, 24].map((deg) => ray(deg, 0.98, 1.45)),
  ];
}

function cherries(): PathShape[] {
  const [x, y] = [1.45, -5.35];
  const fruit = (cx: number, cy: number): PathShape[] => [
    ...shaded(oval(cx, cy, 0.56, 0.54), BADGE, { ink: [0.15, 0.24], shade: 0.26, light: 0 }),
    fill(oval(cx - 0.2, cy - 0.18, 0.16, 0.11, -30), 'white'),
  ];
  return [
    pen(
      [
        [x, y],
        [x - 0.42, y + 0.36],
        [x - 0.62, y + 0.92],
      ],
      0.17,
      'leafInk',
      [1, 1],
    ),
    pen(
      [
        [x, y],
        [x + 0.36, y + 0.36],
        [x + 0.46, y + 1.0],
      ],
      0.17,
      'leafInk',
      [1, 1],
    ),
    ...leaf(x - 0.05, y, 1.05, -18),
    ...fruit(x - 0.62, y + 1.12),
    ...fruit(x + 0.46, y + 1.28),
  ];
}

export const hats: Record<string, () => PathShape[]> = {
  hatSunset: () => [...hat(), ...hibiscus()],
  hatLagoon: () => [...hat(), ...scallop()],
  hatNight: () => [...hat(), ...torch()],
  hatCherry: () => [...hat(), ...cherries()],
};
