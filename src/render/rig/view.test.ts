import {
  GraphicsPath,
  type Container,
  type FillInstruction,
  type Graphics,
  type GraphicsContext,
  type Polygon,
} from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { art as duckArt } from '../../fighters/duck/art';
import { art as watergirlArt } from '../../fighters/watergirl/art';
import { art as wheelyArt } from '../../fighters/wheely/art';
import { MAX_ZOOM } from '../camera';
import { flattenPath, pointToSegmentSq } from './geometry';
import type { FighterArt, PathShape } from './types';
import { CURVE_ERROR, createRigView, propView, rigPath, symbolContext } from './view';

const K = 0.5523;
/** A circle as four curves, the fewest an artist would draw it with. */
const round = (R: number) =>
  `M${R} 0C${R} ${K * R} ${K * R} ${R} 0 ${R}C${-K * R} ${R} ${-R} ${K * R} ${-R} 0` +
  `C${-R} ${-K * R} ${-K * R} ${-R} 0 ${-R}C${K * R} ${-R} ${R} ${-K * R} ${R} 0Z`;

/** The furthest any straight edge Pixi draws for `d` cuts inside radius `r`. */
function deepestCut(d: string, r: number, scale: number): number {
  const shape = rigPath(d, scale).shapePath.shapePrimitives[0]!.shape as Polygon;
  const p = shape.points;
  let cut = 0;
  for (let i = 0; i + 3 < p.length; i += 2)
    cut = Math.max(cut, r - Math.hypot((p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2));
  return cut;
}

describe('rigPath', () => {
  it('keeps a round head within a third of a pixel of round, in a match and enlarged', () => {
    // Pixi's default already passes for a head (3) at match size, and misses by half a pixel for a hand (1.4).
    for (const r of [3, 1.4])
      for (const scale of [MAX_ZOOM, 12, 40])
        expect(deepestCut(round(r), r, scale) * scale, `radius ${r}, ${scale} px per unit`).toBeLessThan(
          1 / 3,
        );
  });

  it('spends more points on a bigger drawing, and none extra in a match', () => {
    const points = (scale: number) =>
      (rigPath(round(3), scale).shapePath.shapePrimitives[0]!.shape as Polygon).points.length;
    expect(points(40)).toBeGreaterThan(points(MAX_ZOOM));
    expect(rigPath(round(3)).instructions).toEqual(rigPath(round(3), MAX_ZOOM).instructions);
  });

  it('does the same for quadratic curves', () => {
    // A quadratic arch 2 units high: its flattened edges stay close to y = 2 - x * x / 2.
    const shape = rigPath('M-2 0Q0 4 2 0Z', 12).shapePath.shapePrimitives[0]!.shape as Polygon;
    const p = shape.points;
    let gap = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [x, y] = [(p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2];
      if (y > 0.05) gap = Math.max(gap, 2 - (x * x) / 2 - y);
    }
    expect(p.length).toBeGreaterThan(12);
    expect(gap).toBeLessThan(0.03);
  });
});

/** How many numbers the first filled outline of `context` takes. */
const outlinePoints = (context: GraphicsContext) =>
  ((context.instructions[0] as FillInstruction).data.path.shapePath.shapePrimitives[0]!.shape as Polygon)
    .points.length;
const drawnBy = (view: { container: Container }) => (view.container.children[0] as Graphics).context;

describe('shared drawings', () => {
  const symbols = { dot: [{ d: round(1), fill: 'a' }] };
  const [red, blue] = [{ a: '#ff0000' }, { a: '#0000ff' }];
  const art: FighterArt = {
    height: 2,
    icon: '',
    rig: {
      bones: [{ name: 'root', x: 0, y: 0 }],
      slots: [{ name: 'dot', bone: 'root', symbol: 'dot' }],
      symbols,
    },
    clips: { idle: { length: 1, keys: [{ frame: 0, pose: {} }] } },
    palettes: { default: red, blue },
  };

  it('are one per costume and size, with more points on a bigger one', () => {
    const match = symbolContext(symbols, 'dot', red);
    expect(symbolContext(symbols, 'dot', red, MAX_ZOOM)).toBe(match);
    expect(symbolContext(symbols, 'dot', blue)).not.toBe(match);
    expect(outlinePoints(symbolContext(symbols, 'dot', red, 40))).toBeGreaterThan(outlinePoints(match));
  });

  it('follow a fighter through a costume change', () => {
    const view = createRigView(art);
    expect(drawnBy(view)).toBe(symbolContext(symbols, 'dot', red));
    view.setPalette('blue');
    expect(drawnBy(view)).toBe(symbolContext(symbols, 'dot', blue));
  });

  it('count the size a prop is scaled to', () => {
    const view = propView(art, { symbols, symbol: 'dot', scale: 3 }, 'default', undefined, 10);
    expect(drawnBy(view)).toBe(symbolContext(symbols, 'dot', red, 30));
  });

  it('pick a finer cached context when a bone magnifies a symbol', () => {
    const stretched: FighterArt = {
      ...art,
      clips: {
        idle: { length: 1, keys: [{ frame: 0, pose: {} }] },
        big: { length: 1, keys: [{ frame: 0, pose: { root: { sx: 4, sy: 1 } } }] },
      },
    };
    const view = createRigView(stretched, 'default', MAX_ZOOM);
    expect(drawnBy(view)).toBe(symbolContext(symbols, 'dot', red, MAX_ZOOM));
    view.pose('big', 0, 0);
    expect(drawnBy(view)).toBe(symbolContext(symbols, 'dot', red, MAX_ZOOM * 4));
  });
});

type CubicSeg = [number, number, number, number, number, number, number, number];

/** Dense points sampled along a sequence of cubic Béziers. */
function denseCubics(segs: readonly CubicSeg[], perSeg = 200): number[] {
  const pts: number[] = [];
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of segs) {
    for (let i = 0; i <= perSeg; i++) {
      const t = i / perSeg;
      const u = 1 - t;
      pts.push(
        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      );
    }
  }
  return pts;
}

