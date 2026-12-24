import { describe, expect, it } from 'vitest';
import { flattenPath, shapesContain } from './geometry';
import { KEY_LIGHT, SHADE_SIDE, band, form, inked, normals, outline } from './shade';
import { gradientFaults, largestLoop, strays } from './shadeChecks';
import type { LinearGradient, PathShape, RadialGradient } from './types';

/** A circle of radius `r` about the origin, clockwise on screen, and the same one drawn the other way round. */
const K = 0.5523;
const circle = (r: number) =>
  `M${r} 0C${r} ${K * r} ${K * r} ${r} 0 ${r}C${-K * r} ${r} ${-r} ${K * r} ${-r} 0` +
  `C${-r} ${-K * r} ${-K * r} ${-r} 0 ${-r}C${K * r} ${-r} ${r} ${-K * r} ${r} 0Z`;
const reversed = (r: number) =>
  `M${r} 0C${r} ${-K * r} ${K * r} ${-r} 0 ${-r}C${-K * r} ${-r} ${-r} ${-K * r} ${-r} 0` +
  `C${-r} ${K * r} ${-K * r} ${r} 0 ${r}C${K * r} ${r} ${r} ${K * r} ${r} 0Z`;

const at = (deg: number, r: number): [number, number] => [
  r * Math.cos((deg * Math.PI) / 180),
  r * Math.sin((deg * Math.PI) / 180),
];
const covers = (d: string, [x, y]: [number, number]) => shapesContain([{ d, fill: 'x' }], x, y);

