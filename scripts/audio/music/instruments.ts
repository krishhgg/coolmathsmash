/**
 * Instruments for the music renderer. Each renders one note, mono, at full scale for velocity 1: `f` in Hz,
 * `dur` the held length in seconds (the returned buffer also holds the release). Add new ones freely; a
 * song names them by key in INSTRUMENTS.
 */
import type { Rng } from '../dsp.ts';
import {
  SR,
  adsr,
  buffer,
  decay,
  drive,
  env,
  filter,
  fm,
  layer,
  mul,
  noise,
  osc,
  partials,
  pluck,
} from '../dsp.ts';

/** What a note may ask of its instrument beyond pitch, length and velocity; instruments ignore what they lack. */

/** An ADSR whose stages shrink to fit a short note, so the release still reaches zero inside the buffer. */
const fitAdsr = (len: number, a: number, d: number, s: number, r: number) => {
  const k = Math.min(1, len / (a + d + r));
  return adsr(len, a * k, d * k, s, r * k);
};

export interface NoteOpts {
  /** Slide into the note from this many semitones away (portamento). */
  glide?: number;
}

export type Audio = Float32Array | readonly [Float32Array, Float32Array];
export type Instrument = (f: number, dur: number, vel: number, rng: Rng, opts?: NoteOpts) => Float32Array;
export type StereoInstrument = (
  f: number,
  dur: number,
  vel: number,
  rng: Rng,
  opts?: NoteOpts,
) => readonly [Float32Array, Float32Array];
export type AnyInstrument = (f: number, dur: number, vel: number, rng: Rng, opts?: NoteOpts) => Audio;

const vib =
  (f: number, rate: number, depth: number, delay = 0.15) =>
  (t: number) =>
    f * (1 + (t > delay ? depth * Math.min(1, (t - delay) * 4) * Math.sin(2 * Math.PI * rate * t) : 0));

/**
 * Pitch over time for played parts: a portamento from `glide` semitones away, a quick `scoop` (semitones,
 * negative from below) like a horn player's attack, then vibrato fading in after `delay` seconds.
 */
const expressive =
  (f: number, o: { glide?: number; scoop?: number; rate?: number; depth?: number; delay?: number } = {}) =>
  (t: number) => {
    const slide = (o.glide ?? 0) * Math.exp(-t / 0.035) + (o.scoop ?? 0) * Math.exp(-t / 0.018);
    const d = o.delay ?? 0.25;
    const v =
      t > d
        ? (o.depth ?? 0.006) * Math.min(1, (t - d) * 3) * Math.sin(2 * Math.PI * (o.rate ?? 5.5) * (t - d))
        : 0;
    return f * 2 ** (slide / 12) * (1 + v);
  };

/**
 * Expression across a held note, like a player's breath or bow: notes longer than a third of a second swell
 * by about 1.5 dB into their middle and ease off toward the release. Returns a gain around 1.
 */
const swellOf = (dur: number) => (t: number) =>
  dur < 0.35 ? 1 : 1 + 0.2 * Math.sin(Math.PI * Math.min(1, t / dur)) ** 1.5;

/** An envelope buffer read as a function of time, for time-varying filter cutoffs. */
const follow = (e: Float32Array) => (t: number) => e[Math.min(e.length - 1, Math.round(t * SR))]!;

/** Sum of detuned oscillators (cents). */
const unison = (
  len: number,
  f: (t: number) => number,
  shape: 'saw' | 'square' | 'pulse' | 'triangle',
  cents: number[],
  width = 0.5,
) =>
  layer(
    len,
    ...cents.map(
      (c) =>
        [
          osc(len, (t) => f(t) * 2 ** (c / 1200), shape, { width, phase: (c * 0.137) % 1 }),
          1 / cents.length,
        ] as const,
    ),
  );

/** An ensemble: detuned saws that each drift slowly on their own, so the section breathes like players. */
const ensemble = (len: number, f: (t: number) => number, cents: number[], drift = 0.0025) =>
  layer(
    len,
    ...cents.map(
      (c, k) =>
        [
          osc(
            len,
            (t) => f(t) * 2 ** (c / 1200) * (1 + drift * Math.sin(2 * Math.PI * (0.19 + 0.067 * k) * t + k)),
            'saw',
            { phase: (k * 0.379) % 1 },
          ),
          1 / cents.length,
        ] as const,
    ),
  );

/**
 * Stereo ensemble: detuned drifting voices accumulated directly into [L, R] with equal-power pan.
 * Samples the pitch contour `f(t)` every 16 samples (~0.36 ms) and slow drift LFO every 64 samples,
 * keeping identical sound with ~6x less CPU and zero intermediate voice buffers.
 */
const stereoEnsemble = (
  len: number,
  f: (t: number) => number,
  cents: readonly number[],
  pans: readonly number[],
  rng: Rng,
  opts: { shape?: 'saw' | 'pulse' | 'triangle' | 'square'; drift?: number; width?: number } = {},
): [Float32Array, Float32Array] => {
  const n = Math.max(1, Math.round(len * SR));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const sh = opts.shape ?? 'saw';
  const drift = opts.drift ?? 0.0028;
  const w = opts.width ?? 0.5;
  const inv = 1 / Math.sqrt(cents.length);

  // Sample pitch curve every 16 samples.
  const fStep = 16;
  const fCount = ((n + fStep - 1) >> 4) + 1;
  const fTab = new Float32Array(fCount);
  for (let b = 0; b < fCount; b++) fTab[b] = f((b * fStep) / SR);

  for (let k = 0; k < cents.length; k++) {
    const c = cents[k]! + rng.range(-1.8, 1.8);
    const lfoW = (2 * Math.PI * (0.21 + 0.073 * k + rng.range(0, 0.05))) / SR;
    let ph = rng.next();
    const lfoPh = rng.next() * 2 * Math.PI;
    const ratio = 2 ** (c / 1200) / SR;
    const pan = pans[k % pans.length]!;
    const a = ((pan + 1) * Math.PI) / 4;
    const gl = Math.cos(a) * inv;
    const gr = Math.sin(a) * inv;

    let dMul = 1;
    for (let i = 0; i < n; i++) {
      if ((i & 63) === 0) dMul = ratio * (1 + drift * Math.sin(lfoW * i + lfoPh));
      let dt = fTab[i >> 4]! * dMul;
      if (dt > 0.5) dt = 0.5;
      else if (dt < 0) dt = 0;
      let v: number;
      if (sh === 'saw') {
        let b = 0;
        if (ph < dt) {
          const u = ph / dt;
          b = u + u - u * u - 1;
        } else if (ph > 1 - dt) {
          const u = (ph - 1) / dt;
          b = u * u + u + u + 1;
        }
        v = 2 * ph - 1 - b;
      } else if (sh === 'triangle') {
        v = 1 - 4 * Math.abs(ph - 0.5);
      } else {
        const pw = sh === 'square' ? 0.5 : w;
        v = ph < pw ? 1 : -1;
      }
      L[i]! += v * gl;
      R[i]! += v * gr;
      ph += dt;
      if (ph >= 1) ph -= 1;
    }
  }
  return [L, R];
};

/** Apply a mono filter or processor identically to both channels of a stereo pair. */
const mapStereo = (
  [L, R]: readonly [Float32Array, Float32Array],
  fn: (x: Float32Array) => Float32Array,
): [Float32Array, Float32Array] => [fn(L), fn(R)];

/** Sum a mono buffer into both channels of a stereo pair with gain. */
const addCenter = (
  [L, R]: [Float32Array, Float32Array],
  mono: Float32Array,
  gain: number,
): [Float32Array, Float32Array] => {
  const g = gain * Math.SQRT1_2;
  const n = Math.min(L.length, mono.length);
  for (let i = 0; i < n; i++) {
    L[i]! += mono[i]! * g;
    R[i]! += mono[i]! * g;
  }
  return [L, R];
};

