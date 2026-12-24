import type { ArtSymbol, Paint, PathShape } from '../../../render/rig/types';
import { arcPoints, blob, brush, ellipse, lune, type Pt } from './draw';

/**
 * Red Ball's body: glossy rubber, lit from the upper left. The parts that belong to the light (shadow, bounce, rim and
 * window highlight) hang from the `core` bone and never turn. The parts that belong to the rubber (the seam, the back
 * panel and the valve) hang from `spin` and turn with the face, so a rolling ball rolls under a light that stays put.
 *
 * Every body shape is drawn 10.5 units across and 10.5 tall round the ball's centre, so any of them can stand in for
 * another at the same squash.
 */

/** Ball radius: about 10.5 units across, ink included. */
export const R = 5.25;
/** The rubber inside the ink. Moved up and left of the middle, so the line is thin in the light and heavy in shade. */
export const IN = 4.79;
const SHIFT: Pt = [-0.09, -0.1];

export const fill = (d: string, paint: Paint): PathShape => ({ d, fill: paint });
export const line = (d: string, width = 0.28, color = 'line'): PathShape => ({ d, stroke: { color, width } });

/** A flat see-through color: palettes hold only opaque ones. */
export const tint = (color: string, alpha: number): Paint => ({
  type: 'linear',
  x0: 0,
  y0: -5,
  x1: 0,
  y1: 5,
  stops: [
    { offset: 0, color, alpha },
    { offset: 1, color, alpha },
  ],
});

/** A color that fades along a line from (x0, y0) to (x1, y1), as [offset, alpha] stops. */
export const fade = (
  color: string,
  [x0, y0]: Pt,
  [x1, y1]: Pt,
  stops: readonly (readonly [number, number])[],
): Paint => ({
  type: 'linear',
  x0,
  y0,
  x1,
  y1,
  stops: stops.map(([offset, alpha]) => ({ offset, color, alpha })),
});

/** A superellipse round (cx, cy): n = 2 is an ellipse, 4 nearly a box. `ryUp` and `ryDown` shape the two halves. */
function rounded(cx: number, cy: number, rx: number, up: [number, number], down: [number, number]): Pt[] {
  return Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const [ry, n] = s < 0 ? up : down;
    const e = 2 / n;
    return [cx + rx * Math.sign(c) * Math.abs(c) ** e, cy + ry * Math.sign(s) * Math.abs(s) ** e] as Pt;
  });
}

const scaled = (points: readonly Pt[], k: number, [dx, dy]: Pt = [0, 0]): Pt[] =>
  points.map(([x, y]) => [x * k + dx, y * k + dy]);

/** The round ball. */
const BALL = rounded(0, 0, 1, [1, 2], [1, 2]);
/** Pressed onto the floor: a flat foot, sides bulging out low down, still round on top. */
const BUN = rounded(0, 0.2, 1, [1.2, 2.1], [0.8, 3.3]);
/** The Cube Squash box, and the Evil Box. */
const CUBE = rounded(0, 0, 1, [1, 3.4], [1, 3.4]);

const RUBBER: Paint = {
  type: 'radial',
  cx: -1.9,
  cy: -2.3,
  r: 7.4,
  stops: [
    { offset: 0, color: 'bodyHi' },
    { offset: 0.3, color: 'body' },
    { offset: 0.72, color: 'body' },
    { offset: 1, color: 'bodyLo' },
  ],
};

/** The soft glow round the window, under the face so it never fogs his brow. */
const GLOW: PathShape = fill(lune(scaled(BALL, IN, SHIFT), [1.5, 1.8], 0.94, 0.985), {
  type: 'radial',
  cx: -2.3,
  cy: -2.9,
  r: 2.7,
  stops: [
    { offset: 0, color: 'shine', alpha: 0.45 },
    { offset: 1, color: 'shine', alpha: 0 },
  ],
});

interface Body {
  line: PathShape[];
  fill: PathShape[];
  shade: PathShape[];
}

