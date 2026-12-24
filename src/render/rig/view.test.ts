import type { Container, FillInstruction, Graphics, GraphicsContext, Polygon } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { MAX_ZOOM } from '../camera';
import type { FighterArt } from './types';
import { createRigView, propView, rigPath, symbolContext } from './view';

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
});