/** Add quick stereo room early taps to a mono drum hit, returning a stereo pair. */
const drumStereoRoom = (dry: Float32Array, amount: number, tail = 0.07): [Float32Array, Float32Array] => {
  const n = dry.length + Math.round(tail * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  L.set(dry);
  R.set(dry);
  const dark = filter(dry, 'lowpass', 6500);
  const tapsL = [
    [0.0053, 0.45],
    [0.0119, 0.34],
    [0.0211, 0.22],
    [0.0347, 0.12],
  ] as const;
  const tapsR = [
    [0.0071, 0.45],
    [0.0143, 0.34],
    [0.0257, 0.22],
    [0.0409, 0.12],
  ] as const;
  for (const [at, g] of tapsL) {
    const o = Math.round(at * SR);
    for (let i = 0; i < dark.length && o + i < n; i++) L[o + i]! += dark[i]! * g * amount;
  }
  for (const [at, g] of tapsR) {
    const o = Math.round(at * SR);
    for (let i = 0; i < dark.length && o + i < n; i++) R[o + i]! += dark[i]! * g * amount;
  }
  return [L, R];
};

/** Six square oscillators at the inharmonic ratios of an analog cymbal (TR-808), scaled by `k`. */
const metal = (len: number, k = 1) =>
  layer(
    len,
    ...[205.3, 304.4, 369.6, 522.7, 540, 800].map(
      (hz, i) => [osc(len, hz * k, 'square', { phase: i * 0.23 }), 1 / 6] as const,
    ),
  );

/** An amplitude envelope from a function of time. */
const shape = (len: number, fn: (t: number) => number) => {
  const x = buffer(len);
  for (let i = 0; i < x.length; i++) x[i] = fn(i / SR);
  return x;
};

// ---------------------------------------------------------------- leads

/** Chiptune pulse lead (NES-like), 25% duty, light vibrato. */
const chip: Instrument = (f, dur, vel) => {
  const len = dur + 0.06;
  return mul(
    osc(len, vib(f, 6, 0.006, 0.2), 'pulse', { width: 0.25 }),
    mul(adsr(len, 0.004, 0.08, 0.75, 0.05), vel * 0.5),
  );
};

/** Square lead, rounder: 50% duty through a low-pass. */
const square: Instrument = (f, dur, vel) => {
  const len = dur + 0.08;
  return mul(
    filter(osc(len, vib(f, 5.5, 0.007), 'square'), 'lowpass', Math.min(9000, f * 8)),
    mul(adsr(len, 0.005, 0.1, 0.7, 0.07), vel * 0.5),
  );
};

/**
 * Bright synth lead: four detuned saws and a quiet octave-down saw through a filter envelope that opens on
 * the attack and settles, a small dip in the harsh 3 kHz band, delayed vibrato, and portamento.
 */
const sawLead: Instrument = (f, dur, vel, _rng, o) => {
  const len = dur + 0.14;
  const pitch = expressive(f, { glide: o?.glide, depth: 0.007, delay: 0.22 });
  const settle = Math.min(6000, Math.max(2200, f * 4));
  const cut = env(len, [
    [0, Math.min(12000, settle * (1.6 + 0.8 * vel))],
    [0.2, settle],
    [len, settle * 0.9],
  ]);
  const tone = layer(
    len,
    [unison(len, pitch, 'saw', [-11, -4, 4, 11]), 0.85],
    [osc(len, (t) => pitch(t) / 2, 'saw'), 0.25],
  );
  return mul(
    filter(filter(tone, 'lowpass', follow(cut), 0.9), 'peak', 3200, 0.9, -2.5),
    mul(adsr(len, 0.008, 0.18, 0.78, 0.1), vel * 0.78),
  );
};

/**
 * Hero lead: a brass-synth hybrid for big melodies. Four detuned saws and a quiet octave-down saw through a
 * smooth 24 dB low-pass that blooms with velocity (up to about 6 kHz) and settles near 2.2-3 kHz, a brass
 * formant at 1.25 kHz with the nasal 2.9 kHz band tamed, a breathy blat on the attack, a scoop into each
 * note, portamento, delayed 5.5 Hz vibrato, a swell across long notes, a little saturation, and small
 * per-note differences in tuning and attack, like takes of a real player.
 */
const heroLead: Instrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.18;
  const take = f * 2 ** (rng.range(-4, 4) / 1200);
  const pitch = expressive(take, {
    glide: o?.glide,
    scoop: -0.25,
    depth: 0.0065,
    delay: 0.24 + 0.06 * rng.next(),
  });
  const swell = swellOf(dur);
  const floor = Math.max(2200, f * 3);
  const top = Math.max(floor * 1.2, 2600 + 3400 * vel);
  const cut = follow(
    env(len, [
      [0, top * 0.6],
      [0.025, top],
      [0.4, floor],
      [len, floor],
    ]),
  );
  const tone = layer(
    len,
    [unison(len, pitch, 'saw', [-9, -3, 3, 9]), 0.85],
    [osc(len, (t) => pitch(t) / 2, 'saw'), 0.15],
  );
  const lp = filter(
    filter(tone, 'lowpass', (t) => cut(t) * swell(t), 0.55),
    'lowpass',
    (t) => cut(t) * swell(t) * 1.7,
    0.6,
  );
  const voiced = filter(filter(lp, 'peak', 1250, 1, 2), 'peak', 2900, 1.5, -2);
  const blat = mul(filter(noise(len, rng), 'bandpass', 1800, 0.8), decay(len, 0.05, 0.003));
  return mul(
    drive(layer(len, [voiced, 1], [blat, 0.12 * vel]), 1.3),
    mul(mul(fitAdsr(len, 0.012 + 0.01 * rng.next(), 0.25, 0.8, 0.14), shape(len, swell)), vel * 0.5),
  );
};

/**
 * Brass section: detuned saws scooping up into pitch, a filter that swells open with velocity then settles,
 * a horn formant around 1.1 kHz, breath, and a little saturation.
 */
const brass: Instrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.16;
  const take = f * 2 ** (rng.range(-4, 4) / 1200);
  const pitch = expressive(take, { glide: o?.glide, scoop: -0.3, rate: 5, depth: 0.005, delay: 0.3 });
  const swell = swellOf(dur);
  const settle = Math.max(900, f * 3.5);
  const cut = follow(
    env(len, [
      [0, f * 1.3],
      [0.05 + 0.04 * (1 - vel), Math.min(6000, f * (3 + 4 * vel))],
      [0.35, settle],
      [len, settle * 0.85],
    ]),
  );
  const tone = filter(
    filter(unison(len, pitch, 'saw', [-8, -2, 4, 9]), 'lowpass', (t) => cut(t) * swell(t), 0.6),
    'peak',
    1100,
    1.2,
    2.5,
  );
  const breath = mul(filter(noise(len, rng), 'bandpass', f * 3, 2), 0.04);
  return mul(
    drive(layer(len, [tone, 1], [breath, 1]), 1.4),
    mul(mul(adsr(len, 0.025, 0.14, 0.82, 0.13), shape(len, swell)), vel * 0.42),
  );
};

/** Synth-brass stab: wide saws plus an octave on top, a fast filter snap, a horn formant and drive. */
const brassStab: Instrument = (f, dur, vel, _rng, o) => {
  const len = dur + 0.12;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.4, depth: 0 });
  const settle = Math.max(1100, f * 2.6);
  const cut = env(len, [
    [0, f * 2],
    [0.012, Math.min(9000, f * (6 + 6 * vel))],
    [0.16, settle],
    [len, settle * 0.9],
  ]);
  const tone = layer(
    len,
    [unison(len, pitch, 'saw', [-13, -5, 0, 5, 13]), 0.8],
    [osc(len, (t) => pitch(t) * 2, 'saw'), 0.2],
  );
  return mul(
    drive(filter(filter(tone, 'lowpass', follow(cut), 1.1), 'peak', 1400, 1, 3), 2),
    mul(adsr(len, 0.005, 0.1, 0.6, 0.09), vel * 0.5),
  );
};

/**
 * French horns: mellow saws with a slow swell, a round body around 500 Hz and gentle vibrato, for soft
 * melodies, counter-lines and pads. Most at home from about G3 to E5.
 */
const horns: Instrument = (f, dur, vel, _rng, o) => {
  const len = dur + 0.25;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.2, rate: 4.8, depth: 0.004, delay: 0.35 });
  const settle = Math.min(3000, 500 + f * (1.6 + 1.2 * vel));
  const cut = follow(
    env(len, [
      [0, settle * 0.5],
      [0.1, settle * 1.25],
      [len, settle],
    ]),
  );
  const tone = filter(
    filter(unison(len, pitch, 'saw', [-6, 0, 6]), 'lowpass', cut, 0.7),
    'lowpass',
    (t) => cut(t) * 1.5,
    0.6,
  );
  return mul(filter(tone, 'peak', 500, 0.9, 2), mul(fitAdsr(len, 0.06, 0.2, 0.85, 0.22), vel * 0.6));
};

/** Flute: sine with breath noise and delayed vibrato. */
const flute: Instrument = (f, dur, vel, rng) => {
  const len = dur + 0.1;
  const tone = layer(len, [osc(len, vib(f, 5, 0.01, 0.2)), 1], [osc(len, vib(f * 2, 5, 0.01, 0.2)), 0.12]);
  const breath = filter(noise(len, rng), 'bandpass', f * 2, 3);
  return mul(layer(len, [tone, 1], [breath, 0.08]), mul(adsr(len, 0.05, 0.06, 0.85, 0.08), vel * 0.6));
};

/** Whistle: almost pure sine, quick vibrato. */
const whistle: Instrument = (f, dur, vel) => {
  const len = dur + 0.06;
  return mul(osc(len, vib(f, 6.5, 0.012, 0.12)), mul(adsr(len, 0.02, 0.05, 0.9, 0.05), vel * 0.55));
};

/** Accordion: two detuned reed pulses (the musette beating) through a mellow filter. */
const accordion: Instrument = (f, dur, vel) => {
  const len = dur + 0.06;
  const reeds = layer(
    len,
    [osc(len, f, 'pulse', { width: 0.3 }), 0.5],
    [osc(len, f * 1.006, 'pulse', { width: 0.32 }), 0.5],
    [osc(len, f * 2, 'saw'), 0.15],
  );
  return mul(
    filter(reeds, 'lowpass', Math.min(6000, f * 6), 0.8),
    mul(adsr(len, 0.02, 0.05, 0.9, 0.05), vel * 0.45),
  );
};

