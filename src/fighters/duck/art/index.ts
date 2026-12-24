import { shapesBounds } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { AnimClip, ArtSymbol, FighterArt, PathShape } from '../../../render/rig/types';
import { STOMP, WAVE } from '../finalSmashData';
import { LEDGE_GRIP, clips } from './clips';
import { lazily } from './lazy';
import { palettes } from './palettes';
import { rig } from './rig';

/** What each costume wears, slot by slot. Whatever sits on his head takes the place of the tuft there. */
const costumeSwaps: Record<string, Record<string, string | null>> = {
  crown: { hat: 'crown', wear: 'medal', tuft: null },
  evil: { crest: 'crest', mark: 'scar', tuft: null, face: 'faceEvil' },
  red: { hat: 'headband', hatTail: 'headbandTail', tuft: null },
  blue: { hat: 'goggles', tuft: null },
  black: { wear: 'scarf', wearTail: 'scarfTail' },
};

/** The head as the HUD and the character select show it, back to front, by slot. */
const PORTRAIT = ['hatTail', 'headLine', 'tuft', 'head', 'mark', 'face', 'crest', 'hat'];

/** `symbol` moved to where its slot sits on the head, without soft see-through shapes, which an icon draws solid. */
function onHead(slot: string, symbol: string): PathShape[] {
  const bone = rig.bones.find((b) => b.name === rig.slots.find((s) => s.name === slot)!.bone)!;
  const [dx, dy] = bone.parent === 'head' ? [bone.x, bone.y] : [0, 0];
  return (rig.symbols[symbol] as PathShape[])
    .filter(({ fill }) => typeof fill !== 'object' || fill.stops.every((s) => (s.alpha ?? 1) === 1))
    .map((shape) => ({ ...shape, ...moved(shape, dx, dy) }));
}
/** A path and its gradient shifted by (dx, dy). */
function moved({ d, fill }: PathShape, dx: number, dy: number): Pick<PathShape, 'd' | 'fill'> {
  if (!dx && !dy) return { d, fill };
  let i = 0;
  const path = d.replace(/-?\d*\.?\d+/g, (v) =>
    String(Math.round((Number(v) + (i++ % 2 ? dy : dx)) * 1000) / 1000),
  );
  if (typeof fill !== 'object') return { d: path, fill };
  return {
    d: path,
    fill:
      fill.type === 'radial'
        ? { ...fill, cx: fill.cx + dx, cy: fill.cy + dy }
        : { ...fill, x0: fill.x0 + dx, y0: fill.y0 + dy, x1: fill.x1 + dx, y1: fill.y1 + dy },
  };
}

/** The head in `costume`, in a square a little bigger than it, outline and headgear included. */
function iconOf(costume: string): string {
  const worn = costumeSwaps[costume] ?? {};
  const layers: Record<string, ArtSymbol> = {};
  for (const name of PORTRAIT) {
    const symbol = worn[name] !== undefined ? worn[name] : rig.slots.find((s) => s.name === name)!.symbol;
    if (symbol) layers[name] = onHead(name, symbol);
  }
  const [x0, y0, x1, y1] = shapesBounds(Object.values(layers).flatMap((l) => l as PathShape[]));
  const size = Math.max(x1 - x0, y1 - y0) + 0.5;
  return symbolsToSvg(layers, Object.keys(layers), palettes[costume as keyof typeof palettes], [
    (x0 + x1 - size) / 2,
    (y0 + y1 - size) / 2,
    size,
    size,
  ]);
}

const icons = lazily(
  Object.fromEntries(Object.keys(palettes).map((name): [string, () => string] => [name, () => iconOf(name)])),
);

/** The Duck (Duck Life, Wix Games, 2010), drawn from scratch. Plain data: no Pixi imports. */
export const art: FighterArt = {
  height: 11,
  rig,
  clips: clips as Record<string, AnimClip>,
  palettes,
  costumeSwaps,
  icon: icons.default!,
  costumeIcons: icons,
  ledgeGrip: LEDGE_GRIP,
  projectiles: {
    /** The sunflower seeds he spits. */
    seed: {
      symbols: rig.symbols,
      symbol: 'seed',
      scale: 1,
      preview: { neutralB: { frame: 10, x: 6.4, y: 6.6, vx: 2.1 } },
    },
    /** Evolved Stomp's first stomp: the burst over the slam's area, drawn at world scale from his feet. */
    stomp: {
      symbols: rig.symbols,
      symbol: 'fxBurst',
      scale: 1,
      preview: {
        finalSmash: { frame: STOMP.frame, x: 0, y: 0 },
        finalSmashAir: { frame: STOMP.frame, x: 0, y: 0 },
      },
    },
    /** The second stomp's shockwave: a breaking wave as big as its hitboxes, along the floor. */
    wave: {
      symbols: rig.symbols,
      symbol: 'fxWave',
      scale: 1,
      preview: { finalSmash: { frame: WAVE.frame, x: 0, y: WAVE.radius, vx: WAVE.speed } },
    },
    /** The same shockwave stamped in the air, flying on at his height. */
    waveAir: {
      symbols: rig.symbols,
      symbol: 'fxWave',
      scale: 1,
      preview: { finalSmashAir: { frame: WAVE.frame, x: 0, y: WAVE.radius, vx: WAVE.speed } },
    },
  },
};
