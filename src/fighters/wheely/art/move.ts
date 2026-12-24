import { transformPath } from '../../../render/rig/geometry';
import type { Affine } from '../../../render/rig/sample';
import type { Paint, PathShape } from '../../../render/rig/types';

/** `shapes` moved by `m`, gradients with them. */
export function moved(shapes: readonly PathShape[], m: Affine): PathShape[] {
  const at = (x: number, y: number) => [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty] as const;
  const paint = (p: Paint): Paint => {
    if (typeof p === 'string') return p;
    if (p.type === 'radial') {
      const [cx, cy] = at(p.cx, p.cy);
      return { ...p, cx, cy };
    }
    const [[x0, y0], [x1, y1]] = [at(p.x0, p.y0), at(p.x1, p.y1)];
    return { ...p, x0, y0, x1, y1 };
  };
  return shapes.map((s) => ({
    ...s,
    d: transformPath(s.d, m),
    ...(s.fill !== undefined && { fill: paint(s.fill) }),
  }));
}

export const shift = (shapes: readonly PathShape[], tx: number, ty: number): PathShape[] =>
  moved(shapes, { a: 1, b: 0, c: 0, d: 1, tx, ty });
