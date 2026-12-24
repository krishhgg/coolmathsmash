import { describe, expect, it } from 'vitest';
import '../../fighters/registry';
import { fighterCostumes, fighterIcon, selectableFighterIds } from '../../session/roster';
import { SILHOUETTE_SVG } from '../art/icons';
import { framePortraitSvg, svgDrawnBounds } from './characterSelect';

function parseViewBox(markup: string): [number, number, number, number] {
  const m = /viewBox="([^"]+)"/i.exec(markup);
  expect(m).not.toBeNull();
  return m![1]!.trim().split(/\s+/).map(Number) as [number, number, number, number];
}

describe('portrait drawn-bounds framing', () => {
  it('frames every selectable fighter, Watergirl and every costume around its drawn bounds', () => {
    const ids = [...selectableFighterIds(), 'watergirl'];
    expect(ids.length).toBeGreaterThanOrEqual(13);
    for (const id of ids) {
      for (const costume of fighterCostumes(id)) {
        const raw = fighterIcon(id, costume);
        expect(raw, `${id}/${costume} icon`).toBeTruthy();
        const bounds = svgDrawnBounds(raw!);
        expect(bounds, `${id}/${costume} bounds`).not.toBeNull();
        const [x0, y0, x1, y1] = bounds!;
        const framed = framePortraitSvg(raw!);
        const [vx, vy, vw, vh] = parseViewBox(framed);
        expect(vx, `${id}/${costume} left`).toBeLessThan(x0);
        expect(vy, `${id}/${costume} top`).toBeLessThan(y0);
        expect(vx + vw, `${id}/${costume} right`).toBeGreaterThan(x1);
        expect(vy + vh, `${id}/${costume} bottom`).toBeGreaterThan(y1);
        const drawnW = x1 - x0;
        const drawnH = y1 - y0;
        // Centering and tightness: drawn art is centred in the viewBox and fills the longer axis tightly.
        expect(Math.abs(vx + vw / 2 - (x0 + x1) / 2), `${id}/${costume} cx`).toBeLessThan(0.01);
        expect(Math.abs(vy + vh / 2 - (y0 + y1) / 2), `${id}/${costume} cy`).toBeLessThan(0.01);
        expect(Math.max(drawnW / vw, drawnH / vh), `${id}/${costume} fill`).toBeGreaterThan(0.9);
      }
    }
  });

  it('trims empty vertical padding on wide icons such as Wheely', () => {
    const raw = fighterIcon('wheely')!;
    const [, , rawW, rawH] = parseViewBox(raw);
    expect(rawW / rawH).toBeCloseTo(1, 2);
    const [, , vw, vh] = parseViewBox(framePortraitSvg(raw));
    expect(vw / vh).toBeGreaterThan(1.5);
  });

  it('includes stroke half-widths and basic shapes such as SILHOUETTE_SVG', () => {
    const stroked = `<svg viewBox="0 0 100 100"><path d="M10 20 L30 40" stroke="#000" stroke-width="6"/></svg>`;
    expect(svgDrawnBounds(stroked)).toEqual([7, 17, 33, 43]);

    const silBounds = svgDrawnBounds(SILHOUETTE_SVG);
    expect(silBounds).toEqual([12, 12, 88, 100]);
    const [vx, vy, vw, vh] = parseViewBox(framePortraitSvg(SILHOUETTE_SVG));
    expect(vx).toBeLessThan(12);
    expect(vy).toBeLessThan(12);
    expect(vx + vw).toBeGreaterThan(88);
    expect(vy + vh).toBeGreaterThan(100);
  });

  it('ignores shapes inside defs and leaves transformed or empty SVGs untouched', () => {
    const withDefs = `<svg viewBox="0 0 100 100"><defs><rect x="0" y="0" width="999" height="999"/></defs><circle cx="20" cy="30" r="10"/></svg>`;
    expect(svgDrawnBounds(withDefs)).toEqual([10, 20, 30, 40]);

    const transformed = `<svg viewBox="0 0 50 50"><g transform="translate(10,10)"><circle cx="5" cy="5" r="5"/></g></svg>`;
    expect(svgDrawnBounds(transformed)).toBeNull();
    expect(framePortraitSvg(transformed)).toBe(transformed);

    const empty = `<svg viewBox="0 0 50 50"></svg>`;
    expect(svgDrawnBounds(empty)).toBeNull();
    expect(framePortraitSvg(empty)).toBe(empty);
  });
});
