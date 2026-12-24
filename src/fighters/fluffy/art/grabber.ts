import type { LinearGradient, PathShape } from '../../../render/rig/types';
import { TAU, ellipse, fill, poly, pt, rad, spline, stroke, type Pt } from './draw';

/**
 * The grabber: a steel claw with hinged jaws on a sprung mount, at the end of a coiled cord. The claw faces +x with its
 * hub at the origin, where the cord ends.
 */

/** Steel lit from above: a bright top edge, the base, a hard dark band and light bounced up from below. */
const steel = (x0: number, y0: number, x1: number, y1: number): LinearGradient => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: [
    { offset: 0, color: 'steelHi' },
    { offset: 0.34, color: 'steel' },
    { offset: 0.62, color: 'steelLo' },
    { offset: 1, color: 'steel' },
  ],
});

const INK = 0.44;

/** A jaw's two plates, from its hinge on the hub to its point. `s` is 1 for the lower jaw, -1 for the upper. */
interface Jaw {
  hinge: Pt;
  elbow: Pt;
  point: Pt;
  /** How far the outer plate bows away from the middle. */
  bow: number;
}

function jaw({ hinge, elbow, point, bow }: Jaw, s: 1 | -1): PathShape[] {
  const [hx, hy] = hinge;
  const [ex, ey] = elbow;
  const [px, py] = point;
  const arm = `M${pt([hx - 0.3, hy - s * 0.1])}L${pt([ex - 0.42, ey + s * 0.12])}L${pt([ex + 0.34, ey + s * 0.02])}L${pt([hx + 0.42, hy - s * 0.24])}Z`;
  const talon = `M${pt([ex - 0.34, ey + s * 0.22])}C${pt([ex + 0.5, ey + s * (0.42 + bow)])} ${pt([px - 0.35, py + s * (0.62 + bow)])} ${pt([px, py])}C${pt([px - 0.62, py + s * 0.14])} ${pt([ex + 0.75, ey - s * 0.28])} ${pt([ex + 0.18, ey - s * 0.42])}Z`;
  const [top, bottom] = [Math.min(ey, py) - 0.5, Math.max(ey, py) + 0.5];
  // The talon's lit edge, and a nick worn into it.
  const edge =
    s < 0
      ? `M${pt([ex - 0.1, ey - 0.26])}C${pt([ex + 0.5, ey - 0.38 - bow])} ${pt([px - 0.55, py - 0.52 - bow])} ${pt([px - 0.16, py - 0.12])}C${pt([px - 0.62, py - 0.3 - bow])} ${pt([ex + 0.5, ey - 0.12 - bow])} ${pt([ex - 0.1, ey - 0.26])}Z`
      : `M${pt([ex + 0.3, ey - 0.26])}C${pt([ex + 0.75, ey - 0.12])} ${pt([px - 0.62, py + 0.26])} ${pt([px - 0.1, py + 0.05])}C${pt([px - 0.6, py + 0.42])} ${pt([ex + 0.7, ey + 0.1])} ${pt([ex + 0.3, ey - 0.26])}Z`;
  return [
    stroke(arm + talon, 'line', INK),
    fill(arm, 'steelLo'),
    fill(talon, steel(0, top, 0, bottom)),
    fill(edge, 'steelHi'),
    fill(ellipse(ex, ey, 0.4, 0.4), 'line'),
    fill(ellipse(ex, ey, 0.25, 0.25), 'brass'),
    fill(ellipse(ex - 0.07, ey - 0.08, 0.1, 0.1), 'brassHi'),
  ];
}

/** The spring between the cord and the hub, `from` to `to` along x. */
function spring(from: number, to: number, turns = 4): PathShape[] {
  const step = (to - from) / turns;
  const coils = Array.from({ length: turns }, (_, i) => {
    const x = from + i * step;
    return poly([
      [x, 0.62],
      [x + step * 0.42, 0.62],
      [x + step * 1.05, -0.62],
      [x + step * 0.6, -0.62],
    ]);
  }).join('');
  return [
    fill(
      poly([
        [from - 0.1, -0.3],
        [to, -0.3],
        [to, 0.3],
        [from - 0.1, 0.3],
      ]),
      'line',
    ),
    stroke(coils, 'line', 0.34),
    fill(coils, steel(0, -0.62, 0, 0.62)),
  ];
}

/**
 * The clenched claw in flat colors, its shading drawn as shapes, for the line the renderer draws from game state
 * (`tetherLine`). Pixi needs a page to build a gradient, and that line is also built without one.
 */
export function flatClaw(): PathShape[] {
  const flat = claw(0).map((s) =>
    s.fill && typeof s.fill !== 'string' ? { ...s, fill: s.fill.stops[1]!.color } : s,
  );
  const shade = [
    // Under the upper jaw, under the lower one and along the bottom of the hub.
    `M${pt([1.94, -0.13])}C${pt([1.38, -0.26])} ${pt([1.1, -0.88])} ${pt([0.53, -0.74])}C${pt([1, -1.12])} ${pt([1.5, -0.66])} ${pt([1.94, -0.13])}Z`,
    `M${pt([0.06, 1.4])}C${pt([0.85, 1.96])} ${pt([1.65, 1.12])} ${pt([1.96, 0.16])}C${pt([1.5, 0.94])} ${pt([0.85, 1.6])} ${pt([0.06, 1.4])}Z`,
  ].join('');
  const under = `M${pt([-0.86, 0.26])}C${pt([-0.6, 1.1])} ${pt([0.6, 1.1])} ${pt([0.86, 0.26])}C${pt([0.5, 0.74])} ${pt([-0.5, 0.74])} ${pt([-0.86, 0.26])}Z`;
  return [...flat, fill(shade, 'steelLo'), fill(under, 'brassLo')];
}

