import type { ArtSymbol, ColorRef, PathShape } from '../../../render/rig/types';
import { CHIP_FRAMES, DUST_FRAMES } from './timing';
import { DEPTH, HALF_W, area, box, circle, clip, dot, hull, move, poly, smooth, turn, type Pt } from './geom';

/** What the block throws up: dust, chips of rust, rubble, sparks and shock rings, and the level's stone tiles. */

const INNER = 0.24;

type Lobe = [number, number, number];

/**
 * A billow of dust: round lobes that share one outline, each with its shadow low on the right, its lit side and a
 * highlight.
 */
function cloud(lobes: Lobe[], line = 0.3): PathShape[] {
  return [
    ...lobes.map(([x, y, r]) => ({ d: circle(x, y, r + line), fill: 'dustLine' })),
    ...lobes.map(([x, y, r]) => ({ d: circle(x, y, r), fill: 'dustLo' })),
    ...lobes.map(([x, y, r]) => ({ d: circle(x - r * 0.13, y - r * 0.17, r * 0.83), fill: 'dust' })),
    ...lobes
      .filter(([, , r]) => r > 0.75)
      .map(([x, y, r]) => ({ d: circle(x - r * 0.34, y - r * 0.42, r * 0.36), fill: 'dustHi' })),
  ];
}

/** A puff kicked out forward along the floor, from its burst to its last wisps. */
const PUFFS: Lobe[][] = [
  [
    [-0.7, -0.75, 0.95],
    [0.5, -0.8, 1.05],
    [1.8, -0.55, 0.7],
  ],
  [
    [-1.2, -0.95, 1.1],
    [0.1, -1.75, 1.35],
    [1.5, -1.15, 1.25],
    [2.9, -0.65, 0.75],
  ],
  [
    [-1.5, -1.1, 1.05],
    [-0.2, -2.25, 1.35],
    [1.4, -1.7, 1.4],
    [2.8, -0.95, 0.95],
    [0.5, -0.8, 0.9],
  ],
  [
    [-1.6, -1.6, 0.8],
    [-0.2, -2.9, 1.05],
    [1.5, -2.2, 1],
    [2.9, -1.2, 0.65],
  ],
  [
    [-1.5, -2.3, 0.42],
    [0.1, -3.5, 0.62],
    [1.7, -2.7, 0.5],
    [3, -1.6, 0.3],
  ],
];

/** Chips struck off the block: size, throw forward and up (units a frame) and turn, with the color of the break. */
const SHARDS: [number, number, number, number, ColorRef][] = [
  [0.95, 0.62, 1.15, 21, 'skin'],
  [0.7, 1.05, 0.85, -33, 'metal'],
  [0.8, -0.45, 1.3, -17, 'skinHi'],
  [0.55, 0.2, 1.62, 40, 'skinLo'],
  [0.6, -0.9, 0.8, 29, 'metal'],
  [0.45, 1.35, 0.5, -45, 'flake'],
  [0.5, -0.15, 0.95, 35, 'skin'],
];
function shards(age: number): PathShape[] {
  const t = age * 2 + 1.5;
  return SHARDS.flatMap(([size, vx, vy, spin, color], i): PathShape[] => {
    const r = size * (1 - 0.6 * (age / CHIP_FRAMES) ** 2);
    const [x, y] = [vx * t, Math.min(-r, -(vy * t - 0.055 * t * t) - 0.6)];
    const pts = [
      [-1, -0.35],
      [-0.1, -0.95],
      [0.95, -0.3],
      [0.55, 0.75],
      [-0.6, 0.6],
    ].map(([a, b]): Pt => {
      const [u, v] = turn([a! * r, b! * r], i * 50 + spin * t);
      return [x + u, y + v];
    });
    return [
      { d: poly(pts), fill: 'line', stroke: { color: 'line', width: 0.42 } },
      area(pts, color),
      area(
        clip(pts, [-0.6, -0.8], dot([x, y], [-0.6, -0.8]) + r * 0.18),
        color === 'metal' ? 'metalHi' : 'flake',
      ),
    ];
  });
}

/** An uneven star: `radii` in turn round `points` tips, dipping to `inner` between them. */
function star(radii: number[], points: number, inner: number, from = -90): Pt[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : radii[(i / 2) % radii.length]!;
    return turn([r, 0], from + (i * 180) / points);
  });
}

/** The radius of an impact burst's points at full size. */
export const BURST = 6.5;
const burst: PathShape[] = [
  area(star([BURST, 4.6, 5.6, 4.2], 12, 2.9), 'starLo'),
  area(star([5.4, 3.7, 4.6, 3.4], 12, 2.4), 'star'),
  area(star([3.9, 2.7, 3.3, 2.5], 12, 1.7), 'spark'),
];

/** A flat ring that swells towards you: a shock running out over the floor, drawn round and laid down by the clip. */
const ring: PathShape[] = [
  { d: circle(0, -1, 9.4) + circle(0, -1.5, 8.1), fill: 'star' },
  { d: circle(0, -1, 9) + circle(0, -1.25, 8.5), fill: 'spark' },
  { d: circle(0, -1, 6) + circle(0, -1.3, 5.3), fill: 'dustHi' },
];

