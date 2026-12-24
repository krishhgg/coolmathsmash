import { describe, expect, it } from 'vitest';
import { flattenPath, shapesContain } from './geometry';
import { KEY_LIGHT, SHADE_SIDE, band, form, inked, normals, outline } from './shade';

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
/**
 * The largest loop the closed polygon `p` (x and y in turn) makes by crossing itself, in square units. Where a strip
 * tapers to nothing its two edges touch, which makes loops far too thin to see.
 */
function largestLoop(p: number[]): number {
  const n = p.length / 2;
  const side = (i: number, j: number, k: number) =>
    (p[2 * j]! - p[2 * i]!) * (p[2 * k + 1]! - p[2 * i + 1]!) -
    (p[2 * j + 1]! - p[2 * i + 1]!) * (p[2 * k]! - p[2 * i]!);
  const area = (from: number, to: number) => {
    let twice = 0;
    for (let i = from; i !== to; i = (i + 1) % n) twice += side(from, i, (i + 1) % n);
    return Math.abs(twice) / 2;
  };
  let largest = 0;
  for (let a = 0; a < n; a++)
    for (let c = a + 2; c < n; c++) {
      const [b, d] = [(a + 1) % n, (c + 1) % n];
      if (d === a) continue;
      const [s, t, u, v] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)];
      if (s * t < 0 && u * v < 0) largest = Math.max(largest, Math.min(area(b, c), area(d, a)));
    }
  return largest;
}
const covers = (d: string, [x, y]: [number, number]) => shapesContain([{ d, fill: 'x' }], x, y);

/** How far the strip `strip` gets outside the form `d` at its worst point. */
function strays(strip: string, d: string): number {
  const edge = flattenPath(d, 24)[0]!;
  const outside = (x: number, y: number) => {
    if (covers(d, [x, y])) return 0;
    let gap = Infinity;
    for (let i = 0; i + 3 < edge.length; i += 2) {
      const [ax, ay, bx, by] = [edge[i]!, edge[i + 1]!, edge[i + 2]!, edge[i + 3]!];
      const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len));
      gap = Math.min(gap, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    return gap;
  };
  let worst = 0;
  for (const poly of flattenPath(strip))
    for (let i = 0; i < poly.length; i += 2) worst = Math.max(worst, outside(poly[i]!, poly[i + 1]!));
  return worst;
}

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
      for (const towards of [SHADE_SIDE, 0, 180]) {
        const strip = band(crown, { towards, width: 0.5, inset: 0.06, spread: 100, samples });
        expect(strays(strip, crown), `${samples} samples, towards ${towards}`).toBeLessThan(0.005);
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
        for (const poly of flattenPath(band(d, { towards: SHADE_SIDE, width, spread: 100 }))) {
          const steps: number[][] = [];
          for (let i = 0; i + 3 < poly.length; i += 2) {
            const step = [poly[i + 2]! - poly[i]!, poly[i + 3]! - poly[i + 1]!];
            if (Math.hypot(step[0]!, step[1]!) > 1e-3) steps.push(step);
          }
          // Only the two ends of the strip, where its edges meet, may turn right back.
          const spikes = steps.filter((s, i) => i > 0 && turn(steps[i - 1]!, s) > 120).length;
          expect(spikes, `${name}, ${width} wide`).toBeLessThanOrEqual(2);
          expect(largestLoop(poly), `${name}, ${width} wide`).toBeLessThan(0.001);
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
});
