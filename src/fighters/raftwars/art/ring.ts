import type { PathShape } from '../../../render/rig/types';
import { arc, blob, fill, flat, oval, pen, type Pt } from './ink';

/**
 * The swim ring: a real tube seen a little from above, worked out from its middle circle so stripes, seam and light wrap
 * round it. `back` is the whole ring behind the brothers, `front` its near half drawn over the older one's waist.
 */

/** The tube's middle circle, flattened by the view, and the tube's radius. */
const RX = 3.02;
const RY = 0.86;
const TUBE = 0.74;
/** How far the tube's upright runs up the screen, against how far its width runs down it. */
const LIFT = 0.96;
const SINK = 0.28;

const RAD = Math.PI / 180;
/** The point `v` degrees round the tube (0 outwards, 90 up, 180 inwards) at `u` degrees round the ring (90 is nearest). */
const at = (u: number, v: number, r = TUBE): Pt => {
  const out = Math.cos(v * RAD) * r;
  return [
    (RX + out) * Math.cos(u * RAD),
    (RY + out * SINK) * Math.sin(u * RAD) - Math.sin(v * RAD) * r * LIFT,
  ];
};
/** The tube's edge on screen: its middle circle moved `by` along its own normal. */
const rail = (u: number, by: number): Pt => {
  const [nx, ny] = [Math.cos(u * RAD) / RX, Math.sin(u * RAD) / RY];
  const len = Math.hypot(nx, ny);
  return [RX * Math.cos(u * RAD) + (nx / len) * by, RY * Math.sin(u * RAD) + (ny / len) * by];
};
const run = (a0: number, a1: number, by: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => rail(a0 + ((a1 - a0) * i) / steps, by));

/** The hole's edge: the inner side of the tube, which never crosses the middle however flat the ring lies. */
const HOLE = { rx: RX - TUBE * 0.98, ry: 0.36, y: -0.2 };
const hole = (by = 0) => oval(0, HOLE.y, HOLE.rx - by, Math.max(0.05, HOLE.ry - by));

/** The middle of the tube's visible half at `u`, in degrees round the tube. */
const facing = (u: number) => Math.atan2(SINK, Math.sin(u * RAD) * LIFT) / RAD;
/** A stripe across the tube between ring angles `a` and `b`, from `lo` to `hi` over its visible half (-1 to 1). */
function patch(a: number, b: number, lo = -1, hi = 1): string {
  const side = (u: number) =>
    Array.from({ length: 9 }, (_, i) => at(u, facing(u) + 90 * (lo + ((hi - lo) * i) / 8)));
  return flat([...side(a), ...side(b).reverse()]);
}

export type Pattern = 'stripes' | 'dots' | 'waves' | 'stars' | 'sprinkles';
const STRIPES = [6, 48, 90, 132, 174, 222, 270, 318];
const HALF = 9.5;

function star(x: number, y: number, r: number, turn: number): string {
  return flat(
    Array.from({ length: 10 }, (_, i): Pt => {
      const a = (turn + i * 36 - 90) * RAD;
      const k = i % 2 ? r * 0.45 : r;
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.86];
    }),
  );
}