/** Max distance from any point in `samples` to the polyline `poly`, and from any step midpoint of `poly` to `samples`. */
function maxStepDeviation(samples: readonly number[], poly: readonly number[]): number {
  let worst = 0;
  for (let p = 0; p < samples.length; p += 2) {
    const x = samples[p]!;
    const y = samples[p + 1]!;
    let best = Infinity;
    for (let i = 0; i + 3 < poly.length; i += 2) {
      const d = pointToSegmentSq(x, y, poly[i]!, poly[i + 1]!, poly[i + 2]!, poly[i + 3]!);
      if (d < best) best = d;
    }
    if (best > worst) worst = best;
  }
  for (let i = 0; i + 3 < poly.length; i += 2) {
    const mx = (poly[i]! + poly[i + 2]!) * 0.5;
    const my = (poly[i + 1]! + poly[i + 3]!) * 0.5;
    let best = Infinity;
    for (let p = 0; p + 3 < samples.length; p += 2) {
      const d = pointToSegmentSq(mx, my, samples[p]!, samples[p + 1]!, samples[p + 2]!, samples[p + 3]!);
      if (d < best) best = d;
    }
    if (best > worst) worst = best;
  }
  return Math.sqrt(worst);
}

/** Pixi's own smoothed path at the same tolerance and scale, for point-count comparison. */
function pixiPath(d: string, scale: number): GraphicsPath {
  const path = new GraphicsPath(d);
  const smoothness = 1 - Math.min(0.5, CURVE_ERROR / scale);
  for (const { action, data } of path.instructions) {
    if (action === 'bezierCurveTo') data[6] = smoothness;
    else if (action === 'quadraticCurveTo') data[4] = smoothness;
  }
  return path;
}

