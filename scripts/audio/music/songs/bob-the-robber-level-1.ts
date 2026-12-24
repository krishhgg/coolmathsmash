import {
  compPiano,
  falls,
  horn,
  hornFall,
  mutedTrumpet,
  pedalHat,
  rim,
  snap,
  swing,
  tenorSax,
  twang,
  upright,
  vibes,
} from '../kits/action.ts';
import {
  cresc,
  grid,
  humanize,
  loop,
  midi,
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
 * Bob's First Heist: blazing big-band spy-rock heist in swung E minor at 166 BPM, modulating up a whole
 * step to F# minor for the vault-alarm getaway climax. Powered by swung jazz-rock ride, muted trumpet,
 * roaring big-band horn section with pitch falls, tenor & baritone sax, reverb twang baritone spy guitar,
 * piano comping, vibraphone, walking upright bass, and finger snaps. Form (44 bars, 63.61 s loop):
 *   Opening  (bars 0-3):  instant big-band spy-rock burst with muted trumpet, horn falls, twang & walking bass.
 *   Theme A  (bars 4-11): sneaky-yet-ferocious Em9 heist theme on muted trumpet + twang + sax over swung kit.
 *   Theme A' (bars 12-19): full roaring open horns + tenor/bari sax + screaming spy lead guitar escalation.
 *   Contrast (bars 20-27): sweeping Gmaj9/Cmaj9 big-band shout chorus with horn falls & vibes octave shine.
 *   Breakdown(bars 28-31): stealth laser-grid tiptoe with finger snaps, pedal hat, upright, twang & alarm hits.
 *   Build    (bars 32-35): swung jazz-rock tom & snare fill with chromatic horns pivoting via C#7 to F#m9.
 *   Climax   (bars 36-43): full-tilt F# minor (+2st) vault-escape shout chorus pivoting via F13-B7 to bar 0.
 */
const BAR = 4;
const SWING = 0.11;
const at = (bar: number) => bar * BAR;

const OPEN = ['Em', 'C7', 'D7', 'B7'];
const A1 = ['Em', 'Em', 'C7', 'C7', 'Em', 'Em', 'F7', 'B7'];
const A2 = ['Em', 'Em', 'C7', 'C7', 'Em', 'Em', 'F7', 'B7'];
const B = ['Am', 'D7', 'G', 'C', 'Am', 'B7', 'F7', 'B7'];
const C = ['Em', 'C7', 'F7', 'B7', 'Em', 'C7', 'B7', 'C#7'];
const D = ['F#m', 'F#m', 'D7', 'D7', 'F#m', 'F#m', 'F7', 'B7'];
const TOTAL_BARS = OPEN.length + A1.length + A2.length + B.length + C.length + D.length; // 44 bars = 63.61 s

const feel = (notes: Note[], seed: number, time = 0.008, vel = 0.07) =>
  humanize(swing(notes, SWING), { seed, time, vel });
const barsGrid = (from: number, to: number, pattern: string, n = 0) =>
  loop(grid(pattern, { start: at(from), n }), to - from, BAR);
const hit = (t: number, v: number, n = 60): Note[] => [{ t, d: 1, n, v }];
const land = (bar: number, beats: number, v: number) => swell(at(bar) + 0.02, beats + 0.02, v);
const rise = (bar: number, beats: number, v: number) => [{ t: at(bar) - beats, d: beats / 0.92, n: 60, v }];

// ---------------------------------------------------------------- melodies (verified original)

const openStr = [
  'E5:2 G5:1 A5:1 B5:2 G5:2',
  'C6:2 G5:1 Bb5:1 G5:2 E5:2',
  'F#5:2 A5:1 D6:1 C6:2 A5:2',
  'B5:3 F#5:1 D#5:2 . .',
].join(' ');

const themeA1Str = [
  'B4:2 E5:1 G5:1 F#5:2 B4:2',
  'D5:2 A4:1 B4:1 G4:2 E4:2',
  'G4:2 C5:1 Bb4:1 E5:2 C5:2',
  'D5:2 G4:1 Bb4:1 G4:2 E4:2',
  'B4:2 G5:1 E5:1 F#5:2 D5:2',
  'E5:2 B4:1 G4:1 A4:2 B4:2',
  'A4:2 Eb5:1 C5:1 D5:2 A4:2',
  'B4:3 F#4:1 D#4:2 . .',
].join(' ');

const themeBStr = [
  'A5:3 E5:1 C6:2 G5:2',
  'F#5:2 D5:2 A5:2 C6:2',
  'B5:3 G5:1 D5:2 F#5:2',
  'E5:4 G5:2 B5:2',
  'C6:3 A5:1 F#5:2 C6:2',
  'B5:2 F#5:2 D#5:2 A5:2',
  'G5:2 Eb5:2 A5:2 G5:2',
  'F#5:4 D#5:2 . .',
].join(' ');

const climaxTurnStr = ['A5:2 Eb6:1 C6:1 D6:2 A5:2', 'B5:3 F#5:1 D#5:2 . .'].join(' ');

const openNotes = seq(openStr, { step: 0.5, start: at(0), v: 0.84 });
const themeA1 = seq(themeA1Str, { step: 0.5, start: at(4), v: 0.98 });
const themeA2 = seq(themeA1Str, { step: 0.5, start: at(12), v: 1 });
const themeB = seq(themeBStr, { step: 0.5, start: at(20), v: 0.94 });
const climaxMain = shift(
  seq(themeA1Str, { step: 0.5, start: at(36), v: 1 }).filter((n) => n.t < at(42)),
  0,
  2,
);
const climaxTurn = seq(climaxTurnStr, { step: 0.5, start: at(42), v: 1 });

/** Signature muted trumpet frontline across Opening, Theme A, A', Contrast B & Climax. */
const trumpetLead = feel([...openNotes, ...themeA1, ...themeA2, ...themeB, ...climaxMain, ...climaxTurn], 21);

/** Big-band open horn shout chorus with authentic pitch fall-offs! */
const hornRaw = [
  ...openNotes.map((n) => ({ ...n, n: n.n - 12, v: 0.78 })),
  ...themeA1.map((n) => ({ ...n, v: 0.96 })),
  ...themeA2.map((n) => ({ ...n, v: 0.98 })),
  ...themeB.map((n) => ({ ...n, n: n.n - 12, v: 0.94 })),
  ...climaxMain.map((n) => ({ ...n, v: 1 })),
  ...climaxTurn.map((n) => ({ ...n, n: n.n - 12, v: 1 })),
];
const [hornBody, hornEnds] = falls(feel(hornRaw, 22));

/** Tenor sax & deep baritone sax weight under the spy-jazz brass! */
const tenorPart = feel(
  [
    ...openNotes.map((n) => ({ ...n, n: n.n - 12, v: 0.78 })),
    ...themeA1.map((n) => ({ ...n, v: 0.94 })),
    ...themeA2.map((n) => ({ ...n, v: 0.96 })),
    ...themeB.map((n) => ({ ...n, n: n.n - 12, v: 0.94 })),
    ...climaxMain.map((n) => ({ ...n, v: 0.98 })),
    ...climaxTurn.map((n) => ({ ...n, n: n.n - 12, v: 0.98 })),
  ],
  23,
);
const bariPart = feel(
  [
    ...openNotes.map((n) => ({ ...n, n: n.n - 24, v: 0.78 })),
    ...themeA1.map((n) => ({ ...n, n: n.n - 12, v: 0.92 })),
    ...themeA2.map((n) => ({ ...n, n: n.n - 12, v: 0.94 })),
    ...themeB.map((n) => ({ ...n, n: n.n - 24, v: 0.9 })),
    ...climaxMain.map((n) => ({ ...n, n: n.n - 12, v: 0.96 })),
    ...climaxTurn.map((n) => ({ ...n, n: n.n - 24, v: 0.96 })),
  ],
  24,
);

/** Screaming spy-rock lead guitar enters in Theme A' & Climax for Smash intensity! */
const spyGuitar = feel(
  [
    ...themeA2.map((n) => ({ ...n, v: 0.94 })),
    ...climaxMain.map((n) => ({ ...n, v: 0.98 })),
    ...climaxTurn.map((n) => ({ ...n, v: 0.96 })),
  ],
  25,
);

// ---------------------------------------------------------------- jazz comping, spy twang guitar, vibes & walking upright bass

const compSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const pats = [
      [0, 1.5],
      [0.5, 2.5],
      [1.5, 3],
      [0, 2, 3.5],
    ];
    return pats[i % 4]!.flatMap((b) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: b >= 3.5 ? 0.34 : 0.55, n, v })),
    );
  });