/** What is printed on the ring between angles `from` and `to`. */
function print(pattern: Pattern, from: number, to: number): PathShape[] {
  const inside = (u: number) => u >= from && u <= to;
  if (pattern === 'stripes')
    return STRIPES.filter(inside).flatMap((u) => [
      fill(patch(u - HALF, u + HALF), 'ringStripe'),
      fill(patch(u - HALF, u + HALF, -1, -0.28), 'ringStripeLo'),
    ]);
  const spots = Array.from({ length: 13 }, (_, i) => 14 + i * 27.5).filter(inside);
  if (pattern === 'dots')
    return spots.map((u, i) => fill(oval(...at(u, i % 2 ? 62 : 18, TUBE * 0.7), 0.27, 0.24), 'ringStripe'));
  if (pattern === 'stars')
    return spots.map((u, i) =>
      fill(star(...at(u, i % 2 ? 66 : 14, TUBE * 0.66), 0.38, i * 25), 'ringStripe'),
    );
  if (pattern === 'sprinkles')
    return Array.from({ length: 26 }, (_, i) => 8 + i * 13.6)
      .filter(inside)
      .map((u, i) => {
        const [x, y] = at(u, [70, 24, 50, 4][i % 4]!, TUBE * 0.74);
        const a = (i * 67) % 180;
        const [dx, dy] = [Math.cos(a * RAD) * 0.17, Math.sin(a * RAD) * 0.17];
        return pen(
          [
            [x - dx, y - dy],
            [x, y],
            [x + dx, y + dy],
          ],
          0.17,
          ['ringStripe', 'hat', 'lens', 'sandal'][i % 4]!,
          [1, 1],
        );
      });
  // Waves: one white crest running round the tube.
  const crest = (v0: number): Pt[] =>
    Array.from({ length: Math.round((to - from) / 9) + 1 }, (_, i) => {
      const u = from + i * 9;
      return at(u, v0 + 17 * Math.sin(u * RAD * 9), TUBE * 0.8);
    });
  return [pen(crest(34), 0.3, 'ringStripe', [1, 1])];
}

const LINE = 0.34;

export function ringSymbols(pattern: Pattern): { back: PathShape[]; front: PathShape[] } {
  const outer = blob(run(0, 345, TUBE, 23));
  const grown = blob(run(0, 345, TUBE + LINE * 0.9, 23));
  const front = [...run(-8, 188, TUBE, 22), ...arc(0, HOLE.y, HOLE.rx, HOLE.ry, 180, 0, 16)];
  return {
    back: [
      fill(grown + hole(0.2), 'ringInk'),
      fill(outer + hole(), 'ring'),
      ...print(pattern, 195, 345),
      // The far wall inside the hole, in shade.
      fill(
        flat([
          ...arc(0, HOLE.y, HOLE.rx + 0.02, HOLE.ry + 0.02, 180, 360, 16),
          ...arc(0, HOLE.y - 0.16, HOLE.rx + 0.1, HOLE.ry + 0.16, 360, 180, 16),
        ]),
        'ringLo',
      ),
      // Light along the far side's top.
      pen(arc(0, HOLE.y - 0.12, HOLE.rx + 0.5, HOLE.ry + 0.42, 205, 300, 10), 0.13, 'ringHi'),
    ],
    front: [
      fill(flat(run(-8, 188, TUBE + LINE * 0.9, 26).concat(run(188, -8, 0, 26))), 'ringInk'),
      fill(blob(front), 'ring'),
      // Shade under the belly of the tube.
      fill(flat([...run(-6, 186, TUBE, 26), ...run(186, -6, TUBE * 0.4, 26)]), 'ringLo'),
      ...print(pattern, -4, 184),
      // The seam, with the shade it pinches.
      pen(run(8, 172, TUBE * 0.3, 18), 0.11, 'ringLo', [0.5, 0.5]),
      // Light along the top: one long streak, a break and a dot, as on wet plastic.
      pen(run(118, 164, -TUBE * 0.42, 10), 0.3, 'white', [0.35, 0.35]),
      pen(run(103, 111, -TUBE * 0.42, 4), 0.24, 'white', [0.8, 0.8]),
      pen(run(20, 60, -TUBE * 0.36, 8), 0.15, 'ringHi', [0.3, 0.3]),
      // The cool light from below right.
      pen(run(14, 58, TUBE * 0.84, 8), 0.12, 'rim', [0.2, 0.2]),
      // The hole's edge against his shirt.
      pen(arc(0, HOLE.y, HOLE.rx - 0.05, HOLE.ry - 0.05, 176, 4, 16), 0.2, 'ringInk', [0.8, 0.8]),
      // The valve.
      ...valve(),
    ],
  };
}

function valve(): PathShape[] {
  const [x, y] = rail(38, TUBE * 0.12);
  return [
    fill(oval(x, y, 0.36, 0.3), 'ringInk'),
    fill(oval(x, y - 0.04, 0.25, 0.2), 'ringLo'),
    fill(oval(x + 0.02, y - 0.2, 0.2, 0.17), 'ringInk'),
    fill(oval(x + 0.02, y - 0.22, 0.12, 0.1), 'white'),
  ];
}
