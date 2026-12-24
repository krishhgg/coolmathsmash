import type { PathShape } from '../../../render/rig/types';
import { ink, line, smooth } from '../../fireboy/art/head';
import { FORE_ARM, LINE, SHIN, THIGH, UPPER_ARM, ellipse, tube } from '../../fireboy/art/parts';

/**
 * Watergirl's body: slim arms and legs in the blue of her face, boots in the blue of her hair, and a short dress that
 * flares over her hips with a hem of foam. The joints are where Fireboy's are, so the twins' clips fit her.
 */

interface Part {
  line: PathShape[];
  fill: PathShape[];
}

const LEG = 0.29;
const ARM = 0.2;

const solid = (d: string, fill: string): PathShape => ({ d: smooth(d), fill });

/** A limb from its joint to (0, len), narrowing from `r0` to `r1`, lit along its left edge. */
const limb = (len: number, r0: number, r1: number): Part => ({
  line: [solid(tube(0, 0, len, r0 + LINE, r1 + LINE), 'line')],
  fill: [
    solid(tube(0, 0, len, r0, r1), 'water'),
    solid(tube(-r0 * 0.45, len * 0.1, len * 0.85, r0 * 0.24, r1 * 0.2), 'foam'),
  ],
});

/** A forearm ending in a round hand of radius `hand`, whose edge is at the length the clips reach with. */
function arm(hand: number): Part {
  const y = FORE_ARM - hand - LINE;
  const sleeve = limb(y, ARM * 0.95, ARM * 0.85);
  return {
    line: [...sleeve.line, solid(ellipse(0, y, hand + LINE, hand + LINE), 'line')],
    fill: [...sleeve.fill, solid(ellipse(0, y, hand, hand), 'water')],
  };
}

/** A round boot: any more toe would dig into the floor as the shin tilts. */
const BOOT = { y: SHIN - LEG - 0.03 - LINE, r: LEG + 0.04 };
const boot = (out: number) => tube(0, BOOT.y - 0.22, BOOT.y, BOOT.r - 0.05 + out, BOOT.r + out);
const shin = limb(BOOT.y, LEG * 0.95, LEG * 0.9);

/** The hem's scallops, from the right hip back to the left, `y` below the hip. */
const hem = (y: number) =>
  `C1 ${y + 0.3} 0.62 ${y + 0.3} 0.45 ${y} C0.26 ${y + 0.32} -0.2 ${y + 0.32} -0.38 ${y} C-0.58 ${y + 0.3} -0.98 ${y + 0.3} -1.2 ${y - 0.05}`;
const DRESS = `M0.5 -1.45 C0.5 -0.95 0.62 -0.6 1.22 0.05 ${hem(0.08)} C-0.62 -0.6 -0.5 -0.95 -0.5 -1.45Z`;

export const body: Record<string, Part> = {
  thigh: limb(THIGH, LEG, LEG * 0.95),
  shin: {
    line: [...shin.line, solid(boot(LINE), 'line')],
    fill: [...shin.fill, solid(boot(0), 'hair'), solid(ellipse(-0.11, BOOT.y - 0.12, 0.08, 0.16), 'hairHi')],
  },
  upperArm: limb(UPPER_ARM, ARM, ARM * 0.95),
  foreArm: arm(0.22),
  mitten: arm(0.29),
  fist: arm(0.36),
  /** The dress is inked where it lies over her legs too, so its hem shows. */
  torso: {
    line: [ink(DRESS, 'line', 2 * LINE)],
    fill: [
      ink(DRESS, 'hair', 0.15),
      solid(
        'M-0.3 -1.2 C-0.32 -0.8 -0.45 -0.5 -0.82 -0.05 L-0.42 -0.02 C-0.2 -0.5 -0.12 -0.8 -0.12 -1.2Z',
        'hairHi',
      ),
      { ...line(`M1.16 0.02 ${hem(0.02)}`, 0.17), stroke: { color: 'foam', width: 0.17 } },
    ],
  },
};
