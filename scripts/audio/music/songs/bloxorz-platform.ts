import { airPad, block, glass, roundBass, sub, vibes } from '../kits/atmos.ts';
import {
  accent,
  cresc,
  grid,
  humanize,
  legato,
  loop,
  midi,
  portamento,
  roll,
  seq,
  shift,
  swell,
  type Note,
} from '../notes.ts';
import type { Song } from '../render.ts';

/**
 * Bloxorz Board: kinetic prog-rock / orchestral quartal puzzle battle in G Dorian at 160 BPM, modulating
 * up a whole step to A Dorian for the final climax. Built on a 3-against-4 crystalline glass polymeter
 * ostinato tumbling against 4/4, stacked-fourth quartal harmonies (Gm11-Ebmaj9-C13-D7b9), vibraphone lead
 * and comping, wood-block ticks, prog guitars, and soaring strings/horns. Form (42 bars, 63.00 s loop):
 *   Opening  (bars 0-3):  instant 3-against-4 glass + prog-rock quartal drop with crisp syncopated kit.
 *   Theme A  (bars 4-11): crystalline glass + lead guitar + brass quartal theme over tumbling 3-against-4 pulse.
 *   Theme A' (bars 12-19): soaring strings & French horns join high glass bells with full prog drive.
 *   Contrast (bars 20-27): lyrical Eb-Lydian / F69 vibraphone & string bridge over warm cosmic pads.
 *   Breakdown(bars 28-30): collapsing board with falling 16th glass cascades, woodblock ticks & sparse sub.
 *   Build    (bars 31-33): polyrhythmic tom + snare build and ascending quartal chords pivoting via E7 to A Dorian.
 *   Climax   (bars 34-41): full-throttle A Dorian (+2st) prog-orchestra finale pivoting via Fmaj9-D7 to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

interface QChord {
  voicing: number[];
  root: number;
  fifth: number;
  seventh: number;
  noPower?: boolean;
}
const Q = (v: string, r: string, fifth = 7, seventh = 10, noPower = false): QChord => ({
  voicing: v.split(' ').map(midi),
  root: midi(r),
  fifth,
  seventh,
  noPower,
});
const Gm11 = Q('F3 Bb3 C4 F4 A4', 'G1', 7, 10);
const Ebmaj9 = Q('G3 Bb3 D4 F4 D5', 'Eb2', 7, 11);
const C13 = Q('Bb3 E4 A4 D5', 'C2', 7, 10);
const D7b9 = Q('C4 F#4 A4 Eb5', 'D2', 7, 10);
const Eblyd = Q('G3 Bb3 D4 A4', 'Eb2', 7, 11);
const F69 = Q('A3 D4 G4 C5', 'F1', 7, 9);
const Dm9 = Q('F3 A3 C4 E4', 'D2', 7, 10);
const Gm9 = Q('F3 A3 Bb3 D4', 'G1', 7, 10);
const Am7b5 = Q('G3 C4 Eb4 A4', 'A1', 6, 10, true);
const trQ = (c: QChord, st: number): QChord => ({
  voicing: c.voicing.map((n) => n + st),
  root: c.root + st,
  fifth: c.fifth,
  seventh: c.seventh,
  noPower: c.noPower,
});
const Am11 = trQ(Gm11, 2);
const Fmaj9 = trQ(Ebmaj9, 2);
const D13 = trQ(C13, 2);
const E7b9 = trQ(D7b9, 2);

const OPEN = [Gm11, Ebmaj9, C13, D7b9];
const A1 = [Gm11, Gm11, Ebmaj9, Ebmaj9, C13, C13, D7b9, D7b9];
const A2 = [Gm11, Gm11, Ebmaj9, Ebmaj9, C13, C13, D7b9, D7b9];
const B = [Eblyd, F69, Dm9, Gm9, Eblyd, F69, Am7b5, D7b9];
const C = [Gm11, Ebmaj9, C13, Gm11, C13, E7b9]; // bars 28-30 breakdown, 31-33 build
const D = [Am11, Am11, Fmaj9, Fmaj9, D13, D13, Fmaj9, D7b9]; // bars 34-41 climax (+2st)
const ALL = [...OPEN, ...A1, ...A2, ...B, ...C, ...D];
const TOTAL_BARS = ALL.length; // 42 bars = 63.00 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.005, vel: 0.06 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.2 }), 4), { seed, time: 0.007, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'G5:3 D6:1 C6:2 A5:2',
  'Bb5:3 F5:1 G5:2 D5:2',
  'E5:3 A5:1 D6:2 C6:2',
  'A5:3 F#5:1 D5:4',
].join(' ');

const themeA1Str = [
  'G5:2 C6:2 F5:2 Bb5:2',
  'A5:3 G5:1 D5:4',
  'Eb5:2 Bb5:2 A5:2 F5:2',
  'G5:3 D5:1 Bb4:4',
  'C5:2 G5:2 E5:2 A5:2',
  'D6:3 C6:1 A5:4',
  'F#5:2 A5:2 C6:2 Eb6:2',
  'D6:3 A5:1 F#5:4',
].join(' ');

const themeBStr = [
  'G5:4 Bb5:2 D6:2',
  'A5:3 F5:1 C6:2 A5:2',
  'E5:4 A5:2 D6:2',
  'Bb5:6 G5:2',
  'Bb5:3 G5:1 D6:2 Bb5:2',
  'C6:4 A5:2 F5:2',
  'C6:2 G5:2 Eb5:2 A5:2',
  'F#5:4 D5:4',
].join(' ');

const climaxTurnStr = ['F6:2 C6:2 A5:2 F6:2', 'Eb6:2 C6:2 A5:2 F#5:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.88 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.98 });
const themeA2 = seq(themeA1Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(34), v: 1 }).filter((n) => n.t < at(40)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(40), v: 1 });

/** Signature crystalline glass lead + bright octave bells capped at F6! */
const hiGlass = (n: Note, scale: number): Note => ({
  ...n,
  n: n.n <= 77 ? n.n + 12 : n.n,
  v: n.v * scale,
});
const glassLead = humanize(
  [
    ...openNotes,
    ...themeA1,
    ...themeA2.map((n) => hiGlass(n, 0.92)),
    ...climaxMain.map((n) => hiGlass(n, 0.94)),
    ...climaxTurn.map((n) => hiGlass(n, 0.94)),
  ],
  { seed: 51, time: 0.006, vel: 0.06 },
);

