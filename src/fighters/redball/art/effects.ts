import type { ArtSymbol, Paint, PathShape } from '../../../render/rig/types';
import { IN, R, fade, fill, line, tint } from './body';
import { arcPoints, blob, brush, crescent, ellipse, shard, shifted, star, type Pt } from './draw';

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
    fill(shard(...runs), fade('smearLo', [-15, 0], [-4, 0], [
      [0, 0.25],
      [0.5, 0.9],
      [1, 1],
    ])),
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
    fill(brush(arcPoints(0, 0, r - w * 0.08, r - w * 0.08, a0 + (a1 - a0) * 0.12, a1, 9), w * 0.66, 0.95, 0.06), 'smear'),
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

/** A starburst: long and short spikes round a clear middle. */
function burst(count: number, r0: number, long: number, short: number, w: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r1 = i % 2 ? short : long;
    const half = i % 2 ? w * 0.7 : w;
    const at = (r: number, side: number): Pt => [c * r - s * side, s * r + c * side];
    return shard([at(r0, 0), at(r0 + (r1 - r0) * 0.3, half), at(r1, 0)], [at(r0 + (r1 - r0) * 0.3, -half), at(r0, 0)]);
  });
}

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
 * The bite on a ledge corner at the origin, with the ledge filling x > 0, y > 0. His muzzle stretches up to it: the
 * upper lip and its big front teeth hook over the top, the lower jaw is braced on the wall. `biteInk` goes behind the
 * ball, so the muzzle grows out of him with no line between them.
 */
