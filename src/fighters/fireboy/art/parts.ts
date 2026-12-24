import type { PathShape } from '../../../render/rig/types';

/** The twins share limb drawings. Each segment hangs from its bone's origin along the +y axis. */
const K = 0.5523;
const n = (v: number) => String(Math.round(v * 1000) / 1000);

/** Closed capsule from (x, y0) radius r0 to (x, y1) radius r1, as SVG path data. */
export function tube(x: number, y0: number, y1: number, r0: number, r1: number): string {
  return [
    `M${n(x + r0)} ${n(y0)}`,
    `L${n(x + r1)} ${n(y1)}`,
    `C${n(x + r1)} ${n(y1 + K * r1)} ${n(x + K * r1)} ${n(y1 + r1)} ${n(x)} ${n(y1 + r1)}`,
    `C${n(x - K * r1)} ${n(y1 + r1)} ${n(x - r1)} ${n(y1 + K * r1)} ${n(x - r1)} ${n(y1)}`,
    `L${n(x - r0)} ${n(y0)}`,
    `C${n(x - r0)} ${n(y0 - K * r0)} ${n(x - K * r0)} ${n(y0 - r0)} ${n(x)} ${n(y0 - r0)}`,
    `C${n(x + K * r0)} ${n(y0 - r0)} ${n(x + r0)} ${n(y0 - K * r0)} ${n(x + r0)} ${n(y0)}Z`,
  ].join('');
}

/** `d` moved `dx` to the right. Every number in it must be part of an absolute x and y pair. */
export const shifted = (d: string, dx: number): string =>
  d.replace(
    /(-?[\d.]+)([ ,]+)(-?[\d.]+)/g,
    (_, x: string, gap: string, y: string) => `${n(+x + dx)}${gap}${y}`,
  );

/** Ellipse centred at (x, y), with an optional taller top half for Watergirl. */
export function ellipse(x: number, y: number, rx: number, ry: number, top = ry): string {
  return [
    `M${n(x + rx)} ${n(y)}`,
    `C${n(x + rx)} ${n(y + K * ry)} ${n(x + K * rx)} ${n(y + ry)} ${n(x)} ${n(y + ry)}`,
    `C${n(x - K * rx)} ${n(y + ry)} ${n(x - rx)} ${n(y + K * ry)} ${n(x - rx)} ${n(y)}`,
    `C${n(x - rx)} ${n(y - K * top)} ${n(x - K * rx)} ${n(y - top)} ${n(x)} ${n(y - top)}`,
    `C${n(x + K * rx)} ${n(y - top)} ${n(x + rx)} ${n(y - K * top)} ${n(x + rx)} ${n(y)}Z`,
  ].join('');
}

/** Outline width of the body parts, before HEAVY. */
export const LINE = 0.16;
/**
 * How far the body's outlines are moved to the right: that much thinner on the side towards the light and that much
 * thicker on the shaded one. They stay as long as they were, so a straight leg still meets the floor.
 */
export const HEAVY = 0.05;

/**
 * The lit part of a capsule drawn with the same numbers as `tube`: it leaves the shadow on the right edge and round the
 * far end, and none round the near end, so two segments join at a knee or an elbow without a dark ring. A strip along
 * the edge (src/render/rig/shade.ts) comes out lumpy on parts this thin.
 */
export const litTube = (y0: number, y1: number, r0: number, r1: number): string =>
  tube(-0.12 * Math.min(r0, r1), y0 - 0.14 * r0, y1, 0.8 * r0, 0.8 * r1);

/**
 * A limb segment from the origin to (0, len), as two symbols: the outline, drawn in a slot behind both segments
 * of the limb so the knee or elbow has no seam, and the fill with a dark right edge. His flame lights him from above,
 * so the light is widest at the shoulders and hips (`glow` 1) and narrows down to the hands and feet.
 */
