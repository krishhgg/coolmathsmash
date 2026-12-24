import type { FighterArt } from '../../../render/rig/types';
import { LEDGE_GRIP, clips } from './clips';
import { palettes } from './palettes';
import { portrait } from './portrait';
import { rig } from './rig';

/** Wheely (Wheely, Pegas Games, 2012), drawn from scratch. Plain data: no Pixi imports. */
export const art: FighterArt = {
  height: 11,
  rig,
  clips,
  palettes,
  icon: portrait(palettes.default),
  ledgeGrip: LEDGE_GRIP,
  /** Landing mid-Rev Up carries the air move on (continuesOnLanding): drawn as the grounded one, wheels on the floor. */
  landed: { neutralBAir: 'neutralB' },
};
