import type { Palette } from '../../../render/rig/types';

/**
 * Costumes. `default` is Red Ball's own red; the alternates are other balls from his world, plus `evil`, an Evil Box:
 * charcoal with burning orange eyes. Every symbol reads only these keys.
 *
 * For each one: the ink, the rubber (base, light, turned away), its shadow, which shifts hue as it darkens, the light the
 * floor throws back, the cool rim, then the eyes and the heat his smears burn with.
 */
interface Rubber {
  line: string;
  body: string;
  bodyHi: string;
  bodyLo: string;
  shadow: string;
  bounce: string;
  rim: string;
  /** The back panel and the moulded groove round it. */
  panel: string;
  groove: string;
  brow: string;
  browHi: string;
  /** Iris: its middle, its dark edge and the light in the bottom of it. */
  iris: readonly [string, string, string];
  /** Smears, from the torn edge to the core. */
  heat: readonly [string, string, string, string];
  mouthIn: string;
  eyeWhite?: string;
  eyeLo?: string;
  /** The stroke of a shut eye: the ink, unless that wouldn't show on the body. */
  lid?: string;
  pupil?: string;
  teeth?: string;
  toothLo?: string;
  tongue?: readonly [string, string, string, string];
}

const ball = (c: Rubber): Palette => {
  const [iris, irisLo, irisHi] = c.iris;
  const [smearLo, smear, smearHi, hot] = c.heat;
  const [tongueLine, tongueLo, tongue, tongueHi] = c.tongue ?? ['#6e1030', '#e0527c', '#ff86a4', '#ffc6d4'];
  return {
    line: c.line,
    body: c.body,
    bodyHi: c.bodyHi,
    bodyLo: c.bodyLo,
    shadow: c.shadow,
    bounce: c.bounce,
    rim: c.rim,
    panel: c.panel,
    groove: c.groove,
    brow: c.brow,
    browHi: c.browHi,
    shine: '#ffffff',
    eyeWhite: c.eyeWhite ?? '#fffaf4',
    eyeLo: c.eyeLo ?? '#a88fc4',
    eyeLine: c.line,
    lid: c.lid ?? c.line,
    iris,
    irisLo,
    irisHi,
    pupil: c.pupil ?? '#120406',
    mouthIn: c.mouthIn,
    teeth: c.teeth ?? '#fffaf2',
    toothLo: c.toothLo ?? '#d6b6b6',
    tongue,
    tongueHi,
    tongueLo,
    tongueLine,
    smearLo,
    smear,
    smearHi,
    hot,
    dust: '#f1e9da',
    dustLo: '#cdbfae',
    dustLine: '#7d6d63',
    star: '#ffd83a',
    starLine: '#8a4a08',
    sweat: '#9fe0ff',
    sweatLine: '#1f5f8f',
  };
};

export const palettes: { default: Palette } & Record<string, Palette> = {
  default: ball({
    line: '#4b0818',
    body: '#fa343c',
    bodyHi: '#ff7d5e',
    bodyLo: '#dc1c40',
    shadow: '#a50d42',
    bounce: '#ff6a4a',
    rim: '#ffc4ea',
    panel: '#e4223e',
    groove: '#980f34',
    brow: '#3a0612',
    browHi: '#9a2a3c',
    iris: ['#a83a12', '#4a1408', '#ffa63f'],
    heat: ['#c0143c', '#ff3b34', '#ff9a2e', '#fff0a8'],
    mouthIn: '#5a0a20',
  }),
  blue: ball({
    line: '#0a1c4c',
    body: '#2f86f2',
    bodyHi: '#6fd0ff',
    bodyLo: '#1f63d8',
    shadow: '#2438ac',
    bounce: '#46b4ff',
    rim: '#c8f4ff',
    panel: '#2674e0',
    groove: '#16399a',
    brow: '#081436',
    browHi: '#34508e',
    iris: ['#0f8f8a', '#083a48', '#5cf0c8'],
    heat: ['#1c3fc0', '#2f86f2', '#57d4ff', '#eafcff'],
    mouthIn: '#101c56',
  }),
  green: ball({
    line: '#0d3420',
    body: '#3cc444',
    bodyHi: '#a6f068',
    bodyLo: '#1f9e48',
    shadow: '#0c7050',
    bounce: '#8ae650',
    rim: '#d2ffee',
    panel: '#30b142',
    groove: '#107044',
    brow: '#0a2616',
    browHi: '#2f6a42',
    iris: ['#8a6a10', '#3a2a08', '#f0d84a'],
    heat: ['#128048', '#3cc444', '#b8f04a', '#fbffd0'],
    mouthIn: '#123c26',
  }),
  yellow: ball({
    line: '#55290a',
    body: '#ffc81e',
    bodyHi: '#fff08a',
    bodyLo: '#f29a12',
    shadow: '#d2680c',
    bounce: '#ffd84a',
    rim: '#f2fbff',
    panel: '#f8b416',
    groove: '#b8640c',
    brow: '#3e1c06',
    browHi: '#8f5a22',
    iris: ['#2f7a3a', '#143a1a', '#8ee05c'],
    heat: ['#e07a0a', '#ffb81e', '#ffe24a', '#fffbe0'],
    mouthIn: '#5e240c',
  }),
  pink: ball({
    line: '#56103f',
    body: '#ff72bc',
    bodyHi: '#ffbede',
    bodyLo: '#e64aa4',
    shadow: '#b42c9a',
    bounce: '#ff9ac8',
    rim: '#e8e4ff',
    panel: '#f560b0',
    groove: '#ac2486',
    brow: '#42082e',
    browHi: '#94406e',
    iris: ['#6a3ac0', '#2c1460', '#c49aff'],
    heat: ['#c02a94', '#ff5cae', '#ffa8d0', '#fff2fa'],
    mouthIn: '#5c0e3e',
    tongue: ['#6e1038', '#d83a6e', '#ff6a94', '#ffb4cc'],
  }),
  purple: ball({
    line: '#2a0f58',
    body: '#9656ea',
    bodyHi: '#d2a4ff',
    bodyLo: '#7436cc',
    shadow: '#4c22a4',
    bounce: '#b06cff',
    rim: '#d8f0ff',
    panel: '#8848dc',
    groove: '#46209a',
    brow: '#1e0a42',
    browHi: '#5e3c96',
    iris: ['#c23a86', '#560f3e', '#ff9ac8'],
    heat: ['#5a22b4', '#9a4cf2', '#da8cff', '#fdf0ff'],
    mouthIn: '#30105a',
  }),
  evil: ball({
    line: '#0e0c14',
    body: '#54525e',
    bodyHi: '#84828e',
    bodyLo: '#3c3a48',
    shadow: '#211e30',
    bounce: '#a24a22',
    rim: '#9ab0dc',
    panel: '#454350',
    groove: '#24222e',
    brow: '#0e0c14',
    browHi: '#4a4858',
    iris: ['#c8280a', '#5a0c04', '#ff6a1e'],
    eyeWhite: '#ffb02a',
    eyeLo: '#d4500a',
    lid: '#ffd458',
    pupil: '#160404',
    heat: ['#33303e', '#b8300e', '#ff7a1a', '#ffe48a'],
    mouthIn: '#3a0a06',
    teeth: '#ffcf6a',
    toothLo: '#d87a1e',
    tongue: ['#3e0808', '#a02a20', '#d84a34', '#ff9a78'],
  }),
};
