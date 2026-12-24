import {
  bassoon,
  clank,
  clarinet,
  ratchet,
  rim,
  slideDown,
  slideUp,
  upright,
  woodblock,
  xylo,
} from '../kits/cheerful.ts';
import {
  accent,
  arp,
  cresc,
  grid,
  humanize,
  legato,
  loop,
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
 * Snail Bob's Construction Site: frenetic cartoon-orchestral chase in D minor at 164 BPM, modulating up a
 * whole step to E minor for the runaway-crane finale. Powered by rattling xylophone, agile clarinet, sneaking
 * bassoon, oom-pah tuba, offbeat pizzicato strings, stereo steel girder clanks, socket-wrench ratchets,
 * woodblock tick-tock, cartoon brass stabs, and slide-whistle gags. Form (42 bars, 61.46 s loop):
 *   Opening  (bars 0-3):  instant cartoon-chase explosion with xylo, clarinet, girder clanks & brass stabs.
 *   Theme A  (bars 4-11): manic galloping caper on xylo + clarinet + bassoon over pizzicato & chase drums.
 *   Theme A' (bars 12-19): octave xylophone, roaring cartoon horns, whirling spiccato & stereo steel clanks.
 *   Contrast (bars 20-27): bouncy F-major construction romp over oom-pah tuba, clank call/response & ratchets.
 *   Breakdown(bars 28-30): tiptoe cartoon stealth with woodblock tick-tock, creeping bassoon/upright & "oops" slide.
 *   Build    (bars 31-33): wrench ratchet + snare roll + climbing xylo pivoting via B7 into E minor (+2st).
 *   Climax   (bars 34-41): frantic E minor cartoon-orchestra climax with hop-up slide whistle back to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Dm', 'Gm', 'A7', 'Dm'];
const A1 = ['Dm', 'Gm', 'A7', 'Dm', 'Dm', 'Gm', 'A7', 'Dm'];
const A2 = ['Dm', 'Gm', 'A7', 'Dm', 'Dm', 'Gm', 'A7', 'Dm'];
const B = ['F', 'C7', 'F', 'Bb', 'F', 'D7', 'Gm', 'A7'];
const C = ['Dm', 'Gm', 'A7', 'Dm', 'Gm', 'B7']; // 28-30 breakdown, 31-33 build
const D = ['Em', 'Am', 'B7', 'Em', 'Em', 'Am', 'C', 'A7']; // 34-41 climax (+2st)
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 42 bars = 61.46 s

const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.006, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.14 }), 4), { seed, time: 0.007, vel: 0.06 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'D5:2 F5:1 A5:1 D6:2 A5:2',
  'Bb5:2 G5:1 D5:1 Bb5:2 G5:2',
  'A5:2 E5:1 C#5:1 G5:2 E5:2',
  'F5:3 D5:1 A4:4',
].join(' ');

const themeA1Str = [
  'D5:1 F5:1 A5:2 F5:1 D5:1 A4:2',
  'G5:1 Bb5:1 D6:2 Bb5:1 G5:1 D5:2',
  'C#6:1 A5:1 E5:2 G5:1 E5:1 C#5:2',
  'F5:2 D5:2 A4:4',
  'D6:1 A5:1 F5:2 D5:1 F5:1 A5:2',
  'G5:1 D5:1 Bb4:2 D5:1 G5:1 Bb5:2',
  'C#6:1 A5:1 E5:2 G5:1 E5:1 C#5:2',
  'D6:3 A5:1 D5:4',
].join(' ');

const themeBStr = [
  'F5:2 C6:1 A5:1 F5:2 C5:2',
  'E5:2 Bb5:1 G5:1 E5:2 C5:2',
  'A5:2 F6:1 C6:1 A5:2 F5:2',
  'Bb5:2 D6:1 F6:1 D6:2 Bb5:2',
  'C6:2 A5:1 F5:1 C6:2 A5:2',
  'D6:2 A5:1 F#5:1 C6:2 A5:2',
  'Bb5:2 G5:1 D5:1 Bb5:2 G5:2',
  'E5:3 A5:1 C#6:4',
].join(' ');