describe('shade', () => {
  it('spaces outline points evenly and points normals outwards for either drawing direction', () => {
    for (const d of [circle(3), reversed(3)]) {
      const pts = outline(d, 40);
      expect(pts).toHaveLength(40);
      const gaps = pts.map((p, i) => {
        const q = pts[(i + 1) % 40]!;
        return Math.hypot(q[0] - p[0], q[1] - p[1]);
      });
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.02);
      normals(pts).forEach(([nx, ny], i) => {
        expect((nx * pts[i]![0] + ny * pts[i]![1]) / 3).toBeGreaterThan(0.99);
      });
    }
  });

  it('puts a band on the side it faces, inside the form, and nothing on the far side', () => {
    for (const d of [circle(3), reversed(3)]) {
      const strip = band(d, { towards: SHADE_SIDE, width: 1 });
      expect(covers(strip, at(SHADE_SIDE, 2.5))).toBe(true);
      expect(covers(strip, at(SHADE_SIDE, 1.7))).toBe(false);
      expect(covers(strip, at(KEY_LIGHT, 2.9))).toBe(false);
      for (const poly of flattenPath(strip))
        for (let i = 0; i < poly.length; i += 2)
          expect(Math.hypot(poly[i]!, poly[i + 1]!)).toBeLessThan(3.02);
    }
  });

  it('stays inside a form with a sharp notch and a narrow tip', () => {
    // A long leaf with a notch cut in under its tip, and a sliver thinner than the band asked for.
    const leaf =
      'M-3.8 0C-2.9 -0.66 -1.7 -1.06 -0.6 -0.98C0.28 -0.9 0.68 -0.24 0.44 0.32' +
      'C0.16 0.9 -1 0.98 -1.9 0.8C-2.6 0.66 -3.1 0.5 -3.5 0.3L-3.16 0.14L-3.8 0Z';
    const sliver = 'M-3 0C-1 -0.25 1 -0.25 3 0C1 0.25 -1 0.25 -3 0Z';
    for (const d of [leaf, sliver])
      for (const towards of [-90, -45, 0, 45, 90, 180]) {
        const strip = band(d, { towards, width: 0.55, inset: 0.19 });
        expect(strays(strip, d), `towards ${towards}`).toBeLessThan(0.05);
      }
  });

  it('follows a sharp notch down to its corner instead of cutting across it', () => {
    // A crown of three points, whose notches fall between evenly spaced samples.
    const crown = 'M-3 3L-3 -3.1L-1.05 0L0 -3.6L1.15 0.1L3 -3.1L3 3Z';
    for (const samples of [40, 48, 56, 64])
      for (const towards of [SHADE_SIDE, 0, 180, -90]) {
        const strip = band(crown, { towards, width: 0.5, inset: 0.06, spread: 100, samples });
        expect(strays(strip, crown), `${samples} samples, towards ${towards}`).toBeLessThan(0.005);
      }
  });

  it('ends a strip where joining its edges would cut across empty space', () => {
    // Fireboy's flame lying down. The strip's inner edge doesn't fit into its narrow tips.
    const flame =
      'M-2.73 0C-2.16 -1.4 -2.16 -2.91 -1.48 -3.97Q-1.25 -3.04 -0.8 -2.75Q-0.15 -5.12 1.42 -7.59' +
      'Q1.15 -5.19 1.58 -4.03Q2.43 -4.61 3.83 -6.15Q3.26 -4.5 3.37 -3.67Q4.37 -4.27 6.15 -5.95' +
      'C5.95 -4.49 3.22 -2.22 3.5 0C3.6 1.81 1.89 3.41 0 3.41C-1.58 3.41 -2.73 1.95 -2.73 0Z';
    for (const samples of [64, 96])
      for (const towards of [SHADE_SIDE, 0, 20]) {
        const strip = band(flame, { towards, width: 0.95, inset: 0.1, spread: 100, samples });
        expect(strays(strip, flame), `${samples} samples, towards ${towards}`).toBeLessThan(0.005);
      }
  });

  it('turns a sharp corner without folding over itself', () => {
    // A box, a dome with a scalloped hem, and a slanted band, each with sharp corners on the shaded side.
    const box = 'M-2 -1L2 -1L2 1L-2 1Z';
    const dome =
      'M-3.2 0.2C-3.6 -1.8 -1.8 -3.4 0 -3.4C1.8 -3.4 3.6 -1.8 3.2 0.2C2.3 -0.3 1.6 0.3 1 -0.1' +
      'C0.4 0.35 -0.4 0.35 -1 -0.1C-1.6 0.3 -2.3 -0.3 -3.2 0.2Z';
    const slant = 'M-1.44 0.23L-2.06 -1.89L0.34 -2.35L1.37 -0.19Z';
    const turn = (a: number[], b: number[]) => {
      const cross = a[0]! * b[1]! - a[1]! * b[0]!;
      return Math.abs(Math.atan2(cross, a[0]! * b[0]! + a[1]! * b[1]!) * (180 / Math.PI));
    };
    for (const [name, d] of Object.entries({ box, dome, slant }))
      for (const width of [0.3, 0.6]) {
        const strip = band(d, { towards: SHADE_SIDE, width, spread: 100 });
        expect(largestLoop(strip), `${name}, ${width} wide`).toBeLessThan(0.001);
        for (const poly of flattenPath(strip)) {
          const steps: number[][] = [];
          for (let i = 0; i + 3 < poly.length; i += 2) {
            const step = [poly[i + 2]! - poly[i]!, poly[i + 3]! - poly[i + 1]!];
            if (Math.hypot(step[0]!, step[1]!) > 1e-3) steps.push(step);
          }
          // Only the two ends of the strip, where its edges meet, may turn right back.
          const spikes = steps.filter((s, i) => i > 0 && turn(steps[i - 1]!, s) > 120).length;
          expect(spikes, `${name}, ${width} wide`).toBeLessThanOrEqual(2);
        }
      }
  });

  it('keeps a band with a minimum width whole, with the form as its hole', () => {
    const ring = band(circle(3), { towards: SHADE_SIDE, width: -0.6, min: 0.2 });
    expect(covers(ring, [0, 0])).toBe(false);
    expect(covers(ring, at(KEY_LIGHT, 3.1))).toBe(true);
    expect(covers(ring, at(KEY_LIGHT, 3.4))).toBe(false);
    expect(covers(ring, at(SHADE_SIDE, 3.5))).toBe(true);
  });

  it('draws the outline heavier on the shaded side', () => {
    const d = inked(circle(3), 0.1, 0.5);
    expect(covers(d, at(KEY_LIGHT, 3.05))).toBe(true);
    expect(covers(d, at(KEY_LIGHT, 3.2))).toBe(false);
    expect(covers(d, at(SHADE_SIDE, 3.45))).toBe(true);
  });

  it('builds a form back to front and leaves out what is set to nothing', () => {
    const material = { line: 'line', base: 'base', shade: 'shade', light: 'light', rim: 'rim' };
    expect(form(circle(3), material).map((s) => s.fill)).toEqual(['line', 'base', 'shade', 'light', 'rim']);
    expect(form(circle(3), material, { ink: null, rim: 0, light: 0 }).map((s) => s.fill)).toEqual([
      'base',
      'shade',
    ]);
  });

  it('reuses the last outline result and prevents callers from mutating it', () => {
    const d = circle(3);
    const first = outline(d, 40);
    const firstPoint: [number, number] = [first[0]![0], first[0]![1]];
    expect(outline(d, 40)).toBe(first);
    expect(outline(d, 48)).not.toBe(first);
    expect(outline(d, 40)).not.toBe(first);
    const again = outline(d, 40);
    expect(Object.isFrozen(again)).toBe(true);
    expect(again.every((p) => Object.isFrozen(p))).toBe(true);
    expect(() => (again as [number, number][]).push([0, 0])).toThrow();
    expect(() => ((again[0] as unknown as number[])[0] = 999)).toThrow();
    expect(outline(d, 40)[0]).toEqual(firstPoint);
  });

  describe('gradientFaults', () => {
    const palettes = {
      default: { hi: '#ffffff', base: '#ff0000', lo: '#800000' },
      night: { hi: '#8080ff', base: '#0000ff', lo: '#000040' },
    };
    const stops = [
      { offset: 0, color: 'hi' },
      { offset: 0.5, color: 'base' },
      { offset: 1, color: 'lo' },
    ];
    const soft: RadialGradient = { type: 'radial', cx: -3, cy: -4, r: 9, stops };
    const across: LinearGradient = { type: 'linear', x0: -4, y0: -4, x1: 3, y1: 3, stops };
    const box = (x: number, y: number, size: number, fill: string): PathShape => ({
      d: `M${x} ${y}L${x + size} ${y}L${x + size} ${y + size}L${x} ${y + size}Z`,
      fill,
    });
    const shine = box(-1.5, -1.5, 1.5, 'hi');
    const faults = (fill: RadialGradient | LinearGradient, upsideDown = false, over = [shine]) =>
      gradientFaults([{ d: circle(3), fill }, ...over], palettes, upsideDown);
    const everywhere = (fault: string) => [`${fault} in default`, `${fault} in night`];

    it('passes soft light from the upper left, or from the lower right on a part held upside down', () => {
      expect(faults(soft)).toEqual([]);
      expect(faults(across)).toEqual([]);
      // The same light as `across`, with both ends moved along the shadow's edge.
      expect(faults({ ...across, x0: 0, y0: -8, x1: 7, y1: -1 })).toEqual([]);
      expect(faults({ ...soft, cx: 3, cy: 4 }, true)).toEqual([]);
      expect(faults({ ...across, x0: 4, y0: 4, x1: -3, y1: -3 }, true)).toEqual([]);
      const written = stops.map(({ offset, color }) => ({ offset, color: palettes.default[color as 'hi'] }));
      expect(faults({ ...soft, stops: written })).toEqual([]);
    });

    it('finds light from the wrong side', () => {
      const wrong = ['its light is on the wrong side'];
      expect(faults({ ...soft, cx: 3 })).toEqual(wrong);
      expect(faults({ ...soft, cy: 4 })).toEqual(wrong);
      expect(faults(soft, true)).toEqual(wrong);
      for (const turned of [{ x1: -5 }, { y1: -5 }])
        expect(faults({ ...across, ...turned }, false, [])).toContain('it runs towards the light');
      const backwards = [stops[1]!, { ...stops[2]!, offset: 0.5 }, { ...stops[1]!, offset: 1 }];
      expect(faults({ ...soft, stops: backwards })).toEqual(
        everywhere('it gets lighter away from the light'),
      );
      const dim = { ...palettes, night: { ...palettes.night, lo: '#c0c0ff' } };
      expect(gradientFaults([{ d: circle(3), fill: soft }], dim)).toEqual([
        'it gets lighter away from the light in night',
      ]);
    });

    it('finds a gradient too small, too large or too far away to show on the form', () => {
      const flat = everywhere('it leaves the form one color');
      for (const r of [-5, 0, 1, 10_000]) expect(faults({ ...soft, r }, false, []), `r ${r}`).toEqual(flat);
      expect(faults({ ...across, x0: -20, y0: -20, x1: -10, y1: -10 }, false, [])).toEqual(flat);
      const same = stops.map(({ offset }) => ({ offset, color: 'base' }));
      expect(faults({ ...soft, stops: same })).toEqual(flat);
      // Light from inside the form shows even where all of its edge is in shadow, but not when it is a speck.
      const inside = { ...soft, cx: -0.45, cy: -0.45 };
      expect(faults({ ...inside, r: 2 }, false, [])).toEqual([]);
      for (const r of [-7, 0, 0.05]) expect(faults({ ...inside, r }, false, []), `r ${r}`).toEqual(flat);
      const black = { default: { hi: '#000000', base: '#000000', lo: '#000000' } };
      expect(gradientFaults([{ d: circle(3), fill: soft }], black)).toEqual([flat[0]]);
      // A straight edge is lit in its middle and not at its ends.
      const plank = { d: 'M-3 -1L3 -1L3 1L-3 1Z', fill: { ...soft, cx: -0.5, cy: -1.5, r: 2.5 } };
      expect(gradientFaults([plank], palettes)).toEqual([]);
    });

    it('finds stops that are out of order or short of the end', () => {
      const swapped = [{ ...stops[0]!, offset: 0.8 }, { ...stops[1]!, offset: 0.2 }, stops[2]!];
      expect(faults({ ...soft, stops: swapped }, false, [])).toContain('its stops are out of order');
      expect(faults({ ...soft, stops: stops.slice(0, 2) })).toEqual(['its last stop is short of the end']);
    });

    it('finds a color that no palette has', () => {
      for (const color of ['bsae', '#fff']) {
        const wrong = stops.map((stop, i) => (i === 1 ? { ...stop, color } : stop));
        expect(faults({ ...soft, stops: wrong })).toEqual(everywhere(`${color} is not a color`));
      }
    });

    it('finds a highlight the light hides, and only one that is drawn over the form', () => {
      const hidden = ['it hides the hi highlight over it'];
      const near: RadialGradient = { ...soft, cx: -1, cy: -1 };
      expect(faults(near)).toEqual(hidden);
      expect(faults({ ...across, x0: -2, y0: -2, x1: 5, y1: 5 })).toEqual(hidden);
      const held = [stops[0]!, { offset: 0.5, color: 'hi' }, { ...stops[1]!, offset: 0.8 }, stops[2]!];
      expect(faults({ ...soft, stops: held })).toEqual(hidden);
      expect(faults({ ...soft, stops: [{ ...stops[0]!, offset: 0.4 }, ...stops.slice(1)] })).toEqual(hidden);
      // As close to the light as a hidden one, but beside the form.
      expect(faults(near, false, [box(-2.7, -2.7, 0.5, 'hi')])).toEqual([]);
      expect(gradientFaults([shine, { d: circle(3), fill: near }], palettes)).toEqual([]);
    });
  });
});