/** Organ: drawbar sines (8', 4', 2 2/3', 2') with a little key click. */
const organ: Instrument = (f, dur, vel, rng) => {
  const len = dur + 0.04;
  const bars = layer(
    len,
    [osc(len, f), 0.5],
    [osc(len, f * 2), 0.3],
    [osc(len, f * 3), 0.2],
    [osc(len, f * 4), 0.15],
  );
  const clickNoise = mul(filter(noise(0.01, rng), 'highpass', 2000), decay(0.01, 0.002));
  return mul(layer(len, [bars, 1], [clickNoise, 0.2]), mul(adsr(len, 0.005, 0.02, 1, 0.03), vel * 0.5));
};

// ---------------------------------------------------------------- plucked and struck

/** Nylon/harp pluck (Karplus-Strong). */
const pluckI: Instrument = (f, dur, vel, rng) => {
  const len = Math.max(0.4, dur + 0.3);
  return mul(
    filter(pluck(len, f, rng, 0.5 + 0.3 * vel, 0.996), 'lowpass', 5000),
    mul(
      env(len, [
        [0, 1],
        [Math.max(0.05, dur), 1],
        [len, 0],
      ]),
      vel * 0.8,
    ),
  );
};

/** Bright banjo-like pluck with a metallic edge. */
const banjo: Instrument = (f, dur, vel, rng) => {
  const len = Math.max(0.3, dur + 0.2);
  const s = pluck(len, f, rng, 0.95, 0.99);
  return mul(layer(len, [s, 1], [filter(s, 'highpass', 2500), 0.6]), mul(decay(len, 0.25, 0.001), vel * 0.8));
};

/** Pizzicato strings: short pluck, warm. */
const pizz: Instrument = (f, dur, vel, rng) => {
  const len = 0.35;
  return mul(filter(pluck(len, f, rng, 0.4, 0.985), 'lowpass', 2500), mul(decay(len, 0.08, 0.002), vel));
};

/** Electric/finger bass: a dark pluck over a sine fundamental. */
const bassGuitar: Instrument = (f, dur, vel, rng) => {
  const len = dur + 0.08;
  const s = filter(pluck(len, f, rng, 0.35, 0.998), 'lowpass', 900);
  return mul(layer(len, [s, 0.9], [osc(len, f), 0.5]), mul(adsr(len, 0.003, 0.3, 0.7, 0.06), vel * 0.8));
};

/** Synth bass: saw + sub sine through a plucky low-pass, lightly driven so it reads on small speakers. */
const synthBass: Instrument = (f, dur, vel, _rng, o) => {
  const len = dur + 0.06;
  const pitch = expressive(f, { glide: o?.glide, depth: 0 });
  const cut = env(len, [
    [0, f * (6 + 4 * vel)],
    [0.12, f * 3],
    [len, f * 3],
  ]);
  const tone = filter(osc(len, pitch, 'saw'), 'lowpass', follow(cut), 1.5);
  return mul(
    drive(layer(len, [tone, 0.7], [osc(len, pitch), 0.6]), 1.3),
    mul(adsr(len, 0.003, 0.1, 0.8, 0.05), vel * 0.52),
  );
};

/** Triangle bass (chiptune). */
const triBass: Instrument = (f, dur, vel) => {
  const len = dur + 0.03;
  return mul(osc(len, f, 'triangle'), mul(adsr(len, 0.002, 0.05, 0.9, 0.02), vel * 0.8));
};

/** Upright/tuba-ish round bass for cartoon tracks: sine + a little 2nd harmonic, soft attack. */
const tuba: Instrument = (f, dur, vel) => {
  const len = dur + 0.08;
  const tone = layer(len, [osc(len, f), 0.8], [osc(len, f * 2), 0.25], [osc(len, f * 3), 0.1]);
  return mul(drive(tone, 1.3), mul(adsr(len, 0.025, 0.1, 0.8, 0.07), vel * 0.7));
};

/** Marimba: wooden bar partials with a mallet tick. */
const marimba: Instrument = (f, _dur, vel, rng) => {
  const len = 0.9;
  const bar = partials(len, f, [
    [1, 1, 0.35 * Math.min(1, 300 / f + 0.3)],
    [3.93, 0.25, 0.06],
    [9.2, 0.05, 0.015],
  ]);
  const tick = mul(filter(noise(0.01, rng), 'bandpass', f * 4, 1), decay(0.01, 0.002));
  return mul(layer(len, [bar, 1], [tick, 0.15]), vel * 0.8);
};

/** Glockenspiel / music box: bright bell partials. */
const glock: Instrument = (f, _dur, vel) => {
  const len = 1.2;
  return mul(
    partials(len, f, [
      [1, 1, 0.5],
      [2.76, 0.35, 0.2],
      [5.4, 0.15, 0.08],
      [8.93, 0.06, 0.04],
    ]),
    vel * 0.6,
  );
};

/** FM bell (electric piano / celesta family). */
const bell: Instrument = (f, dur, vel) => {
  const len = Math.max(0.8, dur + 0.5);
  return mul(
    fm(len, f, 3.5, (t) => 2 * Math.exp(-t / 0.15) + 0.2),
    mul(decay(len, 0.45, 0.002), vel * 0.5),
  );
};

/** Electric piano (FM tine). */
const epiano: Instrument = (f, dur, vel) => {
  const len = dur + 0.4;
  const body = fm(len, f, 1, (t) => 1.6 * vel * Math.exp(-t / 0.4) + 0.1);
  const tine = mul(fm(len, f, 14, 0.6), decay(len, 0.05, 0.001));
  return mul(
    layer(len, [body, 1], [tine, 0.12]),
    mul(
      env(
        len,
        [
          [0, 0],
          [0.003, 1],
          [dur, 0.5],
          [len, 0],
        ],
        1,
      ),
      vel * 0.55,
    ),
  );
};

/** Steel drum: pitched pan partials with a quick strike. */
const steel: Instrument = (f, _dur, vel) => {
  const len = 0.9;
  return mul(
    partials(len, f, [
      [1, 1, 0.35],
      [2, 0.5, 0.25],
      [3.01, 0.25, 0.15],
      [4.17, 0.12, 0.08],
    ]),
    vel * 0.6,
  );
};

/** Piano-ish: inharmonic struck partials, damped at note-off. */
const piano: Instrument = (f, dur, vel, rng) => {
  const len = dur + 0.25;
  const B = 0.0004;
  const parts = [1, 2, 3, 4, 5, 6].map(
    (k) =>
      [k * Math.sqrt(1 + B * k * k), 0.6 / k ** 1.2, 1.6 / (1 + k * 0.6) / Math.max(1, f / 400)] as const,
  );
  const hammer = mul(filter(noise(0.02, rng), 'bandpass', f * 3, 1), decay(0.02, 0.004));
  return mul(
    layer(len, [partials(len, f, parts), 1], [hammer, 0.1]),
    mul(
      env(
        len,
        [
          [0, 1],
          [dur, 1],
          [len, 0],
        ],
        1,
      ),
      vel * 0.7,
    ),
  );
};

/** Synth pluck for arpeggios: detuned saws and a square whose filter snaps shut, like a trance pluck. */
const synthPluck: Instrument = (f, dur, vel) => {
  const len = Math.max(0.25, dur + 0.15);
  const tone = layer(len, [unison(len, () => f, 'saw', [-7, 7]), 0.7], [osc(len, f, 'square'), 0.3]);
  const top = Math.min(9000, f * 12) * (0.5 + 0.5 * vel);
  return mul(
    filter(tone, 'lowpass', (t) => f * 1.5 + top * Math.exp(-t / 0.09), 1.3),
    mul(decay(len, 0.16 + 0.3 * dur, 0.002), vel * 0.55),
  );
};

/**
 * A guitar amp and cabinet: the string tightened and softened before the distortion, then cabinet thump at
 * 190 Hz, the boxy 550 Hz scooped, a 1.3 kHz bark, the 3.2 kHz fizz cut and a 24 dB roll-off from about
 * 5.5 kHz (2.2 kHz palm-muted).
 */
const amp = (x: Float32Array, gain: number, muted: boolean) => {
  const hot = drive(filter(filter(x, 'highpass', 140, 0.7), 'lowpass', 3500, 0.7), gain);
  let y = filter(filter(hot, 'highpass', 95, 0.7), 'peak', 190, 1, 2);
  y = filter(filter(y, 'peak', 550, 1, -2.5), 'peak', 1300, 0.9, 2.5);
  y = filter(y, 'peak', 3200, 1.2, -3.5);
  const lp = muted ? 2200 : 5500;
  return filter(filter(y, 'lowpass', lp, 0.6), 'lowpass', lp * 1.3, 0.6);
};

/**
 * Overdriven electric guitar, one note: a picked string blended with a sustaining oscillator (so it can
 * slide and take vibrato) into a hot amp and cabinet. Notes shorter than 0.2 s are palm-muted: darker, tighter.
 */
