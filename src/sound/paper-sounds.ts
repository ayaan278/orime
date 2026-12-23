/**
 * The sound of paper, worked out rather than recorded. Each function fills one channel, with samples from -1 to 1.
 *
 * Handled paper doesn't hiss. It crackles: small patches of the sheet snap from one curve to another, and each snap rings
 * for about a millisecond, mostly between 1 and 6 kHz. Most snaps are tiny and a few are loud, with energies that follow
 * a power law (Houle and Sethna, "Acoustic emission from crumpling paper", arxiv.org/abs/cond-mat/9512055). Under them
 * lies the rub of fibres on a finger or the table, which comes and goes with the hand.
 */

/** What the paper is like. */
export interface Paper {
  /** Where its snaps ring, in Hz. Thinner paper rings higher. */
  tone: number;
  /** How long a snap rings at that pitch, in seconds. */
  ring: number;
  /** Snaps in a second while the hand moves at full speed. */
  snaps: number;
  /** How much of the sound is rubbing. The rest is snaps. */
  rub: number;
}

/** Thin origami paper: light and dry. */
export const THIN: Paper = { tone: 3300, ring: 0.0009, snaps: 330, rub: 0.3 };
/** Thicker, softer paper, like a page from a sketchbook: lower and rounder. */
export const SOFT: Paper = { tone: 1700, ring: 0.0016, snaps: 170, rub: 0.42 };

function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2147483648 - 1;
  };
}

function render(rate: number, seconds: number, at: (time: number, i: number) => number): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => at(i / rate, i));
}

/** One-pole filters: `low` keeps what is below a frequency, and `high` is what it leaves out. */
function low(rate: number, frequency: number): (v: number) => number {
  const k = 1 - Math.exp((-2 * Math.PI * frequency) / rate);
  let y = 0;
  return (v) => (y += k * (v - y));
}

/** Two one-pole filters in a row, for a steeper slope. */
function smooth(rate: number, frequency: number): (v: number) => number {
  const a = low(rate, frequency), b = low(rate, frequency);
  return (v) => b(a(v));
}

const share = (n: () => number) => (n() + 1) / 2;

/** How loud one snap is, up to 1. Its energy E is spread like E to the power -1.3, over four decades. */
function loudness(n: () => number): number {
  const most = 1e-4 ** -0.3;
  return ((most + share(n) * (1 - most)) ** (-1 / 0.3)) ** 0.5;
}

/** Add one snap: the sheet's own tones, struck together. High ones die first. */
function snap(out: Float32Array, rate: number, start: number, level: number, paper: Paper, n: () => number): void {
  const from = Math.round(start * rate);
  const pitch = paper.tone * 2 ** (n() * 0.45);
  for (let m = 0; m < 7; m++) {
    const f = Math.min(rate * 0.42, pitch * 2 ** (-1.3 + m * 0.42 + n() * 0.2));
    const ring = paper.ring * (paper.tone / f) ** 0.8;
    const size = (level * (0.6 + 0.4 * share(n))) / (3 * (1 + Math.abs(m - 3) * 0.35));
    const phase = Math.PI * n();
    const end = Math.min(out.length, from + Math.ceil(ring * 8 * rate));
    for (let i = Math.max(0, from); i < end; i++) {
      const t = (i - from) / rate;
      out[i] += size * Math.sin(2 * Math.PI * f * t + phase) * Math.min(1, t / 0.00015) * Math.exp(-t / ring);
    }
  }
}

/**
 * Paper in a moving hand. `hand` gives how fast it goes at each moment, from 0 to 1. Snaps come in little runs, because one
 * patch giving way loads the next.
 */
function handle(rate: number, seconds: number, seed: number, paper: Paper, hand: (time: number) => number): Float32Array<ArrayBuffer> {
  const n = noise(seed);
  const snaps = new Float32Array(Math.round(rate * seconds));
  for (let t = 0; t < seconds; ) {
    const speed = hand(t);
    // A quiet hand waits longer for the next run.
    t += (-Math.log(1 - share(n) * 0.9999) * 4) / (paper.snaps * Math.max(0.03, speed));
    const run = 1 + Math.floor(-Math.log(1 - share(n) * 0.9999) * 3.4);
    let at = t, level = loudness(n);
    for (let i = 0; i < run && at < seconds - 0.012; i++) {
      snap(snaps, rate, at, level * hand(at) ** 0.6, paper, n);
      at += 0.0012 + 0.014 * share(n) ** 2;
      level = Math.min(1, level * (0.5 + 0.7 * share(n)));
    }
  }
  // Rubbing: rough noise that catches and slips, brighter when the hand is quick.
  const grit = smooth(rate, 90), drift = smooth(rate, 9);
  const top = smooth(rate, paper.tone * 1.5), bottom = low(rate, paper.tone * 0.45), quick = smooth(rate, paper.tone * 0.8);
  return snaps.map((v, i) => {
    const speed = hand(i / rate);
    const raw = n();
    const full = top(raw), dull = quick(raw);
    const band = dull + (full - dull) * speed;
    const rough = Math.max(0, 0.45 + grit(n()) * 9 + drift(n()) * 22);
    return v + (band - bottom(band)) * rough * speed ** 1.4 * paper.rub;
  });
}

/** The table and the walls near by. Without them a sound seems to come from inside the head. */
function room(samples: Float32Array<ArrayBuffer>, rate: number, amount = 0.2): Float32Array<ArrayBuffer> {
  const n = noise(77);
  const out = samples.slice();
  for (let e = 0; e < 26; e++) {
    const late = 0.0011 + 0.055 * (e / 26) ** 1.6 * (1 + 0.2 * n());
    const by = Math.round(late * rate), gain = amount * Math.sign(n()) * Math.exp(-late / 0.018);
    const wall = low(rate, 5200 - 60000 * late);
    for (let i = by; i < out.length; i++) out[i] += gain * wall(samples[i - by]);
  }
  return out;
}

