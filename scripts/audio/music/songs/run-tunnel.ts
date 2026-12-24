import { airPad, glass, pluckSynth, pumpPad, roundBass, sub, superSaw } from '../kits/atmos.ts';
import {
  accent,
  arp,
  cresc,
  grid,
  harmony,
  humanize,
  legato,
  loop,
  pads,
  portamento,
  roll,
  rootIn,
  seq,
  shift,
  swell,
  voice,
  type Note,
} from '../notes.ts';
import type { Song } from '../render.ts';

/**
 * Run Tunnel: hyper-speed cosmic space-synth Drum-and-Bass / Hyper-Trance battle theme in A minor / Cmaj9
 * at 172 BPM, modulating up a whole step to B minor / Dmaj9 for the climax. Zero rock guitars — built on
 * shimmering 16th arps, starfield glass bells, pumping cosmic pads, soaring supersaw leads, and DnB breaks.
 * Form (46 bars, 64.19 s loop):
 *   Opening  (bars 0-3):  instant warp-speed space-synth launch with DnB breakbeat, bells, and 16th arps.
 *   Theme A  (bars 4-11): full-force cosmic synth anthem over fast DnB breakbeat landing >= Opening.
 *   Theme A' (bars 12-19): higher harmonic octave, starfield counter-bells, wide strings, and double-time hats.
 *   Contrast (bars 20-27): euphoric four-on-the-floor space-trance lift over Fmaj7-Cmaj9-G6-Am9.
 *   Breakdown(bars 28-31): weightless zero-G airPad + glass bells + filtered plucks with drums dropped out.
 *   Build    (bars 32-35): accelerating EDM/DnB snare+clap roll and riser pivoting via F#7 to B minor.
 *   Climax   (bars 36-45): full-throttle B minor (+2st) hyper-DnB finale pivoting via G-E7 seamlessly to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Am', 'G', 'F', 'Em'];
const A1 = ['Am', 'G', 'C', 'Em', 'Am', 'G', 'F', 'Em'];
const A2 = ['Am', 'Dm', 'C', 'G', 'Am', 'G', 'F', 'E7'];
const B = ['F', 'C', 'G', 'Am', 'F', 'G', 'C', 'E7'];
const C = ['Am', 'F', 'Dm', 'Em', 'Am', 'F', 'G', 'F#7'];
const D = ['Bm', 'A', 'D', 'F#m', 'Bm', 'A', 'G', 'F#m', 'G', 'E7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 46 bars = 64.19 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.005, vel: 0.06 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.24 }), 5), { seed, time: 0.007, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'A5:3 C6:1 E6:2 A5:2',
  'G5:3 D6:1 B5:2 G5:2',
  'F5:3 C6:1 A5:2 C6:2',
  'E6:2 B5:2 G5:2 E5:2',
].join(' ');

const themeA1Str = [
  'E6:3 C6:1 A5:2 B5:1 C6:1',
  'D6:2 B5:2 G5:2 A5:1 B5:1',
  'C6:3 G5:1 E5:2 G5:1 C6:1',
  'B5:2 G5:2 E5:4',
  'A5:3 E6:1 D6:2 C6:2',
  'G6:3 E6:1 D6:2 B5:2',
  'C6:2 A5:2 F5:2 C6:2',
  'B5:3 G5:1 E5:4',
].join(' ');

const themeA2Str = [
  'E6:3 C6:1 A5:2 E6:1 G6:1',
  'F6:2 D6:2 B5:2 D6:1 G6:1',
  'E6:3 C6:1 G5:2 E6:2',
  'D6:2 B5:2 G5:4',
  'A6:3 E6:1 C6:2 E6:1 A6:1',
  'G6:2 D6:2 B5:2 D6:1 G6:1',
  'F6:2 C6:2 A5:2 F6:2',
  'E6:3 B5:1 G#5:4',
].join(' ');

const themeBStr = [
  'A5:4 C6:2 F6:2',
  'E6:3 C6:1 G5:2 C6:2',
  'D6:4 B5:2 G5:2',
  'E6:6 C6:2',
  'A5:3 F5:1 C6:2 A5:2',
  'B5:4 D6:2 G6:2',
  'E6:2 C6:2 A5:2 C6:2',
  'B5:4 G#5:4',
].join(' ');

const breakBellStr = ['E6:4 C6:2 A5:2', 'C6:4 A5:2 F5:2', 'A5:4 F5:2 D5:2', 'B5:4 G5:2 E5:2'].join(' ');

const turnStr = ['D6:2 B5:2 G5:2 D6:2', 'E6:2 B5:2 G#5:2 E6:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA2Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const breakBells = seq(breakBellStr, { step: 0.5, start: at(28), v: 0.85 });
const climaxMain = shift(seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }), 0, 2);
const climaxTurn = seq(turnStr, { step: 0.5, start: at(44), v: 1 });

const mainLead = sing([...openNotes, ...themeA1, ...themeA2, ...climaxMain, ...climaxTurn], 31);
const sawLead = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...harmony(
      themeA2.filter((n) => n.t < at(19)),
      'A',
      -2,
      'minor',
    ).map((n) => ({ ...n, v: 0.86 })),
    ...shift(
      themeA2.filter((n) => n.t >= at(19)),
      0,
      -12,
    ).map((n) => ({ ...n, v: 0.86 })),
    ...themeB,
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.94 })),
    ...harmony(climaxMain, 'B', -2, 'minor').map((n) => ({ ...n, v: 0.82 })),
  ],
  32,
);

/** Starfield bells: sparkling upper-register motif in A', Contrast B, Breakdown, and Climax. */
const starBells = humanize(
  [
    ...themeA2.filter((_, i) => i % 2 === 0).map((n) => ({ ...n, n: n.n + 12, d: 0.4, v: n.v * 0.65 })),
    ...themeB.map((n) => ({ ...n, n: n.n + 12, d: 0.5, v: n.v * 0.6 })),
    ...breakBells,
    ...shift(breakBells, 0, 12).map((n) => ({ ...n, v: n.v * 0.5 })),
    ...climaxMain.filter((_, i) => i % 2 === 0).map((n) => ({ ...n, n: n.n + 12, d: 0.4, v: n.v * 0.68 })),
  ],
  { seed: 33, time: 0.006, vel: 0.07 },
);