const pianoPart = feel(
  [
    ...compSection(OPEN, 0, 0.72),
    ...compSection(A1, 4, 0.9),
    ...compSection(A2, 12, 0.92),
    ...compSection(B, 20, 0.8),
    ...cresc(compSection(C.slice(4), 32, 0.86), 0.6, 1),
    ...compSection(D, 36, 0.94),
  ],
  26,
);

const vibesPart = feel(
  [
    ...OPEN.flatMap((s, i) => voice(s, 64).map((n) => ({ t: at(i), d: 2.2, n, v: 0.56 }))),
    ...themeA1.map((n) => ({ ...n, v: n.v * 0.86 })),
    ...themeA2.map((n) => ({ ...n, v: n.v * 0.86 })),
    ...themeB.map((n) => ({ ...n, v: n.v * 0.8 })),
    ...C.slice(0, 4).flatMap((s, i) => voice(s, 64).map((n) => ({ t: at(28 + i), d: 2.5, n, v: 0.72 }))),
    ...climaxMain.map((n) => ({ ...n, v: n.v * 0.84 })),
    ...climaxTurn.map((n) => ({ ...n, v: n.v * 0.84 })),
  ],
  27,
);

/** Big-band brass stabs + laser-alarm stop-time hits in Breakdown! */
const stabHits = (symbols: string[], startBar: number, beats: number[], v: number) =>
  symbols.flatMap((s, i) =>
    beats.flatMap((b, j) =>
      voice(s, 52).map((n) => ({ t: at(startBar + i) + b, d: 0.38, n, v: v * (j === 0 ? 1 : 0.84) })),
    ),
  );
