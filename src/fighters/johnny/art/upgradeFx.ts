import type { PathShape } from '../../../render/rig/types';
import { ANKLE } from './body';
import { fill, glow, linear } from './light';
import { glint } from './props';
import { poly, smooth, type P } from './shapes';

/**
 * Max Upgrade's effects (the Final Smash, src/fighters/johnny/finalSmash.ts): a coin-gold aura that flares behind him as
 * he buys every upgrade at once, and the flame jets his fully upgraded boots fire from their soles.
 */

/** The aura's outer radius at scale 1, about his half-height: fx4 sits on his middle. */
export const AURA_RADIUS = 10;

/** An up-arrow chevron (the shop's upgrade mark) centred on (x, y), `s` wide, two tones and an inked edge. */
function chevron(x: number, y: number, s: number): PathShape[] {
  const arrow = (k: number, lift: number, color: string): PathShape => {
    const [w, h] = [s * 0.5 * k, s * 0.52 * k];
    const [t, cy] = [s * 0.42 * k, y + lift];
    return fill(
      poly([
        [x, cy - h],
        [x + w, cy + h * 0.15],
        [x + w, cy + h * 0.15 + t],
        [x, cy - h + t],
        [x - w, cy + h * 0.15 + t],
        [x - w, cy + h * 0.15],
      ]),
      color,
    );
  };
  return [
    glow(x, y, s * 1.1, 'coinHi', 0.5),
    arrow(1.24, 0, 'coinLine'),
    arrow(1, 0, 'coinLo'),
    arrow(0.86, -0.08 * s, 'coinHi'),
  ];
}

/** A ray from `r0` to `r1` out from the middle at `deg`, `w` wide at its foot, fading as it goes. */
function ray(deg: number, r0: number, r1: number, w: number, color: string, alpha: number): PathShape {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (r: number, off: number): P => [c * r - s * off, s * r + c * off];
  return {
    d: poly([at(r0, -w), at(r1, -w * 1.7), at(r1, w * 1.7), at(r0, w)]),
    fill: linear(
      [c * r0, s * r0],
      [c * r1, s * r1],
      [
        [0, color, alpha],
        [1, color, 0],
      ],
    ),
  };
}

/**
 * Drawing `k` of the aura: a gold glow, rays alternating long and short that turn a step each drawing, sparkles round the
 * rim, and upgrade chevrons rising past him.
 */
function aura(k: number): PathShape[] {
  const R = AURA_RADIUS;
  const turn = k * 10;
  const shapes: PathShape[] = [glow(0, 0, R, 'coin', 0.95), glow(0, 0, R * 0.7, 'coinHi', 0.9)];
  for (let i = 0; i < 12; i++) {
    const long = (i % 2 ? 0.78 : 1) * R * (1 + 0.04 * ((i + k) % 3));
    shapes.push(ray(turn + i * 30, 0.2 * R, long, i % 2 ? 0.34 : 0.55, i % 2 ? 'coinHi' : 'coin', 0.95));
  }
  for (let i = 0; i < 5; i++) {
    const a = ((turn * 2 + 45 + i * 72 + k * 23) * Math.PI) / 180;
    const r = R * (0.74 + 0.1 * ((i + k) % 2));
    const size = 0.9 + 0.5 * ((i + k) % 2);
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    shapes.push(glow(x, y, size * 1.1, 'coinHi', 0.7), glint(x, y, size, 'shine'));
  }
  // Chevrons drift up through the glow, two units a drawing, wrapping round.
  for (const [x, y0] of [
    [-5.6, 4],
    [5.8, 1],
    [-1.6, -2],
  ] as const) {
    const y = ((((y0 - k * 2 + 9) % 18) + 18) % 18) - 9;
    shapes.push(...chevron(x, y, 2.3 - Math.abs(y) / 9));
  }
  return shapes;
}

export const AURA_DRAWINGS = 3;

/**
 * A boot's flame jet, in foot space: the sole at y = ANKLE under the ankle, the flame pouring out of it down +y, `len`
 * long, `lick` swaying its tongues. Red outside, then orange, yellow and a white core.
 */
function jet(len: number, wide: number, lick: number): PathShape[] {
  const y = ANKLE;
  const cx = 0.6;
  const flame = (w: number, l: number, color: string): PathShape =>
    fill(
      smooth([
        [cx - w * wide, y, 0],
        [cx + w * wide, y, 0],
        [cx + w * 1.05 * wide, y + l * 0.26],
        [cx + (w * 0.72 + lick) * wide, y + l * 0.66, 0],
        [cx + w * 0.42 * wide, y + l * 0.56],
        [cx + lick * 0.6, y + l, 0],
        [cx - w * 0.4 * wide, y + l * 0.52],
        [cx - (w * 0.8 - lick) * wide, y + l * 0.72, 0],
        [cx - w * 1.05 * wide, y + l * 0.26],
      ]),
      color,
    );
  return [
    glow(cx, y + len * 0.3, len * 0.75, 'hitMid', 0.7),
    flame(1.15, len, 'hitLine'),
    flame(0.92, len * 0.84, 'hitMid'),
    flame(0.66, len * 0.64, 'hitHi'),
    flame(0.38, len * 0.4, 'hit'),
  ];
}

/** Each drawing's length, width and sway: three flickering flames, big and small. */
const JETS = [
  [1, 1, 0.1],
  [0.82, 0.92, -0.14],
  [1.12, 1.05, 0.02],
] as const;

export const upgradeFxSymbols: Record<string, PathShape[]> = {
  ...Object.fromEntries(Array.from({ length: AURA_DRAWINGS }, (_, k) => [`upgradeAura${k}`, aura(k)])),
  ...Object.fromEntries(JETS.map(([l, w, lick], k) => [`bootJet${k}`, jet(3.6 * l, w, lick)])),
  ...Object.fromEntries(JETS.map(([l, w, lick], k) => [`bootJetSmall${k}`, jet(1.9 * l, 0.8 * w, lick)])),
};

export const upgradeFxLoops = {
  upgradeAura: { loop: Array.from({ length: AURA_DRAWINGS }, (_, k) => `upgradeAura${k}`), fps: 15 },
  bootJet: { loop: JETS.map((_, k) => `bootJet${k}`), fps: 30 },
  bootJetSmall: { loop: JETS.map((_, k) => `bootJetSmall${k}`), fps: 30 },
};