/** The ink, the rubber and the light on one body outline (1 unit in radius). */
function body(outline: readonly Pt[]): Body {
  const rubber = scaled(outline, IN);
  return {
    line: [fill(blob(scaled(outline, R)), 'line')],
    fill: [fill(blob(scaled(outline, IN, SHIFT)), RUBBER)],
    shade: [
      // The form shadow: a crisp edge, deepest just inside it, letting up towards the floor's bounce light.
      fill(lune(scaled(rubber, 1, SHIFT), [-0.86, -1.12], 0.985, 0.995), {
        type: 'radial',
        cx: -0.95,
        cy: -1.2,
        r: 6.4,
        stops: [
          { offset: 0.7, color: 'shadow', alpha: 0.85 },
          { offset: 0.86, color: 'shadow', alpha: 0.62 },
          { offset: 1, color: 'bounce', alpha: 0.75 },
        ],
      }),
      // The thin cool rim, low on the right.
      fill(
        lune(scaled(rubber, 1, SHIFT), [-0.24, -0.13], 0.968, 0.96),
        fade(
          'rim',
          [1.2, 5],
          [4.6, -2],
          [
            [0, 0],
            [0.3, 0.95],
            [0.75, 0.95],
            [1, 0.2],
          ],
        ),
      ),
      GLOW,
    ],
  };
}

const round = body(BALL);
const bun = body(BUN);
const cube = body(CUBE);

/** The window reflected in the rubber: two panes bent round the ball, the glow about them and a stray glint. */
function windowPane(a0: number, a1: number, r0: number, r1: number): string {
  const out = arcPoints(-0.1, -0.1, r1, r1, a0, a1, 5);
  const back = arcPoints(-0.1, -0.1, r0, r0, a1 - 1.5, a0 + 1.5, 5);
  const smooth = (p: readonly Pt[]) => brushless(p);
  return `${smooth(out)} L${smooth(back).slice(1)} Z`;
}
/** An open spline without a brush: path data through `points`. */
function brushless(points: readonly Pt[]): string {
  const f = (v: number) => String(Math.round(v * 1000) / 1000);
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  let d = `M ${f(points[0]![0])} ${f(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += ` C ${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)}`;
    d += ` ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const ballShine: PathShape[] = [
  fill(windowPane(212, 234, 3.7, 4.42), 'shine'),
  fill(windowPane(237.5, 250, 3.78, 4.42), 'shine'),
  fill(ellipse(-4.32, -1.2, 0.16, 0.36, 14), 'shine'),
];

/**
 * The rubber's own marks, which turn with him: the back panel in a deeper red, the moulded groove that closes it with a
 * lit lip beside it, and the valve he is pumped up through.
 */
const seam: PathShape[] = [
  fill(
    `M 0.35 -4.74${' '}C -3.1 -3.9 -4.05 -1.7 -4.05 0 C -4.05 1.7 -3.1 3.9 0.35 4.74 C -2.9 5 -4.83 2.5 -4.83 0 C -4.83 -2.5 -2.9 -5 0.35 -4.74 Z`,
    'panel',
  ),
  fill(
    brush(
      [
        [0.35, -4.72],
        [-2.2, -3.55],
        [-3.75, -1.6],
        [-4.05, 0],
        [-3.75, 1.6],
        [-2.2, 3.55],
        [0.35, 4.72],
      ],
      0.26,
      0.12,
      0.12,
    ),
    'groove',
  ),
  // The lit lip of the groove.
  fill(
    brush(
      [
        [-1.85, -3.55],
        [-3.42, -1.6],
        [-3.74, 0],
        [-3.42, 1.6],
        [-1.85, 3.55],
      ],
      0.15,
      0.4,
      0.4,
    ),
    tint('bodyHi', 0.75),
  ),
  // The valve he is pumped up through.
  fill(ellipse(-4.42, 0.55, 0.2, 0.42, 4), 'groove'),
];

/** Heat coming up through the rubber from the middle while he charges; it fades out inside any body's outline. */
const heat: PathShape[] = [
  fill(ellipse(0, 0, 4.7), {
    type: 'radial',
    cx: 0,
    cy: 0,
    r: 4.7,
    stops: [
      { offset: 0, color: 'hot', alpha: 1 },
      { offset: 0.45, color: 'smearHi', alpha: 0.95 },
      { offset: 0.8, color: 'smearHi', alpha: 0.5 },
      { offset: 1, color: 'smearHi', alpha: 0 },
    ],
  }),
];

export const bodies: Record<string, ArtSymbol> = {
  ballLine: round.line,
  ballFill: round.fill,
  ballShade: round.shade,
  ballShine,
  bunLine: bun.line,
  bunFill: bun.fill,
  bunShade: bun.shade,
  heat,
  cubeLine: cube.line,
  cubeFill: cube.fill,
  cubeShade: cube.shade,
  seam,
};