const stabs = feel(
  [
    ...stabHits(OPEN, 0, [0, 1.5, 3], 0.82),
    ...stabHits(A1, 4, [0, 1.5, 3], 0.98),
    ...stabHits(A2, 12, [0, 1.5, 3], 1),
    ...stabHits(B, 20, [0, 2.5], 0.9),
    // Alarm stop-time hits on bar 30 & 31!
    ...voice('F7', 53).flatMap((n) => [
      { t: at(30), d: 0.6, n, v: 0.95 },
      { t: at(30) + 1.5, d: 0.4, n, v: 0.9 },
    ]),
    ...voice('B7', 53).map((n) => ({ t: at(31), d: 1.0, n, v: 0.96 })),
    ...cresc(stabHits(C.slice(4), 32, [0, 1, 2, 3], 0.94), 0.65, 1),
    ...stabHits(D, 36, [0, 1.5, 3], 1),
  ],
  28,
);

/** Walking spy-jazz upright bass + reverb twang baritone guitar doubling! */
const walkSection = (symbols: string[], startBar: number, v: number) =>
  symbols.flatMap((s, i) => {
    const r = rootIn(s, 36);
    const minor = /m/.test(s);
    const sev = /m|7/.test(s) ? 10 : 11;
    const walk = [r, r + (minor ? 3 : 4), r + 7, r + sev];
    return walk.map((n, k) => ({ t: at(startBar + i) + k, d: 0.88, n, v: k === 0 ? v : v * 0.86 }));
  });
const bassLine = feel(
  [
    ...walkSection(OPEN, 0, 0.94),
    ...walkSection(A1, 4, 0.96),
    ...walkSection(A2, 12, 0.98),
    ...walkSection(B, 20, 0.94),
    ...walkSection(C.slice(0, 2), 28, 0.88),
    { t: at(30), d: 0.6, n: midi('F2'), v: 0.94 },
    { t: at(30) + 1.5, d: 0.4, n: midi('F2'), v: 0.9 },
    { t: at(31), d: 1.0, n: midi('B1'), v: 0.96 },
    ...seq('C2 C#2 D2 D#2', { step: 0.5, start: at(31) + 2, v: 0.88 }),
    ...cresc(walkSection(C.slice(4), 32, 0.96), 0.65, 1),
    ...walkSection(D, 36, 1),
  ],
  29,
);
/** Signature reverb twang baritone spy guitar doubling the bass an octave up! */
const twangPart = bassLine.map((n) => ({ ...n, n: n.n + 12, d: Math.min(n.d, 0.65), v: n.v * 0.84 }));

// ---------------------------------------------------------------- swung big-band jazz-rock drums + finger snaps

const kickNotes = feel(
  [
    ...barsGrid(0, 3, 'x.....x.x.....x.'),
    ...barsGrid(3, 4, 'x...x.x.x.x.x...'),
    ...barsGrid(4, 11, 'x..x..x.x..x..x.'),
    ...barsGrid(11, 12, 'x...x.x.x.x.x.x.'),
    ...barsGrid(12, 19, 'x..x..x.x..x..x.'),
    ...barsGrid(19, 20, 'x.x.x.x.x.x.x.x.'),
    ...barsGrid(20, 27, 'x.....x.x.....x.'),
    ...barsGrid(27, 28, 'x.....x.x.......'),
    // Alarm stop-time hits in breakdown -> build -> F#m9 climax
    { t: at(30), d: 0.25, n: 0, v: 0.92 },
    { t: at(30) + 1.5, d: 0.25, n: 0, v: 0.88 },
    { t: at(31), d: 0.25, n: 0, v: 0.95 },
    ...barsGrid(32, 34, 'x...x...x...x...'),
    ...barsGrid(34, 35, 'x.x.x.x.x.x.x.x.'),
    ...barsGrid(35, 36, 'x.x.x.x.x.......'),
    ...barsGrid(36, 42, 'x..x..x.x..x..x.'),
    ...barsGrid(42, 43, 'x...x...x...x...'),
    ...barsGrid(43, 44, 'x.x.x.x.........'),
  ],
  30,
  0.005,
);

