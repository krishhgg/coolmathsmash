import type { ColorRef, PathShape } from '../../../render/rig/types';
import { FRONT_H, FRONT_W } from './body';
import { area, box, circle, disc, num, poly, smooth, type Pt } from './geom';

/**
 * What each costume wears on its cubes' fronts, over the shared drawing: light leaking through the fragile tile's
 * cracks, moss on the stone, lines cut into the monolith. Drawn in the head's space and worn by both cubes, the foot
 * half a lap round, so the block looks the same whichever end is up. All of it stays inside the cube's front, because
 * its top edge is the block's bottom edge half a lap later.
 */

/** A crooked line through `pts`, `w` wide at its start and drawn out to a point. */
function split(pts: Pt[], w: number, fill: ColorRef): PathShape {
  const n = pts.length - 1;
  const side = (s: 1 | -1) =>
    pts.map(([x, y], i): Pt => {
      const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(n, i + 1)]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const h = (s * w * (1 - 0.8 * (i / n))) / 2 / len;
      return [x - (b[1] - a[1]) * h, y + (b[0] - a[0]) * h];
    });
  return area([...side(1), ...side(-1).reverse()], fill);
}

/** The cracks run out from the socket's rim to the tile's edges, branching. */
const CRACKS: Pt[][] = [
  [
    [-2.6, -9.3],
    [-3, -10.2],
    [-2.5, -10.9],
    [-3.2, -FRONT_H],
  ],
  [
    [-3, -10.2],
    [-4.2, -9.5],
    [-4.8, -8.4],
    [-FRONT_W, -8.1],
  ],
  [
    [2.65, -4.1],
    [3.2, -3.1],
    [2.8, -2.4],
    [3.3, -1.5],
  ],
  [
    [3.2, -3.1],
    [4.3, -3.9],
    [4.9, -5],
    [FRONT_W, -5.2],
  ],
  [
    [2.7, -8.8],
    [3.5, -9.2],
    [3.3, -10.4],
    [4.1, -FRONT_H],
  ],
];
const cracks: PathShape[] = [
  ...CRACKS.map((c) => split(c, 0.78, 'lip')),
  ...CRACKS.map((c) => split(c, 0.42, 'glow')),
  ...CRACKS.map((c) => split(c.slice(0, 3), 0.2, 'core')),
];

/** Straight along `edge`, then back to its start in round clumps that hang `drop` out from between the `notches`. */
function clumps(edge: Pt[], notches: Pt[], drop: number): string {
  const p = (x: number, y: number) => `${num(x)} ${num(y)}`;
  let d = poly(edge, false);
  [edge.at(-1)!, ...notches].forEach(([x0, y0], i, all) => {
    const next = all[i + 1];
    if (!next) return;
    const [x1, y1] = next;
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    // Out from the edge: to the left of the way back along it.
    const [nx, ny] = [((y0 - y1) / len) * drop, ((x1 - x0) / len) * drop];
    d += `C${p(x0 - nx, y0 - ny)} ${p(x1 - nx, y1 - ny)} ${p(x1, y1)}`;
  });
  return `${d}Z`;
}

/** Moss spilling over the edge at the top left, and a tuft at the right. */
const moss: PathShape[] = (() => {
  const mat = (drop: number) =>
    clumps(
      [
        [-FRONT_W, -FRONT_H],
        [0.8, -FRONT_H],
      ],
      [
        [-0.9, -11.3],
        [-2.3, -11],
        [-3.6, -10.5],
        [-4.6, -9.6],
        [-5.4, -8.6],
        [-FRONT_W, -7.7],
      ],
      drop,
    );
  const tuft = (drop: number) =>
    clumps(
      [
        [3.4, -FRONT_H],
        [FRONT_W, -FRONT_H],
        [FRONT_W, -10.2],
      ],
      [
        [5.2, -10.8],
        [4.4, -11.15],
        [3.4, -FRONT_H],
      ],
      drop,
    );
  const petal = (deg: number): Pt => {
    const r = (deg * Math.PI) / 180;
    return [-4.3 + 0.42 * Math.cos(r), -10.9 + 0.42 * Math.sin(r)];
  };
  return [
    { d: mat(1.5), fill: 'mossLo' },
    { d: tuft(1.3), fill: 'mossLo' },
    { d: mat(0.85), fill: 'moss' },
    { d: tuft(0.65), fill: 'moss' },
    ...(
      [
        [-1.5, -11.25, 0.7],
        [-3, -11.1, 0.55],
        [-5.35, -10.2, 0.4],
        [4.7, -11.1, 0.5],
      ] as const
    ).map(([x, y, r]) => ({
      d: smooth([
        [x - r, y],
        [x, y - r * 0.5],
        [x + r, y],
        [x, y + r * 0.45],
      ]),
      fill: 'mossHi' as const,
    })),
    ...[0, 72, 144, 216, 288].map((a) => ({ d: circle(...petal(a - 90), 0.36), fill: 'petal' as const })),
    { d: circle(-4.3, -10.9, 0.27), fill: 'star' },
  ];
})();

/** Lines cut into the slab and lit from inside: three spheres in line over the socket, and a track down each side. */
const runes: PathShape[] = (() => {
  const track = (s: 1 | -1, w: number, fill: ColorRef): PathShape[] => [
    area(box(s * 4.6 - w, -8.5, s * 4.6 + w, -4.9), fill),
    area(disc(s * 4.6, -8.5, w + 0.28, 8), fill),
    area(disc(s * 4.6, -4.9, w + 0.28, 8), fill),
  ];
  const spheres = [
    [-10.15, 0.42],
    [-10.9, 0.27],
    [-11.4, 0.13],
  ] as const;
  return [
    ...([1, -1] as const).flatMap((s) => track(s, 0.24, 'glowDim')),
    ...([1, -1] as const).flatMap((s) => track(s, 0.09, 'glow')),
    ...spheres.map(([y, r]) => ({ d: circle(0, y, r + 0.17), fill: 'glowDim' as const })),
    ...spheres.map(([y, r]) => ({ d: circle(0, y, r), fill: 'glow' as const })),
  ];
})();

export const wear: Record<string, PathShape[]> = { wearCracks: cracks, wearMoss: moss, wearRunes: runes };

/** The slots a costume's wear goes on, and what each costume puts there. */
export const WEAR_SLOTS = ['wearA', 'wearB'] as const;
export const WEAR_UNDER = ['wearAUnder', 'wearBUnder'] as const;
export const WORN: Record<string, string> = {
  fragile: 'wearCracks',
  stone: 'wearMoss',
  monolith: 'wearRunes',
};
