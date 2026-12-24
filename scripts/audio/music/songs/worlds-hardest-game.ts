import { INSTRUMENTS } from '../instruments.ts';
import { chipArp, chipLead, downlifter, hookPluck, pumpBass, pumped, rim, sawPluck } from '../kits/action.ts';
import {
  accent,
  arp,
  cresc,
  grid,
  humanize,
  legato,
  loop,
  midi,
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
 * World's Hardest Stage: razor-sharp electro-chip four-on-the-floor precision gauntlet in C harmonic minor
 * at 174 BPM, modulating up a whole step to D minor for the final drop. Driven by 3+3+2 supersaw pluck hooks,
 * ticking 16th-note blue-dot chip arps, coin-collect glockenspiel dings, pumping side-chained bass/pads,
 * and surgical spiccato tension. Form (46 bars, 63.45 s loop):
 *   Opening  (bars 0-3):  instant electro-gauntlet slam with 3+3+2 hookPluck, offbeat sawPluck & 4-on-floor.
 *   Theme A  (bars 4-11): relentless 3+3+2 supersaw + epicLead hook over pumping bass & ticking chip arps.
 *   Theme A' (bars 12-19): octave chipLead double, glock coin dings, rising spiccato strings & brass stabs.
 *   Contrast (bars 20-27): pulse-wave chipLead melody over Fm-Cm-Db-G7 with ping-pong blue-dot arps.
 *   Breakdown(bars 28-31): kick-less precision gauntlet: ticking rim, ghost pluck, open pads & pulsing dots.
 *   Build    (bars 32-35): rising pitch snare roll + stereoRiser pivoting via A7 into D minor (+2st).
 *   Climax   (bars 36-45): maximum-voltage D minor (+2st) drop, pivoting via Bb-G7 seamlessly back to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Cm', 'Ab', 'Bb', 'G7'];
const A1 = ['Cm', 'Ab', 'Bb', 'G7', 'Cm', 'Ab', 'Bb', 'G7'];
const A2 = ['Cm', 'Ab', 'Bb', 'G7', 'Cm', 'Ab', 'Bb', 'G7'];
const B = ['Fm', 'Cm', 'Ab', 'G7', 'Fm', 'Cm', 'Db', 'G7'];
const C = ['Ab', 'Bb', 'Cm', 'Cm', 'Ab', 'Bb', 'G', 'A7'];
const D = ['Dm', 'Bb', 'C', 'A7', 'Dm', 'Bb', 'C', 'A7', 'Bb', 'G7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 46 bars = 63.45 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.004, vel: 0.06 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.16 }), 4), { seed, time: 0.006, vel: 0.05 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'C5:3 G5:3 Eb5:2 D5:2 C5:2 G5:2 Eb5:2',
  'Ab4:3 Eb5:3 C5:2 Eb5:2 Ab5:2 Eb5:2 C5:2',
  'Bb4:3 F5:3 D5:2 F5:2 Bb5:2 F5:2 D5:2',
  'G5:2 B4:2 D5:2 F5:2 G5:2 D5:2 B4:2 G4:2',
].join(' ');

const themeA1Str = [
  'G5:3 Eb5:3 C5:2 G5:2 D5:2 Eb5:2 F5:2',
  'Eb5:3 C5:3 Ab4:2 G5:3 Eb5:3 C5:2',
  'F5:3 D5:3 Bb4:2 Ab5:3 F5:3 D5:2',
  'B4:3 G5:3 D5:2 F5:2 D5:2 G5:2 B4:2',
  'C6:3 G5:3 Eb5:2 Bb5:2 G5:2 F5:2 Eb5:2',
  'Ab5:3 Eb5:3 C5:2 G5:3 C5:3 Eb5:2',
  'Bb5:3 F5:3 D5:2 Ab5:3 D5:3 F5:2',
  'B5:3 G5:3 D5:2 G5:3 D5:3 B4:2',
].join(' ');

const themeBStr = [
  'F5:3 C6:1 Ab5:2 F5:2',
  'G5:2 Eb5:2 C5:2 G5:2',
  'Ab5:3 Eb5:1 C5:2 Ab5:2',
  'G5:3 D5:1 B4:4',
  'F5:2 Ab5:2 C6:2 Bb5:2',
  'G5:3 Eb5:1 C5:2 G5:2',
  'Db6:3 Ab5:1 F5:2 Db6:2',
  'B5:4 G5:4',
].join(' ');

const ghostStr = [
  'Eb5:3 C5:3 Ab4:2 . . . . . . . .',
  'F5:3 D5:3 Bb4:2 . . . . . . . .',
  'G5:3 Eb5:3 C5:2 . . . . . . . .',
  'C5:3 Eb5:3 G5:2 F5:2 Eb5:2 D5:2 C5:2',
].join(' ');

const climaxTurnStr = ['Bb5:3 F5:3 D5:2 Bb5:2 A5:2 G5:2 F5:2', 'G5:3 D5:3 B4:2 F5:2 D5:2 B4:2 G4:2'].join(
  ' ',
);

const openNotes = seq(openStr, { step: 0.25, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.25, start: at(4), v: 0.96 });
const themeA2 = seq(themeA1Str, { step: 0.25, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.94 });
const ghostNotes = seq(ghostStr, { step: 0.25, start: at(28), v: 0.82 });
const climaxMain = shift(seq(themeA1Str, { step: 0.25, start: at(36), v: 1 }), 0, 2);
const climaxTurn = seq(climaxTurnStr, { step: 0.25, start: at(44), v: 1 });

const pluckLead = humanize([...openNotes, ...themeA1, ...themeA2, ...climaxMain, ...climaxTurn], {
  seed: 11,
  time: 0.005,
  vel: 0.05,
});
const synthDouble = sing(
  [
    ...openNotes.map((n) => ({ ...n, v: 0.84 })),
    ...themeA1.map((n) => ({ ...n, v: 0.86 })),
    ...themeA2.map((n) => ({ ...n, n: n.n + 12, v: 0.84 })),
    ...climaxMain.map((n) => ({ ...n, n: n.n + 12, v: 0.92 })),
    ...climaxTurn.map((n) => ({ ...n, n: n.n + 12, v: 0.92 })),
  ],
  12,
);
const chipMelody = sing(
  [...themeA2.map((n) => ({ ...n, v: 0.88 })), ...themeB, ...climaxMain.map((n) => ({ ...n, v: 0.94 }))],
  13,
);

/** Ticking blue-dot 16th-note chip arpeggios + coin-collect glockenspiel dings! */
const blueDots = humanize(
  accent([
    ...arp(OPEN, [0, 2, 1, 2, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.78, gate: 0.52, start: at(0) }),
    ...arp(A1, [0, 2, 1, 2, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.8, gate: 0.52, start: at(4) }),
    ...arp(A2, [0, 2, 1, 3, 4, 2, 1, 2], { octave: 4, step: 0.25, v: 0.86, gate: 0.52, start: at(12) }),
    ...arp(B, [0, 2, 1, 2, 3, 2, 1, 2], { octave: 4, step: 0.25, v: 0.88, gate: 0.52, start: at(20) }),
    ...arp(C.slice(0, 4), [0, 2, 1, 2, 3, 2, 1, 2], {
      octave: 4,
      step: 0.25,
      v: 0.76,
      gate: 0.52,
      start: at(28),
    }),
    ...cresc(
      arp(C.slice(4), [0, 2, 1, 3, 4, 3, 2, 1], {
        octave: 4,
        step: 0.25,
        v: 0.92,
        gate: 0.52,
        start: at(32),
      }),
      0.6,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 2, 1, 2], { octave: 5, step: 0.25, v: 0.92, gate: 0.52, start: at(36) }),
  ]),
  { seed: 14, time: 0.004, vel: 0.06 },
);