function limb(len: number, r0: number, r1: number, glow = 0.55): { line: PathShape[]; fill: PathShape[] } {
  return {
    line: [{ d: tube(HEAVY, 0, len, r0 + LINE, r1 + LINE), fill: 'line' }],
    fill: [
      { d: tube(0, 0, len, r0, r1), fill: 'skinLo' },
      { d: litTube(0, len, r0, r1), fill: 'skin' },
      { d: tube(-r0 * 0.4, 0, len * 0.85, r0 * 0.5 * glow, r1 * 0.3 * glow), fill: 'skinHi' },
    ],
  };
}

/**
 * Where the head's shadow falls on a torso `r` wide at the neck: deepest in the middle, under the chin. `neck` is the
 * torso's own top edge from its left side to its right. The shadow goes all the way up to it, so no light shows
 * between them when the head squashes and the chin lifts.
 */
export const chinShadow = (r: number, neck: string): string =>
  `M${n(-r)} -1.16${neck}L${n(r)} -1.16C${n(0.6 * r)} -0.94 ${n(-0.6 * r)} -0.94 ${n(-r)} -1.16Z`;

export const THIGH = 0.95;
export const SHIN = 1.05;
export const UPPER_ARM = 0.85;
export const FORE_ARM = 0.85;
const LEG_R = 0.32;
const ARM_R = 0.22;

export const thigh = limb(THIGH, LEG_R, LEG_R * 0.95, 1);
/** Ends with a rounded, slightly flared foot whose bottom sits SHIN below the knee. */
export const shin = limb(SHIN - LEG_R - LINE, LEG_R * 0.95, LEG_R + 0.02);
export const upperArm = limb(UPPER_ARM, ARM_R, ARM_R * 0.95, 1);
/** Ends in a plain rounded tip. */
export const foreArm = limb(FORE_ARM - ARM_R - LINE, ARM_R * 0.95, ARM_R * 1.05);
/** A forearm ending in a rounded mitten, for gripping. */
export const mitten = limb(FORE_ARM - ARM_R * 1.35 - LINE, ARM_R * 0.95, ARM_R * 1.35);
const wrist = limb(FORE_ARM - ARM_R - LINE - 0.1, ARM_R * 0.95, ARM_R);
const FIST_Y = FORE_ARM - 0.3;
/** A balled-up hand for punches. */
export const fist = {
  line: [...wrist.line, { d: ellipse(HEAVY, FIST_Y, 0.34 + LINE, 0.34 + LINE), fill: 'line' }],
  fill: [
    ...wrist.fill,
    { d: ellipse(0, FIST_Y, 0.34, 0.34), fill: 'skinLo' },
    { d: ellipse(-0.05, FIST_Y - 0.05, 0.27, 0.27), fill: 'skin' },
    { d: ellipse(-0.1, FIST_Y - 0.07, 0.16, 0.13), fill: 'skinHi' },
  ],
};

/**
 * Torso in hip space: from the hips (y 0) up to the neck, mostly hidden under the head. Its fill is drawn over
 * the tops of both legs so body and legs read as one piece. The head never leaves it in any clip, so the shadow
 * under the chin is part of the drawing.
 */
const NECK = 0.65;
const neck =
  `L${-NECK} -1.3C${-NECK} ${n(-1.3 - K * NECK)} ${n(-K * NECK)} ${-1.3 - NECK} 0 ${-1.3 - NECK}` +
  `C${n(K * NECK)} ${-1.3 - NECK} ${NECK} ${n(-1.3 - K * NECK)} ${NECK} -1.3`;
export const torso = {
  line: [{ d: tube(HEAVY, -1.3, -0.25, 0.66 + LINE, 0.7 + LINE), fill: 'line' }],
  fill: [
    { d: tube(0, -1.3, -0.25, 0.66, 0.7), fill: 'skinLo' },
    { d: tube(-0.11, -1.3, -0.23, 0.55, 0.59), fill: 'skin' },
    { d: tube(-0.3, -0.72, -0.25, 0.17, 0.12), fill: 'skinHi' },
    { d: chinShadow(NECK, neck), fill: 'skinLo' },
  ],
};

/** The torso while the head is behind it (HEAD_BEHIND in poses.ts), where no chin shades it. */
export const torsoBare = { line: torso.line, fill: torso.fill.slice(0, -1) };
