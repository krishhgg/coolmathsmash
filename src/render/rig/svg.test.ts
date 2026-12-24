import { describe, expect, it } from 'vitest';
import { allFighters } from '../../fighters/registry';
import { fighterCostumes, fighterIcon, selectableFighterIds } from '../../session/roster';
import { evenOdd } from './geometry';
import { scopeSvgIds, symbolsToSvg } from './svg';
import type { ArtSymbol, Palette } from './types';

function gradientIds(markup: string): string[] {
  return Array.from(
    markup.matchAll(/<(?:linear|radial)Gradient\b[^>]*\bid=["']([^"']+)["']/gi),
    (m) => m[1]!,
  );
}

function urlRefs(markup: string): string[] {
  return Array.from(markup.matchAll(/\burl\(\s*["']?#([^)"'\s]+)["']?\s*\)/g), (m) => m[1]!);
}

describe('symbolsToSvg gradient ids', () => {
  const ballA: Record<string, ArtSymbol> = {
    body: [
      {
        d: 'M-5 0 C-5 -5 5 -5 5 0 C5 5 -5 5 -5 0 Z',
        fill: {
          type: 'radial',
          cx: -1,
          cy: -1,
          r: 5,
          stops: [
            { offset: 0, color: 'hi' },
            { offset: 1, color: 'base' },
          ],
        },
      },
    ],
  };
  const ballB: Record<string, ArtSymbol> = {
    body: [
      {
        d: 'M-4 -4 L4 -4 L4 4 L-4 4 Z',
        fill: {
          type: 'linear',
          x0: 0,
          y0: -4,
          x1: 0,
          y1: 4,
          stops: [
            { offset: 0, color: 'hi' },
            { offset: 1, color: 'base' },
          ],
        },
      },
    ],
  };
  const red: Palette = { hi: '#ff8888', base: '#cc1111' };
  const blue: Palette = { hi: '#88ccff', base: '#1144cc' };

  it('gives different drawings and different palettes disjoint gradient ids deterministically', () => {
    const svgA = symbolsToSvg(ballA, ['body'], red, [-6, -6, 12, 12]);
    const svgB = symbolsToSvg(ballB, ['body'], red, [-6, -6, 12, 12]);
    const svgABlue = symbolsToSvg(ballA, ['body'], blue, [-6, -6, 12, 12]);

    const idsA = gradientIds(svgA);
    const idsB = gradientIds(svgB);
    const idsABlue = gradientIds(svgABlue);

    expect(idsA.length).toBeGreaterThan(0);
    expect(idsB.length).toBeGreaterThan(0);
    expect(idsABlue.length).toBeGreaterThan(0);

    for (const id of idsA) {
      expect(idsB).not.toContain(id);
      expect(idsABlue).not.toContain(id);
    }
    for (const ref of urlRefs(svgA)) expect(idsA).toContain(ref);
    for (const ref of urlRefs(svgB)) expect(idsB).toContain(ref);
    for (const ref of urlRefs(svgABlue)) expect(idsABlue).toContain(ref);

    // Deterministic regardless of call order.
    expect(symbolsToSvg(ballA, ['body'], red, [-6, -6, 12, 12])).toBe(svgA);
    expect(symbolsToSvg(ballA, ['body'], blue, [-6, -6, 12, 12])).toBe(svgABlue);
  });

  it('shares no gradient id between any two fighters or two costumes of one fighter', () => {
    const ids = [...selectableFighterIds(), 'watergirl'];
    const seen = new Map<string, string>();
    let gradientFighters = 0;

    for (const fighter of ids) {
      const costumes = fighterCostumes(fighter);
      let fighterHasGradient = false;
      for (const costume of costumes) {
        const svg = fighterIcon(fighter, costume);
        expect(svg, `${fighter}/${costume}`).toBeTruthy();
        const gIds = gradientIds(svg!);
        const refs = urlRefs(svg!);
        for (const ref of refs) expect(gIds, `${fighter}/${costume} ref ${ref}`).toContain(ref);
        if (gIds.length > 0) fighterHasGradient = true;
        for (const gId of gIds) {
          const owner = `${fighter}/${costume}`;
          expect(
            seen.get(gId),
            `gradient id "${gId}" shared by ${seen.get(gId)} and ${owner}`,
          ).toBeUndefined();
          seen.set(gId, owner);
        }
      }
      if (fighterHasGradient) gradientFighters++;
    }
    expect(gradientFighters).toBeGreaterThanOrEqual(3);
  });

  it('scopes internal SVG ids without touching data-* attributes or external references', () => {
    const raw = `<svg><defs><linearGradient id="g0"/><radialGradient id = 'g1'/></defs><path data-id="g0" data-href="#g0" fill="url(#g0)" stroke="URL('#g1')"/><use href="#g0" xlink:href = "#g1"/><use href="#outside"/></svg>`;
    const scoped = scopeSvgIds(raw, 'panel 0');
    expect(scoped).toContain('id="panel-0-g0"');
    expect(scoped).toContain("id='panel-0-g1'");
    expect(scoped).toContain('data-id="g0"');
    expect(scoped).toContain('data-href="#g0"');
    expect(scoped).toContain('fill="url(#panel-0-g0)"');
    expect(scoped).toContain('stroke="url(\'#panel-0-g1\')"');
    expect(scoped).toContain('href="#panel-0-g0"');
    expect(scoped).toContain('xlink:href="#panel-0-g1"');
    expect(scoped).toContain('href="#outside"');
    expect(scopeSvgIds('<svg><circle cx="5" cy="5" r="5"/></svg>', 'p0')).toBe(
      '<svg><circle cx="5" cy="5" r="5"/></svg>',
    );
  });
});

