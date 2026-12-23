import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Step } from '../src/fold/types.ts';
import { Player } from '../src/player.ts';

const steps = [{ type: 'crease' }, { type: 'turn' }, { type: 'collapse' }] as Step[];

function setUp(reduced = false) {
  const said: string[] = [];
  const player = new Player(steps, [0.45, 1, 1], () => reduced, (moment) => said.push(moment));
  let now = 1000;
  const run = (ms: number) => {
    for (const end = now + ms; now < end; ) player.tick((now += 16));
  };
  return {
    player, run, said,
    next: () => player.next(now), back: () => player.back(now), replay: () => player.replay(now),
    release: (snap = false) => player.release(now, snap),
    place: () => [player.screen, player.t],
    finish: () => { for (let i = 0; player.moving && i < 4000; i++) run(16); },
  };
}

test('each screen waits, folds once when asked, then asks for the next fold', () => {
  const p = setUp();
  assert.equal(p.player.asking, false, 'the blank sheet asks for nothing');
  p.next();
  assert.deepEqual([p.place(), p.player.asking], [[1, 0], true]);
  p.run(5000);
  assert.deepEqual(p.place(), [1, 0], 'nothing moves until someone folds');
  p.next(); p.run(300);
  assert.ok(p.player.screen === 1 && p.player.t > 0 && !p.player.asking);
  p.finish();
  assert.deepEqual([p.place(), p.player.asking], [[2, 0], true]);
  p.next(); p.finish(); p.next(); p.finish();
  assert.ok(p.player.finished && p.player.t === 1);
  p.next();
  assert.ok(p.player.finished && !p.player.moving);
});

test('one press is one fold, however fast they come', () => {
  const p = setUp();
  p.next(); p.next(); p.next(); p.run(50); p.next(); p.finish();
  assert.ok(p.player.finished);
});

test('back undoes the fold before, down to the blank sheet', () => {
  const p = setUp();
  p.next(); p.next(); p.finish();
  p.back(); p.run(200);
  assert.ok(p.player.screen === 1 && p.player.t > 0.7 && p.player.t < 1);
  p.finish();
  assert.deepEqual([p.place(), p.player.asking], [[1, 0], true]);
  p.back();
  assert.deepEqual(p.place(), [0, 0]);
  p.back();
  assert.deepEqual(p.place(), [0, 0]);
});

test('back in the middle of a fold turns round from where the paper is', () => {
  const p = setUp();
  p.next(); p.next(); p.finish(); p.next(); p.run(900);
  const { t } = p.player;
  p.back(); p.run(32);
  assert.ok(p.player.screen === 2 && p.player.t < t && t - p.player.t < 0.06);
  p.finish();
  assert.deepEqual(p.place(), [2, 0]);
});

test('replay shows the latest fold again, then comes back', () => {
  const p = setUp();
  p.next();
  assert.equal(p.player.canReplay, false);
  p.replay();
  assert.deepEqual(p.place(), [1, 0]);
  p.next(); p.finish();
  p.replay(); p.run(250);
  assert.ok(p.player.screen === 1 && p.player.t < 0.6);
  p.finish();
  assert.deepEqual([p.place(), p.player.asking], [[2, 0], true]);
  p.next(); p.finish(); p.next(); p.finish(); p.replay(); p.finish();
  assert.ok(p.player.finished);
});

test('let go early and the paper springs back, let go late and it finishes', () => {
  const p = setUp();
  p.next();
  assert.ok(p.player.grab());
  p.player.pull(0.2); p.run(500);
  assert.deepEqual(p.place(), [1, 0.2], 'held paper stays where the finger is');
  p.release(); p.run(48);
  assert.ok(p.player.t > 0 && p.player.t < 0.2, 'it eases back');
  p.finish();
  assert.deepEqual([p.place(), p.player.asking], [[1, 0], true]);
  p.player.grab(); p.player.pull(0.3); p.release(); p.finish();
  assert.deepEqual(p.place(), [2, 0]);
});

test('drag forwards, backwards and past both ends', () => {
  const p = setUp();
  p.next(); p.player.grab();
  p.player.pull(0.4); p.run(16);
  assert.ok(p.player.t > 0 && p.player.t < 0.4 && p.player.moving, 'the paper follows a moment behind');
  p.run(800);
  assert.deepEqual([p.player.t, p.player.moving], [0.4, false]);
  p.player.pull(0.1); p.run(800);
  assert.equal(p.player.t, 0.1);
  p.player.pull(-3); p.run(800);
  assert.equal(p.player.t, 0);
  p.player.pull(9); p.run(800);
  assert.equal(p.player.t, 0.45, 'a crease can be dragged shut, and opens by itself');
  p.release(true); p.finish();
  assert.deepEqual(p.place(), [2, 0]);
});

test('paper can be caught in mid-air, but not once it is closed', () => {
  const p = setUp();
  p.next(); p.next(); p.run(500);
  const { t } = p.player;
  assert.ok(p.player.grab());
  p.run(400);
  assert.equal(p.player.t, t);
  p.release(true); p.run(1800);
  assert.ok(p.player.t > 0.45);
  assert.equal(p.player.grab(), false);
  p.finish();
  assert.deepEqual(p.place(), [2, 0]);
});

test('a button pressed in mid-drag wins, and the finger loses its hold', () => {
  for (const [press, screen] of [['next', 2], ['back', 1], ['replay', 2]] as const) {
    const p = setUp();
    p.next(); p.player.grab(); p.player.pull(0.2);
    p[press]();
    assert.equal(p.player.held, false);
    const { t } = p.player;
    p.player.pull(0.44);
    assert.equal(p.player.t, t, 'a stale drag is ignored');
    p.release(true); p.finish();
    assert.deepEqual([p.place(), p.player.asking], [[screen, 0], true], press);
  }
});

test('nothing can be dragged on the blank sheet or the finished model', () => {
  const p = setUp();
  assert.equal(p.player.grab(), false);
  p.next(); p.next(); p.next(); p.next(); p.finish();
  assert.equal(p.player.grab(), false);
});

test('each fold is felt once, as it closes', () => {
  const p = setUp();
  p.next(); p.next(); p.finish();
  assert.deepEqual(p.said, ['press']);
  p.next(); p.finish();
  assert.deepEqual(p.said, ['press'], 'turning over is not a fold');
  p.back(); p.finish();
  assert.deepEqual(p.said, ['press'], 'going back is not felt');
  p.next(); p.finish(); p.next(); p.finish();
  assert.equal(p.said.at(-1), 'finish');
});

test('with reduced motion the paper only shows still moments', () => {
  const p = setUp(true);
  const seen = new Set<number>();
  p.next();
  for (let i = 0; i < 3; i++) {
    p.next();
    while (p.player.moving) { seen.add(p.player.t); p.run(16); }
  }
  assert.ok(p.player.finished);
  assert.deepEqual([...seen].sort(), [0.225, 0.45, 0.5, 1]);
  p.back();
  assert.deepEqual([p.place(), p.player.asking], [[3, 0], true]);
  p.player.grab(); p.player.pull(0.3); p.release();
  assert.deepEqual(p.place(), [3, 0], 'it goes straight back');
});

test('a hidden tab does not make the fold skip ahead', () => {
  const p = setUp();
  p.next(); p.next(); p.run(100);
  const { t } = p.player;
  p.player.tick(60_000);
  assert.ok(p.player.t - t < 0.03);
});

test('fold again goes straight to the blank sheet', () => {
  const p = setUp();
  p.next(); p.next(); p.run(500); p.player.restart();
  assert.deepEqual([p.place(), p.player.moving], [[0, 0], false]);
});