/** Make every version equally loud, by its loudest 50 milliseconds, and round off the sharpest peaks. End in silence. */
function finish(samples: Float32Array<ArrayBuffer>, rate: number, level: number): Float32Array<ArrayBuffer> {
  const long = Math.round(0.05 * rate);
  let energy = 0, most = 1e-9;
  samples.forEach((v, i) => {
    energy += v * v - (i < long ? 0 : samples[i - long] ** 2);
    most = Math.max(most, energy);
  });
  const gain = level / Math.sqrt(most / long);
  const fade = 0.012 * rate;
  return samples.map((v, i) => 0.95 * Math.tanh((v * gain) / 0.95) * Math.min(1, i / (0.0008 * rate), (samples.length - 1 - i) / fade));
}

/** A tick or two, as when a sheet bends slowly. */
export function tick(rate: number, paper = THIN, take = 0): Float32Array<ArrayBuffer> {
  const n = noise(211 + take * 43);
  const samples = new Float32Array(Math.round(rate * 0.085));
  let at = 0.001, level = 1;
  for (let i = 1 + Math.floor(share(n) * 4.5); i > 0; i--) {
    snap(samples, rate, at, level, paper, n);
    at += 0.002 + 0.03 * share(n) ** 1.6;
    level *= 0.35 + 0.5 * share(n);
  }
  return finish(room(samples, rate, 0.28), rate, 0.16);
}

/** A scrap of handling, up to a quarter of a second. Many of these, one over another, follow the paper as it moves. */
export function rustle(rate: number, paper = THIN, take = 0): Float32Array<ArrayBuffer> {
  const n = noise(907 + take * 61);
  const long = 0.07 + 0.17 * share(n), top = 0.15 + 0.5 * share(n);
  const hand = (t: number) => {
    const u = Math.min(1, t / long);
    return (u < top ? u / top : (1 - u) / (1 - top)) ** 0.8;
  };
  return finish(room(handle(rate, long + 0.05, 1009 + take * 37, paper, hand), rate), rate, 0.22);
}

/** A finger running along a fold to sharpen it: it lands, slides, and lifts off. */
export function press(rate: number, paper = THIN, take = 0): Float32Array<ArrayBuffer> {
  const n = noise(5 + take * 101);
  const long = 0.34 + 0.05 * share(n), dip = 0.38 + 0.2 * share(n);
  const stroke = (t: number) => {
    const u = Math.min(1, t / long);
    return Math.min(1, u / 0.12) * (1 - u) ** 0.55 * (1 - 0.35 * Math.exp(-(((u - dip) / 0.09) ** 2)));
  };
  const samples = handle(rate, long + 0.07, 3001 + take * 53, { ...paper, snaps: paper.snaps * 1.6, rub: paper.rub * 1.5 }, stroke);
  // The layers give way under the first touch, and the finger meets the table. No note in it, only a dull pat.
  for (let i = 0; i < 4; i++) snap(samples, rate, 0.004 + 0.012 * i * share(n), 0.75 - 0.13 * i, paper, n);
  const pat = smooth(rate, 210), floor = low(rate, 60);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, v = pat(n());
    samples[i] += (v - floor(v)) * 1.5 * Math.min(1, t / 0.003) * Math.exp(-t / 0.022);
  }
  return finish(room(samples, rate), rate, 0.24);
}

/** A sheet turned over: it bends, lets go in the middle, and settles. */
export function page(rate: number, paper = THIN, take = 0): Float32Array<ArrayBuffer> {
  const long = 0.7;
  const n = noise(17 + take * 71);
  const swing = (t: number) => {
    const u = Math.min(1, t / long);
    return 0.45 * Math.sin(Math.PI * u) ** 1.5 + 0.55 * Math.exp(-(((u - 0.52) / 0.13) ** 2)) * (1 - u);
  };
  const samples = handle(rate, long + 0.07, 5003 + take * 59, { ...paper, tone: paper.tone * 0.85, snaps: paper.snaps * 0.7 }, swing);
  // The air a whole sheet pushes.
  const air = smooth(rate, 620), still = low(rate, 160);
  for (let i = 0; i < samples.length; i++) {
    const v = air(n());
    samples[i] += (v - still(v)) * 0.34 * swing(i / rate) ** 1.5;
  }
  return finish(room(samples, rate), rate, 0.22);
}

/** A frog or duck coming down on the table: a short stroke over a soft knock. */
export function landing(rate: number): Float32Array<ArrayBuffer> {
  const n = noise(5);
  const dull = low(rate, 6500), body = low(rate, 1100);
  return render(rate, 0.32, (t) => {
    const v = dull(n());
    const stroke = (v - body(v)) * Math.min(1, t / 0.012) * Math.exp(-t / 0.07);
    const tap = Math.sin(2 * Math.PI * (150 - 160 * t) * t) * Math.min(1, t / 0.004) * Math.exp(-t / 0.035);
    return stroke * 0.8 + tap * 0.35;
  });
}

/** One beat of a paper wing. */
export function wingbeat(rate: number): Float32Array<ArrayBuffer> {
  const n = noise(41);
  const soft = low(rate, 1500), air = low(rate, 180);
  return render(rate, 0.16, (t) => {
    const v = soft(n());
    return (v - air(v)) * 1.4 * Math.sin(Math.PI * Math.min(1, t / 0.16)) ** 2;
  });
}
