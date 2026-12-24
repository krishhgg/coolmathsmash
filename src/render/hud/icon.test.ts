import {
  DOMAdapter,
  FillGradient,
  GraphicsContext,
  GraphicsPath,
  type FillInstruction,
  type Graphics,
  type Polygon,
} from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { allFighters } from '../../fighters/registry';
import { fighterCostumes, fighterIcon } from '../../session/roster';
import { symbolsToSvg } from '../rig/svg';
import { iconView, markStops, restoreStops, smoothIcon, wholeLines } from './icon';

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

describe('iconView', () => {
  const svg = `<svg viewBox="-3.6 -3.6 7.2 7.2"><path d="${round(3)}" fill="#ffcc00"/><path d="M0 0L1 1M2 0L3 1" fill='none' stroke="#000000" stroke-width="0.4" fill-rule='evenodd'/></svg>`;

  it('smooths the curves and keeps the lines of the icon it returns', () => {
    const { context, alpha } = iconView(svg, 84.6).children[0] as Graphics;
    const [fill, line] = context.instructions as [FillInstruction, FillInstruction];
    expect(deepestCut(fill.data.path, 3) * (84.6 / 7.2)).toBeLessThan(1 / 3);
    expect(line.data.hole).toBeUndefined();
    expect(alpha).toBe(1);
  });

  it('fades the shapes and not the view', () => {
    const view = iconView(svg, 24, 0.2);
    expect(view.alpha).toBe(1);
    expect(view.children[0]!.alpha).toBe(0.2);
  });
});

describe('restoreStops', () => {
  it('gives a gradient that fades to nothing its opacity back and paints its texture again', () => {
    const glow = {
      type: 'radial' as const,
      cx: 0,
      cy: 0,
      r: 2,
      stops: [
        { offset: 0, color: 'glow' },
        { offset: 0.5, color: '#ffffff', alpha: 0.4 },
        { offset: 1, color: 'glow', alpha: 0 },
      ],
    };
    const svg = symbolsToSvg(
      { glow: [{ d: round(2), fill: glow }] },
      ['glow'],
      { glow: '#ff8800' },
      [-2, -2, 4, 4],
    );
    const { marked, colors } = markStops(svg);
    expect(colors).toEqual(['#ff8800ff', '#ffffff66', '#ff880000']);
    const read = [...marked.matchAll(/stop-color="([^"]*)" offset="([^"]*)"/g)];
    expect(read).toHaveLength(3);

    // Node has no canvas for a gradient's texture, so a stand-in notes the colors each one is painted with.
    const painted: string[][] = [];
    const adapter = DOMAdapter.get();
    const context2d = {
      createRadialGradient: () => {
        const stops: string[] = [];
        painted.push(stops);
        return { addColorStop: (_: number, color: string) => stops.push(color) };
      },
      fillRect: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
    };
    DOMAdapter.set({
      ...adapter,
      createCanvas: (width = 1, height = 1) =>
        ({ width, height, getContext: () => context2d }) as unknown as ReturnType<
          typeof adapter.createCanvas
        >,
    });
    try {
      // As Pixi's SVG reader builds it: one gradient, here on two shapes, from the stops' colors alone.
      const gradient = new FillGradient({
        type: 'radial',
        center: { x: 0, y: 0 },
        outerRadius: 2,
        textureSpace: 'global',
        colorStops: read.map((m) => ({ offset: Number(m[2]), color: m[1]! })),
      });
      const context = new GraphicsContext()
        .path(new GraphicsPath(round(2)))
        .fill({ fill: gradient })
        .path(new GraphicsPath(round(1)))
        .fill({ fill: gradient });
      restoreStops(context, colors);
      expect(gradient.colorStops.map((s) => s.color)).toEqual(colors);
      expect(painted).toHaveLength(2);
      expect(painted[1]).toEqual(colors);
      for (const step of context.instructions as FillInstruction[])
        expect(step.data.style.texture).toBe(gradient.texture);
    } finally {
      DOMAdapter.set(adapter);
    }
  });

  it('reads opacity in percent, colors from a style and a stop without a color, which is black', () => {
    const stops = (svg: string) => markStops(svg).colors;
    expect(stops('<stop offset="0" stop-opacity="50%" stop-color="#ff0000"/>')).toEqual(['#ff000080']);
    expect(stops(`<stop offset='0' style='stop-color:#00ff00;stop-opacity:0'/>`)).toEqual(['#00ff0000']);
    const { marked, colors } = markStops(
      '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-opacity="0"></stop>',
    );
    expect(colors).toEqual(['#ff0000ff', '#00000000']);
    expect(marked).toBe(
      '<stop stop-color="#000000" offset="0"/><stop stop-color="#000001" offset="1" stop-opacity="0"></stop>',
    );
  });

  it('leaves an icon without see-through stops as it is', () => {
    const svg = '<svg><stop offset="0" stop-color="#ff0000"/></svg>';
    expect(markStops(svg)).toEqual({ marked: svg, colors: [] });
  });
});