const snareNotes = feel(
  [
    ...barsGrid(0, 3, '....x..-.-..x..-'),
    ...barsGrid(3, 4, '....x...'),
    ...roll(at(3) + 2, 2, { step: 0.25, from: 0.5, to: 1 }),
    ...barsGrid(4, 11, '..-.x..-.-..x..-'),
    ...barsGrid(11, 12, '....x...'),
    ...roll(at(11) + 2, 2, { step: 0.25, from: 0.45, to: 1 }),
    ...barsGrid(12, 19, '..-.x..-.-..x.--'),
    ...barsGrid(19, 20, '....x...'),
    ...roll(at(19) + 2, 2, { step: 0.125, from: 0.45, to: 1 }),
    ...barsGrid(20, 27, '....x..-....x..-'),
    ...barsGrid(27, 28, '....x...'),
    ...roll(at(27) + 2, 2, { step: 0.25, from: 0.45, to: 0.92 }),
    { t: at(30), d: 0.25, n: 0, v: 0.92 },
    { t: at(30) + 1.5, d: 0.25, n: 0, v: 0.88 },
    { t: at(31), d: 0.25, n: 0, v: 0.95 },
    ...roll(at(32), 8, { step: 0.5, from: 0.36, to: 0.72 }),
    ...roll(at(34), 4, { step: 0.25, from: 0.62, to: 0.96 }),
    ...roll(at(35), 2, { step: 0.125, from: 0.72, to: 1 }),
    ...barsGrid(36, 42, '..-.x..-.-..x.--'),
    ...barsGrid(42, 43, '....x.......x...'),
    ...roll(at(43), 2, { step: 0.25, from: 0.55, to: 0.98 }),
  ],
  31,
  0.005,
);

/** Classic swung jazz-rock ride pattern ("spang-a-lang") + hi-hat chick on 2 & 4 + stealth snaps! */
const rideNotes = feel(
  [
    ...barsGrid(0, 4, 'x...x.o.x...x.o.'),
    ...barsGrid(4, 20, 'x.-.x.o.x.-.x.o.'),
    ...barsGrid(20, 28, 'x...x.o.x...x.o.'),
    ...barsGrid(32, 36, 'x...x.o.x...x.o.'),
    ...barsGrid(36, 43, 'x.-.x.o.x.-.x.o.'),
  ],
  32,
  0.006,
);
const chicks = humanize(barsGrid(0, TOTAL_BARS, '....x.......x...'), { seed: 33, time: 0.006, vel: 0.08 });
const rimNotes = humanize(barsGrid(28, 30, '....x.......x...'), { seed: 34, time: 0.006, vel: 0.08 });
const snapsL = humanize(barsGrid(28, 32, '....x...........'), { seed: 35, time: 0.008, vel: 0.08 });
const snapsR = humanize(barsGrid(28, 32, '............x...'), { seed: 36, time: 0.008, vel: 0.08 });
const tomNotes = [
  ...seq('B3 G3 E3 B2', { step: 0.25, start: at(3) + 3, v: 0.94 }),
  ...seq('B3 B3 G3 G3 E3 E3 B2 B2', { step: 0.25, start: at(19) + 2, v: 0.95 }),
  ...seq('C#4 C#4 A3 A3 F#3 F#3 C#3 C#3', { step: 0.25, start: at(35) + 2, v: 1 }),
  ...seq('C#4 C#4 B3 A3 G3 F#3 E3 B2', { step: 0.25, start: at(43) + 2, v: 1 }),
];
const crashNotes = [
  ...hit(at(0), 1),
  ...hit(at(4), 1),
  ...hit(at(12), 1),
  ...hit(at(20), 0.94),
  ...hit(at(30), 0.85),
  ...hit(at(31), 0.9),
  ...hit(at(36), 1),
  ...hit(at(40), 0.94),
  ...hit(at(42), 0.94),
];
const swells = [
  ...land(4, 2, 0.8),
  ...land(12, 4, 0.86),
  ...land(20, 4, 0.86),
  ...land(36, 4, 0.98),
  ...land(TOTAL_BARS, 4, 0.94),
];
const risers = [...rise(12, 6, 0.72), ...rise(36, 8, 0.94), ...rise(TOTAL_BARS, 6, 0.84)];

