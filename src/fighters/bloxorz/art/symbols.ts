import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { RECESS, SOCKET, SOCKET_R, bodySymbols } from './body';
import { fxSymbols } from './fx';
import { ANGLES, HALF_H, HALF_W, box, placed, poly } from './geom';
import { glowSymbols, seamRun } from './glow';
import { wear } from './wear';

export { ANGLES, ANGLE_STEP, DEPTH, HALF_H, HALF_W } from './geom';
export { BURST } from './fx';

/**
 * Bloxorz block's drawings, made from scratch: the block (body.ts), the light inside it (glow.ts), what its
 * costumes wear (wear.ts) and what it throws up (fx.ts). bake.ts adds the smears behind its fast corners as it bakes the clips that need them.
 */
export const symbols: Record<string, ArtSymbol> = bodySymbols();
Object.assign(symbols, glowSymbols(), fxSymbols(), wear);

const SIDE = seamRun(0);
const HEAD_Y = -HALF_H + SOCKET[1];
/** Fills that let what is under them through. The match HUD's SVG reader draws them solid, so the icon does without. */
const SEE_THROUGH = ['shade', 'sheen', 'glowSoft'];

/** The named drawing's opaque shapes in icon space, where the standing block's feet are at the origin. */
const inIcon = (name: string, x = 0, y = -HALF_H, rot = 0, sx = 1, sy = 1): PathShape[] =>
  placed(symbols[name] as PathShape[], x, y, rot, sx, sy).filter(
    ({ fill }) => typeof fill !== 'string' || !SEE_THROUGH.includes(fill),
  );

/** The HUD icon's drawings: the standing block on a stone tile, wound up. */
export const iconSymbols: Record<string, ArtSymbol> = {
  tile: inIcon('tile', 0, 0),
  bevel: inIcon('bevel0'),
  face: [...inIcon('face'), ...inIcon('cubeRelief0'), ...inIcon(`cubeRelief${ANGLES / 2}`, 0, -HALF_H, 180)],
  light: [
    ...inIcon('lines3'),
    {
      d: poly(box(-SOCKET_R, HEAD_Y - SOCKET_R, SOCKET_R, HEAD_Y + SOCKET_R)),
      fill: {
        type: 'radial',
        cx: 0,
        cy: HEAD_Y,
        r: SOCKET_R * 1.35,
        stops: [
          { offset: 0, color: 'ember' },
          { offset: 0.5, color: 'glow' },
          { offset: 1, color: 'glowDim' },
        ],
      },
    },
    ...inIcon('seam3'),
    ...inIcon('seamSide3', HALF_W - RECESS, -HALF_H, SIDE.rot, SIDE.sx, SIDE.sy),
    ...inIcon('emberFierce', 0.25, HEAD_Y),
  ],
  // What a costume wears, on both cubes (wear.ts).
  ...Object.fromEntries(
    Object.keys(wear).map((name) => [name, [...inIcon(name), ...inIcon(name, 0, -HALF_H, 180)]]),
  ),
};