/** Vibraphone lead in Contrast B + doubling Opening/Theme A/Climax. */
const vibesLead = humanize(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.78 })),
    ...themeA1.map((n) => ({ ...n, v: 0.92 })),
    ...themeB,
    ...climaxMain.map((n) => ({ ...n, v: 0.92 })),
    ...climaxTurn.map((n) => ({ ...n, v: 0.92 })),
  ],
  { seed: 52, time: 0.007, vel: 0.07 },
);

const guitarLead = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.8 })),
    ...themeA1.map((n) => ({ ...n, v: 0.94 })),
    ...themeA2,
    ...climaxMain,
    ...climaxTurn,
  ],
  53,
);
const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.78 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.92 })),
    ...shift(themeA2, 0, -12).map((n) => ({ ...n, v: 0.94 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.96 })),
    ...shift(climaxTurn, 0, -12).map((n) => ({ ...n, v: 0.96 })),
  ],
  54,
);

// ---------------------------------------------------------------- 3-against-4 glass polymeter, falling cascade & quartal orchestra

/** Signature 3-against-4 glass ostinato: 16th-note cycle of 3 chord tones tumbling over 4/4! */
const polymeter = (from: number, to: number, cell: number[], v: number): Note[] => {
  const out: Note[] = [];
  let idx = 0;
  for (let bar = from; bar < to; bar++) {
    const tones = ALL[bar]!.voicing;
    for (let k = 0; k < 16; k++, idx++) {
      out.push({
        t: at(bar) + k * 0.25,
        d: 0.24,
        n: tones[cell[idx % 3]! % tones.length]! + 12,
        v: idx % 3 === 0 ? v : v * 0.68,
      });
    }
  }
  return out;
};
const glassOst = humanize(
  [
    ...polymeter(0, 4, [0, 2, 3], 0.74),
    ...polymeter(4, 12, [0, 2, 3], 0.86),
    ...polymeter(12, 20, [1, 3, 2], 0.88),
    ...polymeter(20, 28, [0, 3, 1], 0.68),
    ...cresc(polymeter(31, 34, [0, 2, 3], 0.92), 0.6, 1),
    ...polymeter(34, 42, [0, 2, 4], 0.94),
  ],
  { seed: 55, time: 0.005, vel: 0.06 },
);