const coinDing = (bar: number, hi: string, lo: string): Note[] => [
  { t: at(bar), d: 0.22, n: midi(lo), v: 0.82 },
  { t: at(bar) + 0.25, d: 0.5, n: midi(hi), v: 0.96 },
];
const coins = [
  ...coinDing(12, 'C7', 'G6'),
  ...coinDing(16, 'C7', 'G6'),
  ...coinDing(20, 'C7', 'G6'),
  ...coinDing(24, 'C7', 'G6'),
  ...coinDing(36, 'D7', 'A6'),
  ...coinDing(40, 'D7', 'A6'),
];

// ---------------------------------------------------------------- offbeat saw stabs, pumping pads, spiccato & bass

const offStabs = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) =>
    [0.5, 1.5, 2.5, 3.5].flatMap((b) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.28, n, v: b === 3.5 ? v : v * 0.86 })),
    ),
  );
const sawStabs = humanize(
  [
    ...offStabs(OPEN, 0, 0.86),
    ...offStabs(A1, 4, 0.9),
    ...offStabs(A2, 12, 0.92),
    ...cresc(offStabs(C.slice(4), 32, 0.92), 0.55, 1),
    ...offStabs(D, 36, 0.98),
  ],
  { seed: 15, time: 0.004, vel: 0.06 },
);