describe('curve flattening', () => {
  it('emits only straight steps and preserves closed vs open subpaths', () => {
    const closed = rigPath(round(3), MAX_ZOOM);
    expect(
      closed.instructions.every(
        (i) => i.action === 'moveTo' || i.action === 'lineTo' || i.action === 'closePath',
      ),
    ).toBe(true);
    expect((closed.shapePath.shapePrimitives[0]!.shape as Polygon).closePath).toBe(true);

    const open = rigPath('M0 0C1 2 3 2 4 0', MAX_ZOOM);
    expect(open.instructions.every((i) => i.action === 'moveTo' || i.action === 'lineTo')).toBe(true);
    expect((open.shapePath.shapePrimitives[0]!.shape as Polygon).closePath).toBe(false);
  });

  it('preserves tiny closed loops, curves after closePath, and non-finite scales', () => {
    // Tiny closed circle, open loop, and near-closed loop must keep interior vertices (no dropped stroke or NaN).
    const tinyCircle = rigPath(round(0.008), MAX_ZOOM).shapePath.shapePrimitives;
    expect(tinyCircle.length).toBe(1);
    expect((tinyCircle[0]!.shape as Polygon).points.length).toBeGreaterThanOrEqual(6);

    const openLoop = rigPath('M0 0C0.005 0.005 -0.005 0.005 0 0', MAX_ZOOM).shapePath.shapePrimitives;
    expect(openLoop.length).toBe(1);
    expect((openLoop[0]!.shape as Polygon).points.length).toBeGreaterThanOrEqual(6);

    const nearClosed = rigPath('M0 0C0.00005 0.005 0.00005 0.005 0.00005 0Z', MAX_ZOOM).shapePath
      .shapePrimitives;
    expect(nearClosed.length).toBe(1);
    expect((nearClosed[0]!.shape as Polygon).points.length).toBeGreaterThanOrEqual(6);

    // Curve immediately following closePath starts at the prior subpath's start (1, 2), not its end (5, 2).
    const chained = rigPath('M1 2C2 4 4 4 5 2ZC2 0 4 0 5 2Z', MAX_ZOOM).shapePath.shapePrimitives;
    expect(chained.length).toBe(2);
    const secondPts = (chained[1]!.shape as Polygon).points;
    expect(secondPts.slice(0, 2)).toEqual([1, 2]);

    // Non-finite scale falls back cleanly to MAX_ZOOM instead of collapsing or hanging.
    expect(rigPath(round(3), NaN).instructions).toEqual(rigPath(round(3), MAX_ZOOM).instructions);
    expect(rigPath(round(3), Infinity).instructions).toEqual(rigPath(round(3), MAX_ZOOM).instructions);
  });

  it('keeps every step within tolerance for a circle, a sharp notch, a very short curve and an S curve', () => {
    const R = 3;
    const circleSegs: CubicSeg[] = [
      [R, 0, R, K * R, K * R, R, 0, R],
      [0, R, -K * R, R, -R, K * R, -R, 0],
      [-R, 0, -R, -K * R, -K * R, -R, 0, -R],
      [0, -R, K * R, -R, R, -K * R, R, 0],
    ];
    const cases: [string, string, CubicSeg[]][] = [
      ['circle', round(R), circleSegs],
      [
        'sharp V notch',
        'M0 0C0.4 0.3 0.8 0.4 1 0C1.2 0.4 1.6 0.3 2 0',
        [
          [0, 0, 0.4, 0.3, 0.8, 0.4, 1, 0],
          [1, 0, 1.2, 0.4, 1.6, 0.3, 2, 0],
        ],
      ],
      ['hairpin notch', 'M0 0C4 0.04 4 -0.04 0 0.08', [[0, 0, 4, 0.04, 4, -0.04, 0, 0.08]]],
      ['very short curve', 'M0 0C0.01 0.01 0.02 0.01 0.03 0', [[0, 0, 0.01, 0.01, 0.02, 0.01, 0.03, 0]]],
      ['S curve', 'M0 0C1 3 3 -3 4 0', [[0, 0, 1, 3, 3, -3, 4, 0]]],
    ];

    for (const [label, d, segs] of cases) {
      const samples = denseCubics(segs);
      for (const scale of [MAX_ZOOM, 12, 30]) {
        const poly = (rigPath(d, scale).shapePath.shapePrimitives[0]!.shape as Polygon).points;
        expect(maxStepDeviation(samples, poly) * scale, `${label} at scale ${scale}`).toBeLessThanOrEqual(
          CURVE_ERROR * 1.02,
        );
      }
    }

    // A very short curve at match zoom becomes a single straight segment instead of Pixi's split.
    const tinyPath = rigPath('M0 0C0.01 0.01 0.02 0.01 0.03 0', MAX_ZOOM);
    const tiny = (tinyPath.shapePath.shapePrimitives[0]!.shape as Polygon).points;
    expect(tiny).toEqual([0, 0, 0.03, 0]);
  });

  it('takes fewer points for a circle than Pixi at the same scale', () => {
    for (const r of [1.4, 3]) {
      const d = round(r);
      for (const scale of [MAX_ZOOM, 12, 30]) {
        const ours = (rigPath(d, scale).shapePath.shapePrimitives[0]!.shape as Polygon).points.length;
        const pixi = (pixiPath(d, scale).shapePath.shapePrimitives[0]!.shape as Polygon).points.length;
        expect(ours, `radius ${r} at scale ${scale}`).toBeLessThan(pixi);
      }
    }
  });

  it('flattens tapered shading strips from Duck, Watergirl and Wheely without self-crossings', () => {
    /** Area of the largest self-crossing loop in a closed polygon (same measure as shadeChecks.largestLoop). */
    const maxLoop = (raw: readonly number[]): number => {
      const p =
        raw.length >= 4 &&
        Math.abs(raw[0]! - raw[raw.length - 2]!) < 1e-9 &&
        Math.abs(raw[1]! - raw[raw.length - 1]!) < 1e-9
          ? raw.slice(0, -2)
          : raw;
      const n = p.length / 2;
      const side = (i: number, j: number, k: number) =>
        (p[2 * j]! - p[2 * i]!) * (p[2 * k + 1]! - p[2 * i + 1]!) -
        (p[2 * j + 1]! - p[2 * i + 1]!) * (p[2 * k]! - p[2 * i]!);
      const area = (from: number, to: number) => {
        let twice = 0;
        for (let i = from; i !== to; i = (i + 1) % n) twice += side(from, i, (i + 1) % n);
        return Math.abs(twice) / 2;
      };
      let worst = 0;
      for (let a = 0; a < n; a++) {
        for (let c = a + 2; c < n; c++) {
          const [b, d] = [(a + 1) % n, (c + 1) % n];
          if (d === a) continue;
          if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) {
            worst = Math.max(worst, Math.min(area(b, c), area(d, a)));
          }
        }
      }
      return worst;
    };

    const duckBody = duckArt.rig.symbols.body as PathShape[];
    const watergirlHead = watergirlArt.rig.symbols.headFront as PathShape[];
    const wheelyWingsName = wheelyArt.rig.slots.find((s) => s.name === 'wings')?.symbol;
    const wheelyWings = wheelyWingsName ? (wheelyArt.rig.symbols[wheelyWingsName] as PathShape[]) : [];
    const strips: [string, string][] = [
      ['duck belly highlight', duckBody.find((s) => s.fill === 'bodyHi')!.d],
      ['duck belly rim', duckBody.find((s) => s.fill === 'rim')!.d],
      ['watergirl head shade', watergirlHead.find((s) => s.fill === 'waterLo')!.d],
      ['watergirl head rim', watergirlHead.find((s) => s.fill === 'rim')!.d],
      ...wheelyWings
        .filter((s) => s.fill === 'paintHi' || s.fill === 'shine')
        .slice(0, 2)
        .map((s, i): [string, string] => [`wheely strip ${i}`, s.d]),
    ];
    expect(strips.length).toBeGreaterThanOrEqual(5);

    for (const [label, d] of strips) {
      const inputLoop = Math.max(0, ...flattenPath(d, 32).map(maxLoop));
      for (const scale of [MAX_ZOOM, 30]) {
        const prims = rigPath(d, scale).shapePath.shapePrimitives;
        for (const prim of prims) {
          const got = maxLoop((prim.shape as Polygon).points);
          // Flattening must not amplify any tip touch in the input Catmull-Rom strip or fold a tip over.
          expect(got, `${label} at scale ${scale}`).toBeLessThanOrEqual(inputLoop + 1e-4);
          expect(got, `${label} at scale ${scale}`).toBeLessThan(0.002);
        }
      }
    }

    // On Wheely's concentric arch strips (whose input curves never touch), flattened paths have zero crossings.
    for (const s of wheelyWings) {
      if (s.fill !== 'paintHi' && s.fill !== 'shine') continue;
      for (const scale of [MAX_ZOOM, 30]) {
        for (const prim of rigPath(s.d, scale).shapePath.shapePrimitives) {
          expect(maxLoop((prim.shape as Polygon).points), `wheely ${s.fill} at ${scale}`).toBe(0);
        }
      }
    }
  });
});