/** Collapsing board cascade in Breakdown (bars 28-30): deduplicated falling 16th tiles! */
const cascade = C.slice(0, 3).flatMap((c, i) =>
  [...new Set([...c.voicing, ...c.voicing.map((n) => n + 12)])]
    .sort((a, b) => b - a)
    .map((n, k) => ({ t: at(28 + i) + k * 0.25, d: 0.24, n: n + 12, v: Math.max(0.45, 0.92 - k * 0.04) })),
);

const vibesComp = humanize(
  ALL.flatMap((c, bar) => {
    if (bar >= 20 && bar < 31) return [];
    return [
      [0, 1.3, 1],
      [1.5, 0.4, 0.8],
      [3.5, 0.45, 0.72],
    ].flatMap(([b, d, a]) => c.voicing.map((n) => ({ t: at(bar) + b!, d: d!, n, v: 0.68 * a! })));
  }),
  { seed: 56, time: 0.006, vel: 0.06 },
);

const padNotes = ALL.flatMap((c, bar) => {
  const v = bar >= 20 && bar < 28 ? 0.76 : bar >= 28 && bar < 31 ? 0.62 : bar >= 34 ? 0.72 : 0.56;
  return c.voicing.map((n) => ({ t: at(bar), d: BAR, n, v }));
});

const spiccNotes = humanize(
  ALL.flatMap((c, bar) => {
    if (bar >= 28 && bar < 31) return [];
    const tones = c.voicing;
    return Array.from({ length: 16 }, (_, k) => ({
      t: at(bar) + k * 0.25,
      d: 0.2,
      n: tones[(k * 2) % tones.length]! + 12,
      v: (k % 3 === 0 ? 0.88 : 0.64) * (bar >= 34 ? 1 : bar >= 20 ? 0.72 : 0.86),
    }));
  }),
  { seed: 57, time: 0.005, vel: 0.06 },
);

const stabs = ALL.flatMap((c, bar) => {
  if (bar >= 20 && bar < 31) return [];
  const beats = bar >= 31 && bar < 34 ? [0, 1, 2, 3] : [0, 1.5, 3];
  const scale = bar < 4 ? 0.84 : 1;
  return beats.flatMap((b, j) =>
    c.voicing.slice(1).map((n) => ({
      t: at(bar) + b,
      d: 0.38,
      n: n + 12,
      v: (j === 0 ? 0.94 : 0.82) * scale,
    })),
  );
});

/** Tight prog-rock guitars following the 3-3-2 / quartal accents (skipping half-diminished bars). */
const progGtr = ALL.flatMap((c, bar) => {
  if ((bar >= 28 && bar < 31) || c.noPower) return [];
  const r = c.root + 12;
  const v = bar < 4 ? 0.78 : bar >= 34 ? 0.96 : bar >= 20 ? 0.7 : 0.92;
  const pat: [number, number, number][] = [
    [0, 0.7, 1],
    [0.75, 0.65, 0.92],
    [1.5, 0.45, 0.88],
    [2, 0.7, 0.94],
    [2.75, 0.65, 0.9],
    [3.5, 0.45, 0.84],
  ];
  return pat.map(([b, d, a]) => ({ t: at(bar) + b, d, n: r, v: v * a }));
});

