import type { PathShape } from '../../../render/rig/types';
import { ink, line } from '../../fireboy/art/head';
import {
  FORE_ARM,
  HEAVY,
  LINE,
  SHIN,
  THIGH,
  UPPER_ARM,
  chinShadow,
  ellipse,
  litTube,
  shifted,
  tube,
} from '../../fireboy/art/parts';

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

const solid = (d: string, fill: string): PathShape => ({ d, fill });

/** A limb from its joint to (0, len), narrowing from `r0` to `r1`, lit along its left edge and in shadow on its right. */
const limb = (len: number, r0: number, r1: number): Part => ({
  line: [solid(tube(HEAVY, 0, len, r0 + LINE, r1 + LINE), 'line')],
  fill: [
    solid(tube(0, 0, len, r0, r1), 'waterLo'),
    solid(litTube(0, len, r0, r1), 'water'),
    solid(tube(-r0 * 0.45, len * 0.1, len * 0.85, r0 * 0.24, r1 * 0.2), 'foam'),
  ],
});

/** A forearm ending in a round hand of radius `hand`, whose edge is at the length the clips reach with. */
function arm(hand: number): Part {
  const y = FORE_ARM - hand - LINE;
  const sleeve = limb(y, ARM * 0.95, ARM * 0.85);
  return {
    line: [...sleeve.line, solid(ellipse(HEAVY, y, hand + LINE, hand + LINE), 'line')],
    fill: [
      ...sleeve.fill,
      solid(ellipse(0, y, hand, hand), 'waterLo'),
      solid(ellipse(-0.13 * hand, y - 0.13 * hand, 0.8 * hand, 0.8 * hand), 'water'),
    ],
  };
}

/** A round boot: any more toe would dig into the floor as the shin tilts. */
const BOOT = { y: SHIN - LEG - 0.03 - LINE, r: LEG + 0.04 };
const boot = (out: number, x = 0) => tube(x, BOOT.y - 0.22, BOOT.y, BOOT.r - 0.05 + out, BOOT.r + out);
const shin = limb(BOOT.y, LEG * 0.95, LEG * 0.9);

/** The hem's scallops, from the right hip back to the left, `y` below the hip. */
const hem = (y: number) =>
  `C1 ${y + 0.3} 0.62 ${y + 0.3} 0.45 ${y} C0.26 ${y + 0.32} -0.2 ${y + 0.32} -0.38 ${y} C-0.58 ${y + 0.3} -0.98 ${y + 0.3} -1.2 ${y - 0.05}`;
const DRESS = `M0.5 -1.45 C0.5 -0.95 0.62 -0.6 1.22 0.05 ${hem(0.08)} C-0.62 -0.6 -0.5 -0.95 -0.5 -1.45Z`;

const CHIN = chinShadow(0.48, 'L-0.48 -1.45L0.48 -1.45');

const parts: Record<string, Part> = {
  thigh: limb(THIGH, LEG, LEG * 0.95),
  shin: {
    line: [...shin.line, solid(boot(LINE, HEAVY), 'line')],
    fill: [
      ...shin.fill,
      solid(boot(0), 'hairLo'),
      solid(boot(-0.06, -0.05), 'hair'),
      solid(ellipse(-0.11, BOOT.y - 0.12, 0.08, 0.16), 'hairHi'),
    ],
  },
  upperArm: limb(UPPER_ARM, ARM, ARM * 0.95),
  foreArm: arm(0.22),
  mitten: arm(0.29),
  fist: arm(0.36),
  /** The dress is inked where it lies over her legs too, so its hem shows. Her head shades its neck in every clip. */
  torso: {
    line: [ink(shifted(DRESS, HEAVY), 'line', 2 * LINE)],
    fill: [
      ink(DRESS, 'hair', 0.15),
      solid(
        'M0.42 -1.4 C0.44 -0.95 0.56 -0.6 1.14 0.04 L0.45 0.06 C0.42 -0.45 0.26 -0.9 0.2 -1.4Z',
        'hairLo',
      ),
      solid(
        'M-0.33 -0.9 C-0.38 -0.62 -0.55 -0.36 -0.82 -0.05 L-0.42 -0.02 C-0.25 -0.36 -0.16 -0.62 -0.14 -0.88Z',
        'hairHi',
      ),
      solid(CHIN, 'hairLo'),
      { ...line(`M1.16 0.02 ${hem(0.02)}`, 0.17), stroke: { color: 'foam', width: 0.17 } },
    ],
  },
};

export const body: Record<string, Part> = {
  ...parts,
  /** The dress while her head is behind it, where no chin shades it. */
  torsoBare: { line: parts.torso!.line, fill: parts.torso!.fill.filter((s) => s.d !== CHIN) },
};
