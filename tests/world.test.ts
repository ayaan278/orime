import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3, type WebGLRenderer } from 'three';
import { models } from '../src/models/index.ts';
import { HOMES } from '../src/world/homes.ts';
import type { Dweller } from '../src/world/dweller.ts';
import { World } from '../src/world/world.ts';

/** The world only asks the renderer for a size here. */
const renderer = { setPixelRatio() {}, setSize() {} } as unknown as WebGLRenderer;
const LAPTOP = { width: 1440, height: 800, under: 160 }, PHONE = { width: 390, height: 664, under: 174 }, TABLET = { width: 768, height: 1024, under: 160 };
function build({ width, height, under }: typeof LAPTOP): World {
  const world = new World(renderer);
  world.resize(width, height, 1, under);
  for (const [id, model] of Object.entries(models)) world.add(id, model);
  return world;
}

test('every model has a home, and nobody else does', () => {
  assert.deepEqual(Object.keys(HOMES).sort(), Object.keys(models).sort());
});

for (const [name, screen] of Object.entries({ laptop: LAPTOP, phone: PHONE, tablet: TABLET })) {
  test(`${name}: everyone stays on the screen and above the words, and nobody on the ground stands in another`, () => {
    const world = build(screen);
    const { width, height, under } = screen;
    for (const d of world.dwellers) {
      const { x, y } = world.spot((d.update(0, world.tall, false), d));
      assert.ok(x > 10 && x < width - 10 && y > 0 && y < height - under, `the sheet for ${d.id} lies at ${x.toFixed()}, ${y.toFixed()}`);
      d.stay();
    }
    const low = world.dwellers.filter((d) => HOMES[d.id].way?.is !== 'air');
    for (let s = 0; s < 150; s += 0.5) {
      for (const d of world.dwellers) {
        d.update(s, world.tall, false);
        const { x, y, r } = world.spot(d);
        assert.ok(x > r * 0.8 && x < width - r * 0.8 && y > r * 0.8 && y < height - under, `${d.id} is at ${x.toFixed()}, ${y.toFixed()} after ${s} seconds`);
      }
      low.forEach((a, i) => low.slice(i + 1).forEach((b) => {
        const far = a.centre.sub(b.centre).setZ(0).length();
        assert.ok(far > 0.3, `${a.id} and ${b.id} are ${far.toFixed(2)} apart after ${s} seconds`);
      }));
    }
  });
}

for (const [id, model] of Object.entries(models)) {
  test(`${id}: it moves in without a jump`, () => {
    for (const come of [(d: Dweller) => d.arrive(5), (d: Dweller) => d.foldItself(5)]) {
      const world = new World(renderer);
      world.resize(PHONE.width, PHONE.height, 1, PHONE.under);
      const d = world.add(id, model);
      d.update(4.9, world.tall, false);
      come(d);
      // Two points of the paper, wherever its folds have taken them.
      const marks = () => [d.centre, new Vector3(0.7, 0.5, 0).applyMatrix4(d.group.matrix)];
      d.update(5, world.tall, false);
      let before = marks();
      // Paper planes and frogs are quick once they are here, and life.test.ts looks after that.
      for (let s = 5; s < 14.5; s += 1 / 60) {
        d.update(s, world.tall, false);
        const now = marks();
        now.forEach((p, i) => assert.ok(p.distanceTo(before[i]) < 0.075, `jumps ${p.distanceTo(before[i]).toFixed(3)} after ${(s - 5).toFixed(2)} seconds`));
        before = now;
      }
    }
  });
}