const guitar: Instrument = (f, dur, vel, rng, o) => {
  const muted = dur < 0.2;
  const len = dur + (muted ? 0.05 : 0.12);
  const pitch = expressive(f, { glide: o?.glide, depth: 0.008, delay: 0.3 });
  const string = layer(len, [pluck(len, f, rng, 0.65, 0.997), 0.8], [osc(len, pitch, 'saw'), 0.2]);
  return mul(
    amp(mul(string, 1 + vel), 4.5, muted),
    mul(adsr(len, 0.002, muted ? 0.05 : 0.1, muted ? 0.5 : 0.85, muted ? 0.04 : 0.08), vel * 0.3),
  );
};

/** Power chord on the note: root, fifth and octave distorted together, palm-muted when shorter than 0.2 s. */
const power: Instrument = (f, dur, vel, rng) => {
  const muted = dur < 0.2;
  const len = dur + (muted ? 0.05 : 0.12);
  const strings = layer(
    len,
    [pluck(len, f, rng, 0.75, 0.998), 0.45],
    [pluck(len, f * 1.4983, rng, 0.75, 0.998), 0.35],
    [pluck(len, f * 2, rng, 0.75, 0.998), 0.25],
  );
  return mul(
    amp(mul(strings, 1 + vel), 5, muted),
    mul(adsr(len, 0.002, muted ? 0.05 : 0.1, muted ? 0.5 : 0.85, muted ? 0.04 : 0.08), vel * 0.27),
  );
};

// ---------------------------------------------------------------- sustained

/** Warm pad: three detuned saws, low-passed, slow attack. */
const pad: Instrument = (f, dur, vel) => {
  const len = dur + 0.6;
  return mul(
    filter(
      unison(len, (t) => f * (1 + 0.003 * Math.sin(2 * Math.PI * 0.3 * t)), 'saw', [-9, 0, 9]),
      'lowpass',
      Math.min(4000, f * 4),
      0.7,
    ),
    mul(adsr(len, 0.35, 0.3, 0.85, 0.55), vel * 0.4),
  );
};

/**
 * String section: seven saws that drift on their own (an ensemble, not a chorus), delayed vibrato, a soft
 * 24 dB low-pass that opens with velocity, bow noise, an attack whose speed follows velocity and a swell
 * across long notes. Pairs well with a wide track and a long hall.
 */
const strings: Instrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.4;
  const pitch = expressive(f, { glide: o?.glide, rate: 5 + 0.5 * rng.next(), depth: 0.0045, delay: 0.18 });
  const swell = swellOf(dur);
  const cut = Math.min(8000, Math.max(2500, f * 6)) * (0.7 + 0.35 * vel);
  const saws = filter(
    filter(ensemble(len, pitch, [-15, -10, -5, -1, 3, 8, 13], 0.003), 'lowpass', (t) => cut * swell(t), 0.6),
    'lowpass',
    cut * 1.5,
    0.7,
  );
  const bow = mul(filter(noise(len, rng), 'bandpass', Math.min(9000, f * 5), 1.2), 0.03);
  return mul(
    layer(len, [saws, 1], [bow, 1]),
    mul(mul(fitAdsr(len, 0.05 + 0.13 * (1 - vel), 0.25, 0.9, 0.35), shape(len, swell)), vel * 0.54),
  );
};

/** Spiccato strings: short bowed notes with a scratch of rosin, for driving ostinatos. */
const spicc: Instrument = (f, dur, vel, rng) => {
  const held = Math.min(dur, 0.3);
  const len = held + 0.15;
  const saws = filter(
    unison(len, () => f, 'saw', [-10, -3, 4, 11]),
    'lowpass',
    (t) => Math.min(6000, f * 3) + Math.min(6000, f * 4) * vel * Math.exp(-t / 0.05),
    0.7,
  );
  const scratch = mul(filter(noise(0.04, rng), 'bandpass', 2500, 1), decay(0.04, 0.008));
  return mul(
    layer(len, [saws, 1], [scratch, 0.15]),
    mul(
      env(len, [
        [0, 0],
        [0.006, 1],
        [held * 0.7, 0.55],
        [len, 0],
      ]),
      vel * 0.5,
    ),
  );
};

/** Choir "aah": saws through vowel formants. */
const choir: Instrument = (f, dur, vel) => {
  const len = dur + 0.4;
  const src = unison(len, vib(f, 5, 0.006, 0.2), 'saw', [-7, 0, 7]);
  const vowel = layer(
    len,
    [filter(src, 'bandpass', 730, 6), 1],
    [filter(src, 'bandpass', 1090, 7), 0.6],
    [filter(src, 'bandpass', 2440, 8), 0.3],
  );
  return mul(vowel, mul(adsr(len, 0.2, 0.2, 0.9, 0.35), vel * 1.4));
};

// ---------------------------------------------------------------- drums (pitch ignored)

const drumNoise = (rng: Rng, len: number) => noise(len, rng);

/**
 * Kick: weighty 48 Hz sub anchor, punchy 95-210 Hz chest sweep, crisp 4 kHz beater snap, and warm
 * saturation. Short enough to articulate rapid double-kick patterns at 176 BPM without muddying the bass.
 */
const kick: Instrument = (_f, _d, vel, rng) => {
  const len = 0.46;
  const sweep = 150 * (0.78 + 0.22 * vel) * (1 + rng.range(-0.025, 0.025));
  const body = mul(
    osc(len, (t) => 47 + sweep * Math.exp(-t / 0.024) + 34 * Math.exp(-t / 0.08)),
    shape(len, (t) => Math.min(1, t / 0.0009) * Math.exp(-t / 0.165) * (1 + 0.45 * Math.exp(-t / 0.018))),
  );
  const sub = mul(osc(len, 46), decay(len, 0.21, 0.005));
  const click = mul(filter(drumNoise(rng, 0.014), 'bandpass', 4100, 1.1), decay(0.014, 0.0028, 0.00025));
  const punch = mul(filter(drumNoise(rng, 0.026), 'bandpass', 1500, 0.9), decay(0.026, 0.0055, 0.0003));
  return mul(
    drive(layer(len, [body, 0.88], [sub, 0.52], [click, 0.9 + 0.3 * vel], [punch, 0.35 * vel]), 2.1),
    vel * 0.84,
  );
};

/**
 * Snare: punchy 195 Hz shell, bright crisp snare wires extending up to 14 kHz, sharp 2.8 kHz crack, and
 * a metallic rimshot ring on strong accents.
 */
const snare: Instrument = (_f, _d, vel, rng) => {
  const len = 0.42;
  const tune = 1 + rng.range(-0.02, 0.02);
  const body = mul(
    osc(len, (t) => (195 + 65 * Math.exp(-t / 0.01)) * tune),
    decay(len, 0.095, 0.0006),
  );
  const ring = mul(
    osc(len, (t) => (345 + 30 * Math.exp(-t / 0.009)) * tune),
    decay(len, 0.042, 0.0006),
  );
  const nz = drumNoise(rng, len);
  const wires = mul(
    filter(filter(nz, 'highpass', 1700, 0.7), 'peak', 6800, 0.75, 5),
    decay(len, 0.09 + 0.075 * vel, 0.0008),
  );
  const air = mul(filter(nz, 'highpass', 8500, 0.7), decay(len, 0.06 + 0.05 * vel, 0.0006));
  const crack = mul(filter(nz, 'bandpass', 2900, 0.95), decay(len, 0.013, 0.0004));
  const rim =
    vel > 0.82
      ? mul(
          partials(0.12, 920 * tune, [
            [1, 0.5, 0.035],
            [2.64, 0.35, 0.02],
          ]),
          (vel - 0.82) * 2.2,
        )
      : buffer(0.01);
  return mul(
    drive(
      layer(len, [body, 0.95], [ring, 0.32], [wires, 0.62], [air, 0.25 * vel], [crack, 0.8], [rim, 0.35]),
      1.7,
    ),
    0.5 * vel ** 1.05,
  );
};

/** Closed hi-hat: crisp metallic partials and sparkling top-end air extending cleanly to 15 kHz. */
const hat: Instrument = (_f, _d, vel, rng) => {
  const len = 0.14;
  const src = layer(len, [metal(len, 1.85), 0.55], [drumNoise(rng, len), 0.55]);
  const tone = filter(filter(src, 'highpass', 6500, 0.8), 'highshelf', 10500, 0.7, 3);
  const tick = mul(filter(drumNoise(rng, 0.008), 'highpass', 9000), decay(0.008, 0.0018, 0.0002));
  return mul(
    layer(
      len,
      [mul(tone, decay(len, (0.013 + 0.022 * vel) * (1 + rng.range(-0.1, 0.1)), 0.0003)), 1],
      [tick, 0.45],
    ),
    1.15 * vel,
  );
};

/** Open hi-hat: shimmering metallic wash up to 15 kHz. */
const openHat: Instrument = (_f, _d, vel, rng) => {
  const len = 0.58;
  const src = layer(len, [metal(len, 1.85), 0.55], [drumNoise(rng, len), 0.55]);
  const tone = filter(filter(src, 'highpass', 6000, 0.8), 'highshelf', 10000, 0.7, 2.5);
  return mul(tone, mul(decay(len, 0.15 + 0.09 * vel, 0.0008), 0.92 * vel));
};