// ---------------------------------------------------------------- cosmic arps, pads, strings & bass

/** Relentless 16th-note stereo supersaw arpeggio giving zero-G velocity. */
const cosmicArp = humanize(
  accent([
    ...arp(OPEN, [0, 2, 1, 3, 4, 2, 3, 1], { octave: 4, step: 0.25, v: 0.84, gate: 0.62, start: at(0) }),
    ...arp(A1, [0, 1, 2, 4, 3, 2, 1, 3], { octave: 4, step: 0.25, v: 0.86, gate: 0.62, start: at(4) }),
    ...arp(A2, [0, 2, 3, 4, 2, 4, 3, 1], { octave: 4, step: 0.25, v: 0.9, gate: 0.64, start: at(12) }),
    ...arp(B, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.78, gate: 0.64, start: at(20) }),
    ...cresc(
      arp(C.slice(4), [0, 1, 2, 3, 2, 3, 4, 5], {
        octave: 4,
        step: 0.25,
        v: 0.94,
        gate: 0.62,
        start: at(32),
      }),
      0.55,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.94, gate: 0.62, start: at(36) }),
  ]),
  { seed: 34, time: 0.004, vel: 0.06 },
);

/** Dotted-eighth accented cosmic pluck arpeggio (classic Run Tunnel signature). */
const pluckArp = humanize(
  [
    ...arp(OPEN, [0, 2, 3, 4, 2, 3, 1, 3], { octave: 4, step: 0.25, v: 0.78, gate: 0.55, start: at(0) }),
    ...arp(A1, [0, 2, 3, 4, 2, 3, 1, 3], { octave: 4, step: 0.25, v: 0.82, gate: 0.55, start: at(4) }),
    ...arp(B, [0, 2, 3, 4, 2, 3, 1, 3], { octave: 4, step: 0.25, v: 0.76, gate: 0.55, start: at(20) }),
    ...arp(C.slice(0, 4), [0, 2, 3, 4, 2, 3, 1, 3], {
      octave: 4,
      step: 0.25,
      v: 0.74,
      gate: 0.58,
      start: at(28),
    }),
    ...arp(D, [0, 2, 3, 4, 2, 3, 1, 3], { octave: 5, step: 0.25, v: 0.86, gate: 0.55, start: at(36) }),
  ].map((n, i) => ({ ...n, v: n.v * (i % 3 === 0 ? 1.08 : 0.72) })),
  { seed: 35, time: 0.004, vel: 0.05 },
);

