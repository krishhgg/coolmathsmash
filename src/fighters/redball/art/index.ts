import type { FighterArt } from '../../../render/rig/types';
import { RAIN, RAIN_FRAMES, ballVelocity } from '../finalSmash';
import { attacks } from './attacks';
import { LEDGE_GRIP, clips } from './clips';
import { finalSmashClip } from './finalSmash';
import { costumeIcons } from './icon';
import { R } from './parts';
import { palettes } from './palettes';
import { rig } from './rig';

/**
 * Red Ball's art: a hand-drawn ball rig (no limbs: squash, stretch, roll and a tongue) with every canonical clip
 * and one clip per move. Plain data: no Pixi imports.
 */
export const art: FighterArt = {
  height: 11,
  rig,
  /** Tongue Lash in the air (sideBAir) has the ground one's timing and tongue; only its knockback differs. */
  clips: { ...clips, ...attacks, sideBAir: attacks.sideB, finalSmash: finalSmashClip },
  palettes,
  /** The Evil Box wears his stone box, its cracks and his grin over the ball's own body and mouth, in every clip. */
  costumeSwaps: {
    evil: {
      ballLine: null,
      ballFill: 'cubeFill',
      ballShade: null,
      seam: null,
      costumeLine: 'cubeLine',
      costumeFill: 'cubeFill',
      costumeMarks: 'evilMarks',
      costumeShade: 'cubeShade',
      shine: 'evilShine',
      costumeMouth: 'evilGrin',
    },
  },
  icon: costumeIcons.default!,
  costumeIcons,
  ledgeGrip: LEDGE_GRIP,
  projectiles: {
    /**
     * Ball Rain's balls: drawn at Red Ball's size and scaled up to their radius-16 hitbox, behind the fighters so
     * whoever one falls on still shows through it. The lab shows one dropping in front of him on the first drop frame,
     * as the second ball falls on Battlefield.
     */
    ball: {
      symbols: rig.symbols,
      symbol: 'fxRainBall',
      scale: RAIN.radius / R,
      behind: true,
      preview: { finalSmash: { frame: RAIN_FRAMES[0]!, x: 40, y: 90, ...preview() } },
    },
  },
};

/** The lab preview's motion: the second ball's (the first to fly forward), from Battlefield's drop point. */
function preview() {
  const v = ballVelocity(1, 192 - RAIN.drop);
  return { vx: v.x, vy: v.y };
}