/** Ride cymbal: sparkling bell ping, stick definition, and bright metallic shimmer. */
const ride: Instrument = (_f, _d, vel, rng) => {
  const len = 1.7;
  const ping = partials(len, 1, [
    [3240, 0.34, 0.52],
    [4510, 0.24, 0.42],
    [5480, 0.18, 0.32],
    [7120, 0.12, 0.22],
  ]);
  const wash = mul(
    filter(
      filter(layer(len, [metal(len, 3.1), 0.5], [drumNoise(rng, len), 0.55]), 'highpass', 5200, 0.6),
      'highshelf',
      9500,
      0.7,
      2.5,
    ),
    decay(len, 0.48, 0.0008),
  );
  const tick = mul(filter(drumNoise(rng, 0.022), 'bandpass', 6800, 1), decay(0.022, 0.0035, 0.0002));
  return mul(layer(len, [ping, 0.24 + 0.22 * vel], [wash, 0.52], [tick, 0.6]), vel * 0.68);
};

const clap: Instrument = (_f, _d, vel, rng) => {
  const out = buffer(0.25);
  for (const t of [0, 0.011, 0.022]) {
    const b = mul(
      filter(drumNoise(rng, 0.2), 'bandpass', 1300, 1.2),
      decay(0.2, t === 0.022 ? 0.05 : 0.006, 0.0005),
    );
    for (let i = 0; i < b.length && i + Math.round(t * SR) < out.length; i++)
      out[i + Math.round(t * SR)]! += b[i]!;
  }
  return mul(out, vel);
};

const shaker: Instrument = (_f, _d, vel, rng) =>
  mul(
    mul(
      filter(drumNoise(rng, 0.09), 'highpass', 5000),
      env(
        0.09,
        [
          [0, 0],
          [0.025, 1],
          [0.09, 0],
        ],
        2,
      ),
    ),
    vel * 0.45,
  );

/** Tom: a head that drops into pitch, an inharmonic overtone and a stick attack. */
const tom: Instrument = (tuned, _d, vel, rng) => {
  const len = 0.7;
  const f = tuned * (1 + rng.range(-0.015, 0.015));
  const head = mul(
    osc(len, (t) => f * (1 + 0.6 * Math.exp(-t / 0.03))),
    decay(len, 0.2, 0.001),
  );
  const over = mul(
    osc(len, (t) => f * 1.58 * (1 + 0.4 * Math.exp(-t / 0.02))),
    decay(len, 0.07, 0.001),
  );
  const stick = mul(filter(drumNoise(rng, 0.05), 'bandpass', 1800, 0.9), decay(0.05, 0.006));
  return mul(drive(layer(len, [head, 0.9], [over, 0.25], [stick, 0.35]), 1.3), vel * 0.75);
};

const conga: Instrument = (f, _d, vel) =>
  mul(
    osc(0.3, (t) => f * (1 + 0.3 * Math.exp(-t / 0.015))),
    mul(decay(0.3, 0.07, 0.001), vel),
  );

const wood: Instrument = (f, _d, vel) =>
  mul(
    partials(0.15, f || 1700, [
      [1, 1, 0.03],
      [2.3, 0.4, 0.015],
    ]),
    vel * 0.7,
  );

/** Crash cymbal: two sets of metallic squares and noise, a bright burst that darkens into a long wash. */
const crash: Instrument = (_f, _d, vel, rng) => {
  const len = 3.2;
  const src = layer(len, [metal(len, 2.3), 0.45], [metal(len, 3.7), 0.35], [drumNoise(rng, len), 0.65]);
  const tone = filter(
    filter(src, 'highpass', 1800, 0.5),
    'lowpass',
    (t) => 7000 + 10000 * Math.exp(-t / 0.6),
    0.6,
  );
  const amp = shape(
    len,
    (t) => Math.min(1, t / 0.0015) * (0.4 * Math.exp(-t / 0.12) + 0.6 * Math.exp(-t / 1.3)),
  );
  return mul(tone, mul(amp, vel * 1.2));
};

/** Reverse cymbal: a crash swelling up over the note's length, cut off right at its end (the downbeat). */
const revCrash: Instrument = (_f, dur, vel, rng) => {
  const len = Math.max(0.25, dur);
  const src = layer(len, [metal(len, 2.3), 0.4], [drumNoise(rng, len), 0.7]);
  const tone = filter(
    filter(src, 'highpass', 2200, 0.6),
    'lowpass',
    (t) => 2500 + 12500 * (t / len) ** 2,
    0.6,
  );
  const amp = shape(len, (t) => Math.exp((t - len) / (len * 0.28)) * Math.min(1, (len - t) / 0.004));
  return mul(tone, mul(amp, vel * 0.8));
};

/**
 * Riser: noise through a band-pass sweeping from 250 Hz to 12 kHz, swelling to a peak at 90% of the note and
 * whooshing away over the rest, so it can end a little after the downbeat it builds to.
 */
const riser: Instrument = (_f, dur, vel, rng) => {
  const len = Math.max(0.25, dur);
  const top = len * 0.9;
  const sweep = (t: number) => 250 * 48 ** Math.min(1, t / top);
  const band = filter(drumNoise(rng, len), 'bandpass', sweep, 1.4);
  const air = filter(drumNoise(rng, len), 'highpass', (t) => sweep(t) * 0.7, 0.7);
  const amp = shape(len, (t) => (t < top ? (t / top) ** 1.2 : ((len - t) / (len - top)) ** 2));
  return mul(layer(len, [band, 1], [air, 0.25]), mul(amp, vel * 0.9));
};

/** Impact boom: a sub drop from about 100 Hz with a dark thud, for big section downbeats. */
const boom: Instrument = (_f, _d, vel, rng) => {
  const len = 2.2;
  const sub = mul(
    osc(len, (t) => 36 + 64 * Math.exp(-t / 0.07)),
    decay(len, 0.6, 0.002),
  );
  const thud = mul(filter(drumNoise(rng, 0.4), 'lowpass', 350, 0.8), decay(0.4, 0.06, 0.001));
  return mul(drive(layer(len, [sub, 1], [thud, 0.8]), 1.4), vel * 0.9);
};

/** Timpani: the modes of a tuned membrane settling into pitch, and a felt mallet. */
const timpani: Instrument = (f, _d, vel, rng) => {
  const len = 2;
  const modes = [
    [1, 1, 0.9],
    [1.5, 0.45, 0.6],
    [1.98, 0.3, 0.45],
    [2.44, 0.15, 0.3],
    [2.98, 0.08, 0.2],
  ] as const;
  const head = layer(
    len,
    ...modes.map(
      ([r, g, tau]) =>
        [
          mul(
            osc(len, (t) => f * r * (1 + 0.03 * Math.exp(-t / 0.06))),
            decay(len, tau, 0.003),
          ),
          g,
        ] as const,
    ),
  );
  const mallet = mul(filter(drumNoise(rng, 0.06), 'lowpass', 1200), decay(0.06, 0.012));
  return mul(drive(layer(len, [head, 0.8], [mallet, 0.5]), 1.2), vel * 0.7);
};

/** Chiptune noise drum: n < 50 is a kick-ish thud, otherwise a hat/snare burst by pitch. */
const chipNoise: Instrument = (f, _d, vel, rng) => {
  const len = 0.12;
  const hold = Math.max(1, Math.round(SR / Math.max(200, f * 8)));
  const raw = drumNoise(rng, len);
  const held = raw.map((_, i) => raw[i - (i % hold)]!);
  return mul(mul(held, decay(len, 0.03, 0.0005)), vel * 0.5);
};

// ---------------------------------------------------------------- flagship stereo orchestral & rock instruments

/**
 * Epic stereo brass section (trumpets + horns + trombone octave weight): 6 stereo-spread players with
 * lip-scoop attack, velocity-blooming brilliance up to 8 kHz, brass tonguing breath, and subtle drive.
 */
const epicBrass: StereoInstrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.18;
  const take = f * 2 ** (rng.range(-3, 3) / 1200);
  const pitch = expressive(take, {
    glide: o?.glide,
    scoop: -0.35,
    rate: 5.3,
    depth: 0.0055,
    delay: 0.24,
  });
  const sw = swellOf(dur);
  const settle = Math.min(5800, Math.max(1800, f * 4.5));
  const peakCut = Math.min(9500, settle * (1.35 + 0.9 * vel));
  const cut = follow(
    env(len, [
      [0, f * 1.4],
      [0.022 + 0.025 * (1 - vel), peakCut],
      [0.24, settle],
      [len, settle * 0.88],
    ]),
  );
  const pair = stereoEnsemble(
    len,
    pitch,
    [-12, -7, -2, 2, 7, 12],
    [-0.78, -0.45, -0.15, 0.15, 0.45, 0.78],
    rng,
    { drift: 0.0022 },
  );
  const subTrombone = filter(
    osc(len, (t) => pitch(t) * 0.5, 'saw'),
    'lowpass',
    Math.min(2200, f * 2.5),
    0.7,
  );
  addCenter(pair, subTrombone, 0.26);
  const envAmp = mul(fitAdsr(len, 0.015 + 0.012 * (1 - vel), 0.14, 0.84, 0.14), shape(len, sw));
  const blatL = mul(filter(noise(len, rng), 'bandpass', 2400, 0.9), decay(len, 0.032, 0.002));
  const blatR = mul(filter(noise(len, rng), 'bandpass', 2600, 0.9), decay(len, 0.032, 0.002));
  const shapeCh = (ch: Float32Array, blat: Float32Array) => {
    let y = filter(ch, 'lowpass', (t) => cut(t) * sw(t), 0.75);
    y = filter(y, 'peak', 320, 0.85, 2.5);
    y = filter(y, 'peak', 1150, 1.1, 2.4);
    y = filter(y, 'peak', 2700, 1.1, 2.0);
    y = drive(layer(len, [y, 1], [blat, 0.14 * vel]), 1.55);
    return mul(y, mul(envAmp, vel * 0.52));
  };
  return [shapeCh(pair[0], blatL), shapeCh(pair[1], blatR)];
};

