import { accordion, clarinet, mandolin, rim, tamb, upPiano, upright } from '../kits/cheerful.ts';
import {
  accent,
  arp,
  cresc,
  grid,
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
 * Papa's Pizzeria: blazing Italian tarantella-orchestral showdown in D harmonic minor at 168 BPM,
 * modulating up a whole step to E minor for the finale. Built around a genuine 12/8 triplet gallop led by
 * musette accordion, whirling tremolo mandolin, and wooden clarinet over big brass stabs and swirling violins.
 * Form (44 bars, 62.86 s loop):
 *   Opening  (bars 0-3):  instant full-tilt Italian tarantella explosion with accordion, mandolin, brass & tamb.
 *   Theme A  (bars 4-11): furious 12/8 tarantella main hook landing >= Opening with swirling spiccato strings.
 *   Theme A' (bars 12-19): soaring high-octave mandolin + clarinet + accordion thirds over driving tarantella kit.
 *   Contrast (bars 20-27): sunny F major café big-band swing led by clarinet & upright walking bass.
 *   Breakdown(bars 28-31): dramatic operatic solo accordion + mandolin tremolo over sparse bass & rim.
 *   Build    (bars 32-35): accelerating triplet tambourine & snare roll pivoting via B7 into E minor (+2st).
 *   Climax   (bars 36-43): full-speed E minor tarantella tutti, pivoting via C-A7 seamlessly back to bar 0.
 */
const BAR = 4;
const at = (bar: number) => bar * BAR;

const OPEN = ['Dm', 'A7', 'Gm', 'Dm'];
const A1 = ['Dm', 'A7', 'Gm', 'A7', 'Dm', 'A7', 'Bb', 'Dm'];
const A2 = ['Dm', 'A7', 'Gm', 'A7', 'Dm', 'A7', 'Gm', 'Dm'];
const B = ['F', 'Gm', 'C7', 'F', 'Bb', 'F', 'Gm', 'A7'];
const C = ['Dm', 'Bb', 'Gm', 'A7', 'Dm', 'Gm', 'A7', 'B7'];
const D = ['Em', 'B7', 'Am', 'B7', 'Em', 'B7', 'C', 'A7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 44 bars = 62.86 s

const barsGrid = (from: number, to: number, pattern: string, step = 0.25, n = 0) =>
  loop(grid(pattern, { start: at(from), step, n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const drum = (notes: Note[], seed: number) => humanize(notes, { seed, time: 0.007, vel: 0.07 });
const sing = (notes: Note[], seed: number) =>
  humanize(portamento(legato(notes, { maxGap: 0.16 }), 4), { seed, time: 0.008, vel: 0.06 });
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'D6:2 F6:1 A5:2 D6:1 G5:2 Bb5:1 D6:2 Bb5:1',
  'C#6:2 E6:1 A5:2 C#6:1 G6:2 E6:1 C#6:2 A5:1',
  'F6:2 D6:1 A5:2 F5:1 G5:2 Bb5:1 E6:2 C#6:1',
  'D6:3 A5:3 F5:3 D5:3',
].join(' ');

const themeA1Str = [
  'D6:2 A5:1 F5:2 A5:1 D6:2 F6:1 E6:2 D6:1',
  'C#6:2 A5:1 E5:2 G5:1 C#6:2 E6:1 G6:2 E6:1',
  'F6:2 D6:1 A5:2 D6:1 Bb5:2 D6:1 G6:2 F6:1',
  'E6:2 C#6:1 A5:2 E5:1 A5:3 C#6:3',
  'D6:2 F6:1 A6:2 F6:1 D6:2 Bb5:1 G5:2 Bb5:1',
  'E6:2 C#6:1 A5:2 E6:1 G6:2 E6:1 C#6:2 A5:1',
  'F6:2 D6:1 Bb5:2 F5:1 G5:2 Bb5:1 E6:2 C#6:1',
  'D6:3 A5:3 D6:6',
].join(' ');

const themeA2Str = [
  'F6:2 A6:1 D6:2 F6:1 A5:2 D6:1 F6:2 D6:1',
  'E6:2 G6:1 C#6:2 E6:1 A5:2 C#6:1 G6:2 E6:1',
  'Bb5:2 G6:1 D6:2 Bb5:1 G5:2 D6:1 Bb5:2 G5:1',
  'A5:2 E6:1 C#6:2 A5:1 E5:3 A5:3',
  'A6:2 D6:1 F6:2 A6:1 G6:2 Bb5:1 D6:2 G6:1',
  'E6:2 A5:1 C#6:2 E6:1 F6:2 D6:1 A5:2 F5:1',
  'G5:2 E6:1 Bb5:2 G5:1 C#6:2 A5:1 E5:2 C#6:1',
  'D6:3 F6:3 A6:6',
].join(' ');

const themeBStr = [
  'A5:3 F5:1 C6:2 A5:2',
  'Bb5:2 G5:2 D5:2 G5:2',
  'C6:3 A5:1 E5:2 G5:2',
  'A5:2 F5:2 C5:4',
  'D6:3 Bb5:1 F5:2 Bb5:2',
  'C6:2 A5:2 F5:2 A5:2',
  'G5:2 Bb5:2 D6:2 C6:2',
  'A5:4 C#6:4',
].join(' ');

const breakStr = ['A5:4 F5:2 D5:2', 'Bb5:4 F5:2 D5:2', 'G5:4 Bb5:2 D6:2', 'C#6:4 A5:2 E5:2'].join(' ');

const climaxTurnStr = [
  'G6:2 E6:1 C6:2 G5:1 A5:2 C6:1 E6:2 G6:1',
  'E6:2 C#6:1 A5:2 E5:1 G5:2 Bb5:1 C#6:2 E6:1',
].join(' ');

const openNotes = seq(openStr, { step: 1 / 3, start: at(0), v: 0.94 });
const themeA1 = seq(themeA1Str, { step: 1 / 3, start: at(4), v: 0.96 });
const themeA2 = seq(themeA2Str, { step: 1 / 3, start: at(12), v: 0.98 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.92 });
const breakNotes = seq(breakStr, { step: 0.5, start: at(28), v: 0.88 });
const climaxMain = shift(
  seq(themeA1Str, { step: 1 / 3, start: at(36), v: 1 }).filter((n) => n.t < at(42)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 1 / 3, start: at(42), v: 1 });

/** Musette accordion: carries the fiery tarantella frontline an octave below mandolin + solo in breakdown. */
const accLead = humanize(
  [
    ...shift(openNotes, 0, -12),
    ...shift(themeA1, 0, -12),
    ...shift(themeA2, 0, -12),
    ...breakNotes,
    ...shift(climaxMain, 0, -12),
    ...shift(climaxTurn, 0, -12),
  ],
  { seed: 11, time: 0.007, vel: 0.06 },
);

/** Tremolo mandolin: sparkling high Italian lead on tarantellas + shimmering counter-notes in Breakdown. */
const mandLead = humanize(
  [
    ...openNotes,
    ...themeA1,
    ...themeA2,
    ...breakNotes.map((n) => ({ ...n, v: n.v * 0.82 })),
    ...climaxMain,
    ...climaxTurn,
  ],
  { seed: 12, time: 0.007, vel: 0.07 },
);

/** Agile wooden clarinet: shines on Contrast B café swing and doubles high Italian flourishes in A' & Climax. */
const clarLead = sing(
  [
    ...openNotes.map((n) => ({ ...n, n: n.n - 12, v: n.v * 0.78 })),
    ...themeA2.map((n) => ({ ...n, n: n.n - 12, v: n.v * 0.86 })),
    ...themeB,
    ...climaxMain.map((n) => ({ ...n, n: n.n - 12, v: n.v * 0.9 })),
    ...climaxTurn.map((n) => ({ ...n, n: n.n - 12, v: n.v * 0.9 })),
  ],
  13,
);

// ---------------------------------------------------------------- Italian tarantella comping, strings, brass & bass

/** Tarantella accordion & piano triplet "oom-pah-pah" chops on triplets 2 & 3 of every beat. */
const tarantellaChop = (symbols: string[], startBar: number, low: number, v: number) =>
  symbols.flatMap((s, i) =>
    [0, 1, 2, 3].flatMap((b) =>
      voice(s, low).flatMap((n) => [
        { t: at(startBar + i) + b + 1 / 3, d: 0.22, n, v: v * 0.78 },
        { t: at(startBar + i) + b + 2 / 3, d: 0.22, n, v },
      ]),
    ),
  );
const swingChop = (symbols: string[], startBar: number, low: number, v: number) =>
  symbols.flatMap((s, i) =>
    [1, 3, 3.5].flatMap((b) =>
      voice(s, low).map((n) => ({ t: at(startBar + i) + b, d: b === 3.5 ? 0.35 : 0.5, n, v })),
    ),
  );

const accComp = humanize(
  [
    ...tarantellaChop(OPEN, 0, 50, 0.8),
    ...tarantellaChop(A1, 4, 50, 0.84),
    ...tarantellaChop(A2, 12, 50, 0.86),
    ...swingChop(B, 20, 52, 0.74),
    ...cresc(tarantellaChop(C.slice(4), 32, 50, 0.88), 0.55, 1),
    ...tarantellaChop(D, 36, 52, 0.92),
  ],
  { seed: 14, time: 0.008, vel: 0.07 },
);

const pianoComp = humanize(
  [
    ...tarantellaChop(OPEN, 0, 55, 0.72),
    ...tarantellaChop(A1, 4, 55, 0.76),
    ...swingChop(B, 20, 55, 0.82),
    ...tarantellaChop(D, 36, 57, 0.84),
  ],
  { seed: 15, time: 0.009, vel: 0.08 },
);

/** Whirling tarantella spiccato violins (triplet arps!) + brass stabs + warm horns for Smash-scale punch. */
const spiccNotes = humanize(
  accent([
    ...arp(OPEN, [0, 1, 2, 3, 2, 1], { octave: 4, step: 1 / 3, v: 0.84, gate: 0.72, start: at(0) }),
    ...arp(A1, [0, 2, 1, 3, 2, 4], { octave: 4, step: 1 / 3, v: 0.86, gate: 0.74, start: at(4) }),
    ...arp(A2, [0, 1, 2, 4, 3, 2], { octave: 4, step: 1 / 3, v: 0.9, gate: 0.74, start: at(12) }),
    ...cresc(
      arp(C.slice(4), [0, 1, 2, 3, 4, 5], { octave: 4, step: 1 / 3, v: 0.92, gate: 0.74, start: at(32) }),
      0.55,
      1,
    ),
    ...arp(D, [0, 2, 1, 3, 4, 2], { octave: 5, step: 1 / 3, v: 0.94, gate: 0.74, start: at(36) }),
  ]),
  { seed: 16, time: 0.005, vel: 0.06 },
);

const stringPads = [
  ...pads(A1, { low: 57, v: 0.56, start: at(4) }),
  ...pads(A2, { low: 60, v: 0.64, start: at(12) }),
  ...pads(B, { low: 60, v: 0.58, start: at(20) }),
  ...pads(C.slice(0, 4), { low: 57, v: 0.56, start: at(28) }),
  ...pads(D, { low: 62, v: 0.74, start: at(36) }),
];

const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 53).map((n) => ({ t: at(startBar + i) + b, d: 0.38, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = [
  ...stabHits(OPEN, 0, [0, 1.5, 3], 0.92),
  ...stabHits(A1, 4, [0, 2, 3], 0.92),
  ...stabHits(A2, 12, [0, 1.5, 3], 0.94),
  ...stabHits(B, 20, [0, 2.5], 0.84),
  ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
  ...stabHits(D, 36, [0, 1.5, 3], 0.98),
];
const hornsPart = sing(
  [
    ...shift(openNotes, 0, -12).map((n) => ({ ...n, v: 0.84 })),
    ...shift(themeA1, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(themeB, 0, -12).map((n) => ({ ...n, v: 0.86 })),
    ...shift(climaxMain, 0, -12).map((n) => ({ ...n, v: 0.92 })),
  ],
  17,
);
const lowBrassNotes = humanize(
  [
    ...OPEN.flatMap((s, i) => [
      { t: at(i), d: 1.4, n: rootIn(s, 36), v: 0.92 },
      { t: at(i) + 2, d: 1.4, n: rootIn(s, 36), v: 0.84 },
    ]),
    ...A1.flatMap((s, i) => [
      { t: at(4 + i), d: 1.4, n: rootIn(s, 36), v: 0.92 },
      { t: at(4 + i) + 2, d: 1.4, n: rootIn(s, 36), v: 0.84 },
    ]),
    ...A2.flatMap((s, i) => [
      { t: at(12 + i), d: 1.4, n: rootIn(s, 36), v: 0.94 },
      { t: at(12 + i) + 2, d: 1.4, n: rootIn(s, 36), v: 0.86 },
    ]),
    ...D.flatMap((s, i) => [
      { t: at(36 + i), d: 1.4, n: rootIn(s, 38), v: 0.98 },
      { t: at(36 + i) + 2, d: 1.4, n: rootIn(s, 38), v: 0.88 },
    ]),
  ],
  { seed: 18, time: 0.006, vel: 0.05 },
);

/** Galloping root-fifth tarantella bass + walking upright bass in Contrast B. */
const gallopBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    return [0, 1, 2, 3].flatMap((b) => [
      { t: at(startBar + i) + b, d: 0.55, n: b % 2 ? r + 7 : r, v: b % 2 ? v * 0.84 : v },
      { t: at(startBar + i) + b + 2 / 3, d: 0.25, n: b % 2 ? r + 12 : r + 7, v: v * 0.72 },
    ]);
  });
const walkBass = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    const third = /m/.test(s) ? 3 : 4;
    const walk = [r, r + third, r + 7, r + 9];
    return walk.map((n, k) => ({ t: at(startBar + i) + k, d: 0.85, n, v: k === 0 ? v : v * 0.82 }));
  });
const bassLine = humanize(
  [
    ...gallopBass(OPEN, 0, 0.94),
    ...gallopBass(A1, 4, 0.96),
    ...gallopBass(A2, 12, 0.96),
    ...walkBass(B, 20, 0.9),
    ...C.slice(0, 4).flatMap((s, i) => [
      { t: at(28 + i), d: 1.8, n: rootIn(s, 36), v: 0.82 },
      { t: at(28 + i) + 2, d: 1.6, n: rootIn(s, 36) + 7, v: 0.74 },
    ]),
    ...cresc(gallopBass(C.slice(4), 32, 0.96), 0.6, 1),
    ...gallopBass(D, 36, 1),
  ],
  { seed: 19, time: 0.006, vel: 0.05 },
);

// ---------------------------------------------------------------- 12/8 tarantella + café swing drums

const kickNotes = [
  // 12/8 triplet gallop kicks across Opening, Theme A, A'
  ...barsGrid(0, 3, 'x..o..x..o..', 1 / 3),
  ...barsGrid(3, 4, 'x.xx.xx.xx.x', 1 / 3),
  ...barsGrid(4, 11, 'x..o..x..o.x', 1 / 3),
  ...barsGrid(11, 12, 'x..x..x.xx.x', 1 / 3),
  ...barsGrid(12, 19, 'x..o.xx..o.x', 1 / 3),
  ...barsGrid(19, 20, 'x.xx.xx.xx.x', 1 / 3),
  // Contrast B: café swing kicks
  ...barsGrid(20, 27, 'x.....o.x.......', 0.25),
  ...barsGrid(27, 28, 'x.....o.x.......', 0.25),
  // Breakdown drops kick, Build drives triplets
  ...barsGrid(32, 34, 'x..x..x..x..', 1 / 3),
  ...barsGrid(34, 35, 'x.xx.xx.xx.x', 1 / 3),
  ...barsGrid(35, 36, 'x.xx.x......', 1 / 3),
  // Climax E minor tarantella gallop
  ...barsGrid(36, 42, 'x..o.xx..o.x', 1 / 3),
  ...barsGrid(42, 43, 'x..x..x..x..', 1 / 3),
  ...barsGrid(43, 44, 'x.xx.x......', 1 / 3),
];

const snareNotes = [
  ...barsGrid(0, 3, '...x.-...x.-', 1 / 3),
  ...barsGrid(3, 4, '...x..', 1 / 3),
  ...roll(at(3) + 2, 2, { step: 1 / 3, from: 0.5, to: 1 }),
  ...barsGrid(4, 11, '...x.-...x.-', 1 / 3),
  ...barsGrid(11, 12, '...x..', 1 / 3),
  ...roll(at(11) + 2, 2, { step: 1 / 3, from: 0.48, to: 1 }),
  ...barsGrid(12, 19, '.-.x.-.-.x.-', 1 / 3),
  ...barsGrid(19, 20, '...x..', 1 / 3),
  ...roll(at(19) + 2, 2, { step: 1 / 6, from: 0.45, to: 1 }),
  // Contrast B backbeat
  ...barsGrid(20, 27, '....x..-....x..-', 0.25),
  ...barsGrid(27, 28, '....x...', 0.25),
  ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
  // Accelerating tarantella triplet roll
  ...roll(at(32), 8, { step: 0.5, from: 0.36, to: 0.72 }),
  ...roll(at(34), 4, { step: 1 / 3, from: 0.62, to: 0.96 }),
  ...roll(at(35), 2, { step: 1 / 6, from: 0.72, to: 1 }),
  ...barsGrid(36, 42, '.-.x.-.-.x.-', 1 / 3),
  ...barsGrid(42, 43, '...x.....x..', 1 / 3),
  ...roll(at(43), 2, { step: 1 / 3, from: 0.55, to: 0.98 }),
];

const rimNotes = barsGrid(28, 32, '....x.......x...', 0.25);

/** Signature relentless Italian tarantella tambourine triplets! */
const tambNotes = [
  ...barsGrid(0, 20, 'x-ox-ox-ox-o', 1 / 3),
  ...barsGrid(28, 32, '....o.......o...', 0.25),
  ...cresc(barsGrid(32, 36, 'x-ox-ox-ox-o', 1 / 3), 0.55, 1),
  ...barsGrid(36, 44, 'x-ox-ox-ox-o', 1 / 3),
];

const tomNotes = [
  ...seq('A3 F3 D3 A2', { step: 0.25, start: at(3) + 3, v: 0.95 }),
  ...seq('A3 A3 F3 F3 D3 D3 A2 A2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('B3 B3 G3 G3 E3 E3 B2 B2', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('A3 A3 G3 F3 E3 D3 C3 A2', { step: 0.25, start: at(43) + 2, v: 1 }),
];

const hatNotes = accent([
  ...barsGrid(0, 12, 'x-ox-ox-ox-o', 1 / 3),
  ...barsGrid(20, 28, 'x..o..x..o..', 1 / 3),
  ...barsGrid(32, 35, 'x-ox-ox-ox-o', 1 / 3),
]);
const rideNotes = accent([
  ...barsGrid(12, 20, 'x-ox-ox-ox-o', 1 / 3),
  ...barsGrid(20, 28, 'x..x-ox..x-o', 1 / 3),
  ...barsGrid(36, 43, 'x-ox-ox-ox-o', 1 / 3),
]);
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(8), 0.88),
  ...hit(at(12), 1),
  ...hit(at(16), 0.86),
  ...hit(at(20), 0.9),
  ...hit(at(28), 0.78),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(42), 0.94),
];
const timpNotes = [
  ...OPEN.flatMap((s, i) => [{ t: at(i), d: 1, n: rootIn(s, 38), v: 0.88 }]),
  ...A1.flatMap((s, i) => [{ t: at(4 + i), d: 1, n: rootIn(s, 38), v: 0.88 }]),
  ...roll(at(34), 6, { step: 1 / 3, from: 0.38, to: 1, n: 47 }),
  ...D.flatMap((s, i) => [{ t: at(36 + i), d: 1, n: rootIn(s, 40), v: 0.95 }]),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.84),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.94),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.94), ...rise(TOTAL_BARS, 6, 0.84)];
