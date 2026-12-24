import type { Palette } from '../../../render/rig/types';

/**
 * Costumes. `default` is the grey Runner of Run 3, warm where the light falls and violet in the shade. The others are
 * Run 3's other runners as alternates: the Skater (white sneakers), the Lizard (green, with a crest instead of
 * antennae), the Bunny (tan, ears instead of antennae, a black eye) and the Pastafarian (colander and walking stick).
 * Keys a costume does not use keep neutral values, so every palette has the same keys. A rim is never lighter than her
 * highlight, or she looks lit from the wrong side.
 */
/** `a` mixed `t` of the way to `b`. */
function mix(a: string, b: string, t: number): string {
  const at = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(at(a, i) + (at(b, i) - at(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** The skin's keys from its main tones; the rest are mixed from them, so every costume shades itself. */
function skin(t: {
  line: string;
  base: string;
  lo: string;
  deep: string;
  hi: string;
  belly: string;
  spot: string;
  rim: string;
}): Palette {
  return {
    line: t.line,
    skin: t.base,
    skinMid: mix(t.base, t.lo, 0.5),
    skinLo: t.lo,
    skinDeep: t.deep,
    skinHi: t.hi,
    gloss: mix(t.hi, '#ffffff', 0.75),
    rim: t.rim,
    belly: t.belly,
    spot: t.spot,
    lid: mix(t.base, t.lo, 0.28),
    lidLo: mix(t.base, t.lo, 0.8),
    skinFar: mix(t.lo, t.base, 0.14),
    skinFarLo: mix(t.deep, t.lo, 0.12),
    skinFarHi: mix(t.lo, t.base, 0.6),
    stalk: mix(t.lo, t.deep, 0.3),
    tip: t.base,
    tipLo: t.lo,
  };
}

/** The eye's keys, lit and gone dull, and the light it throws on skin of colour `on`. */
function eye(on: string, t: { lo: string; base: string; hi: string; hot: string; glow: string }): Palette {
  const dull = (c: string) => mix(mix(c, on, 0.42), t.lo, 0.12);
  return {
    eyeLo: t.lo,
    eye: t.base,
    eyeHi: t.hi,
    eyeHot: t.hot,
    eyeFib: mix(t.base, t.lo, 0.5),
    eyeLoDim: dull(t.lo),
    eyeDim: dull(t.base),
    eyeHiDim: dull(t.hi),
    eyeFibDim: dull(mix(t.base, t.lo, 0.5)),
    cheek1: mix(on, t.glow, 0.24),
    cheek2: mix(on, t.glow, 0.5),
    tipHi: mix(t.glow, '#ffffff', 0.35),
    smear: mix(t.glow, '#ffffff', 0.25),
  };
}

const ALIEN = {
  line: '#201e40',
  base: '#b4acb8',
  lo: '#7069b0',
  deep: '#474192',
  hi: '#ffe8cf',
  belly: '#cfc5dc',
  spot: '#8d84b0',
  rim: '#86a0da',
};
/** Plain grey, for the costumes that bring their own color. */
const GREY = {
  line: '#22243a',
  base: '#a6abb6',
  lo: '#777c97',
  deep: '#5d6082',
  hi: '#d2d9e2',
  belly: '#bcc8d8',
  spot: '#838899',
  rim: '#8aaecb',
};
const GREEN_EYE = { lo: '#0f8f45', base: '#3fdc52', hi: '#a4ff66', hot: '#ecffb4', glow: '#7dff6e' };

const base: Palette = {
  ...skin(ALIEN),
  ...eye(ALIEN.base, GREEN_EYE),
  white: '#ffffff',
  pupil: '#071a12',
  mouth: '#3a1230',
  tongue: '#d9566f',
  tongueHi: '#f58c98',
  shoe: '#e9edf4',
  shoeLo: '#b4bbd2',
  shoeFar: '#b9bfd2',
  shoeLoFar: '#8b91ae',
  sole: '#e23a34',
  soleFar: '#a82a3a',
  earIn: '#f0b3a8',
  earInLo: '#d98f8c',
  crest: '#0f7a35',
  crestHi: '#c8e04a',
  col: '#a9b2bd',
  colLo: '#747d93',
  colHi: '#e6eef3',
  colHole: '#3b4058',
  cane: '#c8935a',
  caneLo: '#94603c',
  map: '#ecd9a4',
  mapLo: '#d6bb80',
  mapLine: '#7d5c36',
  mapInk: '#6f7fa6',
  mapMark: '#d8453c',
  fx: '#ffffff',
  dust: '#eef0f4',
  dustLo: '#b3b9cc',
  impact: '#ffd34d',
  impactLo: '#ff8a2b',
  tileHi: '#dcf3ff',
  tile: '#9ccdeb',
  tileLo: '#6c9fcb',
  tileLine: '#26405e',
  tileMid: '#5e8cb8',
  tileMidLo: '#466f9c',
  tileMidLine: '#1d334f',
  tileDeep: '#3b5e88',
  tileDeepLo: '#2d4a70',
  tileDeepLine: '#14243b',
};

const LIZARD = {
  line: '#0a2b20',
  base: '#35ad43',
  lo: '#167c4a',
  deep: '#0d5c46',
  hi: '#9be57c',
  belly: '#c9e07c',
  spot: '#1d8c3f',
  rim: '#45a9a6',
};
const BUNNY = {
  line: '#4a2a1e',
  base: '#d9a56e',
  lo: '#ad7250',
  deep: '#8a5347',
  hi: '#f7d9ab',
  belly: '#f6e4c8',
  spot: '#c28a57',
  rim: '#a9b4cf',
};
const PASTA = { ...GREY, base: '#aaa8ab', lo: '#767489', deep: '#5a5873', belly: '#c6c6cc', spot: '#878493' };

export const palettes: { default: Palette } & Record<string, Palette> = {
  default: base,
  skater: { ...base, ...skin(GREY), ...eye(GREY.base, GREEN_EYE) },
  lizard: {
    ...base,
    ...skin(LIZARD),
    ...eye(LIZARD.base, { lo: '#80700a', base: '#d9cf2c', hi: '#fbf68a', hot: '#fffbd0', glow: '#eaf75a' }),
    pupil: '#1d1a04',
  },
  bunny: {
    ...base,
    ...skin(BUNNY),
    // A shiny black eye, with a blush on the cheek where the others have a glow.
    ...eye(BUNNY.base, { lo: '#1e1012', base: '#33201f', hi: '#7a4a3c', hot: '#c98a68', glow: '#ff9a86' }),
    pupil: '#0c0608',
    smear: '#fff0dc',
  },
  pastafarian: { ...base, ...skin(PASTA), ...eye(PASTA.base, GREEN_EYE) },
};

/** No antennae, for the costumes that wear something else up there. */
const BARE = { antB: null, antB2: null, glowB: null, antF: null, antF2: null, glowF: null };

/** What each costume wears instead of (or as well as) the antennae. */
export const costumeSwaps: Record<string, Record<string, string | null>> = {
  skater: {
    footB: 'sneakerFar',
    footBLine: 'sneakerFarLine',
    footF: 'sneaker',
    footFLine: 'sneakerLine',
  },
  lizard: { ...BARE, crest: 'crest', marks: 'scales' },
  bunny: { antB: 'earLow', antB2: 'earTop', glowB: null, antF: 'earLow', antF2: 'earTop', glowF: null },
  pastafarian: { ...BARE, hat: 'colander', cane: 'cane' },
};