/** Blazing stereo orchestral/synth brass fanfare stabs: fast 4 ms snap, octave shimmer, bright presence. */
const epicBrassStab: StereoInstrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.14;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.42, depth: 0 });
  const settle = Math.min(5500, Math.max(1600, f * 3.8));
  const cut = follow(
    env(len, [
      [0, f * 2.2],
      [0.01, Math.min(11500, f * (7 + 7 * vel))],
      [0.14, settle],
      [len, settle * 0.9],
    ]),
  );
  const pair = stereoEnsemble(
    len,
    pitch,
    [-14, -8, -3, 3, 8, 14],
    [-0.85, -0.5, -0.18, 0.18, 0.5, 0.85],
    rng,
    { drift: 0.0015 },
  );
  const hiOct = osc(len, (t) => pitch(t) * 2, 'saw', { phase: rng.next() });
  addCenter(pair, hiOct, 0.24);
  const envAmp = fitAdsr(len, 0.004, 0.09, 0.66, 0.11);
  return mapStereo(pair, (ch) => {
    let y = filter(ch, 'lowpass', cut, 0.95);
    y = filter(y, 'peak', 1500, 1, 3.2);
    y = filter(y, 'peak', 3400, 1.1, 2.2);
    return mul(drive(y, 2.1), mul(envAmp, vel * 0.54));
  });
};

/** Noble stereo French horns: warm 500-1100 Hz core that blooms into heroic cuivré brass edge at high velocity. */
const epicHorns: StereoInstrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.26;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.22, rate: 4.9, depth: 0.0045, delay: 0.3 });
  const sw = swellOf(dur);
  const settle = Math.min(4400, 750 + f * (2.2 + 2.2 * vel));
  const cut = follow(
    env(len, [
      [0, settle * 0.55],
      [0.07, settle * 1.45],
      [0.25, settle],
      [len, settle * 0.92],
    ]),
  );
  const pair = stereoEnsemble(len, pitch, [-9, -4, 0, 4, 9], [-0.68, -0.34, 0, 0.34, 0.68], rng, {
    drift: 0.002,
  });
  const envAmp = mul(fitAdsr(len, 0.04, 0.18, 0.86, 0.22), shape(len, sw));
  return mapStereo(pair, (ch) => {
    let y = filter(ch, 'lowpass', (t) => cut(t) * sw(t), 0.72);
    y = filter(y, 'peak', 380, 0.85, 3.2);
    y = filter(y, 'peak', 1450, 1.1, 1.6 * vel);
    return mul(drive(y, 1.25 + 0.45 * vel), mul(envAmp, vel * 0.65));
  });
};

/** Authoritative low brass (trombones & tuba): gritty brassy fundamental for heroic roots and dark punches. */
const lowBrass: Instrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.18;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.3, rate: 4.5, depth: 0.003, delay: 0.35 });
  const cut = follow(
    env(len, [
      [0, Math.max(250, f * 2)],
      [0.035, Math.min(3400, f * (5 + 6 * vel))],
      [0.25, Math.min(2400, f * 4.5)],
      [len, Math.min(2000, f * 3.8)],
    ]),
  );
  const saws = unison(len, pitch, 'saw', [-8, -2, 3, 8]);
  const sub = osc(len, pitch, 'sine');
  const blat = mul(filter(noise(0.05, rng), 'bandpass', 1100, 1), decay(0.05, 0.015, 0.002));
  let y = filter(layer(len, [saws, 0.85], [sub, 0.35], [blat, 0.2 * vel]), 'lowpass', cut, 0.85);
  y = filter(y, 'peak', 320, 0.9, 2.5);
  y = filter(y, 'peak', 1200, 1.1, 2);
  return mul(drive(y, 1.85), mul(fitAdsr(len, 0.018, 0.12, 0.84, 0.14), vel * 0.65));
};

/**
 * Lush stereo string orchestra (violins & violas): 8 independent drifting voices spread wide across L/R,
 * warm wooden resonance, shimmering bow air up to 11.5 kHz, and expressive swell.
 */
const epicStrings: StereoInstrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.36;
  const pitch = expressive(f, { glide: o?.glide, rate: 5.2 + 0.4 * rng.next(), depth: 0.0045, delay: 0.18 });
  const sw = swellOf(dur);
  const cut = Math.min(11500, Math.max(4200, f * 9)) * (0.75 + 0.35 * vel);
  const pair = stereoEnsemble(
    len,
    pitch,
    [-15, -10, -6, -2, 2, 6, 10, 15],
    [-0.9, -0.64, -0.38, -0.12, 0.12, 0.38, 0.64, 0.9],
    rng,
    { drift: 0.0032 },
  );
  const envAmp = mul(fitAdsr(len, 0.028 + 0.075 * (1 - vel), 0.2, 0.9, 0.3), shape(len, sw));
  const bowL = mul(filter(noise(len, rng), 'bandpass', Math.min(9500, Math.max(3200, f * 5)), 1.1), 0.045);
  const bowR = mul(filter(noise(len, rng), 'bandpass', Math.min(9800, Math.max(3400, f * 5)), 1.1), 0.045);
  const finishCh = (ch: Float32Array, bow: Float32Array) => {
    let y = filter(ch, 'lowpass', (t) => cut * sw(t), 0.65);
    y = filter(y, 'peak', 450, 1, 1.8);
    y = filter(y, 'peak', 780, 1.2, -1.8);
    y = filter(y, 'highshelf', 5000, 0.7, 2.8);
    return mul(layer(len, [y, 1], [bow, 1]), mul(envAmp, vel * 0.56));
  };
  return [finishCh(pair[0], bowL), finishCh(pair[1], bowR)];
};

/**
 * Razor-sharp stereo spiccato strings for blazing 16th-note runs and driving ostinatos: 4 wide voices,
 * snapping filter up to 9.5 kHz, and crisp rosined bow scratch.
 */
const spiccRun: StereoInstrument = (f, dur, vel, rng) => {
  const held = Math.min(dur, 0.26);
  const len = held + 0.13;
  const pair = stereoEnsemble(len, () => f, [-11, -3, 3, 11], [-0.82, -0.28, 0.28, 0.82], rng, {
    drift: 0.0018,
  });
  const baseCut = Math.min(5500, Math.max(2400, f * 4.5));
  const topCut = Math.min(10500, baseCut + 4500 * vel);
  const amp = env(len, [
    [0, 0],
    [0.004, 1],
    [held * 0.72, 0.58],
    [len, 0],
  ]);
  const finishCh = (ch: Float32Array) => {
    const scratch = mul(filter(noise(0.032, rng), 'bandpass', 3600, 1.1), decay(0.032, 0.0065, 0.0005));
    let y = filter(ch, 'lowpass', (t) => baseCut + (topCut - baseCut) * Math.exp(-t / 0.045), 0.8);
    y = filter(y, 'highshelf', 4500, 0.7, 2.5);
    return mul(layer(len, [y, 1], [scratch, 0.22 * vel]), mul(amp, vel * 0.56));
  };
  return [finishCh(pair[0]), finishCh(pair[1])];
};

/** Driving orchestral cellos & basses: gritty marcato bow bite and rich low-end foundation. */
const lowStrings: StereoInstrument = (f, dur, vel, rng) => {
  const len = dur + 0.22;
  const pair = stereoEnsemble(len, () => f, [-10, -4, 0, 4, 10], [-0.55, -0.25, 0, 0.25, 0.55], rng, {
    drift: 0.0022,
  });
  const cut = Math.min(4800, Math.max(1400, f * (6 + 5 * vel)));
  const amp = fitAdsr(len, 0.012, 0.14, 0.82, 0.18);
  const finishCh = (ch: Float32Array) => {
    const rosin = mul(filter(noise(0.04, rng), 'bandpass', 1800, 1.1), decay(0.04, 0.01, 0.001));
    let y = filter(ch, 'lowpass', (t) => cut * (0.65 + 0.45 * Math.exp(-t / 0.08)), 0.75);
    y = filter(y, 'peak', 220, 1, 2.2);
    return mul(layer(len, [y, 1], [rosin, 0.18 * vel]), mul(amp, vel * 0.58));
  };
  return [finishCh(pair[0]), finishCh(pair[1])];
};

