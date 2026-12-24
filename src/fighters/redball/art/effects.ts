import type { ArtSymbol, Paint, PathShape } from '../../../render/rig/types';
import { R, fade, fill, line, tint } from './body';
import { arcPoints, blob, brush, crescent, ellipse, grown, shard, shifted, star, type Pt } from './draw';

/**
 * Everything Red Ball throws off: smears torn out of his own red with a hot core, shock rings, dust, stars and sweat.
 * The fx and smear bones place them. All of them use palette keys, so a blue ball smears blue.
 */

type Runs = readonly (readonly Pt[])[];
const scale = (runs: Runs, sx: number, sy: number, dx = 0, dy = 0): Pt[][] =>
  runs.map((r) => shifted(r, sx, sy, dx, dy));

/* ---------------------------------------------------------------- smears */

/**
 * The wake he tears behind him in a ram or a launch, streaming to -x from a ball at the origin: a ball wide where it
 * leaves him, ripped into fingers of different lengths. `cut` picks one of its drawings, so it boils while it shows.
 */
function comet(cut: 0 | 1 | 2): PathShape[] {
  const l = [
    [11.4, 15.6, 13.0, 9.6],
    [12.8, 13.6, 14.6, 8.6],
    [10.4, 16.8, 11.6, 10.8],
  ][cut]!;
  const runs: Runs = [
    [
      [1.5, -4.95],
      [-2.4, -4.75],
      [-6.6, -4.35],
      [-l[0]!, -3.75],
    ],
    [
      [-7.9, -2.85],
      [-7.3, -2.2],
      [-9.5, -1.5],
      [-l[1]!, -0.55],
    ],
    [
      [-9.4, 0.2],
      [-7.6, 0.9],
      [-9.4, 1.6],
      [-l[2]!, 2.3],
    ],
    [
      [-8.2, 2.6],
      [-6.6, 3.1],
      [-7.4, 3.6],
      [-l[3]!, 4.15],
    ],
    [
      [-5.4, 4.6],
      [-2.4, 4.8],
      [1.5, 4.95],
      [3.2, 0],
      [1.5, -4.95],
    ],
  ];
  return [
    fill(
      shard(...runs),
      fade(
        'smearLo',
        [-15, 0],
        [-4, 0],
        [
          [0, 0.25],
          [0.5, 0.9],
          [1, 1],
        ],
      ),
    ),
    fill(shard(...scale(runs, 0.86, 0.8, 0.2)), 'smear'),
    fill(shard(...scale(runs, 0.72, 0.56, 0.1)), 'smearHi'),
    fill(shard(...scale(runs, 0.6, 0.3, 0.1)), 'hot'),
  ];
}

/** The air packed up in front of him: a bow of heat round his leading (+x) side. */
const bow: PathShape[] = [
  fill(crescent([0.55, 0, 6.5, 6.1], [-0.35, 0, 6.35, 6.35], -64, 64), 'smear'),
  fill(crescent([0.45, 0, 6.25, 5.7], [-0.05, 0, 6.2, 6.0], -50, 50), 'hot'),
];

/** A blade of red swept round the ball from angle a0 to a1, hot along its inner edge and pointed at its tail. */
function blade(a0: number, a1: number, r = R + 1.0, w = 1.5): PathShape[] {
  const pts = arcPoints(0, 0, r, r, a0, a1, 9);
  const core = arcPoints(0, 0, r - w * 0.2, r - w * 0.2, a0 + (a1 - a0) * 0.34, a1 - (a1 - a0) * 0.03, 8);
  return [
    fill(brush(pts, w, 0.95, 0.06), 'smearLo'),
    fill(
      brush(arcPoints(0, 0, r - w * 0.08, r - w * 0.08, a0 + (a1 - a0) * 0.12, a1, 9), w * 0.66, 0.95, 0.06),
      'smear',
    ),
    fill(brush(core, w * 0.34, 0.95, 0.08), 'hot'),
  ];
}

/** A tapered ribbon streaming back (-x) from `x`, `len` long. */
const ribbon = (x: number, y: number, len: number, w: number, paint: Paint): PathShape =>
  fill(
    brush(
      [
        [x, y],
        [x - len * 0.4, y + 0.06],
        [x - len, y],
      ],
      w,
      0.08,
      0.9,
    ),
    paint,
  );

