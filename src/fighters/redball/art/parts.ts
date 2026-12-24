import type { ArtSymbol } from '../../../render/rig/types';
import { bodies } from './body';
import { effects, tongue, tongueTip } from './effects';
import { evilParts } from './evil';
import { brows, eyes, mouths } from './faces';

/** Every drawing Red Ball is made of, by the name his clips swap them in with. */
export const parts: Record<string, ArtSymbol> = {
  ...bodies,
  ...eyes,
  ...brows,
  ...mouths,
  ...evilParts,
  tongue,
  tongueTip,
  ...effects,
};

export { R } from './body';
export { TONGUE } from './effects';
export { MOUTH } from './faces';
