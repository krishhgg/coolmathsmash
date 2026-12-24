import { describe, expect, it } from 'vitest';
import { flattenPath, shapesBounds, shapesContain } from './geometry';
import { KEY_LIGHT, SHADE_SIDE, band, form, inked, normals, outline, taper } from './shade';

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

  it('tapers a line to a point at both ends', () => {
    const d = taper(
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
      ],
      0.4,
    );
    const [x0, y0, x1, y1] = shapesBounds([{ d }]);
    expect([x0, x1]).toEqual([0, 4]);
    expect(y1 - y0).toBeCloseTo(0.4, 2);
    expect(covers(d, [2, 0.15])).toBe(true);
    expect(covers(d, [0.2, 0.15])).toBe(false);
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
