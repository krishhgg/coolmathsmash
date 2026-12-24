import type { ArtSymbol, GradientStop, PathShape } from '../../../render/rig/types';
import { TAU, add, ellipse, fill, jit, poly, pt, rad, spline, stroke, type Pt } from './draw';
import { BACK, FRONT, tapered } from './face';
import { lick } from './fur';
import { claw } from './grabber';

/** Smears, dust, sparks, the candy, the reticle and the Final Smash's halo, flashes and coil. */

const polar = (r: number, deg: number): Pt => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];

const fade = (r: number, stops: [number, string, number][], cx = 0, cy = 0) => ({
  type: 'radial' as const,
  cx,
  cy,
  r,
  stops: stops.map(([offset, color, alpha]): GradientStop => ({ offset, color, alpha })),
});

/** A swept blade of motion round the origin at radius `r`, from its thin tail at `a0` degrees to its edge at `a1`. */
function sweep(r: number, a0: number, a1: number, width: number, blunt = 0.35): string {
  const steps = 14;
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const w = width * t ** 0.8 * (t > 0.86 ? 1 - (1 - blunt) * ((t - 0.86) / 0.14) ** 2 : 1);
    outer.push(polar(r + w * 0.45, a));
    inner.unshift(polar(r - w * 0.55, a));
  }
  return `M${pt(outer[0]!)}${curveThrough(outer)}L${pt(inner[0]!)}${curveThrough(inner)}Z`;
}
/** Cubic segments through points, from the first of them. */
const curveThrough = (points: Pt[]) => spline(points, false).replace(/^M[^C]*/, '');

const arcSmear = (r: number, a0: number, a1: number, width: number): PathShape[] => {
  const span = a1 - a0;
  return [
    fill(sweep(r, a0, a1, width), 'smear'),
    fill(sweep(r + width * 0.08, a0 + span * 0.18, a1 - span * 0.02, width * 0.62), 'smearHi'),
    fill(sweep(r - width * 0.72, a0 + span * 0.34, a1 - span * 0.12, width * 0.2, 0), 'smear'),
  ];
};

/** A star with uneven points: tips near `outer`, valleys at `inner`. */
const star = (points: number, outer: number, inner: number, wobble: number, seed: number, turn = 0): Pt[] =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner * (1 + 0.1 * jit(seed + i)) : outer * (1 + wobble * jit(seed + i));
    return polar(r, turn + (i / (points * 2)) * 360 - 90);
  });

/** An impact flash: a hot white star in a yellow one, inked by a deep orange edge. About 4 units across the tips. */
export const burst = (seed: number): PathShape[] => [
  fill(poly(star(9, 4.3, 2.0, 0.26, seed, seed * 6)), 'sparkLo'),
  fill(poly(star(9, 3.7, 1.75, 0.26, seed, seed * 6)), 'spark'),
  fill(poly(star(8, 2.35, 1.1, 0.24, seed + 9, seed * 9 + 11)), 'glint'),
];

/** Fuzz Frenzy's halo: tongues of glowing fur round the ball, about 8.5 units out. */
export const aura = (variant: number): PathShape[] => {
  const tongues = (count: number, r: number, inner: number, turn: number, seed: number) => {
    const pts: string[] = [];
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * 360;
      const half = 180 / count;
      const reach = r * (1 + 0.14 * jit(seed + i));
      pts.push(
        `C${pt(polar(inner * 1.12, a - half * 0.75))} ${pt(polar(reach * 0.86, a - half * 0.2))} ${pt(polar(reach, a + half * 0.35))}Q${pt(polar(inner * 1.05, a + half * 0.35))} ${pt(polar(inner, a + half))}`,
      );
    }
    return `M${pt(polar(inner, turn - 180 / count))}${pts.join('')}Z`;
  };
  return [
    fill(
      tongues(16, 8.9, 6.1, variant * 11, variant * 7),
      fade(9.6, [
        [0, 'glow', 0.9],
        [0.62, 'glow', 0.75],
        [1, 'glow', 0],
      ]),
    ),
    fill(
      tongues(12, 7.3, 5.4, variant * 15 + 8, variant * 5 + 3),
      fade(7.9, [
        [0, 'glowHi', 0.95],
        [0.7, 'glowHi', 0.7],
        [1, 'glow', 0],
      ]),
    ),
  ];
};

/** Loose tufts of fur knocked out of his coat, flying outwards to `r`. */
const bits = (r: number, seed: number): PathShape[] => {
  const tufts = Array.from({ length: 6 }, (_, i) => {
    const a = i * 60 + 24 * jit(seed + i);
    return lick(
      polar(r * (1 + 0.22 * jit(seed + i * 3)), a),
      1.15 + 0.3 * jit(seed + i * 5),
      a + 50 * jit(i + seed * 2),
      0.42,
    );
  });
  return [stroke(tufts.join(''), 'line', 0.4), fill(tufts.join(''), 'furLight')];
};