/** A sheet of rubber and hot air splashed out along the floor to +x, from the edge of a pancaked ball. */
const wave: PathShape[] = (() => {
  const runs: Runs = [
    [
      [-3.4, 0],
      [-1.4, -1.5],
      [1.0, -2.9],
      [3.3, -4.6],
    ],
    [
      [2.7, -3.0],
      [3.3, -2.5],
      [5.0, -2.75],
      [6.6, -3.3],
    ],
    [
      [5.4, -2.1],
      [5.6, -1.5],
      [7.0, -1.3],
      [8.6, -1.35],
    ],
    [
      [7.4, -0.6],
      [6.8, -0.15],
      [6.4, 0],
      [-3.4, 0],
    ],
  ];
  return [
    fill(shard(...runs), 'smearLo'),
    fill(shard(...scale(runs, 0.84, 0.78, 0.1)), 'smear'),
    fill(shard(...scale(runs, 0.68, 0.52, 0.1)), 'smearHi'),
    fill(shard(...scale(runs, 0.54, 0.3, 0)), 'hot'),
  ];
})();

/* ---------------------------------------------------------------- bursts, rings and light */

/**
 * A jagged burst round a clear middle: `count` points, long and short in turn, from angle `a0` over `sweep` degrees,
 * with the valleys at `valley` and the clear middle `hole` across.
 */
function burst(
  count: number,
  a0: number,
  sweep: number,
  hole: number,
  valley: number,
  long: number,
  short: number,
): string {
  const step = sweep / count;
  const at = (deg: number, r: number): Pt => [
    Math.cos((deg * Math.PI) / 180) * r,
    Math.sin((deg * Math.PI) / 180) * r,
  ];
  const edge = Array.from({ length: count }, (_, i): Pt[] => [
    at(a0 + step * i, valley),
    at(a0 + step * (i + 0.5), i % 2 ? short : long),
  ]).flat();
  const all = sweep < 360 ? [...edge, at(a0 + sweep, valley)] : edge;
  const inner = Array.from({ length: 12 }, (_, i) => at(a0 + (sweep * i) / (sweep < 360 ? 11 : 12), hole));
  const path = (points: readonly Pt[]) => points.map(([x, y]) => `${round3(x)} ${round3(y)}`).join(' L ');
  return sweep < 360 ? `M ${path([...all, ...inner.reverse()])} Z` : `M ${path(all)} Z M ${path(inner)} Z`;
}
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** A ring lying on the floor in perspective: thicker on the near side. */
const floorRing = (rx: number, ry: number, w: number, color: string): PathShape => ({
  d: `${ellipse(0, 0, rx, ry)} ${ellipse(0, -w * 0.12, rx - w, ry - w * 0.42)}`,
  fill: color,
});

/** One lobe of a dust cloud. */
type Lobe = readonly [x: number, y: number, r: number];
function cloud(lobes: readonly Lobe[]): PathShape[] {
  const round = (k: number, dx = 0, dy = 0, color: Paint = 'dust') =>
    lobes.map(([x, y, r]) => fill(ellipse(x + dx, y + dy, r * k + (k > 1 ? 0.1 : 0)), color));
  return [
    ...round(1.12, 0, 0, 'dustLine'),
    ...round(1, 0, 0, 'dustLo'),
    ...lobes.map(([x, y, r]) => fill(ellipse(x - r * 0.12, y - r * 0.16, r * 0.82), 'dust')),
    ...lobes.map(([x, y, r]) => fill(ellipse(x - r * 0.3, y - r * 0.42, r * 0.36, r * 0.24, -30), 'shine')),
  ];
}

const DROP =
  'M 0 -1.15 C 0.22 -0.55 0.68 -0.1 0.68 0.34 C 0.68 0.76 0.36 1 0 1 C -0.36 1 -0.68 0.76 -0.68 0.34 C -0.68 -0.1 -0.22 -0.55 0 -1.15 Z';

const STAR = star(0, 0, 1.2, 0.56);

/* ---------------------------------------------------------------- the ledge bite */

/**
 * The bite on a ledge corner at the origin, with the ledge filling x > 0, y > 0. His lips push out of the ball round it:
 * the upper one with its big front teeth hooks over the top, the lower jaw is braced on the wall. `biteInk` goes behind
 * the ball, so the lips grow out of him with no line between them.
 */
