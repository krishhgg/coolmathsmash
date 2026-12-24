import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import {
  C,
  arcPts,
  circle,
  curve,
  ellipse,
  fill,
  glow,
  grad,
  poly,
  rad,
  strip,
  taper,
  type Node,
  type Pt,
} from './draw';
import { GAZE, sockets } from './face';
import { flat } from './model';
import { HEAD, YAW, level } from './views';

/**
 * What the costumes wear, on top of their own colors: a surfboard on the blue car's rack, a bow and lashes for Jolie,
 * and the brass dial of the time machine. The roof pieces are drawn about the middle of the rack.
 */

/** A long board lying along the rack, nose over the bonnet. It narrows as he turns to face the viewer (bake.ts). */
function board(): PathShape[] {
  const outline = (g: number): Node[] => [
    C(-7.4 - g, -1.0),
    [-6.4, -1.75 - g],
    [-3.0, -2.0 - g],
    [1.2, -1.55 - g],
    [4.4, -0.95 - g],
    C(6.6 + g, -0.25),
    [4.6, 0.3 + g],
    [1.2, 0.15 + g],
    [-3.2, -0.35 + g],
    [-6.4, -0.65 + g],
  ];
  const fin: Node[] = [C(-6.3, -1.6), [-6.9, -2.6], C(-7.2, -3.4), [-5.9, -2.8], C(-4.8, -1.85)];
  return [
    fill(curve([C(-6.0, -1.4), [-6.9, -2.5], C(-7.65, -3.9), [-5.8, -3.1], C(-4.3, -1.7)]), 'boardLine'),
    fill(curve(fin), 'boardTrim'),
    fill(curve(outline(0.3)), 'boardLine'),
    fill(curve(outline(0)), 'board'),
    fill(
      curve([
        C(-7.3, -0.95),
        [-3.2, -0.72],
        [1.2, -0.2],
        [4.5, 0.0],
        C(6.5, -0.24),
        [4.6, 0.3],
        [1.2, 0.15],
        [-3.2, -0.35],
        [-6.4, -0.65],
      ]),
      'boardLo',
    ),
    fill(
      curve([C(-7.1, -1.12), [-3.0, -1.3], [1.2, -0.85], C(6.2, -0.35), [1.2, -0.5], [-3.0, -0.92]]),
      'boardTrim',
    ),
    fill(
      taper(
        [
          [-5.6, -1.62],
          [-2.6, -1.78],
          [0.6, -1.45],
        ],
        0.16,
        0.2,
      ),
      'white',
    ),
    ...[-2.9, 1.5].map((x) =>
      fill(
        curve([
          C(x - 0.24, -2.15 + (x + 2.9) * 0.12),
          C(x + 0.24, -2.1 + (x + 2.9) * 0.12),
          C(x + 0.3, 0.55),
          C(x - 0.18, 0.5),
        ]),
        'strap',
      ),
    ),
  ];
}

/** A satin bow at the front of the roof. */
function bow(): PathShape[] {
  const loop = (s: 1 | -1, g: number): Node[] => [
    C(1.4 + s * 0.2, -0.75),
    [1.4 + s * (1.2 + g), -2.0 - g],
    [1.4 + s * (2.5 + g), -2.15 - g],
    [1.4 + s * (2.95 + g), -1.0],
    [1.4 + s * (2.5 + g), 0.1 + g],
    [1.4 + s * (1.1 + g), -0.05 + g],
  ];
  const tail = (s: 1 | -1, g: number): Node[] => [
    C(1.4, -0.6),
    [1.4 + s * (0.9 + g), 0.2 - g],
    C(1.4 + s * (1.9 + g), 0.75 + g),
    C(1.4 + s * 1.2, 0.85 + g),
    C(1.4 + s * (0.75 - g), 1.2 + g),
    [1.4 + s * 0.35, 0.3 + g],
  ];
  const both = (f: (s: 1 | -1) => PathShape[]) => [...f(1), ...f(-1)];
  return [
    ...both((s) => [fill(curve(tail(s, 0.24)), 'bowLine'), fill(curve(loop(s, 0.28)), 'bowLine')]),
    ...both((s) => [
      fill(curve(tail(s, 0)), 'bowLo'),
      fill(curve(loop(s, 0)), 'bow'),
      fill(
        curve([
          C(1.4 + s * 0.3, -0.6),
          [1.4 + s * 1.4, -0.75],
          [1.4 + s * 2.8, -0.55],
          [1.4 + s * 2.45, 0.08],
          C(1.4 + s * 1.1, -0.08),
        ]),
        'bowLo',
      ),
      fill(
        taper(
          [
            [1.4 + s * 1.2, -1.6],
            [1.4 + s * 2.0, -1.8],
            [1.4 + s * 2.6, -1.35],
          ],
          0.24,
          0.2,
        ),
        'white',
      ),
      fill(
        taper(
          [
            [1.4 + s * 0.5, -0.8],
            [1.4 + s * 1.2, -1.05],
            [1.4 + s * 1.8, -1.0],
          ],
          0.14,
          0.2,
        ),
        'bowLine',
      ),
    ]),
    fill(ellipse(1.4, -0.75, 0.66, 0.74), 'bowLine'),
    fill(ellipse(1.4, -0.75, 0.42, 0.5), 'bow'),
    fill(ellipse(1.28, -0.95, 0.18, 0.13, -20), 'white'),
  ];
}