/** A cloud of dust on the floor: bumps run together, lit from the upper left. */
const dustOf = (puffs: [number, number, number][]): PathShape[] => {
  const cloud = (grow: number, dx: number, dy: number, flat = 0.9) =>
    puffs.map(([x, y, r]) => ellipse(x + r * dx, y + r * dy, r * grow, r * grow * flat)).join('');
  return [
    stroke(cloud(1, 0, 0), 'dustLine', 0.3),
    fill(cloud(1, 0, 0), 'dustLo'),
    ...puffs.map(([x, y, r]) => fill(ellipse(x - r * 0.12, y - r * 0.16, r * 0.84, r * 0.72), 'dust')),
    ...puffs
      .filter((p) => p[2] > 0.7)
      .map(([x, y, r]) => fill(ellipse(x - r * 0.26, y - r * 0.4, r * 0.46, r * 0.26, -18), 'dustHi')),
  ];
};

const CANDY_R = 2.2;

/** The peppermint of Catch the Candy: its swirl turns, and its shine stays where the light is. */
export function candy(turn: number): PathShape[] {
  const r = CANDY_R;
  const arms = Array.from({ length: 4 }, (_, i) => {
    const a = turn + i * 90;
    return `M0 0C${pt(polar(r * 0.45, a - 8))} ${pt(polar(r * 0.8, a + 8))} ${pt(polar(r * 0.93, a + 32))}${curveThrough([0, 14, 28, 42].map((d) => polar(r * 0.93, a + 32 + d)))}C${pt(polar(r * 0.75, a + 52))} ${pt(polar(r * 0.42, a + 40))} 0 0Z`;
  }).join('');
  return [
    fill(ellipse(0, 0, r + 0.28, r + 0.28), 'line'),
    fill(ellipse(0, 0, r, r), 'candyHi'),
    fill(arms, 'candy'),
    fill(ellipse(0, 0, r, r), {
      type: 'linear',
      x0: -1.2,
      y0: -1.6,
      x1: 1.2,
      y1: 1.6,
      stops: [
        { offset: 0, color: 'candyLo', alpha: 0 },
        { offset: 0.5, color: 'candyLo', alpha: 0 },
        { offset: 1, color: 'candyLo', alpha: 0.6 },
      ],
    }),
    fill(ellipse(-0.82, -0.98, 0.68, 0.34, -40), 'glint'),
    fill(ellipse(-1.5, -0.12, 0.16, 0.26, 10), 'glint'),
  ];
}

/** Two loops of cord round a caught foe, about the foe's middle, with the claw clamped on the lower one. */
const wrap: PathShape[] = (() => {
  const loop = (cy: number, tilt: number, half: number) => {
    const ringAt = (by: number) =>
      spline(
        Array.from({ length: 20 }, (_, i): Pt => {
          const a = (i / 20) * TAU;
          const [x, y] = [(5.2 + by) * Math.cos(a), (1.35 + by) * Math.sin(a)];
          const t = rad(tilt);
          return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t) + cy];
        }),
      );
    return ringAt(half) + ringAt(-half);
  };
  const rings = (half: number) => loop(-2.6, -6, half) + loop(2.4, 5, half);
  const cross = (half: number) => tapered([4.7, -2.2], [0.4, 1.1], [-4.6, 2.3], half * 2, 1);
  // The twist of the cord on the near side of each loop, slanting with the light.
  const twist = [-2.6, 2.4].map((cy, k) => {
    const tilt = rad(k ? 5 : -6);
    return Array.from({ length: 13 }, (_, i) => {
      const a = rad(6 + i * 14);
      const [x0, y0] = [5.2 * Math.cos(a), 1.35 * Math.sin(a)];
      const [x, y] = [
        x0 * Math.cos(tilt) - y0 * Math.sin(tilt),
        x0 * Math.sin(tilt) + y0 * Math.cos(tilt) + cy,
      ];
      return poly([
        [x - 0.3, y + 0.3],
        [x + 0.02, y + 0.3],
        [x + 0.32, y - 0.3],
        [x, y - 0.3],
      ]);
    }).join('');
  });
  const shift = (s: PathShape): PathShape => ({
    ...s,
    d: s.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) =>
      pt([Number(x) + 4.9, Number(y) + 2.75]),
    ),
  });
  return [
    fill(rings(0.58), 'line'),
    fill(cross(0.58), 'line'),
    fill(rings(0.32), 'cord'),
    fill(cross(0.32), 'cord'),
    fill(twist.join(''), 'cordLo'),
    ...claw(0.2)
      .slice(3)
      .map(shift)
      .map((s) => (typeof s.fill === 'object' ? { ...s, fill: moved(s.fill, 4.9, 2.75) } : s)),
  ];
})();

