import { shapesBounds, transformPath } from '../../../render/rig/geometry';
import { symbolsToSvg } from '../../../render/rig/svg';
import type { Palette, PathShape } from '../../../render/rig/types';
import { freckles } from './big';
import { freckles as broFreckles } from './bro';
import { lazily } from './lazy';
import { lean } from './lean';
import { outline } from './outline';
import { EDGE } from './parts';
import { badge, smooth } from './rig';

/** The portrait and stock icon: the older brother's head with the little one leaning in over his shoulder. */

/** Where the little brother's head goes, in the older one's head space, and its size. */
const BRO = { x: -2.2, y: 1.42, s: 0.9, deg: -6 };

const [COS, SIN] = [Math.cos((BRO.deg * Math.PI) / 180) * BRO.s, Math.sin((BRO.deg * Math.PI) / 180) * BRO.s];
/** One of the little brother's drawings, moved to its place in the portrait. */
const beside = (shapes: PathShape[]): PathShape[] =>
  shapes.map((shape) => ({
    ...shape,
    d: transformPath(shape.d, { a: COS, b: SIN, c: -SIN, d: COS, tx: BRO.x, ty: BRO.y }),
  }));

/** The portrait is drawn at up to this many times the size of the heads in a match. */
const SIZE = 3;

/** What every costume's portrait has in common, worked out once. */
const shared: Record<string, PathShape[]> = lazily({
  bro: () =>
    beside([
      ...['broHead', 'broHair', 'broFace'].flatMap((name) => smooth[name]!),
      ...broFreckles(),
      ...smooth.goggles!,
    ]),
  edge: () => outline([...smooth.head!, ...smooth.hat!, ...shared.bro!], EDGE, 'line', SIZE),
  leanHead: () => lean([...smooth.head!, ...smooth.hat!], SIZE),
  leanFace: () => lean([...smooth.face!, ...freckles()], SIZE),
  leanBro: () => lean(shared.bro!, SIZE),
});

/** The portrait in `palette`, with the badge of the costume's `hat` if it has one. */
export function portrait(palette: Palette, hat?: string): string {
  const onHat = hat ? badge[hat]! : [];
  const symbols: Record<string, PathShape[]> = {
    // The two of them as one shape, as in a match.
    edge: [...shared.edge!, ...outline(onHat, EDGE, 'line', SIZE)],
    big: [...shared.leanHead!, ...lean(onHat, SIZE), ...shared.leanFace!],
    bro: shared.leanBro!,
  };
  // Every costume's portrait is framed alike, whatever it wears on the hat.
  const [x0, y0, x1, y1] = shapesBounds([...smooth.head!, ...smooth.hat!, ...symbols.bro!]);
  const size = Math.max(x1 - x0, y1 - y0) + 2 * EDGE;
  return symbolsToSvg(symbols, Object.keys(symbols), palette, [
    (x0 + x1 - size) / 2,
    (y0 + y1 - size) / 2,
    size,
    size,
  ]);
}
