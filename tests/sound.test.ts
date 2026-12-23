import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SOFT, THIN, landing, page, press, rustle, tick, wingbeat } from '../src/sound/paper-sounds.ts';

const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

for (const rate of [44100, 48000]) {
  for (const sound of [tick, rustle, press, page, landing, wingbeat]) {
    test(`${sound.name} at ${rate} Hz is audible and never clips`, () => {
      const s = sound(rate);
      assert.ok(s.every(Number.isFinite));
      assert.ok(peak(s) > 0.1 && peak(s) <= 1, `peak ${peak(s)}`);
      assert.deepEqual(sound(rate), s, 'the same every time');
    });
  }

  for (const sound of [tick, rustle, press, page, landing, wingbeat]) {
    test(`${sound.name} at ${rate} Hz starts and ends without a click`, () => {
      const s = sound(rate);
      assert.ok(Math.abs(s[0]) < 0.02 && peak(s.slice(-20)) < 0.03);
    });
  }
}

/** How loud it is in each stretch of two milliseconds. */
function moments(s: Float32Array, rate: number): number[] {
  const long = Math.round(rate * 0.002);
  return Array.from({ length: Math.floor(s.length / long) }, (_, i) =>
    Math.sqrt(s.subarray(i * long, (i + 1) * long).reduce((sum, v) => sum + v * v, 0) / long));
}

/** The share of its energy between two frequencies. */
function between(s: Float32Array, rate: number, from: number, to: number): number {
  let inside = 0, all = 0;
  for (let f = 40; f < rate / 2; f += 40) {
    let re = 0, im = 0;
    s.forEach((v, i) => {
      re += v * Math.cos((2 * Math.PI * f * i) / rate);
      im += v * Math.sin((2 * Math.PI * f * i) / rate);
    });
    all += re * re + im * im;
    if (f >= from && f < to) inside += re * re + im * im;
  }
  return inside / all;
}

for (const [name, paper] of Object.entries({ thin: THIN, soft: SOFT })) {
  test(`${name} paper crackles, and doesn't hiss or hum`, () => {
    for (let take = 0; take < 4; take++) {
      for (const sound of [rustle, press]) {
        const s = sound(44100, paper, take);
        assert.ok(between(s, 44100, 8000, 22050) < 0.15, `${sound.name} ${take} hisses`);
        assert.ok(between(s, 44100, 0, 300) < 0.25, `${sound.name} ${take} hums`);
        const m = moments(s, 44100);
        const mean = m.reduce((a, b) => a + b) / m.length;
        const spread = Math.sqrt(m.reduce((a, b) => a + (b - mean) ** 2, 0) / m.length) / mean;
        assert.ok(spread > 0.6, `${sound.name} ${take} is too even: ${spread}`);
      }
    }
  });

  test(`${name} paper: no two takes are the same, and none is much louder than another`, () => {
    for (const sound of [tick, rustle, press, page]) {
      const loud = [0, 1, 2, 3].map((take) => Math.max(...[0, 1, 2, 3, 4, 5].map((k) => {
        const s = sound(44100, paper, take).subarray(k * 1100, k * 1100 + 2205);
        return Math.sqrt(s.reduce((sum, v) => sum + v * v, 0) / s.length || 0);
      })));
      assert.equal(new Set(loud).size, 4);
      assert.ok(Math.max(...loud) / Math.min(...loud) < 1.8, `${sound.name}: ${loud}`);
    }
  });
}

test('the real Sound: silent until woken, silent when still or muted, and busier the faster the paper moves', async () => {
  let started = 0;
  const clock = { currentTime: 0, sampleRate: 44100, state: 'running', destination: {}, resume: async () => {} };
  class Node { gain = { setTargetAtTime() {} }; connect(to: unknown) { return to; } }
  Object.assign(globalThis, {
    AudioContext: class { constructor() { return clock; } },
    GainNode: Node,
    AudioBufferSourceNode: class extends Node { start() { started++; } },
    AudioBuffer: class { copyToChannel() {} },
    localStorage: { getItem: () => null, setItem() {} },
  });
  const { Sound } = await import('../src/sound/sound.ts');
  const sound = new Sound();
  const move = (speed: number, seconds: number) => {
    const before = started;
    for (let i = 0; i < seconds * 60; i++) {
      clock.currentTime += 1 / 60;
      sound.move(speed);
    }
    return started - before;
  };
  assert.equal(move(1, 1), 0);
  sound.press();
  assert.equal(started, 0);
  sound.wake();
  assert.equal(move(0, 5), 0, 'paper held still is silent');
  const slow = move(0.05, 10), quick = move(1, 10);
  assert.ok(slow > 5 && quick > 3 * slow, `${slow} and ${quick}`);
  sound.setMuted(true);
  const before = started;
  move(1, 2);
  sound.press();
  sound.turn();
  sound.land();
  assert.equal(started, before, 'mute is mute');
});