export const song: Song = {
  id: 'bob-the-robber-level-1',
  title: "Bob's First Heist",
  evokes: 'Bob the Robber (Flazm): an original blazing big-band spy-rock heist theme',
  bpm: 166,
  loopBeats: at(TOTAL_BARS),
  lufs: -14.8,
  quality: 7,
  seed: 5,
  reverb: { room: 0.58, damp: 0.44, wet: 0.24, predelay: 0.018, hp: 220, lp: 11500 },
  room: { room: 0.14, damp: 0.44, wet: 0.42, hp: 140, lp: 11500 },
  echo: { beats: 0.75, feedback: 0.24, wet: 0.28, hp: 360, lp: 5500 },
  master: {
    eq: [
      { type: 'lowshelf', f: 85, gain: 0.8 },
      { f: 310, gain: 2.6, q: 0.8 },
      { f: 2600, gain: 2.2, q: 0.85 },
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
    // Spy-jazz big band: muted trumpet, open horns with falls, tenor & bari sax, spy lead guitar
    { inst: mutedTrumpet, gain: 1.8, pan: 0.12, verb: 0.26, room: 0.14, hp: 240, loop: trumpetLead },
    { inst: horn, gain: -0.2, pan: 0.56, width: 0.36, verb: 0.28, room: 0.12, hp: 180, loop: hornBody },
    { inst: hornFall, gain: -0.2, pan: 0.56, width: 0.36, verb: 0.3, room: 0.12, hp: 180, loop: hornEnds },
    { inst: tenorSax, gain: -1.0, pan: -0.52, verb: 0.28, room: 0.12, hp: 150, loop: tenorPart },
    { inst: tenorSax, gain: -2.8, pan: -0.34, verb: 0.26, hp: 100, loop: bariPart },
    { inst: 'leadGuitar', gain: -2.0, pan: -0.28, verb: 0.22, echo: 0.22, hp: 130, loop: spyGuitar },
    {
      inst: 'epicBrassStab',
      gain: -3.2,
      width: 1.34,
      verb: 0.24,
      hp: 150,
      duck: 1.6,
      loop: stabs,
    },
    // Jazz comping piano, vibes, spy twang baritone guitar & walking upright + rockBass bottom
    { inst: compPiano, gain: -2.8, pan: -0.62, width: 0.62, verb: 0.26, hp: 140, duck: 1.6, loop: pianoPart },
    { inst: vibes, gain: -3.6, pan: 0.64, width: 0.52, verb: 0.34, hp: 220, loop: vibesPart },
    { inst: twang, gain: -2.2, pan: -0.54, verb: 0.3, echo: 0.22, hp: 180, loop: twangPart },
    { inst: upright, gain: -2.4, verb: 0.06, hp: 38, duck: 2.8, loop: bassLine },
    { inst: 'rockBass', gain: -6.8, verb: 0, hp: 34, duck: 3.8, loop: bassLine },
    // Swung jazz-rock drums, pedal hat chick & stealth finger snaps
    { inst: 'kick', gain: -2.2, verb: 0, room: 0.1, loop: kickNotes },
    { inst: 'stereoSnare', gain: -0.4, pan: 0.06, verb: 0.16, room: 0.36, loop: snareNotes },
    { inst: rim, gain: -2.2, pan: 0.18, verb: 0.16, room: 0.32, loop: rimNotes },
    { inst: 'ride', gain: -1.4, pan: 0.56, verb: 0.1, room: 0.14, loop: rideNotes },
    { inst: pedalHat, gain: 0.8, pan: -0.46, verb: 0.06, room: 0.14, loop: chicks },
    { inst: snap, gain: -1.4, pan: -0.62, verb: 0.2, room: 0.34, loop: snapsL },
    { inst: snap, gain: -1.4, pan: 0.62, verb: 0.2, room: 0.34, loop: snapsR },
    { inst: 'stereoTom', gain: -4.0, pan: -0.15, verb: 0.16, room: 0.36, loop: tomNotes },
    { inst: 'stereoCrash', gain: -3.8, width: 1.24, verb: 0.2, room: 0.1, loop: crashNotes },
    { inst: 'stereoRevCrash', gain: -6.8, width: 1.18, verb: 0.22, loop: swells },
    { inst: 'stereoRiser', gain: -10.8, width: 1.12, verb: 0.28, loop: risers },
  ],
};