const breakStr = ['D5:2 F5:1 A5:1 F5:2 D5:2', 'G5:2 Bb5:1 D6:1 Bb5:2 G5:2', 'C#6:2 A5:1 E5:1 G5:2 E5:2'].join(
  ' ',
);
const climaxTurnStr = ['E6:1 C6:1 G5:2 C6:1 E6:1 G6:2', 'E6:1 C#6:1 A5:2 G5:1 E5:1 C#5:2'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.96 });
const themeA2 = seq(themeA1Str, { step: 0.5, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.94 });
const breakNotes = seq(breakStr, { step: 0.5, start: at(28), v: 0.86 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(34), v: 1 }).filter((n) => n.t < at(40)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(40), v: 1 });

/** Rattling cartoon xylophone + warm marimba octave below + agile clarinet! */
const xyloLead = humanize(
  [
    ...openNotes.map((n) => ({ ...n, n: n.n + 12 })),
    ...themeA1.map((n) => ({ ...n, n: n.n + 12 })),
    ...themeA2.map((n) => ({ ...n, n: n.n + 12 })),
    ...themeB.map((n) => ({ ...n, n: n.n + 12 })),
    ...climaxMain.map((n) => ({ ...n, n: n.n + 12 })),
    ...climaxTurn.map((n) => ({ ...n, n: n.n + 12 })),
  ],
  { seed: 51, time: 0.006, vel: 0.07 },
);
const marimbaDouble = humanize(
  [...openNotes, ...themeA1, ...themeA2, ...themeB, ...climaxMain, ...climaxTurn],
  { seed: 52, time: 0.007, vel: 0.07 },
);
const clarinetLead = sing(
  [...openNotes, ...themeA1, ...themeA2, ...breakNotes, ...climaxMain, ...climaxTurn],
  53,
);
const hornsPart = sing(
  [
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.88 })),
    ...shift(themeA2, 0, -12).map((n) => ({ ...n, v: 0.94 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.9 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.98 })),
    ...shift(climaxTurn, 0, -12).map((n) => ({ ...n, v: 0.98 })),
  ],
  54,
);

// ---------------------------------------------------------------- creeping bassoon/upright, oom-pah tuba, pizzicato & cartoon brass

const creepSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 38);
    const minor = /m/.test(s);
    const dom = /7/.test(s);
    const pat = minor
      ? [0, 2, 3, 5, 7, 10, 7, 3]
      : dom
        ? [0, 4, 7, 10, 12, 10, 7, 4]
        : [0, 2, 4, 7, 12, 9, 7, 4];
    return pat.map((off, k) => ({
      t: at(startBar + i) + k * 0.5,
      d: 0.3,
      n: r + off,
      v: v * (k % 2 === 0 ? 1 : 0.82),
    }));
  });
const oomPah = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [0, 1, 2, 3].map((b) => ({
      t: at(startBar + i) + b,
      d: 0.45,
      n: b % 2 ? r + 7 : r,
      v: b % 2 ? v * 0.84 : v,
    }));
  });

const bassLine = humanize(
  [
    ...creepSection(OPEN, 0, 0.94),
    ...creepSection(A1, 4, 0.96),
    ...creepSection(A2, 12, 0.98),
    ...oomPah(B, 20, 0.94),
    ...creepSection(C.slice(0, 3), 28, 0.88),
    ...cresc(creepSection(C.slice(3), 31, 0.96), 0.65, 1),
    ...creepSection(D, 34, 1),
  ],
  { seed: 55, time: 0.005, vel: 0.06 },
);
const bassoonLine = bassLine.map((n) => ({ ...n, n: n.n + 12, v: n.v * 0.88 }));
const tubaLine = humanize(
  [
    ...oomPah(OPEN, 0, 0.92),
    ...oomPah(A1, 4, 0.92),
    ...oomPah(A2, 12, 0.94),
    ...oomPah(B, 20, 0.98),
    ...oomPah(D, 34, 1),
  ],
  { seed: 56, time: 0.006, vel: 0.05 },
);

