import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { bodySymbols } from './body';
import { fxSymbols } from './fx';
import { glowSymbols } from './glow';

export { ANGLES, ANGLE_STEP, DEPTH, HALF_H, HALF_W } from './geom';
export { BURST } from './fx';

/**
 * Bloxorz block's drawings, made from scratch: the block (body.ts), the light inside it (glow.ts) and what it throws
 * up (fx.ts). bake.ts adds the smears behind its fast corners as it bakes the clips that need them.
 */
export const symbols: Record<string, ArtSymbol> = bodySymbols();
Object.assign(symbols, glowSymbols(), fxSymbols());

/** `shapes` moved, and turned by half a lap if `over`. */
const placed = (shapes: PathShape[], dx: number, dy: number, over = false): PathShape[] => {
  const s = over ? -1 : 1;
  const n = (v: number) => String(Math.round(v * 1000) / 1000);
  return shapes.map((shape) => {
    const { fill } = shape;
    return {
      ...shape,
      d: shape.d.replace(/([MLC])([^MLCZ]+)/g, (_, cmd: string, args: string) => {
        const v = args.trim().split(/[ ,]+/).map(Number);
        return cmd + v.map((c, i) => n(s * c + (i % 2 ? dy : dx))).join(' ');
      }),
      ...(typeof fill === 'object' && fill.type === 'radial'
        ? { fill: { ...fill, cx: s * fill.cx + dx, cy: s * fill.cy + dy } }
        : {}),
    };
  });
};

const drawing = (name: string) => symbols[name] as PathShape[];
const HEAD_Y = -18.7;
/** The HUD icon's drawings: the standing block on a stone tile, wound up, placed in icon space. */
export const iconSymbols: Record<string, ArtSymbol> = {
  tile: drawing('tile'),
  bevel: placed(drawing('bevel0'), 0, -12),
  face: placed([...drawing('face'), ...drawing('relief0')], 0, -12),
  light: [
    ...placed(drawing('lines3'), 0, -12),
    ...placed(drawing('lit3'), 0, -12),
    ...placed(drawing('lit1'), 0, -12, true),
    ...placed(drawing('seam3'), 0, -12),
    ...placed(drawing('seamSide3'), 5.4, -12),
    ...placed(drawing('emberFierce'), 0.25, HEAD_Y),
  ],
};
