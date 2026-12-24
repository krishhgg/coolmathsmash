import type { PathShape } from '../../../render/rig/types';
import { TYRE } from './body';
import { arcPts, circle, curve, ellipse, fill, grad, poly, rad, strip, type Pt } from './draw';

/**
 * The wheels. A tyre is a short drum seen at an angle: `tyre` draws its tread and `wheel`, on a bone squeezed to the
 * same angle, the outer wall and the steel rim that roll.
 */
const { wide: WIDE } = TYRE;
/** The rubber's radius. Its outline makes up the rest of the tyre's, so the line rests on the floor. */
const LINE = 0.2;
const R = TYRE.r - LINE;

/** The tread of a tyre turned `yaw` degrees, `phase` (0 to 1) of a block rolled on. The wall's middle is the origin. */
export function tyre(yaw: number, phase: number, blurred = false): PathShape[] {
  const [c, s] = [Math.max(0.12, Math.abs(Math.cos(rad(yaw)))), Math.sin(rad(yaw))];
  const dx = WIDE * s;
  /** Half of the drum's edge, the half that faces the viewer, `k` of the way from the outer wall to the inner. */
  const side = dx >= 0 ? 1 : -1;
  const rimAt = (k: number, r = R, from = -90, to = 90): Pt[] =>
    arcPts(dx * k, 0, side * r * c, r, from, to, 10);
  const drum = (grow: number) => {
    const [far, near] = [rimAt(1, R + grow), rimAt(0, R + grow, 90, 270)];
    return curve([...far, ...near]);
  };
  const out: PathShape[] = [fill(drum(LINE), 'rubberLine'), fill(drum(0), 'rubber')];
  if (Math.abs(dx) > 0.15) {
    // Tread blocks across the face of the drum, with a groove round its middle.
    const step = 24;
    const blocks: PathShape[] = [];
    let d = '';
    for (let a = -90 + phase * step - step; a < 90; a += step) {
      const [a0, a1] = [Math.max(-88, a), Math.min(88, a + step * 0.62)];
      if (a1 - a0 < 4) continue;
      for (const [k0, k1, lag] of [
        [0.1, 0.46, 0],
        [0.56, 0.94, step * 0.4],
      ] as const) {
        const at = (k: number, deg: number): Pt => arcPts(dx * k, 0, side * R * c, R, deg, deg)[0]!;
        const [b0, b1] = [Math.min(88, a0 + lag), Math.min(88, a1 + lag)];
        if (b1 - b0 > 3) d += poly([at(k0, b0), at(k1, b0), at(k1, b1), at(k0, b1)]);
      }
    }
    if (!blurred) blocks.push(fill(d, 'rubberHi'));
    else
      blocks.push(
        fill(strip(rimAt(0.12), rimAt(0.42)), 'rubberHi'),
        fill(strip(rimAt(0.58), rimAt(0.9)), 'rubberHi'),
      );
    out.push(...blocks);
    out.push(
      fill(
        strip(rimAt(0.0, R, 20, 80), rimAt(1, R, 20, 80)),
        grad([0, -R], [0, 0], [0, 'rubberShine', 0.55], [1, 'rubberShine', 0]),
      ),
    );
  }
  return out;
}

const spokes = (count: number, r0: number, r1: number, half0: number, half1: number, turn = 0): string =>
  Array.from({ length: count }, (_, i) => {
    const a = (i * 360) / count + turn;
    const at = (r: number, deg: number): Pt => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
    return curve([
      at(r0, a - half0),
      at(r1, a - half1),
      at(r1 + 0.06, a),
      at(r1, a + half1),
      at(r0, a + half0),
      at(r0 - 0.05, a),
    ]);
  }).join('');

/** The outer wall and the rim, facing the viewer straight on. It rolls about the origin. */
export const wheel: PathShape[] = [
  fill(circle(0, 0, R), 'wall'),
  fill(
    Array.from({ length: 12 }, (_, i) => {
      const a = i * 30;
      const p = (r: number, deg: number): Pt => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
      return poly([p(R, a - 6), p(R, a + 6), p(R - 0.24, a + 5), p(R - 0.24, a - 5)]);
    }).join(''),
    'rubberLine',
  ),
  fill(circle(0, 0, 1.36), 'rubberLine'),
  fill(circle(0, 0, 1.24), 'steelLo'),
  fill(circle(0, 0, 1.08), 'steel'),
  fill(spokes(5, 0.6, 0.9, 16, 13, 18), 'rubberLine'),
  fill(circle(0, 0, 0.5), 'steelLo'),
  fill(circle(0, -0.04, 0.4), 'hub'),
];

/** The same wheel turning too fast to see its holes. */
export const wheelBlur: PathShape[] = [
  fill(circle(0, 0, R), 'wall'),
  fill(circle(0, 0, 1.36), 'rubberLine'),
  fill(circle(0, 0, 1.24), 'steelLo'),
  fill(circle(0, 0, 1.08), 'steel'),
  ...[0, 120, 240].map((a) =>
    fill(
      strip(arcPts(0, 0, 1.0, 1.0, a, a + 84, 14), arcPts(0, 0, 0.66, 0.66, a + 20, a + 84, 16)),
      'steelLo',
    ),
  ),
  fill(circle(0, 0, 0.5), 'steelLo'),
  fill(circle(0, -0.04, 0.4), 'hub'),
];

/** The light on a wheel, which stays put while the wheel rolls. */
export const wheelShine: PathShape[] = [
  fill(strip(arcPts(0, 0, 1.68, 1.68, 98, 168, 10), arcPts(0, 0, 1.46, 1.46, 98, 168, 10)), 'wallHi'),
  fill(strip(arcPts(0, 0, 1.22, 1.22, 95, 175, 10), arcPts(0, 0, 1.05, 1.05, 95, 175, 10)), 'steelHi'),
  fill(strip(arcPts(0, 0, 1.22, 1.22, -80, -10, 10), arcPts(0, 0, 1.1, 1.1, -80, -10, 10)), 'steel'),
  fill(ellipse(-0.13, -0.19, 0.14, 0.1, -30), 'white'),
];
