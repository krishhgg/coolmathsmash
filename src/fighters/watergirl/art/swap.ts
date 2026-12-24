import {
  TAU,
  circle,
  closed,
  crescent,
  fill,
  inner,
  ribbonPath,
  tearPath,
  type OutlinePt,
} from '../../fireboy/art/effects';
import { glow, onShell, swapSymbols, type Element } from '../../fireboy/art/swap';
import type { PathShape } from '../../../render/rig/types';
import { dropShapes } from './water';

/** Water's half of the swap's burst (src/fighters/fireboy/art/swap.ts): glassy ribbons, a bubble and a crown splash. */

/** Water's shell: a wobbling bubble, bright inside, with light along its lower right edge. */
function bubble(size: number, t: number): PathShape[] {
  const skin = (k: number, wobble: number): string => {
    const pts = Array.from({ length: 12 }, (_, i): OutlinePt => {
      const deg = i * 30;
      return onShell(deg, k * (1 + wobble * Math.sin(TAU * (i / 4 + t * 0.31))), size);
    });
    return closed(pts);
  };
  const [cx, cy] = onShell(0, 0, size);
  const [rx, ry] = [6.7 * size, 8.1 * size];
  return [
    ...fill('fxLine', skin(1.1, 0.03)),
    ...fill('fx', skin(1.05, 0.03)),
    ...fill('waterDeep', crescent(cx, cy, rx * 1.03, -25, 78, 1.9 * size, ry * 0.99)),
    ...fill('fxHot', skin(0.88, 0.04)),
    ...fill('fxCore', skin(0.72, 0.05)),
    ...fill('fxHot', ...glow(t, size)),
    ...fill('waterRim', crescent(cx, cy, rx * 0.95, -5, 72, 0.85 * size, ry * 0.93)),
    ...fill('fxCore', crescent(cx, cy, rx * 0.98, 188, 262, 0.95 * size, ry * 0.98)),
  ];
}

const water: Element = {
  tip: 0.62,
  pull: 0.11,
  ring: ['fx', 'fxCore'],
  shell: bubble,
  ribbons: (parts, line) => [
    ...fill('fxLine', ...parts.map((r) => ribbonPath(r, line))),
    ...fill('fx', ...parts.map((r) => ribbonPath(r))),
    ...fill('fxHot', ...parts.map((r) => ribbonPath(inner(r, 0.92, 0.66, 0.08)))),
    ...fill('fxCore', ...parts.map((r) => ribbonPath(inner(r, 0.76, 0.28, 0.2)))),
  ],
  arms: (parts, line) => [
    ...fill('fxLine', ...parts.map((r) => ribbonPath(r, line))),
    ...fill('waterDeep', ...parts.map((r) => ribbonPath(r))),
    ...fill('fx', ...parts.map((r) => ribbonPath(inner(r, 0.97, 0.88)))),
    ...fill('fxHot', ...parts.map((r) => ribbonPath(inner(r, 0.86, 0.6, 0.04)))),
    ...fill('fxCore', ...parts.map((r) => ribbonPath(inner(r, 0.72, 0.28, 0.08)))),
    ...fill(
      'fxCore',
      ...parts.map(({ spine, widths }) => {
        const [[x, y], w] = [spine[5]!, widths[5]!];
        return circle(x - w * 0.3, y - w * 0.35, w * 0.32);
      }),
    ),
  ],
  bits: dropShapes,
  driven: (parts, line) => [
    ...fill('fireEdge', ...parts.map((t) => tearPath({ ...t, deg: t.deg + 180, bend: 0.5 }, line))),
    ...fill('fireBody', ...parts.map((t) => tearPath({ ...t, deg: t.deg + 180, bend: 0.5 }))),
    ...fill('fireGold', ...parts.map((t) => tearPath({ ...t, r: t.r * 0.5, deg: t.deg + 180, bend: 0.5 }))),
  ],
};

export const waterSwap = swapSymbols(water);