const MUZZLE: Pt[] = [
  [-3.3, 2.7],
  [-3.2, 0.3],
  [-2.2, -1.5],
  [-0.5, -2.35],
  [1.3, -2.2],
  [2.35, -1.35],
  [2.25, -0.75],
  [1.4, -0.72],
  [0.0, -0.8],
  [-0.62, -0.2],
  [-0.58, 1.6],
  [-0.4, 2.5],
  [-0.95, 3.2],
  [-2.2, 3.4],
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
  /** A burst of spikes round a clear middle, for a pop or a hit. */
  pop: [
    ...burst(10, 1.7, 4.3, 3.0, 0.62).map((d) => fill(d, 'smear')),
    ...burst(10, 1.7, 3.5, 2.5, 0.36).map((d) => fill(d, 'hot')),
  ],
  /** Ghosts of the ball strung out behind it (-x), for the fastest roll. */
  after: [
    fill(ellipse(-6.6, 0, 3.7, 4.0), tint('smearLo', 0.34)),
    fill(ellipse(-4.3, 0, 4.4, 4.6), tint('smear', 0.42)),
    fill(ellipse(-2.0, 0, 4.9, 5.0), tint('smearHi', 0.5)),
  ],
  /** A full charge: heat glowing off the whole ball, a hot ring round it. */
  flash: [
    fill(ellipse(0, 0, R + 2.6), {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: R + 2.6,
      stops: [
        { offset: 0.6, color: 'hot', alpha: 0.95 },
        { offset: 0.74, color: 'smearHi', alpha: 0.6 },
        { offset: 1, color: 'smear', alpha: 0 },
      ],
    }),
    { d: `${ellipse(0, 0, R + 0.95)} ${ellipse(0, 0, R + 0.5)}`, fill: 'shine' },
  ],
  /** Heat over his own body while the flare lasts. */
  glow: [
    fill(ellipse(-0.09, -0.1, IN), {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: IN,
      stops: [
        { offset: 0, color: 'hot', alpha: 0.1 },
        { offset: 0.6, color: 'hot', alpha: 0.35 },
        { offset: 1, color: 'shine', alpha: 0.85 },
      ],
    }),
  ],
  /** A wave running through the rubber from a blow on his front (+x) side. */
  ripple0: [
    fill(crescent([3.4, -0.4, 2.7, 3.3], [4.0, -0.4, 2.5, 3.1], 105, 255), tint('shine', 0.75)),
    fill(crescent([3.1, -0.3, 2.9, 3.6], [3.4, -0.4, 2.7, 3.3], 105, 255), tint('shadow', 0.5)),
  ],
  ripple1: [
    fill(crescent([1.6, -0.2, 3.7, 4.3], [2.2, -0.2, 3.5, 4.1], 108, 252), tint('shine', 0.6)),
    fill(crescent([1.25, -0.1, 3.9, 4.5], [1.6, -0.2, 3.7, 4.3], 108, 252), tint('shadow', 0.45)),
  ],
  ripple2: [
    fill(crescent([0.2, 0, 4.1, 4.45], [0.7, 0, 4.0, 4.35], 115, 245), tint('shine', 0.4)),
  ],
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
    fill(shard([[0, -1.2], [0.33, -0.45]], [[-0.1, 0.1]], [[-0.53, -0.17], [-1.14, -0.37]], [[-0.33, -0.45], [0, -1.2]]), tint('shine', 0.75)),
  ],
  sweat: [
    line(DROP, 0.36, 'sweatLine'),
    fill(DROP, 'sweat'),
    fill(ellipse(-0.24, 0.32, 0.17, 0.3, 14), 'shine'),
  ],
  biteInk: [fill(blob(MUZZLE.map(([x, y]) => [(x + 0.7) * 1.13 - 0.7, (y - 0.4) * 1.12 + 0.4] as Pt)), 'line')],
  bite: [
    fill(blob(MUZZLE), 'body'),
    fill(
      brush(
        [
          [-2.55, 0.1],
          [-1.7, -1.25],
          [-0.3, -1.95],
          [1.1, -1.85],
        ],
        0.4,
        0.5,
        0.5,
      ),
      tint('shine', 0.55),
    ),
    // The mouth's dark, wrapped round the corner.
    fill(
      blob([
        [-0.72, 2.2],
        [-1.12, 1.0],
        [-1.02, -0.5],
        [-0.3, -1.12],
        [1.3, -1.16],
        [2.02, -0.92],
        [1.2, -0.62],
        [0.1, -0.5],
        [-0.45, -0.1],
        [-0.5, 1.3],
      ]),
      'mouthIn',
    ),
    // Upper teeth over the ledge, lower ones on the wall.
    ...[-0.42, 0.4, 1.16].map((x, i) =>
      fill(
        blob([
          [x, -0.95],
          [x + 0.38, -1.0],
          [x + 0.76 - i * 0.06, -0.92],
          [x + 0.72 - i * 0.06, -0.12],
          [x + 0.36, 0.0],
          [x + 0.05, -0.12],
        ]),
        'teeth',
      ),
    ),
    ...[0.45, 1.2].map((y) =>
      fill(
        blob([
          [-0.95, y],
          [-0.95, y + 0.66],
          [-0.2, y + 0.6],
          [-0.12, y + 0.32],
          [-0.2, y + 0.06],
        ]),
        'teeth',
      ),
    ),
    fill(
      brush(
        [
          [2.15, -0.45],
          [2.42, -1.05],
          [2.2, -1.65],
        ],
        0.3,
        0.4,
        0.4,
      ),
      'line',
    ),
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
  [-0.5, -(0.72 + grow)],
  [TONGUE * 0.25, -(0.66 + grow)],
  [TONGUE * 0.7, -(0.5 + grow)],
  [TONGUE + 0.02, -(0.66 + grow)],
];
const mirror = (points: readonly Pt[], ky = -1): Pt[] => [...points].reverse().map(([x, y]) => [x, y * ky]);
export const tongue: PathShape[] = [
  fill(shard(SIDE(0.26), mirror(SIDE(0.26)), [SIDE(0.26)[0]!]), 'tongueLine'),
  fill(shard(SIDE(0), mirror(SIDE(0)), [SIDE(0)[0]!]), 'tongue'),
  fill(
    shard(mirror(SIDE(0)), [[-0.5, 0.3]], [
      [TONGUE * 0.7, 0.14],
      [TONGUE + 0.02, 0.22],
    ], [[TONGUE + 0.02, 0.66]]),
    'tongueLo',
  ),
  fill(
    brush(
      [
        [0.1, -0.38],
        [TONGUE * 0.6, -0.27],
        [TONGUE, -0.36],
      ],
      0.2,
      0.2,
      0,
    ),
    'tongueHi',
  ),
];

const TIP: Pt[] = [
  [-0.42, -0.66],
  [0.15, -0.98],
  [0.85, -1.02],
  [1.42, -0.62],
  [1.6, 0],
  [1.42, 0.62],
  [0.85, 1.02],
  [0.15, 0.98],
  [-0.42, 0.66],
];
export const tongueTip: PathShape[] = [
  fill(blob(TIP.map(([x, y]) => [x < 0 ? x : x * 1.13 + 0.03, y * 1.26] as Pt)), 'tongueLine'),
  fill(blob([[-0.7, -0.6], ...TIP, [-0.7, 0.6]]), 'tongue'),
  fill(
    blob([
      [-0.6, 0.24],
      [0.6, 0.26],
      [1.5, 0.1],
      [1.38, 0.62],
      [0.85, 0.98],
      [0.15, 0.94],
      [-0.6, 0.62],
    ]),
    'tongueLo',
  ),
  fill(
    brush(
      [
        [-0.6, 0.02],
        [0.2, 0.03],
        [0.85, 0.02],
      ],
      0.17,
      0.1,
      0.6,
    ),
    'tongueLine',
  ),
  fill(ellipse(0.62, -0.56, 0.5, 0.2, 8), 'shine'),
];
