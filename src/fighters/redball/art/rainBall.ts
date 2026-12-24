import type { ArtSymbol, PathShape } from '../../../render/rig/types';
import { transformPath } from '../../../render/rig/geometry';
import type { Paint } from '../../../render/rig/types';
import { parts } from './parts';

/** The balls fall 14 degrees off straight down, so their wakes stream back up at this angle (degrees, y down). */
const FALL = 76;

const shapes = (name: string): PathShape[] => parts[name] as PathShape[];

/** `list` turned by `deg` about the ball's centre and scaled, gradients and all. */
function turned(list: readonly PathShape[], deg: number, k = 1): PathShape[] {
  const a = (deg * Math.PI) / 180;
  const m = { a: Math.cos(a) * k, b: Math.sin(a) * k, c: -Math.sin(a) * k, d: Math.cos(a) * k, tx: 0, ty: 0 };
  const at = (x: number, y: number) => [m.a * x + m.c * y, m.b * x + m.d * y] as const;
  const paint = (p: Paint | undefined): Paint | undefined => {
    if (!p || typeof p === 'string') return p;
    if (p.type === 'radial') {
      const [cx, cy] = at(p.cx, p.cy);
      return { ...p, cx, cy, r: p.r * k };
    }
    const [[x0, y0], [x1, y1]] = [at(p.x0, p.y0), at(p.x1, p.y1)];
    return { ...p, x0, y0, x1, y1 };
  };
  return list.map((s) => ({ ...s, d: transformPath(s.d, m), ...(s.fill ? { fill: paint(s.fill)! } : {}) }));
}

/**
 * One of the raining balls: Red Ball himself, finished like the fighter, tucked and furious with the heat of the fall
 * packed up in front and his wake streaming back the way he came. Drawn at Red Ball's size and scaled to its radius-16
 * hitbox by the prop. The ball turns a little between drawings, under a light that stays put.
 */
function rainBall(cut: 0 | 1 | 2, spin: number): PathShape[] {
  const face = ['seam', 'eyesFurious', 'browFurious', 'mouthRoar'];
  const [seam, ...features] = face.map((name) => turned(shapes(name), spin));
  return [
    ...turned(shapes(`comet${cut}`), FALL, 0.94),
    ...shapes('ballLine'),
    ...shapes('ballFill'),
    ...seam!,
    ...shapes('ballShade'),
    ...features.flat(),
    ...shapes('ballShine'),
    ...turned(shapes('bow'), FALL),
  ];
}

/** The raining ball's drawings and its flicker loop (`fxRainBall`), for the rig's symbols. */
export const rainBallSymbols: Record<string, ArtSymbol> = {
  fxRainBall0: rainBall(0, 14),
  fxRainBall1: rainBall(1, 18),
  fxRainBall2: rainBall(2, 10),
  fxRainBall: { loop: ['fxRainBall0', 'fxRainBall1', 'fxRainBall2'], fps: 20 },
};