describe('symbolsToSvg paths', () => {
  const paths = (markup: string) =>
    Array.from(markup.matchAll(/<path d="([^"]+)" fill="([^"]+)"([^>]*)/g), (m) => ({
      d: m[1]!,
      fill: m[2]!,
      line: m[3]!.includes('stroke="#112233" stroke-width="0.1"'),
    }));
  const draw = (d: string) =>
    symbolsToSvg(
      { part: [{ d, fill: 'ink', stroke: { color: 'ink', width: 0.1 } }] },
      ['part'],
      { ink: '#112233' },
      [0, 0, 9, 9],
    );
  const left = 'M0 0L2 0L2 2L0 2Z';
  const right = 'M5 0L7 0L7 2L5 2Z';
  const hole = 'M5.5 0.5L6.5 0.5L6.5 1.5L5.5 1.5Z';

  it('gives each separate piece of a fill its own element, with its holes, and strokes them last', () => {
    expect(paths(draw(left + right + hole))).toEqual([
      { d: left, fill: '#112233', line: false },
      { d: right + hole, fill: '#112233', line: false },
      { d: left + right + hole, fill: 'none', line: true },
    ]);
    expect(paths(draw(left))).toEqual([{ d: left, fill: '#112233', line: true }]);
  });

  it('strokes a fill that has a hole separately, because Pixi would cut the hole out of the stroke only', () => {
    expect(paths(draw(right + hole))).toEqual([
      { d: right + hole, fill: '#112233', line: false },
      { d: right + hole, fill: 'none', line: true },
    ]);
  });

  it('draws two pieces of about the same size that overlap, though each holds corners of the other', () => {
    const [a, b] = ['M0 0L4 0L4 4L0 4Z', 'M0.5 0.5L4.5 0.5L4.5 4.5L0.5 4.5Z'];
    expect(paths(draw(a + b))).toEqual([
      { d: a, fill: '#112233', line: false },
      { d: b, fill: '#112233', line: false },
      { d: a + b, fill: 'none', line: true },
    ]);
  });

  it("leaves no fill in a fighter's portrait that the match HUD would cut a piece out of or fill the hole of", () => {
    const wrong = Object.keys(allFighters()).flatMap((id) =>
      fighterCostumes(id).flatMap((costume) =>
        paths(fighterIcon(id, costume) ?? '')
          .filter(({ d, fill, line }) => {
            const pieces = evenOdd(d);
            return fill !== 'none' && (pieces.length > 1 || (line && pieces[0]!.length > 1));
          })
          .map(({ d }) => `${id} ${costume}: ${d.slice(0, 40)}`),
      ),
    );
    expect(wrong).toEqual([]);
  });
});
