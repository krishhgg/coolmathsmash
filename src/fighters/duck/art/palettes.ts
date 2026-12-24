import type { Palette } from '../../../render/rig/types';

/** Duck Life's duckling: bright yellow, black ink, a white eye with a cyan iris and an orange beak. */
const yellow: Palette = {
  line: '#4a2c00',
  body: '#ffff00',
  bodyLo: '#ffc21a',
  bodyHi: '#ffffc4',
  /** The cool light that catches the lower right edge of every form. */
  rim: '#d8f4ff',
  feather: '#ffff80',
  eye: '#ffffff',
  iris: '#00ccff',
  irisHi: '#8cecff',
  pupil: '#000000',
  beak: '#ffb300',
  beakLo: '#ec8a00',
  mouth: '#000000',
  leg: '#b8701c',
  crest: '#262626',
  crown: '#ffe600',
  crownHi: '#ffffff',
  crownLo: '#a89a00',
  puff: '#ffffff',
  puffLine: '#c3ccd8',
  puffShade: '#e4e9f0',
  rock: '#9a6b3c',
  swoosh: '#ffffff',
  star: '#fff36b',
  starCore: '#ffffff',
  glow: '#ffc61a',
  glowCore: '#fffbe0',
};

/**
 * Costumes. `default` is the Duck Life 1 duckling. `crown` is the same duckling wearing the champion's Crown hat
 * (its `hat` slot is switched on in `costumeSwaps`). `evil` is the Champion Duck, DuckLife 3's dark final boss
 * with red eyes, a red beak and a spiked crest (`costumeSwaps` again). The rest are Duck Life 1 shop paints:
 * Crazy Red, Sky Blue and Midnight Black.
 */
export const palettes = {
  default: yellow,
  crown: yellow,
  evil: {
    ...yellow,
    line: '#140c10',
    leg: '#6a6272',
    body: '#4a4a4a',
    bodyLo: '#2f2b3a',
    bodyHi: '#8a8a92',
    rim: '#a8b4e0',
    feather: '#6e6e6e',
    iris: '#ff1f1f',
    irisHi: '#ff8a6a',
    beak: '#ff3048',
    beakLo: '#c8102e',
    mouth: '#1a0006',
    crest: '#2a2a2a',
  },
  red: {
    ...yellow,
    line: '#4a0612',
    leg: '#a8443a',
    body: '#ff1a00',
    bodyLo: '#c4002c',
    bodyHi: '#ff9a80',
    rim: '#ffc4e4',
    feather: '#ff7a66',
  },
  blue: {
    ...yellow,
    line: '#04204f',
    leg: '#3f6fb8',
    body: '#0099ff',
    bodyLo: '#0a62d6',
    bodyHi: '#9adcff',
    rim: '#c8fff4',
    feather: '#7cc8ff',
  },
  black: {
    ...yellow,
    line: '#6a6a78',
    leg: '#6a6a78',
    body: '#26262c',
    bodyLo: '#15141f',
    bodyHi: '#5c5c6a',
    rim: '#8fa4d8',
    feather: '#4a4a55',
    beak: '#ff9900',
    beakLo: '#d67600',
  },
} satisfies Record<string, Palette>;