/** Cathedral stereo SATB choir: 8 wide voices through 4 realistic "Ah" formants, warm chest, and air sheen. */
const epicChoir: StereoInstrument = (f, dur, vel, rng) => {
  const len = dur + 0.45;
  const pitch = expressive(f, { rate: 5.1, depth: 0.005, delay: 0.24 });
  const pair = stereoEnsemble(
    len,
    pitch,
    [-15, -10, -5, -1, 1, 5, 10, 15],
    [-0.92, -0.65, -0.38, -0.12, 0.12, 0.38, 0.65, 0.92],
    rng,
    { drift: 0.0035 },
  );
  const amp = fitAdsr(len, 0.09 + 0.08 * (1 - vel), 0.2, 0.9, 0.38);
  const finishCh = (ch: Float32Array) => {
    const formants = layer(
      len,
      [filter(ch, 'bandpass', 690, 4.2), 1],
      [filter(ch, 'bandpass', 1140, 5.2), 0.65],
      [filter(ch, 'bandpass', 2580, 6.5), 0.34],
      [filter(ch, 'bandpass', 3550, 7.5), 0.16],
    );
    const chest = filter(ch, 'lowpass', Math.min(900, f * 2.5), 0.7);
    const air = filter(noise(len, rng), 'highpass', 5500, 0.7);
    return mul(layer(len, [formants, 1.85], [chest, 0.38], [air, 0.025 * vel]), mul(amp, vel * 0.68));
  };
  return [finishCh(pair[0]), finishCh(pair[1])];
};

/**
 * 2x oversampled screaming lead electric guitar: 2x saturation + anti-alias filter, then 4x12 cabinet EQ
 * at 44.1 kHz for clean presence without digital aliasing and ~2x faster rendering.
 */
const leadGuitar: Instrument = (f, dur, vel, rng, o) => {
  const muted = dur < 0.18;
  const len = dur + (muted ? 0.06 : 0.16);
  const L = len * 2;
  const rawPitch = expressive(f / 2, {
    glide: o?.glide,
    scoop: -0.15,
    rate: 5.8,
    depth: 0.009,
    delay: 0.24,
  });
  // `osc` runs at 2x sample rate over L = len * 2, so scale `t` by 0.5 to keep real-time vibrato/glide rates.
  const pitch = (t: number) => rawPitch(t * 0.5);
  const s1 = osc(L, pitch, 'saw', { phase: rng.next() });
  const s2 = osc(L, (t) => pitch(t) * 1.003, 'pulse', { width: 0.38, phase: rng.next() });
  // 2x SR: 0.02 s @ 1600 Hz decimates to a crisp 10 ms @ 3200 Hz pick transient.
  const pick = mul(filter(noise(0.02, rng), 'bandpass', 1600, 1), decay(0.02, 0.004, 0.0004));
  let x = layer(L, [s1, 0.65], [s2, 0.42], [pick, 0.55 * vel]);
  x = drive(mul(x, 1.15 + 0.9 * vel), 4.4);
  x = filter(x, 'lowpass', (muted ? 2800 : 6600) / 2, 0.65);
  const y0 = new Float32Array(Math.max(1, Math.round(len * SR)));
  for (let i = 0; i < y0.length; i++) y0[i] = x[i * 2] ?? 0;
  let y = filter(y0, 'highpass', 100);
  y = filter(y, 'peak', 300, 0.85, 2.2);
  y = filter(y, 'peak', 560, 1.1, -1.5);
  y = filter(y, 'peak', 2400, 0.9, 3.4);
  y = filter(y, 'lowpass', muted ? 2600 : 6200, 0.65);
  return mul(
    y,
    mul(fitAdsr(len, 0.0025, muted ? 0.05 : 0.14, muted ? 0.45 : 0.88, muted ? 0.04 : 0.12), vel * 0.44),
  );
};

/**
 * 2x oversampled heavy rhythm power chord (root, fifth, octave): 2x drive + anti-alias filter, then 44.1 kHz
 * cabinet EQ so tight palm-mutes (< 0.24 s) chunk hard and open chords roar while rendering ~2x faster.
 */
const powerRhythm: Instrument = (f, dur, vel, rng) => {
  const palm = dur < 0.24;
  const len = dur + (palm ? 0.055 : 0.14);
  const L = len * 2;
  const h = f / 2;
  const d0 = rng.range(-5, 5);
  const d1 = rng.range(-5, 5);
  const src = layer(
    L,
    [osc(L, h * 2 ** (d0 / 1200), 'saw', { phase: rng.next() }), 0.48],
    [osc(L, h * 1.4983 * 2 ** (d1 / 1200), 'saw', { phase: rng.next() }), 0.38],
    [osc(L, h * 2 * 2 ** (-d0 / 1200), 'saw', { phase: rng.next() }), 0.26],
  );
  // 2x SR: 0.016 s @ 1400 Hz decimates to an 8 ms @ 2800 Hz pick click.
  const pick = mul(filter(noise(0.016, rng), 'bandpass', 1400, 1), decay(0.016, 0.0035, 0.0003));
  let x = filter(layer(L, [src, 1], [pick, 0.45]), 'lowpass', (palm ? 1300 + 600 * vel : 3800) / 2);
  x = drive(mul(x, 1.1 + vel), 4.8);
  x = filter(x, 'lowpass', (palm ? 3400 : 6200) / 2, 0.65);
  const y0 = new Float32Array(Math.max(1, Math.round(len * SR)));
  for (let i = 0; i < y0.length; i++) y0[i] = x[i * 2] ?? 0;
  let y = filter(y0, 'highpass', 90);
  y = filter(y, 'peak', 260, 0.85, palm ? 4.0 : 3.2);
  y = filter(y, 'peak', 580, 1.1, -1.6);
  y = filter(y, 'peak', 2300, 0.9, 2.4);
  return mul(
    y,
    mul(fitAdsr(len, 0.002, palm ? 0.055 : 0.22, palm ? 0.36 : 0.86, palm ? 0.04 : 0.1), vel * 0.44),
  );
};

/**
 * Punchy picked rock/orchestral bass: weighty mono sub sine below 200 Hz layered with a driven mid-range
 * string growl (220 Hz - 3.2 kHz) and sharp pick attack so bass hits hard and cuts through dense battles.
 */
const rockBass: Instrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.07;
  const pitch = expressive(f, { glide: o?.glide, depth: 0 });
  const sub = layer(len, [osc(len, pitch, 'sine'), 1.0], [osc(len, (t) => pitch(t) * 2, 'sine'), 0.24]);
  const gritRaw = layer(
    len,
    [osc(len, pitch, 'saw', { phase: rng.next() }), 0.65],
    [osc(len, pitch, 'pulse', { width: 0.32, phase: rng.next() }), 0.35],
  );
  const grit = filter(
    filter(
      drive(filter(gritRaw, 'highpass', 190, 0.7), 2.5 + 0.8 * vel),
      'lowpass',
      (t) => Math.min(3600, f * 6 + 2400 * vel * Math.exp(-t / 0.065)),
      0.85,
    ),
    'peak',
    1050,
    1,
    3.2,
  );
  const pick = mul(filter(noise(0.012, rng), 'bandpass', 2800, 1.1), decay(0.012, 0.0028, 0.0002));
  return mul(
    layer(len, [sub, 0.92], [grit, 0.5], [pick, 0.28 * vel]),
    mul(fitAdsr(len, 0.002, 0.12, 0.82, 0.05), vel * 0.78),
  );
};

/** Epic stereo synth-brass hybrid lead: soaring wide saws, bright shimmer, and punchy attack. */
const epicLead: StereoInstrument = (f, dur, vel, rng, o) => {
  const len = dur + 0.18;
  const pitch = expressive(f, { glide: o?.glide, scoop: -0.22, rate: 5.5, depth: 0.006, delay: 0.22 });
  const sw = swellOf(dur);
  const floor = Math.min(6200, Math.max(2600, f * 4.5));
  const top = Math.min(11500, floor * (1.35 + 0.75 * vel));
  const cut = follow(
    env(len, [
      [0, top * 0.65],
      [0.018, top],
      [0.28, floor],
      [len, floor * 0.92],
    ]),
  );
  const pair = stereoEnsemble(
    len,
    pitch,
    [-13, -6, -1, 1, 6, 13],
    [-0.8, -0.45, -0.12, 0.12, 0.45, 0.8],
    rng,
    { drift: 0.0022 },
  );
  const octSub = osc(len, (t) => pitch(t) * 0.5, 'saw');
  addCenter(pair, octSub, 0.2);
  const envAmp = mul(fitAdsr(len, 0.008, 0.16, 0.82, 0.14), shape(len, sw));
  return mapStereo(pair, (ch) => {
    let y = filter(ch, 'lowpass', (t) => cut(t) * sw(t), 0.75);
    y = filter(y, 'peak', 1400, 1, 2.2);
    y = filter(y, 'highshelf', 4800, 0.7, 2.5);
    return mul(drive(y, 1.45), mul(envAmp, vel * 0.54));
  });
};

