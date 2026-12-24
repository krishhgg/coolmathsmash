import type { Rig } from '../../../render/rig/types';
import { MOUTH, R, TONGUE, parts } from './parts';
import { rainBallSymbols } from './rainBall';

/**
 * Red Ball's skeleton. He is all body, so the bones are about squash, stretch and spin:
 *
 * - `base` sits on the floor under him: scaling it squashes and stretches him against the ground with his bottom
 *   planted (jump squat, landings), and moving it hops or slides the whole ball.
 * - `aim` is the ball's centre, turned to the way he is going: scaling it stretches him along that line. `core` turns
 *   back by as much, so the light and the face stay upright inside the stretch.
 * - `core` squashes him about his middle. The ink, the rubber, the shadow and the window highlight hang here, so the light
 *   stays put while he rolls.
 * - `spin` turns everything that belongs to the rubber: rolling, spinning and leaning are all rotations of it. The seam
 *   hangs from it.
 * - `face` slides and foreshortens the face (turning round, looking back). `eyes`, `brow` and `mouth` hang from it, so
 *   each can lag and overshoot. `tongue` stretches out of the mouth with `tongueTip` riding on its end.
 * - `smear` is the wake torn out behind him; `fx1`-`fx4` are free effect bones placed in rig space (dust, blades, rings,
 *   stars, the ledge bite).
 */
export const rig: Rig = {
  bones: [
    { name: 'root', x: 0, y: 0 },
    { name: 'base', parent: 'root', x: 0, y: 0 },
    { name: 'aim', parent: 'base', x: 0, y: -R },
    { name: 'core', parent: 'aim', x: 0, y: 0 },
    { name: 'spin', parent: 'core', x: 0, y: 0 },
    { name: 'face', parent: 'spin', x: 0, y: 0 },
    { name: 'eyes', parent: 'face', x: 0, y: 0 },
    { name: 'brow', parent: 'face', x: 0, y: 0 },
    { name: 'mouth', parent: 'face', x: 0, y: 0 },
    { name: 'tongue', parent: 'face', x: MOUTH[0], y: MOUTH[1], localScale: true },
    { name: 'tongueTip', parent: 'tongue', x: TONGUE, y: 0 },
    { name: 'smear', parent: 'root', x: 0, y: 0 },
    { name: 'fx1', parent: 'root', x: 0, y: 0 },
    { name: 'fx2', parent: 'root', x: 0, y: 0 },
    { name: 'fx3', parent: 'root', x: 0, y: 0 },
    { name: 'fx4', parent: 'root', x: 0, y: 0 },
  ],
  slots: [
    { name: 'fxBack', bone: 'fx3', symbol: null },
    { name: 'smear', bone: 'smear', symbol: null, decor: true },
    { name: 'ballLine', bone: 'core', symbol: 'ballLine' },
    { name: 'ballFill', bone: 'core', symbol: 'ballFill' },
    { name: 'seam', bone: 'spin', symbol: 'seam' },
    { name: 'ballShade', bone: 'core', symbol: 'ballShade' },
    // A costume with a body of its own wears it over the ball's, so clips that swap the ball's body can't undress it.
    { name: 'costumeLine', bone: 'core', symbol: null },
    { name: 'costumeFill', bone: 'core', symbol: null },
    { name: 'costumeMarks', bone: 'spin', symbol: null },
    { name: 'costumeShade', bone: 'core', symbol: null },
    { name: 'heat', bone: 'core', symbol: null, decor: true },
    { name: 'ripple', bone: 'core', symbol: null, decor: true },
    { name: 'eyes', bone: 'eyes', symbol: 'eyesDetermined' },
    { name: 'brow', bone: 'brow', symbol: 'browAngry' },
    { name: 'mouth', bone: 'mouth', symbol: 'mouthSmirk' },
    { name: 'costumeMouth', bone: 'mouth', symbol: null },
    { name: 'shine', bone: 'core', symbol: 'ballShine' },
    { name: 'tongue', bone: 'tongue', symbol: null },
    { name: 'tongueTip', bone: 'tongueTip', symbol: null },
    { name: 'fx1', bone: 'fx1', symbol: null },
    { name: 'fx2', bone: 'fx2', symbol: null },
    { name: 'fx4', bone: 'fx4', symbol: null },
  ],
  symbols: { ...parts, ...rainBallSymbols },
};
