import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Step } from '../src/fold/types.ts';
import { Player } from '../src/player.ts';

const steps = [{ type: 'crease' }, { type: 'collapse' }] as Step[];

function setUp(reduced = false) {
  const player = new Player(steps, () => reduced);
  let now = 1000;
  const run = (ms: number) => {
    for (const end = now + ms; now < end; ) player.tick((now += 16));
  };
  const place = () => [player.screen, player.step, player.t];
  return {
    player, run, place,
    next: () => player.next(now), back: () => player.back(now), replay: () => player.replay(now),
    finish: () => { for (let i = 0; player.moving && i < 2000; i++) run(16); },
  };
}

test('next folds each step in turn and stops at the end', () => {
  const p = setUp();
  p.next(); p.finish();
  assert.deepEqual(p.place(), [1, 0, 1]);
  p.next(); p.finish();
  assert.deepEqual(p.place(), [2, 1, 1]);
  p.next();
  assert.equal(p.player.moving, false);
  assert.deepEqual(p.place(), [2, 1, 1]);
});

test('back undoes a fold smoothly, down to the blank sheet', () => {
  const p = setUp();
  p.next(); p.finish(); p.next(); p.finish();
  p.back(); p.run(200);
  assert.equal(p.player.screen, 1);
  assert.ok(p.player.step === 1 && p.player.t < 1 && p.player.t > 0.8);
  p.finish();
  assert.deepEqual(p.place(), [1, 0, 1]);
  p.back(); p.finish();
  assert.deepEqual(p.place(), [0, 0, 0]);
  p.back();
  assert.equal(p.player.moving, false);
});

test('back in the middle of a fold turns round from where the paper is', () => {
  const p = setUp();
  p.next(); p.finish(); p.next(); p.run(1500);
  const { t } = p.player;
  p.back(); p.run(32);
  assert.ok(p.player.t < t && t - p.player.t < 0.05);
  p.finish();
  assert.deepEqual(p.place(), [1, 0, 1]);
});

test('replay folds the same step again', () => {
  const p = setUp();
  p.next(); p.finish(); p.next(); p.finish();
  p.replay(); p.run(320);
  assert.ok(p.player.t < 0.7);
  p.finish();
  assert.deepEqual(p.place(), [2, 1, 1]);
  p.replay(); p.replay(); p.finish();
  assert.deepEqual(p.place(), [2, 1, 1]);
});

test('impatient presses never lose the place', () => {
  const p = setUp();
  p.next(); p.next(); p.back(); p.back(); p.finish();
  assert.deepEqual(p.place(), [0, 0, 0]);
  p.next(); p.next(); p.back(); p.replay(); p.finish();
  assert.deepEqual(p.place(), [1, 0, 1]);
  p.next(); p.run(100); p.back(); p.next(); p.finish();
  assert.deepEqual(p.place(), [2, 1, 1]);
});

test('with reduced motion the paper only shows still moments', () => {
  const p = setUp(true);
  const seen = new Set<number>();
  const watch = () => { while (p.player.moving) { seen.add(p.player.t); p.run(16); } seen.add(p.player.t); };
  p.next(); watch(); p.next(); watch(); p.replay(); watch(); p.back(); watch();
  assert.deepEqual([...seen].sort(), [0, 0.5, 1]);
  assert.deepEqual(p.place(), [1, 0, 1]);
});

test('a hidden tab does not make the fold skip ahead', () => {
  const p = setUp();
  p.next(); p.run(100);
  const { t } = p.player;
  p.player.tick(60_000);
  assert.ok(p.player.t - t < 0.03);
});

test('fold again goes straight to the blank sheet, and starts over', () => {
  const p = setUp();
  p.next(); p.finish(); p.next(); p.run(500);
  p.player.restart();
  assert.equal(p.player.moving, false);
  assert.deepEqual(p.place(), [0, 0, 0]);
  p.next(); p.finish();
  assert.deepEqual(p.place(), [1, 0, 1]);
});