const pumpedPads = [
  ...pads(OPEN, { low: 52, v: 0.72, start: at(0) }),
  ...pads(A1, { low: 52, v: 0.76, start: at(4) }),
  ...pads(A2, { low: 55, v: 0.8, start: at(12) }),
  ...pads(B, { low: 52, v: 0.74, start: at(20) }),
  ...cresc(pads(C.slice(4), { low: 52, v: 0.82, start: at(32) }), 0.6, 1),
  ...pads(D, { low: 54, v: 0.88, start: at(36) }),
];
const openBreakPad = pads(C.slice(0, 4), { low: 52, v: 0.82, start: at(28) });

/** Razor-tight spiccato strings + brass stabs reinforce Theme A, A', Build & Climax. */
const spiccNotes = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.8, gate: 0.68, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.84, gate: 0.7, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.88, gate: 0.7, start: at(12) }),
    ...cresc(
      arp(C.slice(4), [0, 1, 2, 3, 4, 5, 4, 3], { octave: 4, step: 0.25, v: 0.92, gate: 0.7, start: at(32) }),
      0.55,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.94, gate: 0.7, start: at(36) }),
  ]),
  { seed: 16, time: 0.004, vel: 0.06 },
);
const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.38, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.92),
  ...stabHits(A1, 4, [0, 1.5, 3], 0.92),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];

/** Electro-house pumping offbeat bassline & 16th-rolling B bassline. */
const offBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [0.5, 1.5, 2.5, 3.5].map((b, k) => ({
      t: at(startBar + i) + b,
      d: 0.4,
      n: k === 3 && i % 2 === 1 ? r + 12 : r,
      v: v * (k % 2 ? 1 : 0.88),
    }));
  });
const rollBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [0, 1, 2, 3].flatMap((b) => [
      { t: at(startBar + i) + b + 0.25, d: 0.2, n: r, v: v * 0.72 },
      { t: at(startBar + i) + b + 0.5, d: 0.2, n: r, v },
      { t: at(startBar + i) + b + 0.75, d: 0.2, n: b === 3 ? r + 12 : r, v: v * 0.82 },
    ]);
  });
const bassLine = humanize(
  [
    ...offBass(OPEN, 0, 0.94),
    ...offBass(A1, 4, 0.98),
    ...offBass(A2, 12, 0.98),
    ...rollBass(B, 20, 0.94),
    ...C.slice(0, 4).map((s, i) => ({ t: at(28 + i), d: 3.6, n: rootIn(s, 36), v: 0.72 })),
    ...cresc(offBass(C.slice(4), 32, 0.96), 0.65, 1),
    ...rollBass(D, 36, 1),
  ],
  { seed: 17, time: 0.003, vel: 0.05 },
);

// ---------------------------------------------------------------- four-on-the-floor electro-gauntlet drums

