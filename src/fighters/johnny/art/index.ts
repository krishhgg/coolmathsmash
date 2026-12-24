import { shapesBounds } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { FighterArt, Palette, PathShape } from '../../../render/rig/types';
import { LASER, MUZZLE } from '../entities';
import { clips } from './clips';
import { costumeSwaps } from './emblems';
import { finish } from './finish';
import { CURL_AT, HAIR_AT, faces, head } from './head';
import { lean } from './lean';
import { LEDGE_GRIP } from './ledge';
import { placed } from './light';
import { palettes } from './palettes';
import { rig } from './rig';

/** His head as one drawing in head space, the hair moved from its bones to where it rests, for the portraits. */
const moved = (name: string, tx: number, ty: number): PathShape[] =>
  placed(rig.symbols[name] as PathShape[], { a: 1, b: 0, c: 0, d: 1, tx, ty });
const [cx, cy] = [HAIR_AT[0] + CURL_AT[0], HAIR_AT[1] + CURL_AT[1]];
const portrait: PathShape[] = [
  ...head,
  ...faces.grit!,
  ...moved('hairLine', ...HAIR_AT),
  ...moved('curlLine', cx, cy),
  ...moved('hair', ...HAIR_AT),
  ...moved('curl', cx, cy),
  ...faces.gritBrow!,
];

/** Square viewBox around the portrait. */
function iconBox(): [number, number, number, number] {
  const [x0, y0, x1, y1] = shapesBounds(portrait);
  const size = Math.max(x1 - x0, y1 - y0) + 0.3;
  return [(x0 + x1 - size) / 2, (y0 + y1 - size) / 2, size, size];
}
const box = iconBox();
const icon = (palette: Palette): string => symbolsToSvg({ portrait }, ['portrait'], palette, box);

const symbols = lean(rig.symbols);

/** Johnny Upgrade (Gameshot, 2012), drawn by hand in the game's Flash style. Plain data: no Pixi imports. */
export const art: FighterArt = {
  height: 17.5,
  rig: { ...rig, symbols },
  clips: finish(clips),
  palettes,
  costumeSwaps,
  ledgeGrip: LEDGE_GRIP,
  icon: icon(palettes.default),
  costumeIcons: Object.fromEntries(Object.entries(palettes).map(([name, palette]) => [name, icon(palette)])),
  projectiles: {
    /**
     * Laser Gun's bolt: its head on the hit's centre, 6 units of streak behind it. The lab draws it from the frame
     * after the shot (the muzzle flash covers the shot's own frame), one frame of travel past where it appears.
     */
    laser: {
      symbols,
      symbol: 'laserBolt',
      scale: 1,
      align: true,
      preview: {
        neutralB: { frame: 9, x: MUZZLE.x + LASER.speed, y: MUZZLE.y, vx: LASER.speed },
        neutralBAir: { frame: 8, x: MUZZLE.x + LASER.speed, y: MUZZLE.airY, vx: LASER.speed },
      },
    },
    /** Upgraded Laser's bolt, drawn like the laser's: from the frame after the shot, turned to its travel. */
    megaLaser: {
      symbols,
      symbol: 'megaBolt',
      scale: 1,
      align: true,
      preview: {
        neutralBUpgraded: { frame: 7, x: MUZZLE.x + LASER.speed, y: MUZZLE.y, vx: LASER.speed },
        neutralBUpgradedAir: { frame: 6, x: MUZZLE.x + LASER.speed, y: MUZZLE.airY, vx: LASER.speed },
      },
    },
    /** The burst the bolt becomes where it hits (art/burst.ts); it appears on contact, so the lab has no preview. */
    laserBurst: { symbols, symbol: 'laserBurst', scale: 1 },
  },
};
