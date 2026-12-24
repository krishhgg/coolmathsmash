import type { Rig, Slot } from '../../../render/rig/types';
import { FORE_ARM, SHIN, THIGH, UPPER_ARM, symbols } from './parts';

/** Outline slots for both segments of a limb, then their fills, so the elbow or knee has no seam. */
function limbSlots(upper: string, lower: string, upperSym: string, lowerSym: string): Slot[] {
  return [
    { name: `${upper}Line`, bone: upper, symbol: `${upperSym}Line` },
    { name: `${lower}Line`, bone: lower, symbol: `${lowerSym}Line` },
    { name: upper, bone: upper, symbol: upperSym },
    { name: lower, bone: lower, symbol: lowerSym },
  ];
}

/** Rig y of the hips and of the centre of the face at rest. */
export const HIP_Y = -2.85;
export const HEAD_Y = -9.72;
/** The head is drawn a size up from the body, for the big-headed look of the games. */
const HEAD_SCALE = 1.1;

/**
 * Bob's skeleton, standing and facing right. `body` sits at his middle so rotating it turns the whole fighter;
 * the baton and stun gun ride in the front fist, the swung sack in the back fist, the carried sack on his back.
 * `fx1`-`fx4` and `fxS` are free effect bones that clips place in rig space. `dark`, on `fxDark`, is the dark Lights Out
 * (the Final Smash) draws over the stage, the other fighters and all of him but the effects above it.
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'body', parent: 'root', x: 0, y: -5.5 },
    { name: 'hip', parent: 'body', x: 0, y: 5.5 + HIP_Y },
    { name: 'torso', parent: 'hip', x: 0, y: 0 },
    { name: 'neck', parent: 'torso', x: 0, y: -3.6 },
    { name: 'head', parent: 'neck', x: 0, y: HEAD_Y - HIP_Y + 3.6, sx: HEAD_SCALE, sy: HEAD_SCALE },
    { name: 'face', parent: 'head', x: 0, y: 0 },
    { name: 'hat', parent: 'head', x: 0, y: 0 },
    { name: 'brim', parent: 'hat', x: 0, y: 0 },
    // The quill, tucked in the fold of the cap at the back.
    { name: 'feather', parent: 'hat', x: -2.35, y: -2.4, rot: -40 },
    { name: 'scarf', parent: 'torso', x: -1.5, y: -3.4, rot: -24 },
    { name: 'sackC', parent: 'torso', x: -1.4, y: -3.2, rot: 60 },
    { name: 'armB', parent: 'torso', x: -2.0, y: -2.95, rot: 16, localScale: true },
    { name: 'foreB', parent: 'armB', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'handB', parent: 'foreB', x: 0, y: FORE_ARM },
    // The hands' drawings turn over on bones of their own, so what the hand carries doesn't.
    { name: 'palmB', parent: 'handB', x: 0, y: 0 },
    { name: 'sackH', parent: 'handB', x: 0, y: 0.55 },
    { name: 'armF', parent: 'torso', x: 2.0, y: -2.95, rot: -16, localScale: true },
    { name: 'foreF', parent: 'armF', x: 0, y: UPPER_ARM, localScale: true },
    { name: 'handF', parent: 'foreF', x: 0, y: FORE_ARM },
    { name: 'palmF', parent: 'handF', x: 0, y: 0 },
    { name: 'baton', parent: 'handF', x: 0, y: 0.55 },
    { name: 'gun', parent: 'handF', x: 0, y: 0.5 },
    { name: 'thighB', parent: 'hip', x: -1.0, y: 0, localScale: true },
    { name: 'shinB', parent: 'thighB', x: 0, y: THIGH, localScale: true },
    { name: 'footB', parent: 'shinB', x: 0, y: SHIN },
    { name: 'thighF', parent: 'hip', x: 1.0, y: 0, localScale: true },
    { name: 'shinF', parent: 'thighF', x: 0, y: THIGH, localScale: true },
    { name: 'footF', parent: 'shinF', x: 0, y: SHIN },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
    { name: 'fx4', parent: 'root', x: 0, y: 0 },
    { name: 'coin1', parent: 'root', x: 0, y: 0 },
    { name: 'coin2', parent: 'root', x: 0, y: 0 },
    { name: 'fxS', parent: 'root', x: 0, y: 0 },
    { name: 'fxDark', parent: 'root', x: 0, y: 0 },
  ],
  slots: [
    { name: 'fxBack', bone: 'fx4', symbol: null },
    { name: 'smear', bone: 'fxS', symbol: null },
    { name: 'scarf', bone: 'scarf', symbol: null },
    { name: 'sackBack', bone: 'sackC', symbol: null },
    ...limbSlots('armB', 'foreB', 'upperArm', 'foreArm'),
    { name: 'handB', bone: 'palmB', symbol: 'handOpen' },
    { name: 'sack', bone: 'sackH', symbol: null },
    ...limbSlots('thighB', 'shinB', 'thigh', 'shin'),
    { name: 'footB', bone: 'footB', symbol: 'shoe' },
    ...limbSlots('thighF', 'shinF', 'thigh', 'shin'),
    { name: 'footF', bone: 'footF', symbol: 'shoe' },
    { name: 'hips', bone: 'hip', symbol: 'hips' },
    { name: 'torso', bone: 'torso', symbol: 'torso' },
    { name: 'wrap', bone: 'torso', symbol: null },
    ...limbSlots('armF', 'foreF', 'upperArm', 'foreArm'),
    { name: 'baton', bone: 'baton', symbol: null },
    { name: 'gun', bone: 'gun', symbol: null },
    { name: 'handF', bone: 'palmF', symbol: 'handOpen' },
    { name: 'head', bone: 'head', symbol: 'head3q' },
    { name: 'face', bone: 'face', symbol: 'face3q' },
    { name: 'feather', bone: 'feather', symbol: 'feather3' },
    { name: 'hat', bone: 'hat', symbol: 'hat3q' },
    { name: 'pin', bone: 'hat', symbol: null },
    { name: 'pinFront', bone: 'hat', symbol: null },
    { name: 'brim', bone: 'brim', symbol: null },
    { name: 'gear', bone: 'hat', symbol: null },
    { name: 'gearFront', bone: 'hat', symbol: null },
    { name: 'dark', bone: 'fxDark', symbol: null, decor: true },
    { name: 'coin1', bone: 'coin1', symbol: null },
    { name: 'coin2', bone: 'coin2', symbol: null },
    { name: 'fx1', bone: 'fx1', symbol: null },
    { name: 'fx2', bone: 'fx2', symbol: null },
    { name: 'fx3', bone: 'fx3', symbol: null },
  ],
  symbols,
};

/** Lengths the IK helpers need: the wrist and the ankle sit this far down their lower bone. */
export const HAND = FORE_ARM;
export const FOOT = SHIN;