const kickNotes = [
  ...barsGrid(0, 19, 'x...x...x...x...'),
  ...barsGrid(19, 20, 'x...x...x...x.x.'),
  ...barsGrid(20, 27, 'x...x...x...x...'),
  ...barsGrid(27, 28, 'x...x...x.......'),
  // Kick-less Breakdown on 28-31, then Build 4-on-floor -> breath before Drop!
  ...barsGrid(32, 34, 'x...x...x...x...'),
  ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(35, 36, 'x.x.x.x.x.......'),
  ...barsGrid(36, 44, 'x...x...x...x...'),
  ...barsGrid(44, 45, 'x...x...x...x...'),
  ...barsGrid(45, 46, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '....x.......x...'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '....x.......x...'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '....x..-....x..-'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '....x.......x...'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  // Classic rising EDM build roll
  ...roll(at(32), 8, { step: 0.5, from: 0.35, to: 0.72 }),
  ...roll(at(34), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(35), 2, { step: 0.125, from: 0.74, to: 1 }),
  ...barsGrid(36, 44, '....x..-....x..-'),
  ...barsGrid(44, 45, '....x.......x...'),
  ...roll(at(45), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const clapNotes = [
  ...barsGrid(0, 28, '....x.......x...'),
  ...roll(at(34), 4, { step: 0.25, from: 0.5, to: 0.95 }),
  ...barsGrid(36, 45, '....x.......x...'),
];
/** Precision rim ticks during the Breakdown (the moving blue dots!). */
const rimTicks = [
  ...barsGrid(28, 30, '..x...x...x...x.'),
  ...cresc(barsGrid(30, 32, 'o-x-o-x-o-x-o-x-'), 0.6, 1),
];
const hatNotes = accent([
  ...barsGrid(0, 28, 'xo.-xo.-xo.-xo.o'),
  ...barsGrid(28, 32, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(32, 35, 'xoxoxoxoxoxoxoxo'),
  ...barsGrid(36, 45, 'xoxoxoxoxoxoxoxo'),
]);
const openHatNotes = [...barsGrid(0, 28, '..x...x...x...x.'), ...barsGrid(36, 45, '..x...x...x...x.')];
const tomNotes = [
  ...seq('G3 Eb3 C3 G2', { step: 0.25, start: at(3) + 3, v: 0.94 }),
  ...seq('G3 G3 Eb3 Eb3 C3 C3 G2 G2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('A3 A3 F3 F3 D3 D3 A2 A2', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('A3 A3 G3 F3 Eb3 D3 C3 G2', { step: 0.25, start: at(45) + 2, v: 1 }),
];
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(12), 1),
  ...hit(at(20), 0.94),
  ...hit(at(28), 0.82),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(44), 0.94),
];
const boomNotes = [...hit(at(0), 0.96), ...hit(at(4), 0.92), ...hit(at(28), 0.85), ...hit(at(36), 1)];
const downs: Note[] = [
  { t: at(0), d: 3, n: 0, v: 0.65 },
  { t: at(28), d: 5, n: 0, v: 0.85 },
  { t: at(36), d: 3, n: 0, v: 0.8 },
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.84),
  ...land(36, 4, 1),
  ...land(TOTAL_BARS, 4, 0.95),
];
const risers = [...rise(12, 6, 0.74), ...rise(36, 8, 1), ...rise(TOTAL_BARS, 6, 0.86)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'worlds-hardest-game',
  title: "World's Hardest Stage",
  evokes:
    "The World's Hardest Game (Snubby Land): an original razor-sharp electro-chip gauntlet battle theme",
  bpm: 174,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.5,
  quality: 7,
  seed: 7,
  reverb: { room: 0.64, damp: 0.4, wet: 0.24, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.12, damp: 0.44, wet: 0.4, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.34, wet: 0.42, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 1.9, q: 0.8 },
      { f: 2800, gain: 1.6, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 1.6 },
    ],
    width: 1.32,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.011,
    release: 0.1,
    drive: 1.32,
    ceiling: -1.6,
  },
  tracks: [
    // Electro-chip gauntlet frontline: 3+3+2 hookPluck, epicLead, chipLead, ticking blue-dot chipArp & coin dings
    { inst: hookPluck, gain: -2.2, pan: -0.06, width: 0.35, verb: 0.24, echo: 0.3, hp: 160, loop: pluckLead },
    {
      inst: 'epicLead',
      gain: -2.4,
      pan: 0.12,
      width: 1.12,
      verb: 0.24,
      echo: 0.24,
      hp: 160,
      loop: synthDouble,
    },
    { inst: chipLead, gain: -3.2, pan: -0.22, width: 0.4, verb: 0.26, echo: 0.28, hp: 200, loop: chipMelody },
    { inst: sawPluck, gain: 1.2, pan: 0.28, width: 0.5, verb: 0.44, echo: 0.34, hp: 220, loop: ghostNotes },
    { inst: chipArp, gain: -6.0, pan: 0.6, width: 0.5, verb: 0.2, echo: 0.32, hp: 260, loop: blueDots },
    { inst: 'glock', gain: -5.8, pan: -0.52, width: 0.4, verb: 0.4, echo: 0.26, loop: coins },
    // Offbeat sawPluck stabs, side-chained pumping pads, orchestral spiccato & brass stabs
    { inst: sawPluck, gain: 1.6, pan: -0.78, width: 0.45, verb: 0.22, hp: 200, duck: 1.8, loop: sawStabs },
    {
      inst: pumped(INSTRUMENTS.pad!, 174, 0.55),
      gain: -3.8,
      pan: -0.68,
      width: 0.85,
      verb: 0.38,
      hp: 180,
      loop: pumpedPads,
    },
    {
      inst: pumped(INSTRUMENTS.strings!, 174, 0.55),
      gain: -4.2,
      pan: 0.68,
      width: 0.85,
      verb: 0.42,
      hp: 200,
      loop: shift(pumpedPads, 0.02, 12),
    },
    { inst: 'epicPad', gain: -4.2, width: 1.25, verb: 0.48, hp: 160, loop: openBreakPad },
    {
      inst: 'spiccRun',
      gain: -2.2,
      width: 1.26,
      verb: 0.2,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    {
      inst: 'epicBrassStab',
      gain: -4.6,
      width: 1.22,
      verb: 0.24,
      hp: 140,
      duck: 1.6,
      loop: humanize(stabs, { seed: 18, time: 0.005, vel: 0.05 }),
    },
    // Side-chained electro-house pumpBass
    { inst: pumpBass, gain: -1.6, verb: 0.03, hp: 30, duck: 3.8, loop: bassLine },
    // Four-on-the-floor electro drums, ticks & EDM transitions
    { inst: 'kick', gain: -1.6, verb: 0, room: 0.08, loop: drum(kickNotes, 19) },
    { inst: 'stereoSnare', gain: -0.4, pan: 0.04, verb: 0.16, room: 0.34, loop: drum(snareNotes, 20) },
    { inst: 'clap', gain: -2.4, pan: -0.26, width: 0.45, verb: 0.2, room: 0.32, loop: drum(clapNotes, 21) },
    { inst: rim, gain: -3.0, pan: 0.52, verb: 0.24, room: 0.24, loop: drum(rimTicks, 22) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.34, loop: drum(tomNotes, 23) },
    {
      inst: 'hat',
      gain: -2.4,
      pan: 0.44,
      verb: 0.05,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 24, time: 0.006, vel: 0.1 }),
    },
    { inst: 'openHat', gain: -4.2, pan: -0.44, verb: 0.08, room: 0.12, loop: drum(openHatNotes, 25) },
    { inst: 'stereoCrash', gain: -3.8, width: 1.25, verb: 0.22, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.4, width: 1.2, verb: 0.24, loop: swells },
    { inst: 'stereoRiser', gain: -9.5, width: 1.15, verb: 0.34, loop: risers },
    { inst: downlifter, gain: -6.5, pan: -0.22, width: 0.65, verb: 0.42, loop: downs },
    { inst: 'boom', gain: -5.8, verb: 0.2, hp: 28, loop: boomNotes },
  ],
};