/** The hub the jaws hinge on: painted brass, chipped, with a bolt through it. */
const hub: PathShape[] = [
  fill(ellipse(0, 0, 1.13, 1.13), 'line'),
  fill(ellipse(0, 0, 0.9, 0.9), {
    type: 'linear',
    x0: -0.5,
    y0: -0.8,
    x1: 0.5,
    y1: 0.8,
    stops: [
      { offset: 0, color: 'brassHi' },
      { offset: 0.4, color: 'brass' },
      { offset: 1, color: 'brassLo' },
    ],
  }),
  fill(
    `M${pt([0.32, 0.72])}L${pt([0.66, 0.5])}L${pt([0.42, 0.4])}L${pt([0.22, 0.52])}ZM${pt([-0.72, 0.2])}L${pt([-0.5, 0.12])}L${pt([-0.56, 0.36])}Z`,
    'steelLo',
  ),
  fill(ellipse(0, 0, 0.44, 0.44), 'line'),
  fill(ellipse(0, 0, 0.3, 0.3), 'steel'),
  fill(
    poly([
      [-0.22, -0.1],
      [0.2, -0.02],
      [0.2, 0.08],
      [-0.22, 0],
    ]),
    'line',
  ),
];

/** The claw. `gape` opens the jaws from 0, clenched into a knuckled ball, to 1, wide open. */
export function claw(gape: number): PathShape[] {
  const at = (shut: number, wide: number) => shut + (wide - shut) * gape;
  const side = (s: 1 | -1): Jaw => ({
    hinge: [0.12, s * 0.5],
    elbow: [at(0.35, 0.72), s * at(1.16, 1.42)],
    point: [at(2.0, 2.75), s * at(0.12, 1.12)],
    bow: at(0.42, 0.3),
  });
  // The third jaw faces us, foreshortened.
  const middle = spline([
    [0.2, -0.34],
    [at(1.3, 1.5), -0.36],
    [at(1.9, 2.05), 0],
    [at(1.3, 1.5), 0.36],
    [0.2, 0.34],
  ]);
  return [
    ...spring(-2.5, -0.8),
    ...jaw(side(1), 1),
    stroke(middle, 'line', INK),
    fill(middle, steel(0, -0.4, 0, 0.45)),
    ...jaw(side(-1), -1),
    ...hub,
  ];
}

/** Two drawings of the clenched claw spinning on its cord, blurred into rings. */
export function spinning(turn: number): PathShape[] {
  const blade = (deg: number) => {
    const p = (r: number, a: number): Pt => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
    return `M${pt(p(0.8, deg - 26))}Q${pt(p(1.7, deg - 20))} ${pt(p(1.62, deg + 30))}Q${pt(p(1.25, deg + 12))} ${pt(p(0.8, deg + 26))}Z`;
  };
  const blades = [0, 90, 180, 270].map((d) => blade(d + turn)).join('');
  return [
    fill(ellipse(0, 0, 1.62, 1.62), {
      type: 'radial',
      cx: 0,
      cy: 0,
      r: 1.62,
      stops: [
        { offset: 0, color: 'steelHi', alpha: 0.9 },
        { offset: 0.72, color: 'steelHi', alpha: 0.45 },
        { offset: 1, color: 'steelHi', alpha: 0 },
      ],
    }),
    stroke(blades, 'line', 0.36),
    fill(blades, steel(-0.6, -1.4, 0.6, 1.4)),
    ...hub,
  ];
}

/** Half the cord's thickness. */
const THICK = 0.25;

/**
 * The cord, one unit long along +x so its bone's x scale is its length. It is a coil of `turns` turns: the strands in
 * front run up over the ones behind, and pulling the cord long opens them out. `slack` waves the whole cord, by units.
 */
export function cord(turns: number, slack = 0, waves = 2): PathShape[] {
  const per = 10;
  const steps = turns * per;
  const reach = 0.42;
  const middle = (t: number) => (slack ? slack * Math.sin(Math.PI * t) * Math.sin(TAU * waves * t) : 0);
  const y = (i: number) => {
    const t = i / steps;
    const fade = Math.min(1, t * turns * 0.8, (1 - t) * turns * 0.8);
    return middle(t) - reach * fade * Math.cos((TAU * i) / per);
  };
  const strip = (i0: number, i1: number, half: number, shift = 0) => {
    const up: Pt[] = [];
    const down: Pt[] = [];
    for (let i = i0; i <= i1; i++) {
      up.push([i / steps, y(i) - half + shift]);
      down.unshift([i / steps, y(i) + half + shift]);
    }
    return poly([...up, ...down]);
  };
  const each = (from: number, to: number, half: number, shift = 0) =>
    Array.from({ length: turns }, (_, k) => strip(k * per + from, k * per + to, half, shift)).join('');
  /** The steel cable the coil is wound on, which shows between its turns when it is pulled out. */
  const cable = (half: number) => {
    const points = slack ? Array.from({ length: 41 }, (_, i) => i / 40) : [0, 1];
    return poly([
      ...points.map((t): Pt => [t, middle(t) - half]),
      ...points.reverse().map((t): Pt => [t, middle(t) + half]),
    ]);
  };
  return [
    fill(cable(0.24), 'line'),
    fill(strip(0, steps, THICK + 0.24), 'line'),
    fill(strip(0, steps, THICK), 'cordLo'),
    // The rising half of each turn is the strand in front.
    fill(each(5, 10, THICK), 'cord'),
    fill(each(6, 10, 0.07, -0.09), 'cordHi'),
  ];
}
