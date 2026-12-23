/** The sound of paper, made from noise. Each function fills one channel, with samples from -1 to 1. */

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

/** A soft, uneven crackle that loops without a click. It plays while the paper moves, louder the faster it goes. */
export function rustle(rate: number, seconds = 3): Float32Array<ArrayBuffer> {
  const n = noise(11), when = noise(29);
  const dull = low(rate, 5200), rumble = low(rate, 700);
  let grain = 0;
  const raw = render(rate, seconds + 0.2, () => {
    if (when() > 1 - 180 / rate) grain = Math.max(grain, 0.35 + 0.65 * Math.abs(when()));
    grain *= Math.exp(-150 / rate);
    const v = dull(n());
    return (v - rumble(v)) * (0.16 + grain);
  });
  // Fade the extra tail into the start, so that the end leads back to the beginning.
  const length = Math.round(rate * seconds), blend = raw.length - length;
  const loop = raw.slice(0, length);
  for (let i = 0; i < blend; i++) loop[i] = raw[i] * (i / blend) + raw[length + i] * (1 - i / blend);
  return loop;
}

/** A thumbnail running along a crease: a quick crisp stroke over a soft tap on the table. */
export function press(rate: number): Float32Array<ArrayBuffer> {
  const n = noise(5);
  const dull = low(rate, 6500), body = low(rate, 1100);
  return render(rate, 0.32, (t) => {
    const v = dull(n());
    const stroke = (v - body(v)) * Math.min(1, t / 0.012) * Math.exp(-t / 0.07);
    const tap = Math.sin(2 * Math.PI * (150 - 160 * t) * t) * Math.min(1, t / 0.004) * Math.exp(-t / 0.035);
    return stroke * 0.8 + tap * 0.35;
  });
}

/** A page turning: a breath of air that brightens, then settles. */
export function page(rate: number): Float32Array<ArrayBuffer> {
  const n = noise(17);
  const bright = low(rate, 3800), air = low(rate, 420);
  return render(rate, 0.75, (t) => {
    const v = bright(n());
    const swell = Math.sin(Math.PI * Math.min(1, t / 0.75)) ** 2;
    return (v - air(v)) * swell * (0.75 + 0.25 * Math.sin(2 * Math.PI * 23 * t));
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
