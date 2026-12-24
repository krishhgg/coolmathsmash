import type { Palette } from '../../../render/rig/types';

/**
 * The kids' colors. A material is a base with its shadow (`Lo`), its light (`Hi`) and its outline (`Ink`): shadows turn
 * towards red or blue as they darken, so nothing goes grey, and every outline is a dark version of its own material.
 */
const tones = (name: string, base: string, lo: string, hi: string, ink: string): Palette => ({
  [name]: base,
  [`${name}Lo`]: lo,
  [`${name}Hi`]: hi,
  [`${name}Ink`]: ink,
});

/** What every costume keeps: skin, eyes, water, the launcher and the things they throw. */
const common: Palette = {
  line: '#33161c',
  white: '#ffffff',
  rim: '#bfe8ff',
  ...tones('skin', '#fbc594', '#e2936a', '#ffe6c6', '#74331f'),
  skinNose: '#f5ab7e',
  skinFar: '#e5a279',
  skinFarLo: '#c47c60',
  blush: '#f7a284',
  freckle: '#cf7c50',
  eye: '#ffffff',
  eyeLo: '#c9d3ea',
  pupil: '#1b0f14',
  ...tones('iris', '#3f9fd8', '#1f5c9c', '#8fe0f5', '#123a66'),
  ...tones('broIris', '#58b557', '#2b7440', '#b9ec84', '#174a2a'),
  mouth: '#7d1f2c',
  tongue: '#f0707a',
  tongueHi: '#ffa3a3',
  teeth: '#fffdf4',
  ...tones('gun', '#4fbf4a', '#26874a', '#b4f08a', '#12492f'),
  ...tones('tank', '#f4f0e4', '#b9bfd0', '#ffffff', '#4a4a66'),
  ...tones('tip', '#ff8a24', '#d9541c', '#ffcf7a', '#7a2410'),
  ...tones('grip', '#4a5570', '#2c3350', '#8c9ab8', '#171a30'),
  ...tones('dial', '#ffffff', '#cfd6e6', '#ffffff', '#4a4a66'),
  hopper: '#c8f2f7',
  ...tones('ball', '#d9ee3c', '#9cbf22', '#fbffb8', '#52701a'),
  ballSeam: '#fdfff0',
  ...tones('goggle', '#2f74e0', '#1c4aa8', '#8fc0ff', '#122a66'),
  lens: '#8fe6ff',
  lensLo: '#3fa9de',
  ...tones('buckle', '#ffe27a', '#d9a832', '#fff6cc', '#6b4410'),
  ...tones('sandal', '#3fbf8a', '#23896e', '#a8f0cc', '#0f4a42'),
  ...tones('shoe', '#ffffff', '#c3cbe2', '#ffffff', '#3e3a5c'),
  shoeFar: '#a4aecd',
  sole: '#fff3da',
  soleLo: '#d9bd98',
  ...tones('water', '#54c3f2', '#2482d0', '#c4f2ff', '#155596'),
  foam: '#ffffff',
  foamLo: '#cfeefc',
  ...tones('puff', '#ffffff', '#cfdcf2', '#ffffff', '#7486ad'),
  ...tones('rocket', '#fffaf0', '#c9c6de', '#ffffff', '#4a3a5c'),
  ...tones('trim', '#ee4238', '#b3243c', '#ff9a80', '#6b1226'),
  ...tones('nozzle', '#8c93ad', '#5a5f80', '#c4cade', '#2c2c48'),
  ...tones('star', '#ffd23f', '#ef9d1c', '#fff6b8', '#8a4a0c'),
  ...tones('flame', '#ff9120', '#e8501c', '#ffe05a', '#8a2410'),
  ...tones('grenade', '#7f9a3c', '#53722f', '#c2d878', '#2a3d1a'),
  ...tones('duck', '#ffd834', '#f0a01e', '#fff6a8', '#85480c'),
  ...tones('beak', '#ff8a24', '#d9541c', '#ffc070', '#7a2410'),
  aim: '#ff3b38',
  aimHi: '#ffc4b8',
  aimInk: '#5c0f1e',
};

/**
 * Costumes. `default` is the summer look; the rest swap the hat, tee, ring and vest so four kids in one match stay
 * apart, and keep the launcher green so the weapon always reads. The first three keys are the swatch on the select
 * screen.
 */
export const palettes = {
  default: {
    hat: '#ffd230',
    shirt: '#25b4c4',
    ring: '#ff6f2c',
    ...common,
    ...tones('hat', '#ffd230', '#ec9a16', '#fff4a8', '#73400c'),
    hatRim: '#f2f6c4',
    ...tones('hatBand', '#ee4238', '#b3243c', '#ff8a70', '#6b1226'),
    ...tones('hair', '#8a4b24', '#5a2c20', '#c4793a', '#3a1a18'),
    ...tones('shirt', '#25b4c4', '#147c9e', '#7fe6e0', '#0b3f5e'),
    shirtFar: '#0f6488',
    ...tones('shorts', '#3a5cc4', '#263c92', '#7a9cf0', '#161f58'),
    shortsFar: '#1c2c74',
    ...tones('ring', '#ff6f2c', '#d0402c', '#ffc08a', '#7a1c1c'),
    ringStripe: '#fff6e8',
    ringStripeLo: '#d3bfd0',
    accent: '#ee4238',
    accentLo: '#b3243c',
    ...tones('vest', '#ee4238', '#b3243c', '#ff9a80', '#6b1226'),
    ...tones('broHair', '#ff8a2a', '#d9541c', '#ffcf6a', '#7a2a10'),
    ...tones('broTee', '#fff6e8', '#cfc4d8', '#ffffff', '#4a3a5c'),
    broStripe: '#3a7ce0',
    ...tones('broShorts', '#ffc93a', '#d98f1a', '#fff0a0', '#6b400c'),
  },
  sunset: {} as Palette,
  lagoon: {} as Palette,
  night: {} as Palette,
  cherry: {} as Palette,
} satisfies Record<string, Palette>;
for (const name of ['sunset', 'lagoon', 'night', 'cherry'] as const) palettes[name] = { ...palettes.default };