const LIPS: Pt[] = [
  [-4.4, -1.4],
  [-3.0, -2.2],
  [-1.5, -2.36],
  [-0.1, -2.42],
  [0.95, -1.96],
  [1.34, -1.1],
  [1.1, -0.42],
  [0.3, -0.3],
  [-0.3, 0.2],
  [-0.2, 1.3],
  [0.34, 1.9],
  [0.5, 2.8],
  [-0.5, 3.6],
  [-2.4, 3.6],
  [-4.2, 2.4],
];
/** The dark of the mouth, wrapped round the corner from the wall to the top. */
const GAPE: Pt[] = [
  [-0.2, 1.95],
  [-1.15, 1.6],
  [-1.66, 0.5],
  [-1.4, -0.75],
  [-0.55, -1.42],
  [0.42, -1.44],
  [0.92, -1.0],
  [0.72, -0.46],
  [0.0, -0.3],
  [-0.34, 0.1],
  [-0.3, 1.1],
];
/** A tooth: a rounded peg from its root to its biting edge, `w` wide, pointing along (dx, dy). */
function peg(x: number, y: number, dx: number, dy: number, w: number): string {
  const [nx, ny] = [-dy, dx];
  const len = Math.hypot(dx, dy);
  const at = (t: number, u: number): Pt => [x + dx * t + (nx / len) * u * w, y + dy * t + (ny / len) * u * w];
  return blob([
    at(0, -0.46),
    at(0, 0.46),
    at(0.6, 0.52),
    at(0.96, 0.42),
    at(1.03, 0),
    at(0.96, -0.42),
    at(0.6, -0.52),
  ]);
}
const BITE_TEETH = [
  peg(-0.5, -1.36, 0.04, 1.3, 0.72),
  peg(0.2, -1.42, 0, 1.4, 0.7),
  peg(0.78, -1.18, -0.06, 1.12, 0.46),
  peg(-1.5, 0.42, 1.42, 0.02, 0.68),
  peg(-1.3, 1.08, 1.26, -0.02, 0.62),
];

