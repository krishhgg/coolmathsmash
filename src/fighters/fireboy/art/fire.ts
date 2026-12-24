import type { PathShape } from '../../../render/rig/types';
import { ellipse } from './parts';

/** Fireboy's fire: the strike flame, the fireball and Fire Blast, drawn on the effect bones and as projectiles. */

const K = 0.5523;
const n = (v: number) => String(Math.round(v * 1000) / 1000);

/**
 * A strike flame pointing up from its base at the origin, sized like the fireball (radius 3.6) so `flame()`
 * in poses.ts places it the same way: a pale core in an orange teardrop with three swept tongues and a thin
 * dark outline. `tips` nudges the left, middle and right tongues for the flicker drawings.
 */
/** How far the jet's middle tongue reaches from its base centre, in ball units. */
export const JET_TIP = 10.6;

export function jet(s: number, dy: number, [l, m, r]: [number, number, number]): string {
  const p = (x: number, y: number) => `${n(x * s)} ${n(y * s + dy)}`;
  return [
    `M${p(0, 3)}`,
    `C${p(2.2, 3)} ${p(3.2, 1.4)} ${p(3, -0.6)}`,
    `C${p(2.9, -2.4)} ${p(3.4, -3.8)} ${p(4 + r * 0.3, -5.6 - r)}`,
    `C${p(2.6, -4.6)} ${p(2, -4.4)} ${p(1.5, -4.2)}`,
    `C${p(1.6, -6.4)} ${p(1, -8.6)} ${p(m * 0.3, -10.6 - m)}`,
    `C${p(-0.9, -8.4)} ${p(-1.3, -6.2)} ${p(-1.6, -4.4)}`,
    `C${p(-2.2, -4.8)} ${p(-2.8, -5.2)} ${p(-3.6 - l * 0.3, -6.6 - l)}`,
    `C${p(-3.2, -4)} ${p(-3.2, -2.2)} ${p(-3, -0.6)}`,
    `C${p(-3.2, 1.4)} ${p(-2.2, 3)} ${p(0, 3)}Z`,
  ].join('');
}

const FLICKER: [number, number, number][] = [
  [0, 0, 0],
  [0.5, -0.7, 0.4],
  [-0.5, 0.6, -0.4],
];

export const jets: PathShape[][] = FLICKER.map((tips) => [
  { d: jet(1, 0, tips), fill: 'fx', stroke: { color: 'fxLine', width: 0.35 } },
  { d: jet(0.64, 1.0, tips), fill: 'fxHot' },
  { d: jet(0.34, 1.75, tips), fill: 'fxCore' },
]);

/** A ball of radius `r` centred on the origin with a tail swept back towards -x, `t` nudging the tail tip. */
function comet(r: number, t: number): string {
  return [
    `M${n(0)} ${n(-r)}`,
    `C${n(K * r)} ${n(-r)} ${n(r)} ${n(-K * r)} ${n(r)} 0`,
    `C${n(r)} ${n(K * r)} ${n(K * r)} ${n(r)} 0 ${n(r)}`,
    `C${n(-0.8 * r)} ${n(r)} ${n(-1.5 * r)} ${n(0.5 * r)} ${n(-(2.2 + t * 0.2) * r)} ${n(t * 0.15 * r)}`,
    `C${n(-1.5 * r)} ${n(-0.4 * r)} ${n(-0.8 * r)} ${n(-r)} 0 ${n(-r)}Z`,
  ].join('');
}

/** Fireball drawings (radius 3.6 at scale 1, trailing towards -x). */
export const balls: PathShape[][] = FLICKER.map(([l, m]) => [
  { d: comet(3.6, l + m), fill: 'fx', stroke: { color: 'fxLine', width: 0.35 } },
  { d: comet(2.5, m), fill: 'fxHot' },
  { d: ellipse(0.5, 0, 1.3, 1.3), fill: 'fxCore' },
]);

/**
 * Fire Blast's fire (src/fighters/fireboy/finalSmash.ts), at world scale: one flame as big as the blast's two
 * radius-16 hitboxes, its round front leading towards +x and three swept tongues trailing back, with the two
 * fireballs (fire1 and fire2, as in Mario Finale) rolling round each other inside it. `tips` nudges the top, middle
 * and bottom tongues for the flicker drawings.
 */
function blastFlame(s: number, dx: number, [t, m, b]: [number, number, number]): string {
  const p = (x: number, y: number) => `${n(x * s + dx)} ${n(y * s)}`;
  return [
    `M${p(0, -18)}`,
    `C${p(10, -18)} ${p(18, -10)} ${p(18, 0)}`,
    `C${p(18, 10)} ${p(10, 18)} ${p(0, 18)}`,
    `C${p(-8, 18)} ${p(-15, 16)} ${p(-24 - b * 1.5, 13 + b)}`,
    `C${p(-18, 11)} ${p(-15, 9)} ${p(-12, 6.5)}`,
    `C${p(-18, 5.5)} ${p(-24, 3)} ${p(-30 - m * 1.5, m)}`,
    `C${p(-24, -3)} ${p(-18, -5.5)} ${p(-12, -6.5)}`,
    `C${p(-15, -9)} ${p(-18, -11)} ${p(-24 - t * 1.5, -13 - t)}`,
    `C${p(-15, -16)} ${p(-8, -18)} ${p(0, -18)}Z`,
  ].join('');
}

/** A swirl line curling round the front of the blast, from angle a0 to a1 (degrees) at radius r. */
function swirl(r: number, a0: number, a1: number): string {
  const at = (a: number) => {
    const t = (a * Math.PI) / 180;
    return `${n(Math.cos(t) * r + 2)} ${n(Math.sin(t) * r)}`;
  };
  const mid = (a0 + a1) / 2;
  return `M${at(a0)} Q${at(mid)} ${at(a1)}`;
}

/** The whole blast with its fireballs rolled `turn` degrees round the centre line (y down). */
function blastDrawing(turn: number, tips: [number, number, number]): PathShape[] {
  const ball = (a: number): PathShape[] => {
    const t = ((turn + a) * Math.PI) / 180;
    const x = Math.cos(t) * 4 + 3;
    const y = Math.sin(t) * 7.5;
    return [
      { d: ellipse(x, y, 7.2, 7.2), fill: 'fxHot', stroke: { color: 'fxLine', width: 0.45 } },
      { d: ellipse(x + 1.4, y, 4.2, 4.2), fill: 'fxCore' },
    ];
  };
  const back = Math.sin((turn * Math.PI) / 180) > 0 ? 0 : 180;
  return [
    { d: blastFlame(1, 0, tips), fill: 'fx', stroke: { color: 'fxLine', width: 0.7 } },
    { d: blastFlame(0.7, 3.5, tips), fill: 'fxHot' },
    ...ball(back),
    { d: swirl(12.5, turn - 70, turn + 40), stroke: { color: 'fxLine', width: 0.5 } },
    { d: swirl(12.5, turn + 110, turn + 220), stroke: { color: 'fxLine', width: 0.5 } },
    ...ball(back + 180),
  ];
}

/** Fire Blast drawings: the pair rolls a third of a turn between drawings. */
export const blasts: PathShape[][] = FLICKER.map((tips, i) => blastDrawing(30 + i * 120, tips));
