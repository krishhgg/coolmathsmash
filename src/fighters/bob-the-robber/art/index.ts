import type { FighterArt } from '../../../render/rig/types';
import { clips, LEDGE_GRIP } from './clips';
import { finished } from './finish';
import { palettes } from './palettes';
import { portrait } from './portrait';
import { rig } from './rig';
import { MUZZLE, SHOTS, STUN_GUN } from '../entities';

/** What each costume wears over the default drawings. */
const costumeSwaps: Record<string, Record<string, string | null>> = {
  spy: { gear: 'goggles', gearFront: 'gogglesFront', torso: 'spyVest' },
  black: { pin: 'moonPin', pinFront: 'moonPinFront', wrap: 'scarfWrap', scarf: 'scarfTail' },
  explorer: {
    brim: 'explorerBrim',
    gear: 'explorerHat',
    gearFront: 'explorerHatFront',
    torso: 'explorerJacket',
  },
};

/** Each costume's portrait, drawn when a menu or the HUD first asks for it, so the game doesn't wait for them as it loads. */
const costumeIcons: Record<string, string> = {};
for (const [name, palette] of Object.entries(palettes)) {
  let drawn: string | undefined;
  Object.defineProperty(costumeIcons, name, {
    enumerable: true,
    get: () => (drawn ??= portrait(palette, costumeSwaps[name])),
  });
}

/** Bob the Robber (Flazm and MeowBeast, 2011), drawn from scratch as fan art. Plain data: no Pixi imports. */
export const art: FighterArt = {
  height: 15.7,
  rig,
  clips: finished(clips),
  palettes,
  costumeSwaps,
  get icon() {
    return costumeIcons.default!;
  },
  costumeIcons,
  ledgeGrip: LEDGE_GRIP,
  projectiles: {
    /**
     * Stun Gun's shots: one crackling ball, drawn at each shot's radius. The lab shows the uncharged one over the
     * clips from the frame it fires (the full charge fires from the same clips).
     */
    stunShot: {
      symbols: rig.symbols,
      symbol: 'stunShot',
      scale: SHOTS.stunShot.radius,
      preview: {
        neutralB: { frame: STUN_GUN.shot, x: MUZZLE.x, y: MUZZLE.y, vx: SHOTS.stunShot.speed },
        neutralBAir: { frame: STUN_GUN.shot, x: MUZZLE.x, y: MUZZLE.y, vx: SHOTS.stunShot.speed },
      },
    },
    stunShotFull: { symbols: rig.symbols, symbol: 'stunShot', scale: SHOTS.stunShotFull.radius },
  },
};