export const effects: Record<string, ArtSymbol> = {
  comet0: comet(0),
  comet1: comet(1),
  comet2: comet(2),
  comet: { loop: ['comet0', 'comet1', 'comet2'], fps: 30 },
  bow,
  /** Speed ribbons trailing back (-x) from the origin, for a run. */
  speed: [
    ribbon(0.6, -2.9, 5.2, 0.62, 'smearLo'),
    ribbon(0.6, -2.9, 3.4, 0.3, 'smearHi'),
    ribbon(1.0, -0.3, 7.2, 0.8, 'smearLo'),
    ribbon(1.0, -0.3, 5.0, 0.4, 'smearHi'),
    ribbon(0.6, 2.3, 4.4, 0.56, 'smearLo'),
    ribbon(0.6, 2.3, 2.8, 0.28, 'smearHi'),
  ],
  /** Two blades swept round the ball, rolling forwards (clockwise). */
  swirl: [...blade(168, 322), ...blade(-12, 142)],
  /** A flat shock ring on the floor. */
  ring: [
    floorRing(4.6, 1.3, 0.95, 'smearLo'),
    floorRing(4.4, 1.2, 0.62, 'smearHi'),
    floorRing(2.9, 0.78, 0.4, 'hot'),
  ],
  wave,
  /** A jagged burst round a clear middle, for a pop or a hit. */
  pop: [
    fill(burst(12, 15, 360, 1.5, 2.3, 4.5, 3.1), 'smearLo'),
    fill(burst(12, 15, 360, 1.5, 2.1, 3.9, 2.75), 'smear'),
    fill(burst(12, 15, 360, 1.5, 1.85, 3.05, 2.3), 'hot'),
  ],
  /** The same burst off the floor, standing on the origin. */
  crown: [
    fill(burst(9, -180, 180, 0.02, 2.5, 4.6, 3.2), 'smearLo'),
    fill(burst(9, -178, 176, 0.02, 2.25, 4.0, 2.8), 'smear'),
    fill(burst(9, -175, 170, 0.02, 1.95, 3.1, 2.3), 'hot'),
  ],
  /** The floor kicked away under a launch: a splash at the origin with two jets licking up his sides. */
  launch: (() => {
    const half = (k: number, w: number): Runs => [
      [
        [0, 0],
        [6.4 * w, 0],
      ],
      [
        [4.6 * w, -0.8 * k],
        [3.9 * w, -3.0 * k],
        [4.4 * w, -6.4 * k],
        [3.6 * w, -11.6 * k],
      ],
      [
        [2.6 * w, -7.4 * k],
        [1.2 * w, -4.6 * k],
        [0, -3.6 * k],
      ],
    ];
    const both = (k: number, w: number) => {
      const right = half(k, w);
      const left = right.map((r) => shifted(r, -1, 1));
      return shard(
        ...right,
        ...left
          .map((r, i) => (i === 0 ? r.slice(1) : r))
          .reverse()
          .map((r) => [...r].reverse()),
        [[0, 0]],
      );
    };
    return [
      fill(both(1, 1), 'smearLo'),
      fill(both(0.86, 0.9), 'smear'),
      fill(both(0.66, 0.82), 'smearHi'),
      fill(both(0.42, 0.74), 'hot'),
    ];
  })(),
  /** Ghosts of the ball strung out behind it (-x), for the fastest roll. */
  after: [
    fill(ellipse(-6.4, 0, 3.4, 3.7), tint('smear', 0.5)),
    fill(ellipse(-4.0, 0, 4.2, 4.4), tint('smear', 0.7)),
    fill(ellipse(-1.9, 0, 4.8, 4.9), 'smear'),
  ],
  /** A full charge: heat glowing off the whole ball, a hot ring round it. */
  flash: [
    fill(ellipse(0, 0, R + 3), {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: R + 3,
      stops: [
        { offset: 0.62, color: 'smearHi', alpha: 0.85 },
        { offset: 0.8, color: 'smear', alpha: 0.4 },
        { offset: 1, color: 'smear', alpha: 0 },
      ],
    }),
    fill(burst(18, 4, 360, 1, R + 0.5, R + 1.75, R + 1.1), 'smear'),
    fill(burst(18, 4, 360, 1, R + 0.35, R + 1.3, R + 0.8), 'smearHi'),
    fill(ellipse(0, 0, R + 0.42), 'hot'),
  ],
  /** A wave running through the rubber from a blow on his front (+x) side. */
  ripple0: [
    fill(crescent([3.4, -0.4, 2.7, 3.3], [4.0, -0.4, 2.5, 3.1], 105, 255), tint('shine', 0.55)),
    fill(crescent([3.1, -0.3, 2.9, 3.6], [3.4, -0.4, 2.7, 3.3], 105, 255), tint('shadow', 0.5)),
  ],
  ripple1: [
    fill(crescent([1.6, -0.2, 3.7, 4.3], [2.2, -0.2, 3.5, 4.1], 108, 252), tint('shine', 0.45)),
    fill(crescent([1.25, -0.1, 3.9, 4.5], [1.6, -0.2, 3.7, 4.3], 108, 252), tint('shadow', 0.45)),
  ],
  ripple2: [fill(crescent([0.2, 0, 4.1, 4.45], [0.7, 0, 4.0, 4.35], 115, 245), tint('shine', 0.4))],
  /** A dust puff, about 4 units wide, sitting on its origin. */
  dust: cloud([
    [-1.15, -0.1, 0.8],
    [1.3, -0.05, 0.66],
    [0.15, -0.5, 1.12],
  ]),
  /** The puff breaking up. */
  dustThin: cloud([
    [-1.5, -0.25, 0.52],
    [0.0, -0.75, 0.66],
    [1.45, -0.3, 0.42],
  ]),
  star: [
    fill(star(0, 0.02, 1.52, 0.8), 'starLine'),
    fill(STAR, 'star'),
    fill(
      shard(
        [
          [0, -1.2],
          [0.33, -0.45],
        ],
        [[-0.1, 0.1]],
        [
          [-0.53, -0.17],
          [-1.14, -0.37],
        ],
        [
          [-0.33, -0.45],
          [0, -1.2],
        ],
      ),
      tint('shine', 0.75),
    ),
  ],
  sweat: [
    line(DROP, 0.36, 'sweatLine'),
    fill(DROP, 'sweat'),
    fill(ellipse(-0.24, 0.32, 0.17, 0.3, 14), 'shine'),
  ],
  // The lips' ink, as wide as the ball's: the fill below comes 0.13 back out into it.
  biteInk: [fill(blob(grown(LIPS, 0.46)), 'line')],
  bite: [
    fill(blob(grown(LIPS, 0.13)), 'body'),
    // The underside of the lower lip, and the light on the upper one.
    fill(
      brush(
        [
          [0.38, 2.7],
          [-0.5, 3.4],
          [-2.2, 3.5],
        ],
        0.8,
        0.4,
        0.6,
      ),
      tint('shadow', 0.6),
    ),
    fill(
      brush(
        [
          [-1.7, -1.92],
          [-0.4, -2.02],
          [0.62, -1.74],
        ],
        0.34,
        0.4,
        0.4,
      ),
      tint('shine', 0.7),
    ),
    fill(blob(grown(GAPE, 0.22)), 'line'),
    fill(blob(GAPE), 'mouthIn'),
    ...BITE_TEETH.map((d) => line(d, 0.3)),
    ...BITE_TEETH.map((d) => fill(d, 'teeth')),
  ],
};

