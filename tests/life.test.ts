import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { follow } from '../src/fold/motion.ts';
import { models } from '../src/models/index.ts';
import { LIVES } from '../src/viewer/life.ts';

const home = new Vector3(0.5, 0.5, 0);

for (const [name, { long, at }] of Object.entries(LIVES)) {
  /** Where the middle of the model and a point beside it are. */
  const spots = (s: number) => [home, new Vector3(0.8, 0.5, 0.1)].map((p) => p.clone().applyMatrix4(at(s, home).place));

  test(`${name}: it starts where the model stands, and comes back there`, () => {
    for (const s of [0, long, long + 5]) {
      spots(s).forEach((p, i) => assert.ok(p.distanceTo([home, new Vector3(0.8, 0.5, 0.1)][i]) < 1e-6, `${s} seconds`));
      assert.equal(at(s, home).shape ?? 1, 1);
    }
  });

  test(`${name}: it moves smoothly`, () => {
    for (let s = 0; s < long; s += 1 / 60) {
      const before = spots(s), after = spots(s + 1 / 60);
      // Out of sight, a plane may go from one side of the table to the other.
      if (at(s, home).away && at(s + 1 / 60, home).away && Math.min(...[...before, ...after].map((p) => p.distanceTo(home))) > 3.5) continue;
      before.forEach((p, i) => assert.ok(p.distanceTo(after[i]) < 0.09, `jumps at ${s.toFixed(2)} seconds`));
    }
  });
}

test('crawl: the foot the turtle leans on stays where it is, and nothing goes through the table', () => {
  const last = follow(models.turtle).at(-1)!;
  const spots = (places: ReturnType<typeof last.pose>) => last.outlines.flatMap((o, i) => o.map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(places[i])));
  const still = spots(last.pose(1));
  const mean = (k: 'x' | 'y') => (Math.min(...still.map((p) => p[k])) + Math.max(...still.map((p) => p[k]))) / 2;
  const stands = new Vector3(mean('x'), mean('y'), 0);
  const { long, at } = LIVES.crawl;
  const when = (s: number) => {
    const { swing, place } = at(s, stands);
    return spots(last.flap!(swing).map((m) => m.premultiply(place)));
  };
  let before = when(0);
  for (let s = 1 / 60; s < long; s += 1 / 60) {
    const now = when(s);
    assert.ok(Math.min(...now.map((p) => p.z)) > -1e-6, `under the table at ${s.toFixed(2)} seconds`);
    const slides = Math.min(...now.map((p, i) => (p.z < 0.003 && before[i].z < 0.003 ? p.distanceTo(before[i]) : 1)));
    assert.ok(slides < 0.001, `slides at ${s.toFixed(2)} seconds`);
    before = now;
  }
});
