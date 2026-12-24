import type { Palette } from '../../../render/rig/types';

/**
 * Duck Life's duckling: bright yellow, a brown outline, a white eye with a cyan iris and an orange beak. The character
 * select swatch shows the first two colors here that aren't black or white, so `body` and `feather` come first.
 */
const yellow: Palette = {
  body: '#ffe812',
  feather: '#ffff80',
  /** The outline round the belly, the head and the beak. `line` draws the rest: eye, wing and props. */
  ring: '#4a2c00',
  line: '#4a2c00',
  bodyLo: '#f5a800',
  bodyHi: '#fffbd0',
  /** The cool light on the right edge of the belly and the head. Always dimmer than `bodyHi`, the main light. */
  rim: '#d8f4ff',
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
    ring: '#140c10',
    line: '#140c10',
    leg: '#6a6272',
    body: '#4a4a4a',
    bodyLo: '#2f2b3a',
    bodyHi: '#8a8a92',
    rim: '#6f7aa8',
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
    ring: '#4a0612',
    line: '#4a0612',
    leg: '#a8443a',
    body: '#ff1a00',
    bodyLo: '#c4002c',
    bodyHi: '#ff9a80',
    rim: '#ff6f9c',
    feather: '#ff7a66',
  },
  blue: {
    ...yellow,
    ring: '#04204f',
    line: '#04204f',
    leg: '#3f6fb8',
    body: '#0099ff',
    bodyLo: '#0a62d6',
    bodyHi: '#9adcff',
    rim: '#5cd0ea',
    feather: '#7cc8ff',
  },
  black: {
    ...yellow,
    ring: '#0a0a10',
    line: '#6a6a78',
    leg: '#6a6a78',
    body: '#343440',
    bodyLo: '#1d1c28',
    bodyHi: '#7a7a8c',
    rim: '#4a5684',
    feather: '#4a4a55',
    beak: '#ff9900',
    beakLo: '#d67600',
  },
} satisfies Record<string, Palette>;