/** A needle from `a` to `b`, `w` across its thick end near `a`. */
const needle = ([ax, ay]: Pt, [bx, by]: Pt, w: number): Pt[] => {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const [nx, ny] = [((ay - by) / len) * w, ((bx - ax) / len) * w];
  const at = (u: number, s: number): Pt => [ax + (bx - ax) * u + nx * s, ay + (by - ay) * u + ny * s];
  return [at(0, 0), at(0.16, 0.5), at(1, 0), at(0.16, -0.5)];
};

/** Sparks and grit thrown back from an edge grinding along the floor. */
const skid: PathShape[] = [
  ...(
    [
      [158, 6.4, 0.85],
      [172, 7.8, 0.7],
      [140, 4.6, 0.7],
      [118, 3.2, 0.6],
      [28, 3.4, 0.6],
      [52, 2.4, 0.5],
    ] as const
  ).flatMap(([deg, len, w]): PathShape[] => {
    const to = turn([len, 0], -deg);
    return [
      area(needle([0, -0.3], to, w), 'star'),
      area(needle([0, -0.3], [to[0] * 0.7, to[1] * 0.7], w * 0.5), 'spark'),
    ];
  }),
  area(star([1.5, 1], 6, 0.6), 'spark'),
];

/** Wind torn off a block in a hurry. */
const streak: PathShape[] = (
  [
    [-3, 12, 0.7],
    [0.5, 15, 0.95],
    [3.8, 10, 0.6],
    [7, 12.5, 0.75],
  ] as const
).map(([y, len, w]) => area(needle([0, y], [-len, y], w), 'dustHi'));

/** Speed lines under something shot straight up. */
const lines: PathShape[] = (
  [
    [-5, 1, 7],
    [-2.2, 3, 10],
    [0.6, 1.5, 8],
    [3.2, 3.5, 11],
    [5.4, 1, 6.5],
  ] as const
).map(([x, from, len]) => area(needle([x, from], [x, from + len], 0.75), 'spark'));

/** A knocked-back block's wake: broken dashes round it, thinner and cooler than a strike's smear. */
const wake: PathShape[] = [
  [4, 40, 16.4],
  [74, 98, 18],
  [128, 166, 16.6],
  [196, 216, 18.2],
  [246, 286, 16.4],
  [318, 338, 17.8],
].map(([from, to, r]) => {
  const n = 7;
  const at = (i: number, w: number) =>
    turn([r! + w * Math.sin((Math.PI * i) / n), 0], from! + ((to! - from!) * i) / n);
  const side = (w: number) => Array.from({ length: n + 1 }, (_, i) => at(i, w));
  return area([...side(0.32), ...side(-0.32).reverse()], 'trail');
});

/** A slab of floor heaved up by a shock: its lit face, its shaded side and its broken top. */
function slab(x: number, w: number, h: number, lean: number): PathShape[] {
  const top: Pt[] = [
    [x - w / 2 + lean, -h * 0.86],
    [x - w * 0.12 + lean, -h],
    [x + w / 2 + lean, -h * 0.74],
  ];
  const front: Pt[] = [[x - w / 2, 0], ...top, [x + w / 2, 0]];
  const back = move(top, 0.8, -0.7);
  return [
    { d: poly(hull([...front, ...back])), fill: 'tileLine', stroke: { color: 'tileLine', width: 0.6 } },
    area([...top, ...back.reverse()], 'tileTop'),
    area(front, 'tile'),
    area([top[2]!, [x + w / 2, 0], [x + w * 0.18, 0], [x + w * 0.24 + lean, -h * 0.8]], 'tileSide'),
  ];
}
/** A wave of slabs and dust, `w` wide and `h` tall, breaking forward. */
const heave = (cx: number, w: number, h: number, seed: number): PathShape[] => {
  const j = (n: number) => 0.5 + 0.5 * Math.sin(seed * 12.9 + n * 7.3);
  return [
    ...cloud([
      [cx - w * 0.34, -h * 0.3 - 0.3, h * 0.3],
      [cx - w * 0.08, -h * (0.62 + 0.12 * j(1)), h * 0.34],
      [cx + w * 0.24, -h * 0.42, h * 0.32],
    ]),
    ...slab(cx - w * 0.24, w * 0.34, h * (0.5 + 0.2 * j(2)), -0.5),
    ...slab(cx + w * 0.26, w * 0.36, h * (0.46 + 0.2 * j(3)), 0.9),
    ...slab(cx + w * 0.02, w * 0.4, h * (0.74 + 0.16 * j(4)), 0.4),
  ];
};