/** A gradient moved by (dx, dy). */
function moved(paint: Exclude<PathShape['fill'], string | undefined>, dx: number, dy: number) {
  return paint.type === 'radial'
    ? { ...paint, cx: paint.cx + dx, cy: paint.cy + dy }
    : { ...paint, x0: paint.x0 + dx, x1: paint.x1 + dx, y0: paint.y0 + dy, y1: paint.y1 + dy };
}

const drop = (x: number, y: number, s: number, lean = 0): PathShape[] => {
  const p = (u: number, v: number): Pt => [x + (u + lean * -v) * s, y + v * s];
  const d = `M${pt(p(0, -1.25))}C${pt(p(0.28, -0.6))} ${pt(p(0.72, -0.2))} ${pt(p(0.72, 0.28))}C${pt(p(0.72, 0.72))} ${pt(p(0.4, 1))} ${pt(p(0, 1))}C${pt(p(-0.4, 1))} ${pt(p(-0.72, 0.72))} ${pt(p(-0.72, 0.28))}C${pt(p(-0.72, -0.2))} ${pt(p(-0.28, -0.6))} ${pt(p(0, -1.25))}Z`;
  return [
    stroke(d, 'line', 0.3),
    fill(d, 'sweat'),
    fill(ellipse(...p(-0.26, 0.3), 0.16 * s, 0.3 * s, 14), 'glint'),
  ];
};

/** Little stars circling a dizzy head. */
const daze = (turn: number): PathShape[] => {
  const at = Array.from({ length: 3 }, (_, i) => {
    const a = rad(turn + i * 120);
    return { x: 4.1 * Math.cos(a), y: 1.05 * Math.sin(a), s: 0.95 + 0.25 * Math.sin(a) };
  }).sort((a, b) => a.y - b.y);
  const five = (x: number, y: number, s: number) =>
    poly(
      Array.from({ length: 10 }, (_, i) =>
        add([x, y], polar((i % 2 ? 0.45 : 1) * s, i * 36 - 90 + turn * 0.5)),
      ),
    );
  return [
    stroke(at.map(({ x, y, s }) => five(x, y, s)).join(''), 'sparkLo', 0.42),
    ...at.map(({ x, y, s }) => fill(five(x, y, s), 'spark')),
  ];
};

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
/** `count` drawings, and a loop through them at `fps`. */
const loop = (
  name: string,
  count: number,
  fps: number,
  make: (i: number) => PathShape[],
): Record<string, ArtSymbol> => ({
  ...Object.fromEntries(range(count).map((i) => [`${name}${i}`, make(i)])),
  [name]: { loop: range(count).map((i) => `${name}${i}`), fps },
});