/** Offbeat pizzicato "pah" strings + frantic spiccato chase runs! */
const pizzSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) =>
    [0.5, 1.5, 2.5, 3.5].flatMap((b) =>
      voice(s, 57).map((n) => ({ t: at(startBar + i) + b, d: 0.25, n, v })),
    ),
  );
const pizzNotes = humanize(
  [
    ...pizzSection(OPEN, 0, 0.82),
    ...pizzSection(A1, 4, 0.92),
    ...pizzSection(A2, 12, 0.94),
    ...pizzSection(B, 20, 0.88),
    ...pizzSection(C.slice(0, 3), 28, 0.72),
    ...pizzSection(D, 34, 0.96),
  ],
  { seed: 57, time: 0.006, vel: 0.08 },
);
const spiccNotes = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1, 2, 3], { octave: 4, step: 0.25, v: 0.78, gate: 0.68, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4, 3, 2], { octave: 4, step: 0.25, v: 0.88, gate: 0.68, start: at(4) }),
    ...arp(A2, [0, 1, 2, 3, 4, 3, 2, 1], { octave: 4, step: 0.25, v: 0.9, gate: 0.7, start: at(12) }),
    ...cresc(
      arp(C.slice(3), [0, 1, 2, 3, 4, 5, 4, 3], { octave: 4, step: 0.25, v: 0.92, gate: 0.7, start: at(31) }),
      0.6,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 3, 2, 1], { octave: 5, step: 0.25, v: 0.94, gate: 0.7, start: at(34) }),
  ]),
  { seed: 58, time: 0.005, vel: 0.06 },
);

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 53).map((n) => ({ t: at(startBar + i) + b, d: 0.36, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = humanize(
  [
    ...stabHits(OPEN, 0, [0, 1.5, 3], 0.86),
    ...stabHits(A1, 4, [0, 1.5, 3], 0.95),
    ...stabHits(A2, 12, [0, 1.5, 3], 0.98),
    ...stabHits(B, 20, [0, 2.5], 0.88),
    ...cresc(stabHits(C.slice(3), 31, [0, 1, 2, 3], 0.94), 0.65, 1),
    ...stabHits(D, 34, [0, 1.5, 3], 1),
  ],
  { seed: 59, time: 0.005, vel: 0.05 },
);

// ---------------------------------------------------------------- construction site percussion & cartoon gags!

const tickTock = loop(
  [
    { t: 0, d: 0.25, n: 84, v: 0.82 },
    { t: 1, d: 0.25, n: 77, v: 0.72 },
    { t: 2, d: 0.25, n: 84, v: 0.82 },
    { t: 3, d: 0.25, n: 77, v: 0.72 },
  ],
  TOTAL_BARS,
  BAR,
).filter((n) => n.t < at(20) || n.t >= at(28));

/** Stereo steel girder clanks tuned to Dm/F/Em key tones for construction site texture. */
const clanksL: Note[] = [
  ...[0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((b, k) => ({
    t: at(b) + 3,
    d: 0.3,
    n: [57, 62, 55, 64][k % 4]!,
    v: 0.9,
  })),
  ...[20, 21, 22, 23, 24, 25, 26, 27].map((b, k) => ({
    t: at(b) + 3,
    d: 0.3,
    n: [57, 60, 55, 62, 57, 60, 59, 64][k]!,
    v: 0.92,
  })),
  ...[34, 35, 36, 37, 38, 39, 40].map((b, k) => ({
    t: at(b) + 3,
    d: 0.3,
    n: [59, 64, 57, 66][k % 4]!,
    v: 0.95,
  })),
];
const clanksR: Note[] = [
  ...[1, 3, 5, 7, 9, 11, 13, 15, 17, 19].map((b, k) => ({
    t: at(b) + 3.5,
    d: 0.3,
    n: [69, 67, 74, 72][k % 4]!,
    v: 0.82,
  })),
  ...[21, 23, 25, 27].map((b, k) => ({ t: at(b) + 3.5, d: 0.3, n: [69, 67, 72, 71][k]!, v: 0.84 })),
  ...[34, 36, 38, 40].map((b) => ({ t: at(b) + 3.5, d: 0.3, n: 71, v: 0.88 })),
];
/** Socket-wrench ratchet scrapes! */
const ratchets: Note[] = [
  { t: at(7) + 2.5, d: 0.5, n: 60, v: 0.8 },
  { t: at(15) + 2.5, d: 0.5, n: 60, v: 0.85 },
  { t: at(21) + 2.5, d: 0.5, n: 60, v: 0.82 },
  { t: at(23) + 2.5, d: 0.5, n: 60, v: 0.85 },
  { t: at(25) + 2.5, d: 0.5, n: 60, v: 0.88 },
  { t: at(27) + 2.5, d: 0.8, n: 60, v: 0.94 },
  { t: at(33) + 1.5, d: 1.0, n: 60, v: 0.96 },
  { t: at(39) + 2.5, d: 0.5, n: 60, v: 0.9 },
];
/** Cartoon slide-whistle gags: "oops!" falling out of breakdown, "boing!" hopping into bar 0! */
const oops: Note[] = [{ t: at(30) + 2, d: 0.9, n: 86, v: 0.9 }];
const hop: Note[] = [{ t: at(41) + 2.8, d: 0.8, n: 74, v: 0.92 }];

const kickNotes = [
  ...barsGrid(0, 3, 'x.....x.x.....x.'),
  ...barsGrid(3, 4, 'x...x.x.x.x.x...'),
  ...barsGrid(4, 11, 'x.....x.x.....x.'),
  ...barsGrid(11, 12, 'x...x.x.x.x.x.x.'),
  ...barsGrid(12, 19, 'x..x..x.x..x..x.'),
  ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(20, 27, 'x...o...x...o...'),
  ...barsGrid(27, 28, 'x...o...x.......'),
  // Breakdown drops kick -> Build drives -> Climax E minor chase
  ...barsGrid(31, 32, 'x...x...x...x...'),
  ...barsGrid(32, 33, 'x.x.x.x.x.x.x.x.'),
  ...barsGrid(33, 34, 'x.x.x.x.x.......'),
  ...barsGrid(34, 40, 'x..x..x.x..x..x.'),
  ...barsGrid(40, 41, 'x...x...x...x...'),
  ...barsGrid(41, 42, 'x.x.x.x.........'),
];

const snareNotes = [
  ...barsGrid(0, 3, '..-.x.-...-.x.-.'),
  ...barsGrid(3, 4, '....x...'),
  ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '..-.x.-...-.x.-.'),
  ...barsGrid(11, 12, '....x...'),
  ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
  ...barsGrid(12, 19, '..-.x.-...-.x.--'),
  ...barsGrid(19, 20, '....x...'),
  ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
  ...barsGrid(20, 27, '..-.x.-...-.x.-.'),
  ...barsGrid(27, 28, '....x...'),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  ...roll(at(31), 4, { step: 0.5, from: 0.38, to: 0.72 }),
  ...roll(at(32), 4, { step: 0.25, from: 0.62, to: 0.96 }),
  ...roll(at(33), 2, { step: 0.125, from: 0.72, to: 1 }),
  ...barsGrid(34, 40, '..-.x.-...-.x.--'),
  ...barsGrid(40, 41, '....x.......x...'),
  ...roll(at(41), 2, { step: 0.25, from: 0.55, to: 0.98 }),
];

const rimNotes = barsGrid(28, 31, '....x.......x...');
const tomNotes = [
  ...seq('A3 F3 D3 A2', { step: 0.25, start: at(3) + 3, v: 0.94 }),
  ...seq('A3 A3 F3 F3 D3 D3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('B3 B3 G3 G3 E3 E3 B2 B2', { step: 0.25, start: at(33) + 2, v: 1 }),
  ...seq('B3 B3 A3 G3 F3 E3 D3 A2', { step: 0.25, start: at(41) + 2, v: 1 }),
];
const hatNotes = accent([
  ...barsGrid(0, 12, 'x-o-x-o-x-o-x-o-'),
  ...barsGrid(20, 28, 'x.o.x.o.x.o.x.o.'),
  ...barsGrid(31, 33, 'xoxoxoxoxoxoxoxo'),
]);
const rideNotes = accent([...barsGrid(12, 20, 'xoxoxoxoxoxoxoxo'), ...barsGrid(34, 41, 'xoxoxoxoxoxoxoxo')]);
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(12), 1),
  ...hit(at(20), 0.92),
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
const risers = [...rise(12, 6, 0.72), ...rise(34, 8, 0.94), ...rise(TOTAL_BARS, 6, 0.84)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'snail-bob-construction',
  title: 'Snail Bob',
  evokes: "Snail Bob's construction site (Hunter Hamster): an original frenetic cartoon-orchestral chase",
  bpm: 164,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 31,
  reverb: { room: 0.54, damp: 0.46, wet: 0.22, predelay: 0.016, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.44, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.2, wet: 0.24, hp: 380, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 2.0 },
      { f: 310, gain: 2.0, q: 0.8 },
      { f: 2800, gain: 1.6, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 3.0 },
    ],
    width: 1.44,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.3,
    ceiling: -1.6,
  },
  tracks: [
    // Cartoon orchestral frontline: xylo, marimba, clarinet, creeping bassoon & oom-pah tuba
    { inst: xylo, gain: -2.4, pan: 0.42, verb: 0.26, hp: 240, loop: xyloLead },
    { inst: 'marimba', gain: -2.6, pan: -0.44, verb: 0.24, hp: 140, loop: marimbaDouble },
    { inst: clarinet, gain: -0.6, pan: -0.24, verb: 0.28, hp: 150, loop: clarinetLead },
    { inst: bassoon, gain: -1.0, pan: 0.56, verb: 0.2, hp: 80, loop: bassoonLine },
    { inst: 'tuba', gain: -2.6, verb: 0.12, room: 0.16, hp: 35, duck: 2.8, loop: tubaLine },
    { inst: upright, gain: -1.4, verb: 0.06, room: 0.12, duck: 2.6, loop: bassLine },
    // Offbeat pizzicato, whirling spiccato chase strings, cartoon horns & brass stabs
    { inst: 'pizz', gain: 4.0, pan: 0.64, width: 0.55, verb: 0.24, hp: 150, loop: pizzNotes },
    {
      inst: 'spiccRun',
      gain: -2.0,
      width: 1.34,
      verb: 0.22,
      hp: 180,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    { inst: 'epicHorns', gain: -2.8, pan: 0.36, width: 1.12, verb: 0.3, hp: 90, loop: hornsPart },
    { inst: 'epicBrassStab', gain: -4.0, width: 1.34, verb: 0.24, hp: 140, duck: 1.6, loop: stabs },
    // Construction percussion (girder clanks L/R, ratchet, woodblock, slide whistles) + chase drums
    { inst: woodblock, gain: -2.4, pan: -0.62, verb: 0.12, room: 0.28, loop: drum(tickTock, 60) },
    { inst: clank, gain: -2.2, pan: -0.64, verb: 0.18, room: 0.34, loop: drum(clanksL, 61) },
    { inst: clank, gain: -2.6, pan: 0.64, verb: 0.18, room: 0.34, loop: drum(clanksR, 62) },
    { inst: ratchet, gain: 13.0, pan: 0.46, verb: 0.14, room: 0.32, loop: ratchets },
    { inst: slideDown, gain: -1.4, pan: 0.3, verb: 0.34, loop: oops },
    { inst: slideUp, gain: -1.2, pan: -0.3, verb: 0.34, loop: hop },
    { inst: 'kick', gain: -1.8, verb: 0, room: 0.08, loop: drum(kickNotes, 63) },
    { inst: 'stereoSnare', gain: -0.2, pan: 0.04, verb: 0.14, room: 0.36, loop: drum(snareNotes, 64) },
    { inst: rim, gain: -2.0, pan: 0.14, verb: 0.12, room: 0.34, loop: drum(rimNotes, 65) },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 66) },
    {
      inst: 'hat',
      gain: -1.4,
      pan: 0.52,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 67, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.2,
      pan: -0.52,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 68, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
