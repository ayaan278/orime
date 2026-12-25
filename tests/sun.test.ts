import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3, type Mesh, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { RAYS, type Scenery } from '../src/world/scenery.ts';
import { World } from '../src/world/world.ts';

const renderer = { setPixelRatio() {}, setSize() {}, render() {} } as unknown as WebGLRenderer;

for (const [name, width, height, under] of [
  ['small phone', 375, 553, 174], ['phone', 390, 664, 174], ['tall phone', 390, 844, 174], ['tablet', 768, 1024, 160], ['tablet on its side', 1024, 768, 160],
  ['small laptop', 1280, 720, 160], ['laptop', 1440, 800, 160], ['large laptop', 1512, 860, 160], ['wide screen', 1920, 960, 160], ['large screen', 2560, 1300, 160],
] as const) {
  test(`${name}: the whole sun stands in the sky, and no mountain cuts it`, () => {
    const world = new World(renderer);
    world.resize(width, height, 1, under);
    world.draw(0, 0, true);
    const { camera, land } = world as unknown as { camera: PerspectiveCamera; land: Scenery };
    const on = (v: Vector3) => {
      const p = v.project(camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    };
    const { sun, group } = land;
    const middle = on(sun.position.clone()), r = on(sun.position.clone().add(new Vector3(sun.scale.x * RAYS, 0, 0))).x - middle.x;
    assert.ok(r > 20, `only ${r.toFixed()} pixels`);
    assert.ok(middle.y - r > 4 && middle.x + r < width - 4);
    // The mountains are the only two folded triangles apart from the sun.
    const hills = group.children.filter((o) => (o as Mesh).geometry?.attributes.position.count === 6) as Mesh[];
    assert.equal(hills.length, 14);
    for (const { geometry } of hills) for (const first of [0, 3]) {
      const corners = [0, 1, 2].map((k) => on(new Vector3().fromBufferAttribute(geometry.attributes.position, first + k)));
      corners.forEach((a, k) => {
        const b = corners[(k + 1) % 3];
        for (let t = 0; t <= 1; t += 0.02) assert.ok(Math.hypot(a.x + (b.x - a.x) * t - middle.x, a.y + (b.y - a.y) * t - middle.y) > r);
      });
    }
  });
}