/** Syncopated prog-fusion roundBass + deep sub using chord-accurate 5ths and 7ths! */
const GROOVE = [
  [0, 2, 0, 1],
  [3, 1, 0, 0.68],
  [6, 2, 12, 0.88],
  [8, 1, 0, 0.62],
  [10, 2, 0, 0.94],
  [12, 1, 12, 0.68],
  [13, 1, 7, 0.78],
  [14, 2, 10, 0.86],
] as const;
const bassLine = humanize(
  ALL.flatMap((c, bar) => {
    if (bar >= 28 && bar < 31) return [{ t: at(bar), d: 3.4, n: c.root + 12, v: 0.74 }];
    return GROOVE.map(([k, len, off, a]) => ({
      t: at(bar) + k * 0.25,
      d: len * 0.25 * 0.85,
      n: c.root + 12 + (off === 7 ? c.fifth : off === 10 ? c.seventh : off),
      v: 0.96 * a,
    }));
  }),
  { seed: 58, time: 0.004, vel: 0.05 },
);
const subLine = ALL.flatMap((c, bar) => [
  { t: at(bar), d: 1.4, n: c.root, v: 0.9 },
  { t: at(bar) + 2.5, d: 1, n: c.root, v: 0.78 },
]);

// ---------------------------------------------------------------- crisp prog-fusion drums + woodblock puzzle ticks