/** The time machine's dial: a brass gear with a clock in it, between two glowing tubes. */
function dial(): PathShape[] {
  const [cx, cy] = [-0.4, -1.75];
  const gear = (g: number): string =>
    poly(
      Array.from({ length: 10 }, (_, i) => i).flatMap((i): Pt[] =>
        [-13, -9, 9, 13].map((d, k): Pt => {
          const [a, r] = [rad(i * 36 + d), (k === 1 || k === 2 ? 2.35 : 1.98) + g];
          return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        }),
      ),
    );
  const tube = (x: number): PathShape[] => [
    fill(circle(x, -1.6, 1.7), glow(x, -1.6, 1.7, [0, 'spark', 0.55], [1, 'spark', 0])),
    fill(
      curve([C(x - 0.62, 0.5), [x - 0.66, -2.2], [x, -3.0], [x + 0.66, -2.2], C(x + 0.62, 0.5)]),
      'brassLine',
    ),
    fill(
      curve([C(x - 0.4, 0.2), [x - 0.42, -2.1], [x, -2.72], [x + 0.42, -2.1], C(x + 0.4, 0.2)]),
      grad([0, -2.7], [0, 0.2], [0, 'white'], [0.35, 'spark'], [1, 'sparkLo']),
    ),
    fill(
      poly([
        [x - 0.75, -0.35],
        [x + 0.75, -0.35],
        [x + 0.75, 0.6],
        [x - 0.75, 0.6],
      ]),
      'brassLine',
    ),
    fill(
      poly([
        [x - 0.52, -0.12],
        [x + 0.52, -0.12],
        [x + 0.52, 0.38],
        [x - 0.52, 0.38],
      ]),
      'brass',
    ),
  ];
  const hand = (deg: number, len: number) =>
    fill(
      taper(
        [
          [cx, cy],
          [cx + (len / 2) * Math.cos(rad(deg)), cy + (len / 2) * Math.sin(rad(deg))],
          [cx + len * Math.cos(rad(deg)), cy + len * Math.sin(rad(deg))],
        ],
        0.32,
        0.5,
        0.2,
      ),
      'brassLine',
    );
  return [
    ...tube(-3.6),
    ...tube(2.7),
    fill(gear(0.28), 'brassLine'),
    fill(gear(0), 'brass'),
    fill(
      strip(arcPts(cx, cy, 1.95, 1.95, 100, 185, 12), arcPts(cx, cy, 1.68, 1.68, 100, 185, 12)),
      'brassHi',
    ),
    fill(strip(arcPts(cx, cy, 1.95, 1.95, -85, 10, 12), arcPts(cx, cy, 1.62, 1.62, -85, 10, 12)), 'brassLo'),
    fill(circle(cx, cy, 1.5), 'brassLine'),
    fill(circle(cx, cy, 1.28), 'badge'),
    fill(
      curve([
        C(cx - 1.2, cy + 0.42),
        [cx, cy + 0.72],
        C(cx + 1.2, cy + 0.42),
        [cx + 0.6, cy + 1.13],
        [cx - 0.6, cy + 1.13],
      ]),
      'badgeLo',
    ),
    hand(-90, 0.95),
    hand(-10, 0.7),
    fill(circle(cx, cy, 0.17), 'tail'),
  ];
}

/** Lashes at the outer corner of each eye, for the upper lid `down` (0 open to 1 shut), about the eyes' middle. */
function lashes(down: number): PathShape[] {
  const [far, near] = sockets(level(YAW + HEAD));
  const middle = eyeMiddle();
  return [far!, near!].flatMap((e) => {
    const s = e.near ? -1 : 1;
    const [x, y] = [e.x - middle[0] + s * e.rx * 0.82, e.y - middle[1] - e.ry * (0.62 - 1.05 * down)];
    return [-46, -20, 8].map((deg, i) => {
      const a = rad((s > 0 ? deg : 180 - deg) + (down > 0.6 ? s * 28 : 0));
      const len = 1.15 - 0.14 * i;
      const [bx, by] = [x + s * 0.04 * i, y + i * 0.42];
      const bend = rad((s > 0 ? -1 : 1) * 24);
      return fill(
        taper(
          [
            [bx - 0.12 * Math.cos(a), by - 0.12 * Math.sin(a)],
            [bx + len * 0.55 * Math.cos(a), by + len * 0.55 * Math.sin(a)],
            [bx + len * Math.cos(a + bend), by + len * Math.sin(a + bend)],
          ],
          0.4,
          0.3,
          0.2,
        ),
        'browLine',
      );
    });
  });
}
const eyeMiddle = (): Pt => flat(GAZE, level(YAW + HEAD));

export const WEAR: Record<string, () => PathShape[]> = {
  'wear/board': board,
  'wear/bow': bow,
  'wear/dial': dial,
  'lash/open': () => lashes(0),
  'lash/half': () => lashes(0.35),
  'lash/low': () => lashes(0.72),
  'lash/shut': () => lashes(0.9),
};
/** The lashes on a calm face, blinking in time with the eyes (rig.ts). */
export const lashLoop = (hold: number): ArtSymbol => ({
  loop: [
    ...Array<string>(hold).fill('lash/open'),
    'lash/half',
    'lash/low',
    'lash/shut',
    'lash/shut',
    'lash/low',
    'lash/half',
  ],
  fps: 35,
});

/** What each costume puts in the slots kept for it. */
export const COSTUMES: Record<string, Record<string, string>> = {
  blue: { load: 'wear/board' },
  jolie: { wear: 'wear/bow', lashIdle: 'lash/idle', lashOpen: 'lash/open', lashShut: 'lash/shut' },
  timeTravel: { wear: 'wear/dial' },
};