/** The floor split under a slam, in perspective: a dark break with the block's light still in it. */
const crack: PathShape[] = (() => {
  const pts: Pt[] = star([12.5, 6.5, 9.5, 5, 11, 7], 9, 2.2, -8).map(([x, y]) => [x, y * 0.2]);
  const small = pts.map(([x, y]): Pt => [x * 0.66, y * 0.55]);
  return [
    area(pts, 'tileLine'),
    area(small, 'glow'),
    area(
      small.map(([x, y]): Pt => [x * 0.6, y * 0.6]),
      'ember',
    ),
  ];
})();

const spark: PathShape[] = [
  area(star([2.5, 1.7], 4, 0.55, 0), 'starLo'),
  area(star([1.9, 1.25], 4, 0.45, 0), 'star'),
  area(star([1.25, 0.8], 4, 0.35, 0), 'spark'),
];
const five = star([1.8], 5, 0.86);
const dizzyStar: PathShape[] = [
  { d: smooth(five), fill: 'line', stroke: { color: 'line', width: 0.55 } },
  { d: smooth(five), fill: 'starLo' },
  { d: smooth(five.map(([x, y]): Pt => [x * 0.8 - 0.12, y * 0.8 - 0.14])), fill: 'star' },
  { d: circle(-0.42, -0.5, 0.3), fill: 'spark' },
];

/** A stone tile with its top on y 0: lit top going back along the block's own depth, front and side below it. */
function stoneTile(w: number, thick: number, back: number): PathShape[] {
  const [dx, dy] = [DEPTH[0] * back, DEPTH[1] * back];
  const top: Pt[] = [
    [-w, 0],
    [w, 0],
    [w + dx, dy],
    [-w + dx, dy],
  ];
  const side: Pt[] = [
    [w, 0],
    [w + dx, dy],
    [w + dx, dy + thick],
    [w, thick],
  ];
  const front = box(-w, 0, w, thick);
  const inset = (u: number, v: number): Pt => [-w + 2 * w * u + dx * v, dy * v];
  return [
    {
      d: poly(hull([...top, ...side, ...front])),
      fill: 'tileLine',
      stroke: { color: 'tileLine', width: 0.7 },
    },
    area(top, 'tileTop'),
    area([inset(0.1, 0.18), inset(0.9, 0.18), inset(0.9, 0.82), inset(0.1, 0.82)], 'tile'),
    area([inset(0.13, 0.26), inset(0.9, 0.26), inset(0.9, 0.82), inset(0.13, 0.82)], 'tileTop'),
    area(side, 'tileSide'),
    area(front, 'tile'),
    area(box(-w, thick * 0.62, w, thick), 'tileSide'),
    area(box(-w, 0, w, 0.34), 'dustHi'),
    {
      d: poly(
        [
          [w, 0.1],
          [w, thick - 0.1],
        ],
        false,
      ),
      stroke: { color: 'tileLine', width: INNER },
    },
  ];
}

/** The split switch's sign, Bloxorz's "( )", 9 wide and 7 tall, burning in the block's own light. */
const splitGlyph: PathShape[] = ([1, -1] as const).flatMap((dir): PathShape[] => {
  const side = (grow: number): Pt[] => {
    const arc = (rx: number, ry: number, from: number, to: number) =>
      Array.from({ length: 9 }, (_, i) => {
        const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
        return [dir * (-1.2 - rx * Math.cos(a)), ry * Math.sin(a)] as Pt;
      });
    return [...arc(3.3 + grow, 3.5 + grow, -60, 60), ...arc(2 - grow, 3.2 + grow, 58, -58)];
  };
  return [
    area(side(0.34), 'line'),
    area(side(0), 'glow'),
    area(side(-0.26), 'ember'),
    area(side(-0.46), 'core'),
  ];
});

export function fxSymbols(): Record<string, ArtSymbol> {
  return {
    ...Object.fromEntries(Array.from({ length: DUST_FRAMES }, (_, i) => [`dust${i}`, cloud(PUFFS[i]!)])),
    ...Object.fromEntries(Array.from({ length: CHIP_FRAMES }, (_, i) => [`chips${i}`, shards(i)])),
    slam: cloud(
      [
        [-3, -2, 2],
        [3, -2.2, 2.2],
        [-1.6, -5, 2.4],
        [1.7, -5.4, 2.5],
        [0.2, -8.3, 2.3],
        [0, -2, 2.3],
      ],
      0.36,
    ),
    wave: heave(0, 11, 6.4, 1),
    quake: [6, 13, 20, 27, 34, 41, 47, 53].flatMap((x, i) => [
      ...heave(x, 7.4, 4.6 + (i % 2), i + 2),
      ...heave(-x, 7.4, 4.6 + ((i + 1) % 2), i + 7),
    ]),
    burst,
    ring,
    skid,
    streak,
    lines,
    wake,
    crack,
    spark,
    star: dizzyStar,
    /** Switch Bridge's bridge tile, the icon's slab, flipping up on its hinge. */
    tile: stoneTile(9, 2, 1.5),
    /** A tile of the Final Smash's level: a cube's footprint, with a hair of gap. */
    levelTile: stoneTile(HALF_W - 0.2, 2.2, 1),
    splitGlyph,
  };
}