const kickNotes = [
  ...barsGrid(0, 3, 'x..x..x...x..x..'),
  ...barsGrid(3, 4, 'x..x..x.x.x.x...'),
  ...barsGrid(4, 11, 'x..x..x...x..x..'),
  ...barsGrid(11, 12, 'x..x..x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x..x..x.x..x..x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(20, 27, 'x.....x...x..o..'),
  ...barsGrid(27, 28, 'x.....x.x.......'),
  // Breakdown drops kick -> Build drives polyrhythmic -> Climax A Dorian
  ...barsGrid(31, 32, 'x...x...x...x...'),
  ...barsGrid(32, 33, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(33, 34, 'x.x.x.x.x.......'),
  ...barsGrid(34, 40, 'x..x..x.x..x..x.'),
  ...barsGrid(40, 41, 'x..x..x...x..x..'),
  ...barsGrid(41, 42, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-.-..x..-'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '....x..-.-..x..-'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '..-.x..-.-..x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....x..-....x..-'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  ...roll(at(31), 4, { step: 0.5, from: 0.38, to: 0.74 }),
  ...roll(at(32), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(33), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(34, 40, '..-.x..-.-..x.--'),
  ...barsGrid(40, 41, '....x.......x...'),
  ...roll(at(41), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

/** Signature Bloxorz wood-block clicks marking the 3-against-4 puzzle pulse! */
const blockTicks = [
  ...barsGrid(0, 20, 'x..x..x..x..x..x', 96),
  ...barsGrid(28, 31, 'x..x..x...x.x.xx', 96),
  ...barsGrid(34, 42, 'x..x..x..x..x..x', 96),
];

const tomNotes = [
  ...seq('G3 F3 D3 C3', { step: 0.25, start: at(3) + 3, v: 0.94 }),
  ...seq('G3 G3 D3 D3 C3 C3 G2 G2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('A3 A3 E3 E3 D3 D3 A2 A2', { step: 0.25, start: at(33) + 2, v: 1 }),
  ...seq('A3 A3 G3 F3 D3 C3 Bb2 G2', { step: 0.25, start: at(41) + 2, v: 1 }),
];

const hatNotes = accent([
  ...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x-o-x-o-x-o-x-o-'),
  ...barsGrid(31, 33, 'xoxoxoxoxoxoxoxo'),
]);
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(34, 41, 'xoxoxoxoxoxoxoxo')]);
const openHatNotes = [...barsGrid(4, 28, '..............o.'), ...barsGrid(34, 40, '..o...o...o...o.')];
const shakerNotes = accent([...barsGrid(0, 28, 'xoxoxoxoxoxoxoxo'), ...barsGrid(31, 42, 'xoxoxoxoxoxoxoxo')]);
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(12), 1),
  ...hit(at(20), 0.9),
  ...hit(at(28), 0.8),
  ...hit(at(34), 1),
  ...hit(at(38), 0.94),
  ...hit(at(40), 0.94),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.84),
  ...land(34, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.94),
];
const risers = [...rise(12, 6, 0.72), ...rise(34, 8, 0.95), ...rise(TOTAL_BARS, 6, 0.84)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'bloxorz-platform',
  title: 'Bloxorz Board',
  evokes: 'an original kinetic prog-rock and quartal-orchestral puzzle theme in the spirit of Bloxorz',
  bpm: 160,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 51,
  reverb: { room: 0.7, damp: 0.38, wet: 0.25, predelay: 0.02, hp: 220, lp: 11500 },
  room: { room: 0.13, damp: 0.42, wet: 0.4, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.3, wet: 0.34, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 2.0, q: 0.8 },
      { f: 2800, gain: 1.6, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 3.0 },
    ],
    width: 1.32,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.3,
    ceiling: -1.6,
  },
  tracks: [
    // Crystalline glass bells, 3-against-4 polymeter & vibraphone frontline
    { inst: glass, gain: -0.6, pan: 0.14, verb: 0.32, echo: 0.3, hp: 240, loop: glassLead },
    { inst: vibes, gain: -0.4, pan: -0.14, verb: 0.3, hp: 180, loop: vibesLead },
    {
      inst: glass,
      gain: -4.2,
      pan: -0.62,
      verb: 0.28,
      hp: 260,
      loop: glassOst.filter((_, i) => i % 2 === 0),
    },
    { inst: glass, gain: -4.2, pan: 0.62, verb: 0.28, hp: 260, loop: glassOst.filter((_, i) => i % 2 === 1) },
    { inst: glass, gain: -2.0, pan: 0.46, verb: 0.46, echo: 0.34, hp: 260, loop: cascade },
    { inst: vibes, gain: -4.6, pan: 0.44, width: 0.45, verb: 0.28, hp: 160, duck: 1.6, loop: vibesComp },
    // Prog-rock guitar, soaring horns, quartal strings & brass stabs
    { inst: 'leadGuitar', gain: -2.8, pan: -0.1, verb: 0.22, echo: 0.24, hp: 110, loop: guitarLead },
    { inst: 'epicHorns', gain: -2.6, pan: 0.26, width: 1.0, verb: 0.34, hp: 90, loop: hornsPart },
    {
      inst: 'epicBrassStab',
      gain: -4.8,
      width: 1.24,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 59, time: 0.005, vel: 0.05 }),
    },
    {
      inst: 'spiccRun',
      gain: -2.2,
      width: 1.26,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    {
      inst: 'epicStrings',
      gain: -5.4,
      width: 1.24,
      verb: 0.44,
      hp: 180,
      eq: [airLift],
      duck: 1.8,
      loop: padNotes,
    },
    { inst: airPad, gain: -4.8, width: 1.1, verb: 0.48, hp: 180, loop: padNotes },
    ...[-0.88, 0.88].map((pan, k) => ({
      inst: 'powerRhythm',
      gain: -3.6,
      pan,
      transpose: k ? 0.05 : -0.05,
      verb: 0.06,
      room: 0.12,
      hp: 95,
      duck: 1.8,
      loop: humanize(progGtr, { seed: 60 + k, time: 0.014, vel: 0.07 }),
    })),
    // Syncopated prog roundBass + deep sub
    { inst: roundBass, gain: -1.4, verb: 0.04, hp: 70, duck: 3.2, loop: bassLine },
    { inst: sub, gain: -3.2, verb: 0, hp: 30, duck: 3.6, loop: subLine },
    // Prog-fusion drums + woodblock polymeter clicks
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 62) },
    { inst: 'stereoSnare', gain: -0.4, pan: 0.04, verb: 0.16, room: 0.34, loop: drum(snareNotes, 63) },
    { inst: block, gain: -2.2, pan: 0.62, verb: 0.22, room: 0.26, loop: drum(blockTicks, 64) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.34, loop: drum(tomNotes, 65) },
    {
      inst: 'hat',
      gain: -1.4,
      pan: 0.44,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 66, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.2,
      pan: -0.46,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 67, time: 0.008, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -3.8, pan: 0.4, verb: 0.06, room: 0.14, loop: drum(openHatNotes, 68) },
    {
      inst: 'shaker',
      gain: -4.6,
      pan: -0.56,
      verb: 0.08,
      room: 0.12,
      loop: humanize(shakerNotes, { seed: 69, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
