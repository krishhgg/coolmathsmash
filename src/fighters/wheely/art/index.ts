import type { FighterArt } from '../../../render/rig/types';
import { LEDGE_GRIP, clips } from './clips';
import { lazy } from './lazy';
import { palettes } from './palettes';
import { portrait } from './portrait';
import { rig } from './rig';
import { COSTUMES } from './wear';

/** The portraits. The default is worked out for every match, the others when somebody wears them. */
const costumeIcons: Record<string, string> = {};
for (const [name, colors] of Object.entries(palettes))
  lazy(costumeIcons, name, () => portrait(colors, COSTUMES[name]));

/** Wheely (Wheely, Pegas Games, 2012), drawn from scratch. Plain data: no Pixi imports. */
export const art: FighterArt = {
  height: 11,
  rig,
  clips,
  palettes,
  costumeSwaps: COSTUMES,
  icon: costumeIcons.default!,
  costumeIcons,
  ledgeGrip: LEDGE_GRIP,
  /** Landing mid-Rev Up carries the air move on (continuesOnLanding): drawn as the grounded one, wheels on the floor. */
  landed: { neutralBAir: 'neutralB' },
};