const airLift = { type: 'highshelf' as const, f: 7500, gain: 2.0 };

export const song: Song = {
  id: 'papas-pizzeria',
  title: "Papa's Pizzeria",
  evokes: "Papa's Pizzeria (Flipline Studios): an original blazing Italian tarantella-orchestral showdown",
  bpm: 168,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 7,
  reverb: { room: 0.62, damp: 0.44, wet: 0.24, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.44, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.6667, feedback: 0.22, wet: 0.26, hp: 380, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 1.4 },
      { f: 310, gain: 1.4, q: 0.8 },
      { f: 2800, gain: 3.0, q: 0.85 },
      { type: 'highshelf', f: 7500, gain: 3.4 },
    ],
    width: 1.4,
    monoBelow: 155,
    threshold: -0.5,
    ratio: 3.1,
    attack: 0.012,
    release: 0.11,
    drive: 1.3,
    ceiling: -1.6,
  },
  tracks: [
    // Italian folk frontline: musette accordion, tremolo mandolin, wooden clarinet
    {
      inst: accordion,
      gain: 0.8,
      pan: -0.22,
      verb: 0.24,
      hp: 150,
      eq: [{ type: 'highshelf', f: 3000, gain: 2.6 }],
      loop: accLead,
    },
    {
      inst: mandolin,
      gain: 6.8,
      pan: 0.36,
      width: 0.45,
      verb: 0.28,
      echo: 0.2,
      hp: 240,
      eq: [{ f: 3400, gain: 2.8, q: 0.9 }],
      loop: mandLead,
    },
    { inst: clarinet, gain: -1.6, pan: 0.12, verb: 0.28, hp: 160, loop: clarLead },
    {
      inst: accordion,
      gain: -2.6,
      pan: -0.64,
      width: 0.5,
      verb: 0.24,
      hp: 150,
      duck: 1.6,
      loop: accComp,
    },
    { inst: upPiano, gain: -3.6, pan: 0.58, width: 0.5, verb: 0.26, hp: 140, duck: 1.6, loop: pianoComp },
    // Orchestral Smash-scale lift (whirling tarantella violins, brass stabs, horns & low brass)
    { inst: 'epicHorns', gain: -3.0, pan: 0.28, width: 1.05, verb: 0.32, hp: 100, loop: hornsPart },
    { inst: 'lowBrass', gain: -4.8, pan: 0.12, verb: 0.26, hp: 55, duck: 2.4, loop: lowBrassNotes },
    {
      inst: 'epicBrassStab',
      gain: -3.6,
      width: 1.28,
      verb: 0.24,
      hp: 160,
      duck: 1.6,
      loop: humanize(stabs, { seed: 20, time: 0.005, vel: 0.05 }),
    },
    {
      inst: 'spiccRun',
      gain: -0.8,
      width: 1.32,
      verb: 0.22,
      hp: 200,
      eq: [airLift],
      duck: 1.5,
      loop: spiccNotes,
    },
    {
      inst: 'epicStrings',
      gain: -5.8,
      width: 1.28,
      verb: 0.42,
      hp: 200,
      eq: [airLift],
      duck: 2.0,
      loop: stringPads,
    },
    // Upright bass reinforced with tight rockBass bottom for full battle weight
    { inst: upright, gain: -3.0, verb: 0.06, room: 0.12, duck: 3.0, loop: bassLine },
    { inst: 'rockBass', gain: -7.4, verb: 0, hp: 35, duck: 4.0, loop: bassLine },
    // Tarantella tambourine & driving drums
    { inst: 'kick', gain: -2.4, verb: 0, room: 0.08, loop: drum(kickNotes, 21) },
    { inst: 'stereoSnare', gain: 0.0, pan: 0.04, verb: 0.16, room: 0.36, loop: drum(snareNotes, 22) },
    { inst: rim, gain: -1.6, pan: 0.16, verb: 0.12, room: 0.34, loop: drum(rimNotes, 23) },
    {
      inst: tamb,
      gain: 0.4,
      pan: 0.62,
      verb: 0.16,
      room: 0.28,
      loop: humanize(tambNotes, { seed: 24, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: drum(tomNotes, 25) },
    {
      inst: 'hat',
      gain: -1.8,
      pan: -0.42,
      verb: 0.04,
      room: 0.12,
      loop: humanize(hatNotes, { seed: 26, time: 0.008, vel: 0.1 }),
    },
    {
      inst: 'ride',
      gain: -3.6,
      pan: 0.42,
      verb: 0.08,
      room: 0.14,
      loop: humanize(rideNotes, { seed: 27, time: 0.008, vel: 0.1 }),
    },
    { inst: 'stereoCrash', gain: -3.8, width: 1.22, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
    { inst: 'stereoTimpani', gain: -5.0, verb: 0.32, hp: 42, loop: drum(timpNotes, 28) },
  ],
};
