import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { fill, tint } from './body';
import { blob, brush, grown, height, shard, spanPath, spanPoints, type Pt, type Span } from './draw';

/**
 * The Evil Box costume's own parts: chipped stone instead of rubber, and a jack-o'-lantern grin that never leaves his
 * face. With the box from body.ts they cover the ball's seam, window highlight and mouth (`costumeSwaps` in index.ts).
 */

const crack = (points: readonly Pt[], w = 0.26): PathShape => fill(brush(points, w, 0.12, 0.7), 'groove');
const pit = (points: readonly Pt[]): PathShape[] => [
  fill(blob(points.map(([x, y]) => [x + 0.1, y + 0.12] as Pt)), tint('bodyHi', 0.55)),
  fill(blob(points), 'groove'),
];

/** Cracks and pits in the stone, which turn with him as he rolls. */
export const evilMarks: PathShape[] = [
  crack([
    [-4.3, -1.6],
    [-3.7, -0.9],
    [-3.9, -0.2],
    [-3.3, 0.5],
  ]),
  crack(
    [
      [-3.75, -0.55],
      [-3.2, -0.75],
      [-2.9, -0.4],
    ],
    0.18,
  ),
  crack([
    [1.2, -4.45],
    [1.0, -3.8],
    [1.5, -3.4],
    [1.35, -2.9],
  ]),
  crack([
    [-2.4, 4.4],
    [-2.0, 4.0],
    [-2.3, 3.5],
  ]),
  ...pit([
    [-3.6, 2.2],
    [-3.1, 1.9],
    [-2.8, 2.3],
    [-3.2, 2.75],
  ]),
  ...pit([
    [3.3, -3.7],
    [3.8, -3.9],
    [4.0, -3.4],
    [3.5, -3.2],
  ]),
  ...pit([
    [-1.2, -4.0],
    [-0.8, -4.2],
    [-0.5, -3.9],
    [-0.9, -3.7],
  ]),
];

/** A hard sheen along the box's lit top and side edges, in place of the window in the rubber. */
export const evilShine: PathShape[] = [
  fill(
    brush(
      [
        [-4.25, 0.6],
        [-4.3, -2.2],
        [-3.75, -3.75],
        [-2.2, -4.3],
        [0.6, -4.25],
      ],
      0.42,
      0.6,
      0.6,
    ),
    tint('shine', 0.6),
  ),
  fill(
    brush(
      [
        [-3.55, -2.3],
        [-3.3, -3.05],
        [-2.6, -3.45],
      ],
      0.34,
      0.4,
      0.4,
    ),
    tint('shine', 0.85),
  ),
];

/**
 * The grin: a torn slot glowing from inside, with jagged teeth top and bottom. Just deep enough to cover every mouth the
 * ball makes, because clips still swap those in under it, and no deeper, or it would leave the box when his face tips.
 */
const TOP = height([
  [-3.4, 1.35],
  [-1.6, 1.6],
  [0.6, 1.56],
  [2.6, 1.12],
  [4.3, 0.3],
]);
const BOTTOM = height([
  [-3.4, 1.5],
  [-2.4, 3.05],
  [-0.5, 3.98],
  [1.4, 4.16],
  [3.4, 3.24],
  [4.3, 0.5],
]);
const SLOT: Span = { x0: -3.4, x1: 4.3, top: TOP, bot: BOTTOM };
/** One tooth from x0 to x1, hanging from the top edge or standing on the bottom one, `long` tall. */
function fang(x0: number, x1: number, long: number, up = false): string {
  const edge = up ? BOTTOM : TOP;
  const tip = (x0 + x1) / 2 + 0.1;
  const y = edge(tip) + (up ? -long : long);
  const past = up ? 0.3 : -0.3;
  return shard(
    [
      [x0, edge(x0) + past],
      [x0 + (tip - x0) * 0.62, y + (edge(x0) - y) * 0.42],
      [tip, y],
    ],
    [
      [x1 - (x1 - tip) * 0.62, y + (edge(x1) - y) * 0.42],
      [x1, edge(x1) + past],
    ],
    [[x0, edge(x0) + past]],
  );
}
export const evilGrin: PathShape[] = [
  fill(blob(grown(spanPoints(SLOT, 13), 0.47)), tint('smearHi', 0.28)),
  fill(blob(grown(spanPoints(SLOT, 13), 0.34)), 'line'),
  fill(spanPath(SLOT, 13), {
    type: 'linear',
    x0: 0,
    y0: 1,
    x1: 0,
    y1: 4.4,
    stops: [
      { offset: 0, color: 'mouthIn' },
      { offset: 1, color: 'smear' },
    ],
  }),
  ...[
    fang(-2.7, -1.5, 1.2),
    fang(-1.35, 0.05, 1.5),
    fang(0.2, 1.6, 1.6),
    fang(1.75, 2.95, 1.45),
    fang(3.05, 3.85, 1.0),
    fang(-2.1, -1.0, 0.85, true),
    fang(-0.6, 0.6, 1.0, true),
    fang(0.95, 2.05, 1.0, true),
    fang(2.25, 3.2, 0.9, true),
  ].map((d) => fill(d, 'teeth')),
  // The slot's edge again, over the roots of the teeth.
  fill(
    brush(
      Array.from({ length: 9 }, (_, i): Pt => {
        const x = -3.5 + (i / 8) * 7.9;
        return [x, TOP(x) - 0.14];
      }),
      0.36,
      0.1,
      0.1,
    ),
    'line',
  ),
  fill(
    brush(
      Array.from({ length: 11 }, (_, i): Pt => {
        const x = -3.45 + (i / 10) * 7.8;
        return [x, BOTTOM(x) + 0.14];
      }),
      0.36,
      0.1,
      0.1,
    ),
    'line',
  ),
];

export const evilParts: Record<string, ArtSymbol> = { evilMarks, evilShine, evilGrin };
