import { shapesBounds } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { ArtSymbol, FighterArt } from '../../../render/rig/types';
import { art as fireboy } from '../../fireboy/art';
import { sharedSymbols } from '../../fireboy/art/rig';
import { clips } from './clips';
import { pumps } from './pumps';
import { palettes } from './palettes';
import { WAVE } from '../finalSmashData';
import { faces, headFront, headSide, headUp, splashes, streams, swells, waves } from './parts';

const frames = (name: string, drawings: ArtSymbol[]) =>
  Object.fromEntries(drawings.map((d, i) => [`${name}${i}`, d]));
const loop = (name: string, fps: number) => ({ loop: [0, 1, 2].map((i) => `${name}${i}`), fps });

/** The shared fxJet, fxBall and fxFlame loops pick up these water drawings. */
const symbols: Record<string, ArtSymbol> = {
  ...sharedSymbols,
  headFront,
  headDown: headFront,
  headSide,
  headUp,
  ...faces,
  ...frames('fxJet', streams),
  ...frames('fxBall', splashes),
  ...frames('fxWave', waves),
  /** Tidal Wave, the Final Smash's wave at world scale, its crest rolling on through three drawings. */
  fxWave: loop('fxWave', 12),
  ...frames('fxSwell', swells),
  /** The swell of water she raises round her feet while Tidal Wave powers up. */
  fxSwell: loop('fxSwell', 10),
};

/** Square viewBox around the front head, for the HUD icon. */
function iconBox(): [number, number, number, number] {
  const [x0, y0, x1, y1] = shapesBounds(headFront);
  const size = Math.max(x1 - x0, y1 - y0) + 0.6;
  return [(x0 + x1 - size) / 2, (y0 + y1 - size) / 2, size, size];
}

/**
 * Watergirl's art until her own drawing lands: the shared rig and clips in cool ash wood,
 * with water in place of fire under the same symbol names, so every clip places it the same way. Plain data.
 */
const mannequin: FighterArt = {
  height: fireboy.height,
  ledgeGrip: fireboy.ledgeGrip,
  rig: { ...fireboy.rig, symbols },
  clips,
  palettes,
  icon: symbolsToSvg(symbols, ['headFront', 'faceFront'], palettes.default, iconBox()),
  projectiles: {
    /** Tidal Wave, the Final Smash's wave: drawn at world scale, as big as its radius-16 hitboxes. */
    wave: {
      symbols,
      symbol: 'fxWave',
      scale: 1,
      preview: {
        finalSmash: { frame: WAVE.frame, x: WAVE.x, y: WAVE.y, vx: WAVE.speed },
        finalSmashAir: { frame: WAVE.frame, x: WAVE.x, y: WAVE.y, vx: WAVE.speed },
      },
    },
  },
};

/** Her art in matches: the mannequin, with Water Stream's pumps (pumps.ts) among her props. */
export const art: FighterArt = { ...mannequin, projectiles: { ...mannequin.projectiles, ...pumps } };