/* ---------------------------------------------------------------- the tongue */

/** The drawn tongue's rest length. */
export const TONGUE = 4;

/**
 * The tongue, drawn along +x from the mouth: thick at the root, thinnest two thirds along. The bone stretches it and
 * the tip rides on the end, so at full stretch it thins like a whip and swells again at the tip.
 */
const SIDE = (grow: number): Pt[] => [
  [-0.62, -(0.3 + grow)],
  [0, -(0.8 + grow)],
  [TONGUE * 0.3, -(0.72 + grow)],
  [TONGUE * 0.72, -(0.54 + grow)],
  [TONGUE + 0.02, -(0.72 + grow)],
];
const mirror = (points: readonly Pt[]): Pt[] => [...points].reverse().map(([x, y]) => [x, -y]);
const OUTER = SIDE(0.26);
const INNER = SIDE(0);
export const tongue: PathShape[] = [
  fill(shard(OUTER, mirror(OUTER), [OUTER[0]!]), 'tongueLine'),
  fill(shard(INNER, mirror(INNER), [INNER[0]!]), 'tongue'),
  fill(
    shard(
      mirror(INNER),
      [
        [0.2, 0.32],
        [TONGUE * 0.7, 0.14],
        [TONGUE + 0.02, 0.24],
      ],
      [[TONGUE + 0.02, 0.72]],
    ),
    'tongueLo',
  ),
  // The root, in the shade of his mouth.
  fill(
    blob([
      [-0.62, -0.32],
      [0, -0.78],
      [0.42, -0.72],
      [0.26, 0],
      [0.42, 0.72],
      [0, 0.78],
      [-0.62, 0.32],
    ]),
    tint('mouthIn', 0.45),
  ),
  fill(
    brush(
      [
        [0.5, -0.4],
        [TONGUE * 0.6, -0.28],
        [TONGUE, -0.38],
      ],
      0.22,
      0.2,
      0,
    ),
    'tongueHi',
  ),
];

const TIP: Pt[] = [
  [-0.5, -0.72],
  [0.1, -1.12],
  [0.9, -1.2],
  [1.6, -0.76],
  [1.84, 0],
  [1.6, 0.76],
  [0.9, 1.2],
  [0.1, 1.12],
  [-0.5, 0.72],
];
export const tongueTip: PathShape[] = [
  fill(
    blob([
      [-0.62, -0.98],
      ...TIP.slice(1, -1).map(([x, y]): Pt => [x * 1.12 + 0.05, y * 1.22]),
      [-0.62, 0.98],
    ]),
    'tongueLine',
  ),
  fill(blob([[-0.8, -0.68], ...TIP, [-0.8, 0.68]]), 'tongue'),
  fill(
    blob([
      [-0.75, 0.24],
      [0.6, 0.3],
      [1.7, 0.12],
      [1.56, 0.74],
      [0.9, 1.15],
      [0.1, 1.08],
      [-0.75, 0.68],
    ]),
    'tongueLo',
  ),
  fill(
    brush(
      [
        [-0.7, 0.02],
        [0.25, 0.04],
        [1.0, 0.02],
      ],
      0.18,
      0.1,
      0.6,
    ),
    'tongueLine',
  ),
  fill(ellipse(0.7, -0.66, 0.58, 0.23, 8), 'shine'),
  fill(ellipse(1.42, -0.42, 0.14, 0.12), 'shine'),
];
