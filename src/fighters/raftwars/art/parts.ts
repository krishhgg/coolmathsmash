/** The kids' measurements, in rig units, shared by their drawings and their poses. */

/** The even outline of a big inflated thing. */
export const LINE = 0.34;

/** The dark line round the pair as one shape (outline.ts): just under two pixels in a match. */
export const EDGE = 0.32;

/** Shoulder to elbow. */
export const UPPER_ARM = 1.7;
/** Elbow to the middle of the hand. */
export const FORE_ARM = 1.55;
export const THIGH = 1.85;
/** Knee to ankle. */
export const SHIN = 1.8;

/** The little brother's one-piece limbs, from the shoulder or hip down. */
export const BRO_ARM = 1.45;
export const BRO_LEG = 1.5;

/** Where the hands hold the launcher, and the end of its barrel, from the pivot above the trigger grip. */
export const GRIP_REAR: [number, number] = [-0.55, 0.8];
export const GRIP_FRONT: [number, number] = [1.55, 0.7];
export const MUZZLE: [number, number] = [3.25, 0];
