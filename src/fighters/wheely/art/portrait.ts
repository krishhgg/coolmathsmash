import { shapesBounds } from '../../../render/rig/geometry';
import type { Affine } from '../../../render/rig/sample';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { Palette, PathShape } from '../../../render/rig/types';
import { AXLE, CABIN, TRACK, TYRE } from './body';
import { rad, type Pt } from './draw';
import { GAZE, NOSE } from './face';
import { flat, type V3 } from './model';
import { moved } from './move';
import { BODY, rig } from './rig';
import { YAW, cabinName, eyesName, hullName, jawName, level, mouthName, tyreName, wingsName } from './views';
import { lashCorners } from './wear';

/**
 * His portrait, for the HUD card, the stocks and the menus: parked, with his head turned to the viewer and his grin on.
 * It is a wide picture, which the select screen counts on. The HUD's SVG reader has no transforms, so each part is moved
 * into place here, path by path.
 */
const TURN = YAW;
const HEAD = 63;
/** The cabin sits a touch high, so the bonnet leaves his eyes clear. */
const UP = 0.1;

/** Shapes smaller than this across are left out: a stock icon is about 26 pixels wide. */
const SPECK = 0.62;

type Part = [name: string, symbol: string, at: Affine];
const move = (tx: number, ty: number, sx = 1): Affine => ({ a: sx, b: 0, c: 0, d: 1, tx, ty });

function parts(worn: Record<string, string>): Part[] {
  const hull = level(TURN);
  const cabin = level(HEAD);
  const put = (p: V3, view = hull): Affine => move(...(flat(p, view) as [number, number]));
  const wheel = (x: number, z: number): Pt => [flat([x, TYRE.r, z], hull)[0], -TYRE.r];
  const squeeze = Math.cos(rad(TURN));
  const near = [AXLE.back, AXLE.front].map((x) => wheel(x, TRACK));
  const far = [AXLE.back, AXLE.front].map((x) => wheel(x, -TRACK + TYRE.wide));
  const body = move(BODY[0], BODY[1]);
  const gaze = flat(GAZE, cabin);
  const roof = worn.wear ?? worn.load;
  const [rx, ry] = flat([CABIN.cx, 10.3, 0], cabin);
  return [
    ...far.map(([x, y], i): Part => [`far${i}`, tyreName(TURN, 0), move(x, y)]),
    ['cabin', cabinName(cabin), move(BODY[0], BODY[1] - UP)],
    ...(roof ? [['wear', roof, move(rx, ry - UP, worn.load ? 0.75 : 1)] as Part] : []),
    ['eyes', eyesName('calm', HEAD), move(gaze[0], gaze[1] - UP)],
    ...(worn.lashFar ? lashCorners('calm', HEAD) : []).map(({ x = 0, y = 0, sx = 1 }, i): Part => [
      `lash${i}`,
      'lash',
      move(gaze[0] + x, gaze[1] - UP + y, sx),
    ]),
    ['hull', hullName(hull), body],
    ['mouth', mouthName('grin', TURN), put(NOSE)],
    ...near.flatMap(([x, y], i): Part[] => [
      [`tyre${i}`, tyreName(TURN, 0), move(x, y)],
      [`wheel${i}`, 'wheel', move(x, y, squeeze)],
    ]),
    ['wings', wingsName(hull), body],
    ['jaw', jawName(TURN), put(NOSE)],
  ];
}

/** The portrait in `palette`, wearing what `worn` puts in each slot. */
export function portrait(palette: Palette, worn: Record<string, string> = {}): string {
  const layers: Record<string, PathShape[]> = {};
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [name, symbol, at] of parts(worn)) {
    const shapes = moved(rig.symbols[symbol] as PathShape[], at).filter(({ d, fill }) => {
      const [a, b, c, e] = shapesBounds([{ d }]);
      // The glints in his eyes and lamps stay, however small.
      return fill === 'white' || Math.max(c - a, e - b) > SPECK;
    });
    layers[name] = shapes;
    const b = shapesBounds(shapes);
    [x0, y0, x1, y1] = [Math.min(x0, b[0]), Math.min(y0, b[1]), Math.max(x1, b[2]), Math.max(y1, b[3])];
  }
  const size = Math.max(x1 - x0, y1 - y0) + 0.5;
  return symbolsToSvg(layers, Object.keys(layers), palette, [
    (x0 + x1 - size) / 2,
    (y0 + y1 - size) / 2,
    size,
    size,
  ]);
}
