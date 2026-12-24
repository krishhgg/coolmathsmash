import type { AnimClip } from '../../../render/rig/types';
import {
  AWAY,
  CALM,
  CLAMP,
  DUST,
  EFFORT,
  FALL_FUR,
  FEET,
  FIERCE,
  FOCUS,
  GRAB,
  HALF,
  HAPPY,
  PUFF,
  RISE_FUR,
  ROLL_FUR,
  RUN_FUR,
  SHOCK,
  WHIP,
  YELL,
  at,
  ball,
  key,
  type Ball,
  type Pt,
} from './poses';

/**
 * Specials. Their frame data isn't final, so the timings follow the roster: Point Grapple reaches its target 12
 * frames after the shot, Candy Frisbee lets go on 14, Quick Grapple fires on 8 and Stick Tight braces from 4 to 60
 * with 40 frames to recover. Where the grabber latches depends on the game, so the clips use a typical target.
 */

const STAND: Ball = {};

/**
 * Point Grapple's typical target, up and ahead: where the lab shows the reticle and the line (art.reticle and
 * art.tetherLine; in a match the renderer draws both from the real aim and line).
 */
export const TARGET: Pt = [22, -19];

/** Where a paw goes to point or pull along `deg`: `r` units from (0, `cy`), about the ball's middle. */
const reach = (deg: number, r: number, cy = -5.2): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * r, cy + Math.sin(a) * r, deg];
};

/** The braced ball of Stick Tight, rocked by its armour's strain. */
const braced = (odd: boolean): Ball => ({
  x: -0.3,
  y: -0.1,
  sx: odd ? 1.26 : 1.21,
  sy: odd ? 0.78 : 0.82,
  puff: odd ? 1.05 : 1.08,
  face: { y: 0.4 },
  look: odd ? [0.5, 0.15] : [0.45, 0.05],
  footB: [-3.6, 0],
  footF: [2.8, 0],
  pawF: [6.1, -2.5, 34],
  hair: odd ? 9 : -9,
  grab: { from: [0.5, -4.2], to: [7.4, -1.9] },
});

