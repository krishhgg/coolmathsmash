import { GraphicsContext, GraphicsPath, type FillInstruction, type Polygon } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { allFighters } from '../../fighters/registry';
import { fighterCostumes, fighterIcon } from '../../session/roster';
import { smoothIcon, wholeLines } from './icon';

const K = 0.5523;
/** A circle of radius `R` as four curves. */
const round = (R: number) =>
  `M${R} 0C${R} ${K * R} ${K * R} ${R} 0 ${R}C${-K * R} ${R} ${-R} ${K * R} ${-R} 0` +
  `C${-R} ${-K * R} ${-K * R} ${-R} 0 ${-R}C${K * R} ${-R} ${R} ${-K * R} ${R} 0Z`;

/** The furthest the first shape in `path` cuts inside radius `r`, in units. */
function deepestCut(path: GraphicsPath, r: number): number {
  const { points } = path.shapePath.shapePrimitives[0]!.shape as Polygon;
  let cut = 0;
  for (let i = 0; i + 3 < points.length; i += 2)
    cut = Math.max(
      cut,
      r - Math.hypot((points[i]! + points[i + 2]!) / 2, (points[i + 1]! + points[i + 3]!) / 2),
    );
  return cut;
}

describe('smoothIcon', () => {
  /** A head with a hole and an outline that has one too, built with the calls Pixi's SVG reader makes. */
  const head = () =>
    new GraphicsContext()
      .path(new GraphicsPath(round(3), true))
      .fill('#ffcc00')
      .path(new GraphicsPath(round(1)))
      .cut()
      .beginPath()
      .path(new GraphicsPath(round(3)))
      .stroke({ color: '#000000', width: 0.4 })
      .path(new GraphicsPath(round(1)))
      .cut();

  it("keeps a portrait's fills, holes and outlines within a third of a pixel of round", () => {
    // A 7.2 unit view box on the 84.6 pixel portrait. Pixi alone cuts the head by two thirds of a pixel there.
    const scale = 84.6 / 7.2;
    const context = head();
    smoothIcon(context, scale);
    const [fill, line] = context.instructions as [FillInstruction, FillInstruction];
    expect(deepestCut(fill.data.path, 3) * scale).toBeLessThan(1 / 3);
    expect(deepestCut(fill.data.hole!, 1) * scale).toBeLessThan(1 / 3);
    expect(deepestCut(line.data.path, 3) * scale).toBeLessThan(1 / 3);
    expect(deepestCut(line.data.hole!, 1) * scale).toBeLessThan(1 / 3);
    const plain = head().instructions[0] as FillInstruction;
    expect(deepestCut(plain.data.path, 3) * scale).toBeGreaterThan(0.6);
  });

  it('spends fewer points on a stock than on a portrait', () => {
    const points = (size: number) => {
      const context = head();
      smoothIcon(context, size / 7.2);
      const { path } = (context.instructions[0] as FillInstruction).data;
      return (path.shapePath.shapePrimitives[0]!.shape as Polygon).points.length;
    };
    expect(points(24)).toBeLessThan(points(84.6));
  });
});

describe('wholeLines', () => {
  it("drops the fill rule from every line in the cast's portraits and keeps it on every fill", () => {
    const paths = Object.keys(allFighters())
      .flatMap((id) => fighterCostumes(id).map((costume) => fighterIcon(id, costume) ?? ''))
      .flatMap((svg) => [...wholeLines(svg).matchAll(/<path\b[^>]*>/g)].map((m) => m[0]));
    const lines = paths.filter((p) => p.includes(' fill="none"'));
    const fills = paths.filter((p) => !p.includes(' fill="none"') && p.includes(' fill="'));
    expect(lines.length).toBeGreaterThan(20);
    expect(lines.filter((p) => p.includes('fill-rule'))).toEqual([]);
    expect(fills.filter((p) => !p.includes('fill-rule="evenodd"'))).toEqual([]);
  });
});
