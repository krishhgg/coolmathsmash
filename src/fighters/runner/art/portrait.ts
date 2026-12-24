import { shapesBounds, transformPath } from '../../../render/rig/geometry';
import { toLocal, worldTransforms, type Affine } from '../../../render/rig/sample';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { Paint, Palette, PathShape, Slot } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * Her portrait, for the HUD card, the stocks and the menus: the front view of her face with whatever the costume wears on
 * top. The HUD's SVG reader has no transforms, so each part is moved onto the body here, path by path.
 */

/** What the portrait shows, back to front. */
const PARTS = ['antB2', 'antB', 'antF2', 'antF', 'crest', 'body', 'marks', 'face', 'hat'];
const FRONT: Record<string, string> = { body: 'bodyFront', face: 'faceFront' };

const REST = worldTransforms(
  rig,
  Object.fromEntries(
    rig.bones.map(({ name, x, y, rot = 0, sx = 1, sy = 1 }) => [name, { x, y, rot, sx, sy }]),
  ),
);

/** `bone`'s rest transform in the space of the body. */
function onBody(bone: string): Affine {
  const m = REST[bone]!;
  const at = (x: number, y: number) =>
    toLocal(REST.body!, m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty);
  const [[tx, ty], [ax, ay], [cx, cy]] = [at(0, 0), at(1, 0), at(0, 1)];
  return { a: ax - tx, b: ay - ty, c: cx - tx, d: cy - ty, tx, ty };
}

/** `shapes` moved by `m`, gradients with them. */
function moved(shapes: PathShape[], m: Affine): PathShape[] {
  const at = (x: number, y: number) => [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty] as const;
  const paint = (p: Paint): Paint => {
    if (typeof p !== 'object' || !('type' in p)) return p;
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

/** Parts already moved into place, by slot and symbol, with their bounds: the costumes share most of them. */
const placed = new Map<string, { shapes: PathShape[]; bounds: [number, number, number, number] }>();
function part(slot: Slot, symbol: string) {
  const id = `${slot.name} ${symbol}`;
  let found = placed.get(id);
  if (!found) {
    const shapes = moved(rig.symbols[symbol] as PathShape[], onBody(slot.bone));
    placed.set(id, (found = { shapes, bounds: shapesBounds(shapes) }));
  }
  return found;
}

/** The portrait in `palette`, wearing what `swaps` puts in each slot. */
export function portrait(palette: Palette, swaps: Record<string, string | null> = {}): string {
  const layers: Record<string, PathShape[]> = {};
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const name of PARTS) {
    const slot = rig.slots.find((s) => s.name === name)!;
    const symbol = FRONT[name] ?? (name in swaps ? swaps[name] : slot.symbol);
    if (!symbol) continue;
    const { shapes, bounds } = part(slot, symbol);
    layers[name] = shapes;
    [x0, y0] = [Math.min(x0, bounds[0]), Math.min(y0, bounds[1])];
    [x1, y1] = [Math.max(x1, bounds[2]), Math.max(y1, bounds[3])];
  }
  const size = Math.max(x1 - x0, y1 - y0) + 0.5;
  const box: [number, number, number, number] = [(x0 + x1 - size) / 2, (y0 + y1 - size) / 2, size, size];
  return symbolsToSvg(layers, Object.keys(layers), palette, box);
}
