import { shapesBounds, transformPath } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { ArtSymbol, FighterArt, PathShape, Rig } from '../../../render/rig/types';
import { art as fireboy } from '../../fireboy/art';
import { limbSymbols, sharedSymbols } from '../../fireboy/art/rig';
import { WAVE } from '../finalSmashData';
import { body } from './body';
import { clips } from './clips';
import { TIE, tails, withHair } from './hair';
import { down, faces, front, side, up } from './head';
import { palettes } from './palettes';
import { splashes, streams, swells, waves } from './parts';
import { pumps } from './pumps';

const frames = (name: string, drawings: readonly ArtSymbol[]) =>
  Object.fromEntries(drawings.map((d, i) => [`${name}${i}`, d]));
const loop = (name: string, fps: number, count = 3) => ({
  loop: Array.from({ length: count }, (_, i) => `${name}${i}`),
  fps,
});

/** Moves a drawing made round the head centre onto the ponytail's bone at the hair tie. */
const onTie = (shapes: PathShape[]) =>
  shapes.map((s) => ({ ...s, d: transformPath(s.d, { a: 1, b: 0, c: 0, d: 1, tx: -TIE.x, ty: -TIE.y }) }));

/** The shared fxJet, fxBall and fxFlame loops pick up these water drawings. */
const symbols: Record<string, ArtSymbol> = {
  ...sharedSymbols,
  ...limbSymbols(body),
  headFront: front,
  headSide: side,
  headUp: up,
  headDown: down,
  ...faces,
  ...Object.fromEntries(
    Object.entries(tails).flatMap(([name, drawings]) => [
      ...Object.entries(frames(name, drawings.map(onTie))),
      [name, loop(name, 12, drawings.length)],
    ]),
  ),
  ...frames('fxJet', streams),
  ...frames('fxBall', splashes),
  ...frames('fxWave', waves),
  /** Tidal Wave, the Final Smash's wave at world scale, its crest rolling on through three drawings. */
  fxWave: loop('fxWave', 12),
  ...frames('fxSwell', swells),
  /** The swell of water she raises round her feet while Tidal Wave powers up. */
  fxSwell: loop('fxSwell', 10),
};

/** The twins' skeleton with her ponytail on it, in the backmost slot (Fireboy's `aura`, which no clip draws in). */
const rig: Rig = {
  bones: [...fireboy.rig.bones, { name: 'hair', parent: 'head', ...TIE }],
  slots: fireboy.rig.slots.map((slot) =>
    slot.name === 'aura' ? { name: 'hair', bone: 'hair', symbol: 'hairFront', decor: true } : slot,
  ),
  symbols,
};

/** Her head as it stands in the idle pose, back to front. */
const PORTRAIT = { hair: tails.hairFront![0]!, headFront: front, faceFront: faces.faceFront! };

/** Square viewBox round the portrait, for the HUD icon. */
function iconBox(): [number, number, number, number] {
  const [x0, y0, x1, y1] = shapesBounds([...PORTRAIT.hair, ...PORTRAIT.headFront]);
  const size = Math.max(x1 - x0, y1 - y0) + 0.6;
  return [(x0 + x1 - size) / 2, (y0 + y1 - size) / 2, size, size];
}

const box = iconBox();
const costumeIcons = Object.fromEntries(
  Object.entries(palettes).map(([name, palette]) => [
    name,
    symbolsToSvg(PORTRAIT, Object.keys(PORTRAIT), palette, box),
  ]),
);

export const art: FighterArt = {
  height: fireboy.height,
  ledgeGrip: fireboy.ledgeGrip,
  rig,
  clips: withHair(clips),
  palettes,
  icon: costumeIcons.default!,
  costumeIcons,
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
    ...pumps,
  },
};
