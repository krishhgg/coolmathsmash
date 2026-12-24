import type { Palette } from '../../../render/rig/types';

/** How many tones a material is lit in, from facing away from the key light (0) to facing it. */
export const TONES = 12;

/** `#rrggbb` a share `u` of the way from `a` to `b`. */
function mix(a: string, b: string, u: number): string {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const [p, q] = [parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16)];
        return Math.round(p + (q - p) * u)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

/** What a costume picks: three tones of its skin and of its metal, its marks, and the light inside it. */
interface Look {
  /** The outline. */
  line: string;
  /** The skin (rust, tile, chalk, slab) in shadow, in plain light and lit. */
  skin: [string, string, string];
  /** The metal of the plates, collar and rods, the same way. */
  metal: [string, string, string];
  /** Patches worn through to the metal, their lip, flakes of brighter skin, and pits. */
  worn: string;
  lip: string;
  flake: string;
  pit: string;
  /** Hairline cracks. */
  crack: string;
  rim: string;
  /** The dark inside the sockets and the seam. */
  hole: string;
  /** The light inside, from its edge to its core, and when it is hurt. */
  ember: [string, string, string];
  hurt: [string, string, string];
  /** The smear a fast corner leaves. */
  smear: [string, string];
}

function palette(look: Look): Palette {
  const [lo, mid, hi] = look.skin;
  const [mlo, mmid, mhi] = look.metal;
  const colors: Palette = {
    line: look.line,
    skin: mid,
    skinLo: mix(lo, mid, 0.45),
    skinHi: mix(mid, hi, 0.4),
    metal: mmid,
    metalLo: mlo,
    metalHi: mhi,
    worn: look.worn,
    lip: look.lip,
    flake: look.flake,
    pit: look.pit,
    crack: look.crack,
    rim: look.rim,
    hole: look.hole,
    /** The crisp shadow and light that lie across the front face. */
    shade: `${lo}73`,
    sheen: `${hi}4d`,
    glow: look.ember[0],
    ember: look.ember[1],
    core: look.ember[2],
    glowSoft: `${look.ember[0]}80`,
    glowDim: mix(look.hole, look.ember[0], 0.45),
    hurt: look.hurt[0],
    hurtHi: look.hurt[1],
    hurtCore: look.hurt[2],
    smear: look.smear[0],
    smearHi: look.smear[1],
    // The stone's moss (wear.ts), the same in every costume like the effects and the level below.
    moss: '#5f9c3a',
    mossLo: '#2f6136',
    mossHi: '#a5d254',
    petal: '#fff3f7',
    dust: '#e2d2ba',
    dustLo: '#b0947f',
    dustHi: '#fff6e4',
    dustLine: '#5f4a44',
    spark: '#fff1bd',
    star: '#ffc93a',
    starLo: '#ee7d1c',
    trail: '#a9b7c9',
    tile: '#aab2c2',
    tileTop: '#dfe6ee',
    tileSide: '#6b7288',
    tileLine: '#2d2f42',
  };
  for (let i = 0; i <= TONES; i++) {
    const u = (2 * i) / TONES;
    colors[`skin${i}`] = u < 1 ? mix(lo, mid, u) : mix(mid, hi, u - 1);
    colors[`metal${i}`] = u < 1 ? mix(mlo, mmid, u) : mix(mmid, mhi, u - 1);
  }
  return colors;
}

/**
 * Costumes. `default` is the original: copper rust over gunmetal, lit amber from inside. `fragile` is the smooth
 * orange tile that gives way under a standing block, with a teal light and hairline cracks instead of rust. `stone`
 * is the pale chalky floor tile with a blue light. `monolith` is the video's 2001 joke, a near-black slab with a cold
 * edge and one red light.
 */
export const palettes = {
  default: palette({
    line: '#2a1218',
    skin: ['#541c2a', '#a04628', '#ec9552'],
    metal: ['#2b2c40', '#5d6579', '#c3d2e0'],
    worn: '#5a5a6b',
    lip: '#6d2a28',
    flake: '#c86c36',
    pit: '#6d2a28',
    crack: '#6d2a28',
    rim: '#a5dcff',
    hole: '#1f0d18',
    ember: ['#ff7a1c', '#ffc23a', '#fff6cf'],
    hurt: ['#c9241f', '#ff5a36', '#ffc7a0'],
    smear: ['#c8643299', '#ffd9a0b3'],
  }),
  fragile: palette({
    line: '#3f1410',
    skin: ['#a83a1e', '#ee8434', '#ffd693'],
    metal: ['#6b2a26', '#c0592c', '#ffc27c'],
    worn: '#e07426',
    lip: '#b9501f',
    flake: '#ffa557',
    pit: '#c65a20',
    crack: '#9a3a1c',
    rim: '#fff0c8',
    hole: '#331018',
    ember: ['#12b8b0', '#6ff5df', '#f0fffb'],
    hurt: ['#c41f4a', '#ff5c7a', '#ffd0d6'],
    smear: ['#ff9a4899', '#fff0c8b3'],
  }),
  stone: palette({
    line: '#232739',
    skin: ['#6d728c', '#b3b9c6', '#f4f6f5'],
    metal: ['#41465e', '#7b8499', '#d6e0ea'],
    worn: '#9aa1b3',
    lip: '#7e859b',
    flake: '#d0d5dc',
    pit: '#8a90a4',
    crack: '#6d728c',
    rim: '#e4f6ff',
    hole: '#171b2e',
    ember: ['#1f86f0', '#6fd3ff', '#f2fcff'],
    hurt: ['#a92bc4', '#f06cf0', '#ffdcff'],
    smear: ['#b3b9c699', '#ffffffb3'],
  }),
  monolith: palette({
    line: '#05060c',
    skin: ['#0f111c', '#2a2e3d', '#6c7894'],
    metal: ['#151827', '#3d4459', '#a3b4d0'],
    worn: '#363b4e',
    lip: '#171a27',
    flake: '#363c50',
    pit: '#171a27',
    crack: '#171a27',
    rim: '#8fc4ff',
    hole: '#07070d',
    ember: ['#d3182c', '#ff5442', '#ffe3cc'],
    hurt: ['#7a1fd0', '#b86cff', '#ecd8ff'],
    smear: ['#4d587899', '#a9c6f0b3'],
  }),
} satisfies Record<string, Palette>;
