import { RAIN_FRAMES, finalSmash } from '../finalSmash';
import type { MoveClip } from './attacks';
import { R } from './parts';
import {
  BUN,
  DETERMINED,
  GRIN,
  GRIT_UP,
  ROAR_UP,
  WHEE,
  drag,
  fx,
  ground,
  key,
  look,
  mix,
  roll,
  type Pose,
} from './poses';

/**
 * Ball Rain, the Final Smash (src/fighters/redball/finalSmash.ts), on PK Starstorm's timeline. Through the activation
 * freeze Red Ball squashes and springs up twice, roaring at the sky, the second time glowing in a burst of heat; then
 * he bounces on the spot, looking up and laughing, with a hop and a star popping over his head on each of the 16 frames a
 * ball drops, and settles on frame 357. The balls are the entity's prop (rainBall.ts, art index `projectiles.ball`).
 */

/** Shouting up at the sky. */
const CALL = ROAR_UP;
/** Watching the rain, delighted. */
const CHEER = WHEE;

/** Face turned up and back towards the sky (a negative roll lifts the face). */
const UP = mix(roll(-22), look(0, -0.2));

/** Squashed or stretched on the floor (`sx`, `sy`, kept at constant volume) and hopped `lift` up. */
function at(sx: number, sy: number, lift = 0) {
  const tall = Math.sqrt(sy / sx);
  return { pose: ground(sx, sy, 0, lift), cy: -(lift + R * tall), top: -(lift + 2 * R * tall), tall };
}

/** Heat flaring round the ball, stretched with it, and a burst standing on the floor under him. */
function flare(b: ReturnType<typeof at>, burst: number, lag = 0): Pose {
  return mix(
    b.pose,
    UP,
    drag(lag),
    fx('fx2', 0, b.cy, 1.02 / b.tall, 0, 1.02 * b.tall),
    fx('fx3', 0, 0, burst),
    fx('smear', 0, 0, 1.0, 0, 1.0),
  );
}
/** The heat and the burst draw behind the ball. */
const BEHIND = { fx2: 0.5 };

/** The star that pops over his head on each drop, `s` big, with a burst behind it. */
const pop = (b: ReturnType<typeof at>, s: number): Pose =>
  mix(b.pose, fx('fx4', 0, b.top - 3.8, s), fx('fx3', 0, b.top - 3.8, s * 0.62));
const STAR = { ...CHEER, fx4: 'star', fxBack: 'pop' };

function keys() {
  const spring = [at(0.72, 1.4, 1.2), at(0.8, 1.26, 3.6), at(0.86, 1.18, 3.8)];
  const flash = [at(0.7, 1.44, 1.8), at(0.78, 1.3, 4.4), at(0.84, 1.2, 5)];
  const out = [
    key(0, ground()),
    key(2, undefined, { swaps: { ...GRIT_UP, ...BUN } }),
    key(3, mix(ground(1.22, 0.83), drag(0.2)), { ease: 'out' }),
    key(7, mix(ground(1.56, 0.64), look(0, 0.2), drag(0.3)), { ease: 'out' }),
    key(8, undefined, { swaps: GRIT_UP }),
    key(9, mix(spring[0]!.pose, UP, drag(0.35, 0.3), fx('fx1', 0, -0.1, 0.9)), {
      swaps: { ...CALL, fx1: 'ring' },
      ease: 'out',
    }),
    key(14, mix(spring[1]!.pose, UP, drag(0), fx('fx1', 0, -0.1, 1.6)), { ease: 'inOut' }),
    key(17, mix(spring[2]!.pose, UP, drag(-0.2), fx('fx1', 0, -0.1, 1.9)), { swaps: CALL }),
    key(21, mix(ground(0.95, 1.06, 0, 1.2), roll(-12)), { ease: 'in' }),
    key(23, undefined, { swaps: { ...GRIT_UP, ...BUN, heat: 'heat' } }),
    key(24, mix(ground(1.6, 0.62), roll(-6), look(0, 0.2), drag(0.3)), { ease: 'out' }),
    key(25, undefined, { swaps: { ...GRIT_UP, heat: 'heat' } }),
    key(27, flare(flash[0]!, 1.5, 0.35), {
      swaps: { ...CALL, fx2: 'flash', fxBack: 'crown', smear: 'launch', heat: 'heat' },
      z: BEHIND,
      ease: 'out',
    }),
    key(30, flare(flash[1]!, 2.3, 0.1), { swaps: { ...CALL, fx2: 'flash', fxBack: 'crown' }, z: BEHIND }),
    key(33, flare(flash[2]!, 2.7, -0.2), { swaps: CALL, z: {}, ease: 'inOut' }),
    key(38, mix(ground(0.96, 1.05, 0, 1.4), roll(-14)), { ease: 'in' }),
    key(40, undefined, { swaps: { ...CHEER, ...BUN } }),
    key(41, mix(ground(1.36, 0.74), roll(-10), drag(0.25)), { ease: 'out' }),
    key(43, undefined, { swaps: CHEER }),
    key(45, mix(ground(0.95, 1.05), roll(-16), drag(-0.15))),
  ];
  // A hop on each drop: squash, spring with a pop over his head, land, settle. Every third one shuts his eyes laughing.
  const up = at(0.84, 1.19, 2.2);
  const top = at(0.92, 1.09, 2.8);
  for (const [i, d] of RAIN_FRAMES.entries()) {
    const lean = i % 2 ? -20 : -10;
    const cheer = i % 3 === 2 ? GRIN : CHEER;
    out.push(
      key(d - 4, mix(ground(1.24, 0.82), roll(lean + 4), drag(0.2)), { ease: 'out', swaps: cheer }),
      key(d, mix(pop(up, 1.7), roll(lean - 4), drag(0.15)), { swaps: { ...STAR, ...cheer }, ease: 'out' }),
      key(d + 4, mix(pop(top, 2.7), roll(lean - 4), drag(-0.15)), { swaps: cheer, ease: 'in' }),
      key(d + 7, mix(ground(1.18, 0.86), roll(lean), drag(0.2)), { ease: 'out' }),
    );
    if (i < RAIN_FRAMES.length - 1)
      out.push(key(d + 11, mix(ground(0.97, 1.03), roll(lean - 2), drag(-0.1))));
  }
  const end = finalSmash.faf - 1;
  out.push(key(end - 3, ground(1.03, 0.97), { swaps: DETERMINED }), key(end, ground()));
  return out;
}

/** Ball Rain: FAF 358, PK Starstorm's last frame 357 plus one. No hitboxes of its own. */
export const finalSmashClip: MoveClip = { length: finalSmash.faf - 1, active: [], keys: keys() };