/** Pumping quarter-note space chords (side-chained pad feel) across A, A', B, and Climax. */
const pumpChords = (symbols: string[], startBar: number, low: number, v: number) =>
  symbols.flatMap((s, i) =>
    [0, 1, 2, 3].flatMap((b) => voice(s, low).map((n) => ({ t: at(startBar + i) + b, d: 0.92, n, v }))),
  );
const pumping = [
  ...pumpChords(OPEN, 0, 52, 0.74),
  ...pumpChords(A1, 4, 52, 0.78),
  ...pumpChords(A2, 12, 55, 0.82),
  ...pumpChords(B, 20, 55, 0.72),
  ...cresc(pumpChords(C.slice(4), 32, 52, 0.82), 0.55, 1),
  ...pumpChords(D, 36, 54, 0.88),
];
const widePads = [
  ...pads(OPEN, { low: 52, v: 0.7, start: at(0) }),
  ...pads(A1, { low: 52, v: 0.72, start: at(4) }),
  ...pads(A2, { low: 55, v: 0.76, start: at(12) }),
  ...pads(B, { low: 55, v: 0.7, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 52, v: 0.62, start: at(28) }),
  ...cresc(pads(C.slice(4), { low: 55, v: 0.8, start: at(32) }), 0.6, 1),
  ...pads(D, { low: 57, v: 0.86, start: at(36) }),
];
const zeroGPad = pads(C.slice(0, 4), { low: 57, v: 0.78, start: at(28) });

/** Cosmic orchestral lift: spiccato strings + brass stabs + warm horns so it carries Melee weight without guitars. */
const spiccNotes = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.76, gate: 0.7, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.82, gate: 0.72, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.86, gate: 0.72, start: at(12) }),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.9, gate: 0.72, start: at(36) }),
  ]),
  { seed: 36, time: 0.005, vel: 0.06 },
);
const stringPads = [
  ...pads(A1, { low: 60, v: 0.56, start: at(4) }),
  ...pads(A2, { low: 64, v: 0.66, start: at(12) }),
  ...pads(B, { low: 62, v: 0.68, start: at(20) }),
  ...pads(D, { low: 64, v: 0.78, start: at(36) }),
];
const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.42, n, v: v * (j === 0 ? 1 : 0.82) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.88),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.9),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.92),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.9), 0.6, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.96),
];
const warmHorns = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.8 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.9 })),
  ],
  37,
);

/** Deep synth sub + punchy mid-bass: syncopated DnB bassline in A/A'/Climax, offbeat trance bounce in B. */
const dnbBass = (symbols: string[], startBar: number, oct: number, v: number) =>
  symbols.flatMap((s, i) => {
    const t = at(startBar + i);
    const r = rootIn(s, oct === 1 ? 33 : 45);
    const pat: [number, number, number, number][] = [
      [0, 0.75, 0, 1],
      [0.75, 0.25, 0, 0.72],
      [1.5, 0.5, 7, 0.86],
      [2, 0.5, 12, 0.92],
      [2.5, 0.75, 0, 0.96],
      [3.5, 0.42, 7, 0.82],
    ];
    return pat.map(([b, d, off, a]) => ({ t: t + b, d, n: r + off, v: v * a }));
  });
const offbeatBass = (symbols: string[], startBar: number, oct: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, oct === 1 ? 33 : 45);
    return [0.5, 1.5, 2.5, 3.5].map((b, k) => ({
      t: at(startBar + i) + b,
      d: 0.42,
      n: k === 3 ? r + 12 : r,
      v: v * (k % 2 ? 0.95 : 0.85),
    }));
  });
const subLine = humanize(
  [
    ...dnbBass(OPEN, 0, 1, 0.92),
    ...dnbBass(A1, 4, 1, 0.96),
    ...dnbBass(A2, 12, 1, 0.96),
    ...offbeatBass(B, 20, 1, 0.9),
    ...C.slice(0, 4).map((s, i) => ({ t: at(28 + i), d: 3.6, n: rootIn(s, 33), v: 0.7 })),
    ...cresc(offbeatBass(C.slice(4), 32, 1, 0.95), 0.6, 1),
    ...dnbBass(D, 36, 1, 1),
  ],
  { seed: 38, time: 0.004, vel: 0.04 },
);
const midBass = humanize(
  [
    ...dnbBass(OPEN, 0, 2, 0.92),
    ...dnbBass(A1, 4, 2, 0.96),
    ...dnbBass(A2, 12, 2, 0.96),
    ...offbeatBass(B, 20, 2, 0.9),
    ...cresc(offbeatBass(C.slice(4), 32, 2, 0.95), 0.6, 1),
    ...dnbBass(D, 36, 2, 1),
  ],
  { seed: 39, time: 0.004, vel: 0.05 },
);