export const effects: Record<string, ArtSymbol> = {
  ...loop('candy', 4, 24, (i) => candy((i * 90) / 4)),
  ...loop('aura', 2, 12, aura),
  ...loop('daze', 6, 14, (i) => daze(i * 20)),
  ...Object.fromEntries(range(3).map((i) => [`burst${i}`, burst(i * 11)])),
  wrap,
  /** IQ Ball's aiming cursor, as four jaws closing on the spot. */
  reticle: (() => {
    const bracket = [0, 90, 180, 270].map((a) => {
      const p = (r: number, d: number) => polar(r, a + d);
      return `M${pt(p(2.5, 14))}Q${pt(p(2.95, 45))} ${pt(p(2.5, 76))}L${pt(p(1.85, 45))}Z`;
    });
    const ticks = [0, 90, 180, 270].map(
      (a) => `M${pt(polar(1.5, a - 9))}L${pt(polar(3.4, a))}L${pt(polar(1.5, a + 9))}Z`,
    );
    return [
      stroke([...bracket, ...ticks].join('') + ellipse(0, 0, 0.42, 0.42), 'line', 0.4),
      fill(bracket.join(''), 'reticle'),
      fill(ticks.join(''), 'glint'),
      fill(ellipse(0, 0, 0.42, 0.42), 'reticle'),
    ];
  })(),
  dust: dustOf([
    [-4.2, -0.42, 0.42],
    [-3.3, -0.62, 0.66],
    [-2.2, -0.95, 0.98],
    [-1.2, -0.5, 0.52],
    [1.15, -0.48, 0.5],
    [2.1, -0.9, 0.95],
    [3.2, -0.6, 0.66],
    [4.15, -0.42, 0.42],
  ]),
  /** Kicked out behind a skid or a dash, to the left. */
  dustTrail: dustOf([
    [-4.6, -0.42, 0.42],
    [-3.7, -0.7, 0.7],
    [-2.5, -0.85, 0.85],
    [-1.7, -1.55, 0.72],
    [-0.7, -0.95, 1.0],
    [0.35, -0.5, 0.52],
  ]),
  bits0: bits(5.8, 3),
  bits1: bits(7.6, 3),
  sweat: drop(-4.35, -2.35, 0.72, -0.35),
  /** Tears welling at the outer corners of both eyes. */
  tears: [
    ...drop(BACK.at[0] - BACK.rx * 0.82, BACK.at[1] + 1.75, 0.72, 0.25),
    ...drop(FRONT.at[0] + FRONT.rx * 0.84, FRONT.at[1] + 1.8, 0.78, -0.25),
  ],
  /** The streak behind the forward smash: hot at the claw, gone 26 units back. */
  thrustSmear: [
    fill(
      `M-30 0C${pt([-20, -0.6])} ${pt([-8, -2.7])} ${pt([1.2, -2.35])}Q${pt([3.4, -1.2])} ${pt([3.4, 0])}Q${pt([3.4, 1.2])} ${pt([1.2, 2.35])}C${pt([-8, 2.7])} ${pt([-20, 0.6])} -30 0Z`,
      {
        type: 'linear',
        x0: -30,
        y0: 0,
        x1: 3,
        y1: 0,
        stops: [
          { offset: 0, color: 'smear', alpha: 0 },
          { offset: 0.55, color: 'smear', alpha: 0.85 },
          { offset: 1, color: 'smear', alpha: 1 },
        ],
      },
    ),
    fill(
      `M-18 -0.2C${pt([-10, -0.7])} ${pt([-5, -1.6])} ${pt([1.4, -1.35])}Q${pt([2.6, 0])} ${pt([1.4, 1.35])}C${pt([-5, 1.5])} ${pt([-10, 0.6])} -18 -0.2Z`,
      'smearHi',
    ),
    fill(
      tapered([-26, -2.9], [-14, -3.3], [-5, -3.1], 0.42) + tapered([-22, 3.0], [-12, 3.5], [-3, 3.1], 0.42),
      'smear',
    ),
  ],
  /** Swings over his head, about his middle: forwards and up, then over, then down behind. */
  arcFront: arcSmear(16, 6, -45, 3.7),
  arcOver: arcSmear(16, -22, -92, 3.7),
  arcBack: arcSmear(16, -78, -138, 3.7),
  /** A slap down in front of him. */
  arcSlap: arcSmear(10.5, -108, -2, 3),
  /** A punch's short streaks. */
  jabSmear: [
    fill(
      `M-6.5 0C${pt([-4, -0.7])} ${pt([-1.5, -1.9])} ${pt([1, -1.75])}Q${pt([2.5, 0])} ${pt([1, 1.75])}C${pt([-1.5, 1.9])} ${pt([-4, 0.7])} -6.5 0Z`,
      'smear',
    ),
    fill(
      `M-3.4 0C${pt([-1.6, -0.5])} ${pt([-0.4, -1.1])} ${pt([1.1, -1.05])}Q${pt([2, 0])} ${pt([1.1, 1.05])}C${pt([-0.4, 1.1])} ${pt([-1.6, 0.5])} -3.4 0Z`,
      'smearHi',
    ),
  ],
  /** Low along the floor, ending at the claw. */
  skimSmear: [
    fill(
      `M-17 0.5C${pt([-10, -0.3])} ${pt([-4, -1.6])} ${pt([1, -1.5])}Q${pt([2.6, -0.4])} ${pt([1.4, 1])}C${pt([-4, 1.15])} ${pt([-10, 0.95])} -17 0.5Z`,
      'smear',
    ),
    fill(
      `M-9 0.35C${pt([-5, -0.1])} ${pt([-2, -0.9])} ${pt([1, -0.85])}Q${pt([1.9, -0.2])} ${pt([1, 0.55])}C${pt([-2, 0.75])} ${pt([-5, 0.6])} -9 0.35Z`,
      'smearHi',
    ),
  ],
  /** His fur bursting outwards round the neutral air. */
  bristleRing: (() => {
    const spikes = (count: number, r0: number, r1: number, turn: number, w: number) =>
      range(count)
        .map((i) => {
          const a = turn + (i / count) * 360;
          const r = r1 * (1 + 0.08 * jit(i));
          return `M${pt(polar(r0, a - w))}L${pt(polar(r, a))}L${pt(polar(r0, a + w))}Z`;
        })
        .join('');
    return [fill(spikes(14, 6.2, 9.1, 6, 5), 'smear'), fill(spikes(14, 6.4, 8.1, 6, 2.6), 'smearHi')];
  })(),
};