/** Smooth half-cosine tail fade so long-decay hits and plucks never end with a truncation step. */
function fadeOut(x: Float32Array, tailSec: number): Float32Array {
  const n = Math.min(x.length, Math.max(1, Math.round(tailSec * SR)));
  const out = x.slice();
  const start = out.length - n;
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / n;
    out[start + i]! *= 0.5 * (1 + Math.cos(Math.PI * u));
  }
  return out;
}

/** Stereo arena snare: tight rock/orchestral snare placed inside crisp stereo early reflections. */
const stereoSnare: StereoInstrument = (f, dur, vel, rng, o) =>
  drumStereoRoom(fadeOut(snare(f, dur, vel, rng, o), 0.03), 0.34, 0.08);

/** Stereo resonant concert/rock toms with stick snap and stereo room depth. */
const stereoTom: StereoInstrument = (tuned, _d, vel, rng) => {
  const len = 0.62;
  const f = tuned * (1 + rng.range(-0.015, 0.015));
  const head = mul(
    osc(len, (t) => f * (1 + 0.55 * Math.exp(-t / 0.028))),
    decay(len, 0.21, 0.0008),
  );
  const over = mul(
    osc(len, (t) => f * 1.58 * (1 + 0.35 * Math.exp(-t / 0.018))),
    decay(len, 0.08, 0.0008),
  );
  const stick = mul(filter(drumNoise(rng, 0.03), 'bandpass', 2200, 0.95), decay(0.03, 0.005, 0.0003));
  const dry = fadeOut(
    mul(
      filter(drive(layer(len, [head, 0.95], [over, 0.36], [stick, 0.48]), 1.5), 'peak', 260, 0.9, 3.0),
      vel * 0.82,
    ),
    0.06,
  );
  return drumStereoRoom(dry, 0.3, 0.08);
};

/** Stereo concert timpani: resonant tuned modes, crisp felt impact, warm orchestral low boom. */
const stereoTimpani: StereoInstrument = (f, _d, vel, rng) => {
  const len = 1.8;
  const modes = [
    [1, 1, 0.85],
    [1.504, 0.48, 0.55],
    [1.98, 0.32, 0.4],
    [2.44, 0.18, 0.28],
    [2.98, 0.1, 0.18],
  ] as const;
  const head = layer(
    len,
    ...modes.map(
      ([r, g, tau]) =>
        [
          mul(
            osc(len, (t) => f * r * (1 + 0.04 * Math.exp(-t / 0.045))),
            decay(len, tau, 0.002),
          ),
          g,
        ] as const,
    ),
  );
  const mallet = mul(
    filter(drumNoise(rng, 0.05), 'bandpass', 900 + 700 * vel, 0.85),
    decay(0.05, 0.01, 0.0008),
  );
  const dry = fadeOut(mul(drive(layer(len, [head, 0.86], [mallet, 0.6]), 1.45), vel * 0.78), 0.08);
  return drumStereoRoom(dry, 0.38, 0.11);
};

/** Thunderous stereo taiko war drum: massive sub-chest punch + taut skin slap. */
const taiko: StereoInstrument = (f, _d, vel, rng) => {
  const len = 1.1;
  const base = Math.max(42, Math.min(120, f));
  const head = mul(
    osc(len, (t) => base * (1 + 0.85 * Math.exp(-t / 0.02))),
    decay(len, 0.32, 0.0012),
  );
  const skin = mul(filter(drumNoise(rng, 0.16), 'lowpass', 480), decay(0.16, 0.045, 0.0008));
  const slap = mul(filter(drumNoise(rng, 0.025), 'bandpass', 1800, 0.9), decay(0.025, 0.006, 0.0003));
  const dry = fadeOut(
    mul(drive(layer(len, [head, 1], [skin, 0.72], [slap, 0.45 * vel]), 1.85), vel * 0.84),
    0.08,
  );
  return drumStereoRoom(dry, 0.42, 0.12);
};

/** Stereo wide bright crash cymbal: decorrelated L/R metallic bursts shimmering up to 15 kHz. */
const stereoCrash: StereoInstrument = (_f, _d, vel, rng) => {
  const len = 2.8;
  const amp = fadeOut(
    shape(len, (t) => Math.min(1, t / 0.0012) * (0.45 * Math.exp(-t / 0.12) + 0.55 * Math.exp(-t / 1.15))),
    0.12,
  );
  const sideCh = (m1: number, m2: number) => {
    const src = layer(len, [metal(len, m1), 0.42], [metal(len, m2), 0.32], [drumNoise(rng, len), 0.72]);
    let y = filter(src, 'highpass', 2400, 0.55);
    y = filter(y, 'highshelf', 9000, 0.7, 3);
    y = filter(y, 'lowpass', (t) => 8500 + 8000 * Math.exp(-t / 0.55), 0.6);
    return mul(y, mul(amp, vel * 1.1));
  };
  return [sideCh(2.3, 3.7), sideCh(2.47, 3.91)];
};

/** Wide stereo reverse cymbal swell landing cleanly on downbeats. */
const stereoRevCrash: StereoInstrument = (_f, dur, vel, rng) => {
  const len = Math.max(0.25, dur);
  const amp = shape(len, (t) => Math.exp((t - len) / (len * 0.28)) * Math.min(1, (len - t) / 0.004));
  const sideCh = (m: number) => {
    const src = layer(len, [metal(len, m), 0.38], [drumNoise(rng, len), 0.75]);
    const tone = filter(
      filter(src, 'highpass', 2400, 0.6),
      'lowpass',
      (t) => 3000 + 13500 * (t / len) ** 2,
      0.6,
    );
    return mul(tone, mul(amp, vel * 0.85));
  };
  return [sideCh(2.3), sideCh(2.51)];
};

/** Wide stereo dramatic tension riser. */
const stereoRiser: StereoInstrument = (_f, dur, vel, rng) => {
  const len = Math.max(0.25, dur);
  const top = len * 0.92;
  const sweep = (t: number) => 280 * 50 ** Math.min(1, t / top);
  const amp = shape(len, (t) => (t < top ? (t / top) ** 1.35 : ((len - t) / (len - top)) ** 2));
  const sideCh = (detune: number) => {
    const nz = drumNoise(rng, len);
    const band = filter(nz, 'bandpass', (t) => sweep(t) * detune, 1.3);
    const air = filter(nz, 'highpass', (t) => sweep(t) * 0.75, 0.7);
    return mul(layer(len, [band, 1], [air, 0.3]), mul(amp, vel * 0.85));
  };
  return [sideCh(0.97), sideCh(1.03)];
};

/** Lush stereo symphonic synth pad for cosmic/dramatic depth. */
const epicPad: StereoInstrument = (f, dur, vel, rng) => {
  const len = dur + 0.55;
  const pair = stereoEnsemble(
    len,
    () => f,
    [-16, -9, -3, 3, 9, 16],
    [-0.9, -0.55, -0.18, 0.18, 0.55, 0.9],
    rng,
    { drift: 0.0035 },
  );
  const amp = fitAdsr(len, 0.18, 0.25, 0.86, 0.45);
  return mapStereo(pair, (ch) =>
    mul(filter(ch, 'lowpass', Math.min(6500, Math.max(2200, f * 6)), 0.7), mul(amp, vel * 0.48)),
  );
};

/** Bright stereo supersaw pluck for fast high-energy 16th-note arpeggios. */
const superArp: StereoInstrument = (f, dur, vel, rng) => {
  const len = Math.max(0.22, dur + 0.16);
  const pair = stereoEnsemble(len, () => f, [-12, -4, 4, 12], [-0.8, -0.25, 0.25, 0.8], rng, {
    drift: 0.0015,
  });
  const top = Math.min(12000, f * 14) * (0.55 + 0.45 * vel);
  const amp = fadeOut(decay(len, 0.15 + 0.25 * dur, 0.0018), 0.03);
  return mapStereo(pair, (ch) =>
    mul(
      filter(
        filter(ch, 'lowpass', (t) => Math.max(1200, f * 1.8) + top * Math.exp(-t / 0.075), 1.15),
        'highshelf',
        5500,
        0.7,
        2.5,
      ),
      mul(amp, vel * 0.54),
    ),
  );
};

export const INSTRUMENTS: Record<string, AnyInstrument> = {
  chip,
  square,
  sawLead,
  heroLead,
  brass,
  brassStab,
  horns,
  flute,
  whistle,
  accordion,
  organ,
  pluck: pluckI,
  banjo,
  pizz,
  bassGuitar,
  synthBass,
  triBass,
  tuba,
  marimba,
  glock,
  bell,
  epiano,
  steel,
  piano,
  synthPluck,
  guitar,
  power,
  pad,
  strings,
  spicc,
  choir,
  kick,
  snare,
  hat,
  openHat,
  ride,
  clap,
  shaker,
  tom,
  conga,
  wood,
  crash,
  revCrash,
  riser,
  boom,
  timpani,
  chipNoise,
  epicBrass,
  epicBrassStab,
  epicHorns,
  lowBrass,
  epicStrings,
  spiccRun,
  lowStrings,
  epicChoir,
  leadGuitar,
  powerRhythm,
  rockBass,
  epicLead,
  stereoSnare,
  stereoTom,
  stereoTimpani,
  taiko,
  stereoCrash,
  stereoRevCrash,
  stereoRiser,
  epicPad,
  superArp,
};