// ---------------------------------------------------------------- DnB + Trance drums

const kickNotes = [
  // Opening + Theme A/A': fast DnB breakbeat kick (beat 1 & the "and" of 3!)
  ...barsGrid(0, 3, 'x.........x.....'),
  ...barsGrid(3, 4, 'x.....x...x.x.x.'),
  ...barsGrid(4, 11, 'x.........x.....'),
  ...barsGrid(11, 12, 'x.....x...x.x.x.'),
  ...barsGrid(12, 19, 'x.......o.x.....'),
  ...barsGrid(19, 20, 'x...x...x.x.x.x.'),
  // Contrast B: four-on-the-floor cosmic trance!
  ...barsGrid(20, 27, 'x...x...x...x...'),
  ...barsGrid(27, 28, 'x...x...x.......'),
  // Breakdown silent, Build 4-on-the-floor -> accelerating!
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  // Climax: hyper-DnB drive
  ...barsGrid(36, 44, 'x.........x...o.'),
  ...barsGrid(44, 45, 'x...x...x...x...'),
  ...barsGrid(45, 46, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x..-.-..x..-'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '....x..-.-..x..-'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '....x..-.-..x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....o.......o...'),
  ...barsGrid(27, 28, '....o...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.4, to: 0.9 }),
  // Accelerating EDM/DnB build roll
  ...roll(at(32), 8, { step: 0.5, from: 0.35, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(36, 44, '....x..-.-..x.--'),
  ...barsGrid(44, 45, '....x.......x...'),
  ...roll(at(45), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const clapNotes = [
  ...barsGrid(0, 20, '....x.......x...'),
  ...barsGrid(20, 28, '....x.......x...'),
  ...roll(at(34), 4, { step: 0.25, from: 0.5, to: 0.95 }),
  ...barsGrid(36, 45, '....x.......x...'),
];

const tomNotes = [
  ...seq('A3 G3 E3 C3', { step: 0.25, start: at(3) + 3, v: 0.92 }),
  ...seq('A3 A3 E3 E3 C3 C3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.94 }),
  ...seq('B3 B3 F#3 F#3 D3 D3 B2 B2', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('B3 B3 A3 G3 E3 D3 C3 A2', { step: 0.25, start: at(45) + 2, v: 0.98 }),
];

const hatNotes = accent([
  ...barsGrid(0, 12, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(20, 28, 'x-x-x-x-x-x-x-xo'),
  ...barsGrid(32, 35, 'xoxoxoxoxoxoxoxo'),
]);
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(36, 45, 'xoxoxoxoxoxoxoxo')]);
const openHatNotes = [
  ...barsGrid(4, 20, '..............o.'),
  ...barsGrid(20, 28, '..x...x...x...x.'),
  ...barsGrid(36, 44, '..o...o...o...o.'),
];
const shakerNotes = accent([...barsGrid(0, 28, 'xoxoxoxoxoxoxoxo'), ...barsGrid(32, 46, 'xoxoxoxoxoxoxoxo')]);

const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(8), 0.88),
  ...hit(at(12), 1),
  ...hit(at(16), 0.86),
  ...hit(at(20), 0.92),
  ...hit(at(28), 0.78),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(44), 0.92),
];
const boomNotes = [...hit(at(0), 0.94), ...hit(at(4), 0.9), ...hit(at(20), 0.88), ...hit(at(36), 1)];
const swells = [
  ...land(4, 2, 0.82),
  ...land(12, 4, 0.88),
  ...land(20, 4, 0.86),
  ...land(36, 4, 1),
  ...land(TOTAL_BARS, 4, 0.96),
];
const risers = [...rise(12, 6, 0.78), ...rise(36, 8, 1), ...rise(TOTAL_BARS, 6, 0.86)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'run-tunnel',
  title: 'Run Tunnel',
  evokes: 'an original hyper-speed cosmic space-synth DnB theme in the spirit of Run and Run 3',
  bpm: 172,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 33,
  reverb: { room: 0.82, damp: 0.34, wet: 0.28, predelay: 0.022, hp: 220, lp: 12000 },
  room: { room: 0.12, damp: 0.42, wet: 0.38, hp: 150, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.34, wet: 0.4, hp: 360, lp: 6000 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 1.8, q: 0.8 },
      { f: 2800, gain: 1.6, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 3.0 },
    ],
    width: 1.32,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.011,
    release: 0.1,
    drive: 1.3,
    ceiling: -1.6,
  },
  tracks: [
    // Soaring space-synth frontline + starfield glass bells
    {
      inst: 'epicLead',
      gain: -1.6,
      pan: -0.08,
      width: 1.15,
      verb: 0.28,
      echo: 0.32,
      hp: 160,
      loop: mainLead,
    },
    { inst: superSaw, gain: -2.0, pan: 0.14, width: 0.8, verb: 0.28, echo: 0.28, hp: 140, loop: sawLead },
    { inst: glass, gain: -3.2, pan: 0.36, width: 0.5, verb: 0.48, echo: 0.38, hp: 320, loop: starBells },
    // Relentless cosmic 16th arps + pumping space pads
    { inst: 'superArp', gain: -1.4, width: 1.3, verb: 0.22, echo: 0.26, hp: 220, duck: 1.5, loop: cosmicArp },
    {
      inst: pluckSynth,
      gain: -2.6,
      pan: -0.52,
      width: 0.5,
      verb: 0.26,
      echo: 0.34,
      hp: 240,
      duck: 1.5,
      loop: pluckArp,
    },
    { inst: pumpPad, gain: -5.2, pan: -0.45, width: 0.75, verb: 0.34, hp: 180, duck: 2.4, loop: pumping },
    { inst: 'epicPad', gain: -5.4, width: 1.28, verb: 0.42, hp: 140, duck: 2.2, loop: widePads },
    { inst: airPad, gain: -2.5, width: 0.9, verb: 0.52, hp: 220, loop: zeroGPad },
    // Orchestral space weight (strings, warm horns & brass stabs — zero guitars)
    { inst: 'epicHorns', gain: -3.2, pan: 0.24, width: 1.0, verb: 0.34, hp: 90, loop: warmHorns },
    {
      inst: 'epicBrassStab',
      gain: -5.0,
      width: 1.2,
      verb: 0.26,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 40, time: 0.005, vel: 0.05 }),
    },
    {
      inst: 'spiccRun',
      gain: -2.6,
      width: 1.25,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    {
      inst: 'epicStrings',
      gain: -5.4,
      width: 1.25,
      verb: 0.44,
      hp: 180,
      eq: [airLift],
      duck: 2.0,
      loop: stringPads,
    },
    // Deep DnB sub + mid synth bass
    { inst: sub, gain: -2.8, verb: 0, hp: 30, duck: 3.6, loop: subLine },
    { inst: roundBass, gain: -1.8, verb: 0.04, hp: 75, duck: 3.2, loop: midBass },
    // Hyper-DnB & trance drums
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 41) },
    { inst: 'stereoSnare', gain: -0.2, pan: 0.04, verb: 0.16, room: 0.34, loop: drum(snareNotes, 42) },
    { inst: 'clap', gain: -3.4, pan: -0.22, width: 0.4, verb: 0.22, room: 0.3, loop: drum(clapNotes, 43) },
    { inst: 'stereoTom', gain: -4.2, pan: -0.15, verb: 0.16, room: 0.34, loop: drum(tomNotes, 44) },
    {
      inst: 'hat',
      gain: -1.2,
      pan: 0.44,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 45, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.2,
      pan: -0.46,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 46, time: 0.008, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -3.6, pan: -0.36, verb: 0.08, room: 0.14, loop: drum(openHatNotes, 47) },
    {
      inst: 'shaker',
      gain: -4.4,
      pan: 0.56,
      verb: 0.08,
      room: 0.1,
      loop: humanize(shakerNotes, { seed: 48, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.8, width: 1.25, verb: 0.22, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.4, width: 1.2, verb: 0.24, loop: swells },
    { inst: 'stereoRiser', gain: -9.5, width: 1.15, verb: 0.34, loop: risers },
    { inst: 'boom', gain: -6.0, verb: 0.2, hp: 28, loop: boomNotes },
  ],
};