export const SPECIALS: Record<string, AnimClip> = {
  /**
   * Point Grapple: aims, fires the grabber, latches, and is reeled up the line. The renderer draws IQ Ball's reticle
   * at the aim and the grabber from his hand to the line's real end (src/render/reticle.ts, tetherLine.ts), so the
   * clip draws neither. The line anchors by 23 at the latest (fired on 12, 12 frames out), so a long reel holds on
   * 28, pulled along, until the reel arrives.
   */
  neutralB: {
    length: 50,
    reel: 28,
    swaps: FOCUS,
    keys: [
      key(0, ball({ look: [0.3, -0.2], pawB: [2, -5] }), { ease: 'out' }),
      key(
        8,
        ball({
          sx: 1.12,
          sy: 0.88,
          look: [0.5, -0.45],
          face: { y: 0.2 },
          pawB: [3.2, -5.2, -30],
          footB: [-2.6, 0],
          footF: [2.4, 0],
        }),
        {
          ease: 'inOut',
          swaps: { ...FOCUS, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        11,
        ball({
          x: -0.7,
          sx: 1.2,
          sy: 0.8,
          tilt: -8,
          look: [0.55, -0.55],
          pawB: [2.6, -4.6, -35],
          footB: [-2.8, 0],
          footF: [2.6, 0],
        }),
        {
          ease: 'in',
          swaps: { ...EFFORT, ...PUFF, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        12,
        ball({
          x: 0.5,
          sx: 0.93,
          sy: 1.1,
          tilt: -4,
          look: [0.55, -0.6],
          pawB: reach(-39, 6.6),
          footB: [-2.6, 0, 12],
          footF: [2.4, 0],
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...PUFF, pawB: 'pawOpen', ...FEET },
        },
      ),
      key(
        16,
        ball({
          x: 0.2,
          sx: 0.97,
          sy: 1.04,
          tilt: -10,
          look: [0.55, -0.6],
          pawB: reach(-39, 6.3),
          footB: [-2.6, 0],
          footF: [2.4, 0],
        }),
        {
          ease: 'linear',
          swaps: { ...FOCUS, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        24,
        ball({
          x: -0.2,
          sx: 0.92,
          sy: 1.08,
          tilt: -20,
          look: [0.55, -0.6],
          pawB: reach(-39, 6.2),
          footB: [-2.4, -0.1, 14],
          footF: [2.2, -0.5, -20],
        }),
        {
          ease: 'out',
          swaps: { ...SHOCK, pawB: 'pawFist', ...FEET },
        },
      ),
      // Off his feet, clear of the floor even when the line missed.
      key(
        28,
        ball({
          y: -2.1,
          float: true,
          sx: 1.2,
          sy: 0.83,
          tilt: -40,
          look: [0.5, -0.5],
          pawB: reach(-39, 6.9, -6.9),
          footB: [-5.0, -4.0, 38],
          footF: [-2.6, -3.3, 38],
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...RUN_FUR, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        40,
        ball({
          y: -2.1,
          float: true,
          sx: 1.22,
          sy: 0.81,
          tilt: -40,
          look: [0.5, -0.5],
          pawB: reach(-39, 6.9, -6.9),
          footB: [-5.0, -4.0, 38],
          footF: [-2.6, -3.3, 38],
        }),
        {
          ease: 'inOut',
        },
      ),
      key(
        44,
        ball({
          float: true,
          sx: 0.94,
          sy: 1.07,
          tilt: -10,
          pawB: [3, -6],
          footB: [-2.4, -0.6, 20],
          footF: [0.6, -0.7, 20],
        }),
        {
          ease: 'out',
          swaps: { ...HALF, mouth: 'mouthO', ...RISE_FUR },
        },
      ),
      key(47, undefined, { swaps: CALM }),
      key(50, ball({ float: true })),
    ],
  },
  /** Candy Frisbee: winds back with a candy and flings it flat like a frisbee (it leaves his side on 14). */
  sideB: {
    length: 45,
    swaps: { ...EFFORT, prop: 'candy' },
    keys: [
      key(0, ball({ fx1: at(-1.5, -5, 0.2), pawB: [-1, -5, 180] }), {
        ease: 'out',
        swaps: { ...FOCUS, prop: 'candy' },
        z: { prop: 4.5 },
      }),
      key(
        8,
        ball({
          x: -0.8,
          tilt: -14,
          sx: 0.9,
          sy: 1.09,
          look: [0.5, -0.1],
          fx1: at(-7.4, -6.7, 1),
          pawB: [-5.4, -6.2, 188],
          footB: [-2.8, 0],
          footF: [2, 0],
        }),
        {
          ease: 'inOut',
          swaps: { ...FOCUS, prop: 'candy', pawB: 'pawOpen', ...FEET },
        },
      ),
      key(
        11,
        ball({
          x: -1.2,
          tilt: -18,
          sx: 0.87,
          sy: 1.12,
          look: [0.55, -0.1],
          fx1: at(-8.0, -6.2, 1),
          pawB: [-6, -5.8, 184],
          footB: [-3, 0],
          footF: [1.8, 0, -14],
        }),
        {
          ease: 'in',
          swaps: { ...EFFORT, prop: 'candy', pawB: 'pawOpen', ...FEET },
        },
      ),
      // Flung round in front of him: the paw goes behind the ball and comes out the far side with the candy.
      key(
        13,
        ball({
          x: 0.6,
          tilt: 4,
          sx: 1.12,
          sy: 0.9,
          look: [0.55, 0],
          fx1: at(3.4, -5.7, 1),
          pawB: [2.0, -5.6, 0],
          footB: [-3, 0, 10],
          footF: [2.6, 0],
          fx3: at(5.5, -5.5, 0.8),
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, prop: 'candy', ...RUN_FUR, ...FEET },
        },
      ),
      key(
        14,
        ball({
          x: 1.6,
          tilt: 12,
          sx: 1.2,
          sy: 0.85,
          look: [0.55, 0],
          face: { x: 0.5 },
          fx1: at(8.5, -5.5, 1),
          pawB: [7.4, -5.5, 0, 1.05],
          footB: [-3, 0, 18],
          footF: [3, 0],
          fx3: at(7.0, -5.5, 1.15),
        }),
        {
          ease: 'out',
          swaps: { ...YELL, prop: 'candy', pawB: 'pawOpen', fxBack: 'jabSmear', ...RUN_FUR, ...FEET },
          z: {},
        },
      ),
      key(15, undefined, { swaps: { ...YELL, prop: null, pawB: 'pawOpen', ...RUN_FUR, ...FEET } }),
      key(
        20,
        ball({
          x: 1.5,
          tilt: 9,
          sx: 1.1,
          sy: 0.93,
          look: [0.55, 0],
          face: { x: 0.4 },
          pawB: [7.1, -6, -14],
          footB: [-2.8, 0, 8],
          footF: [3, 0],
        }),
        {
          ease: 'inOut',
          swaps: { ...HAPPY, prop: null, pawB: 'pawOpen', ...FEET },
        },
      ),
      key(
        30,
        ball({
          x: 0.4,
          sx: 0.95,
          sy: 1.06,
          tilt: -4,
          pawB: [3.2, -5.4, -10],
          footB: [-2.2, 0],
          footF: [2, 0],
        }),
        {
          ease: 'inOut',
        },
      ),
      key(32, undefined, { swaps: { ...HAPPY, prop: null } }),
      key(38, ball({ sx: 1.04, sy: 0.97 }), { swaps: { ...CALM, prop: null } }),
      key(45, ball(STAND)),
    ],
  },
  /**
   * Quick Grapple: fires the grabber straight up on 8 and zips up the line after it. The renderer draws the grabber
   * from his hand to the line's real end (src/render/tetherLine.ts), so the clip leaves it out. The line anchors by
   * 17 at the latest (fired on 8, 10 frames out), so a long reel holds on 24, stretched along the line, until the
   * reel arrives.
   */
  upB: {
    length: 40,
    reel: 24,
    swaps: FOCUS,
    keys: [
      key(0, ball({ float: true, look: [0.2, -0.5], pawB: [0, -6] }), { ease: 'out' }),
      key(
        6,
        ball({
          float: true,
          sx: 1.24,
          sy: 0.78,
          look: [0.2, -0.65],
          face: { y: -0.2 },
          pawB: [0.6, -8, -90],
          footB: [-1.8, -1.4],
          footF: [1.4, -1.4],
        }),
        {
          ease: 'in',
          swaps: { ...EFFORT, ...PUFF, ...FEET },
        },
      ),
      key(
        8,
        ball({
          float: true,
          sx: 0.88,
          sy: 1.15,
          look: [0.1, -0.75],
          pawB: [0.3, -12, -90, 1.05],
          footB: [-1.6, 0, 24],
          footF: [1.3, 0, 24],
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...PUFF, pawB: 'pawOpen', ...FEET },
        },
      ),
      key(
        12,
        ball({
          float: true,
          sx: 0.9,
          sy: 1.12,
          look: [0, -0.75],
          pawB: [0.1, -11.6, -90],
          footB: [-1.5, 0, 34],
          footF: [1.2, 0.2, 34],
        }),
        {
          ease: 'linear',
          swaps: { ...FOCUS, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        16,
        ball({
          float: true,
          sx: 0.78,
          sy: 1.3,
          look: [0, -0.8],
          pawB: [0, -12.4, -90],
          footB: [-1.3, 1.2, 58],
          footF: [1, 1.5, 58],
          hair: 20,
        }),
        {
          ease: 'linear',
          swaps: { ...YELL, ...RISE_FUR, pawB: 'pawFist', ...FEET },
        },
      ),
      key(
        28,
        ball({
          float: true,
          sx: 0.8,
          sy: 1.27,
          look: [0, -0.8],
          pawB: [0, -12.2, -90],
          footB: [-1.3, 1.1, 62],
          footF: [1, 1.3, 62],
          hair: 22,
        }),
        {
          ease: 'out',
        },
      ),
      key(29, undefined, { swaps: { ...HAPPY, ...ROLL_FUR } }),
      key(
        32,
        ball({
          float: true,
          sx: 1.05,
          sy: 0.96,
          tilt: 120,
          pawB: [0, -7, -90],
          footB: [-1, -1],
          footF: [1, -1],
        }),
        { ease: 'linear' },
      ),
      key(38, ball({ float: true, sx: 1, sy: 1, tilt: 345 }), {
        ease: 'out',
        swaps: { ...FALL_FUR, ...CALM },
      }),
      key(40, ball({ float: true, tilt: 360 })),
    ],
  },
  /**
   * Stick Tight: drives the claw into the floor in front of him on 4, hangs on with both paws and braces, armoured,
   * until 60; then wrenches it loose.
   */
  downB: {
    length: 100,
    swaps: FIERCE,
    keys: [
      key(0, ball({ look: [0.2, 0.3], footB: [-2.4, 0], footF: [2, 0] }), { ease: 'out', swaps: FOCUS }),
      key(
        2,
        ball({
          y: -1.0,
          sx: 0.88,
          sy: 1.12,
          tilt: 7,
          look: [0.4, 0.4],
          grab: { from: [1, -7], to: [7.6, -10], near: -20 },
          footB: [-2.6, 0],
          footF: [2.2, 0],
          pawF: [5.7, -6.0, -14],
        }),
        {
          ease: 'in',
          swaps: { ...YELL, ...CLAMP, ...FEET },
        },
      ),
      key(4, ball({ ...braced(false), sx: 1.32, sy: 0.74, hair: 16, fx3: at(7.6, 0, 0.72) }), {
        ease: 'inOut',
        swaps: { ...FIERCE, ...GRAB, ...PUFF, ...FEET, pawF: 'mittFist', ...DUST },
      }),
      key(10, undefined, { swaps: { ...FIERCE, ...GRAB, ...PUFF, ...FEET, pawF: 'mittFist' } }),
      ...[12, 20, 28, 36, 44, 52, 60].map((f, i) =>
        key(f, ball({ ...braced(i % 2 === 0), fx3: at(7.6, 0, 0.9) }), { ease: 'inOut' }),
      ),
      // Hauls back on the cord, and the claw pops out of the floor.
      key(
        66,
        ball({
          x: -1.4,
          sx: 0.88,
          sy: 1.12,
          tilt: -15,
          look: [0.5, 0.2],
          footB: [-3.4, 0],
          footF: [2.4, 0, -10],
          grab: { from: [-0.5, -5], to: [7.0, -2.2] },
        }),
        {
          ease: 'in',
          swaps: { ...EFFORT, ...GRAB, ...FEET },
        },
      ),
      key(
        70,
        ball({
          x: -1.8,
          y: -0.5,
          sx: 1.05,
          sy: 0.96,
          tilt: -20,
          look: [0.3, -0.4],
          footB: [-3.2, 0],
          footF: [1.4, -0.9, -30],
          grab: { from: [-1, -5], to: [5.6, -11], near: -30 },
        }),
        {
          ease: 'inOut',
          swaps: { ...SHOCK, ...WHIP, tip: 'tipOpen', ...FEET },
        },
      ),
      key(
        79,
        ball({ x: -0.3, sx: 1.12, sy: 0.89, tilt: 3, grab: { from: [0, -4.8], to: [2.8, -5], near: 0 } }),
        {
          ease: 'inOut',
          swaps: { ...HALF, ...GRAB, mouth: 'mouthO' },
        },
      ),
      key(81, undefined, { swaps: { ...HALF, ...AWAY, mouth: 'mouthSmile' } }),
      key(88, ball({ sx: 0.97, sy: 1.03 }), { swaps: { ...CALM, ...AWAY } }),
      key(100, ball(STAND)),
    ],
  },
};
