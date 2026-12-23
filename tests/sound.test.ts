import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page, press, rustle, wingbeat } from '../src/sound/paper-sounds.ts';

const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

for (const rate of [44100, 48000]) {
  for (const sound of [rustle, press, page, wingbeat]) {
    test(`${sound.name} at ${rate} Hz is audible and never clips`, () => {
      const s = sound(rate);
      assert.ok(s.every(Number.isFinite));
      assert.ok(peak(s) > 0.1 && peak(s) <= 1, `peak ${peak(s)}`);
      assert.deepEqual(sound(rate), s, 'the same every time');
    });
  }

  for (const sound of [press, page, wingbeat]) {
    test(`${sound.name} at ${rate} Hz starts and ends without a click`, () => {
      const s = sound(rate);
      assert.ok(Math.abs(s[0]) < 0.02 && peak(s.slice(-20)) < 0.03);
    });
  }

  test(`the rustle at ${rate} Hz loops without a click`, () => {
    const s = rustle(rate);
    const step = (a: number, b: number) => Math.abs(a - b);
    const usual = s.slice(1).reduce((m, v, i) => Math.max(m, step(v, s[i])), 0);
    assert.ok(step(s[0], s.at(-1)!) <= usual);
  });
}
