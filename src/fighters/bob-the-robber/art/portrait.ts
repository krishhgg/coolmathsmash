import { shapesBounds, transformPath } from '../../../render/rig/geometry';
import type { Affine } from '../../../render/rig/sample';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { Palette, PathShape } from '../../../render/rig/types';
import { rig } from './rig';

/**
 * His portrait, for the HUD card, the stocks and the menus: a smug three-quarter view under whatever cap the costume
 * wears. The HUD's SVG reader has no transforms, so the feather is moved into place here, path by path.
 */

/** What shows, back to front: the rig's slots on his head, and the face he makes. */
const PARTS = ['head', 'face', 'feather', 'hat', 'pin', 'brim', 'gear'];
const LOOK: Record<string, string> = { face: 'face3qGrin' };

/** The feather's quill moved onto the cap. */
function quill(): Affine {
  const { x, y, rot = 0 } = rig.bones.find((b) => b.name === 'feather')!;
  const [c, s] = [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
  return { a: c, b: s, c: -s, d: c, tx: x, ty: y };
}

/** Parts drawn somewhere else than where they are: a wide brim is drawn in, so his face is as big as in his cap. */
const MOVED: Record<string, Affine> = {
  feather: quill(),
  brim: { a: 0.84, b: 0, c: 0, d: 1, tx: 0, ty: 0 },
};

/** The portrait in `palette`, wearing what `swaps` puts in each slot. */
export function portrait(palette: Palette, swaps: Record<string, string | null> = {}): string {
  const layers: Record<string, PathShape[]> = {};
  for (const name of PARTS) {
    const symbol = LOOK[name] ?? swaps[name] ?? rig.slots.find((s) => s.name === name)!.symbol;
    if (!symbol) continue;
    const shapes = rig.symbols[symbol] as PathShape[];
    const moved = MOVED[name];
    layers[name] = moved ? shapes.map((s) => ({ ...s, d: transformPath(s.d, moved) })) : shapes;
  }
  const [x0, y0, x1, y1] = shapesBounds(Object.values(layers).flat());
  const size = Math.max(x1 - x0, y1 - y0) + 0.4;
  return symbolsToSvg(layers, Object.keys(layers), palette, [
    (x0 + x1 - size) / 2,
    (y0 + y1 - size) / 2,
    size,
    size,
  ]);
}
