import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { follow } from '../src/fold/motion.ts';
import { models } from '../src/models/index.ts';
import { ARRIVED, FLIES, FOLDS, Opening, STILLS } from '../src/world/opening.ts';
import { World } from '../src/world/world.ts';

const renderer = { setPixelRatio() {}, setSize() {}, render() {} } as unknown as WebGLRenderer;
const last = follow(models.butterfly).at(-1)!;
const SCREENS = { laptop: { width: 1440, height: 800, under: 160 }, phone: { width: 390, height: 664, under: 174 }, tablet: { width: 768, height: 1024, under: 160 }, sideways: { width: 844, height: 390, under: 130 } };

function build({ width, height, under }: (typeof SCREENS)['phone']) {
  const world = new World(renderer), opening = new Opening(models.butterfly);
  world.resize(width, height, 1, under);
  world.host(opening);
  const { camera } = world as unknown as { camera: PerspectiveCamera };
  /** Every corner of the paper on the screen, in CSS pixels. */
  const corners = () => {
    const { position } = (opening.group.children[0].children[0] as unknown as { geometry: { attributes: { position: { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } } } }).geometry.attributes;
    return Array.from({ length: position.count }, (_, i) => {
      const p = new Vector3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(opening.group.matrix).project(camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    });
  };
  return { world, opening, corners };
}

for (const [name, screen] of Object.entries(SCREENS)) {
  const { width, height } = screen;
  test(`home page, ${name}: the paper stays on the screen and clear of the words while it folds`, () => {
    const { world, corners } = build(screen);
    const beside = width / height > 1.1;
    for (let p = 0; p <= 0.8; p += 0.004) {
      world.draw(1, 0, false, p);
      for (const { x, y } of corners()) {
        assert.ok(x > (beside ? 0.4 * width : 0) && x < width && y < height, `a corner is at ${x.toFixed()}, ${y.toFixed()} at ${p.toFixed(3)}`);
        assert.ok(y > (beside ? 0 : p < 0.035 ? 0.42 * height : 0.28 * height), `a corner is at ${x.toFixed()}, ${y.toFixed()} at ${p.toFixed(3)}`);
      }
    }
  });
}

test('home page: the camera and the paper never jump, down or up', () => {
  const { world, corners } = build(SCREENS.phone);
  const { camera } = world as unknown as { camera: PerspectiveCamera };
  let eye: Vector3 | undefined, middle: { x: number; y: number } | undefined;
  for (let p = 0; p <= 1; p += 0.0005) {
    world.draw(1, 0, false, p);
    const now = camera.position.clone();
    if (eye) assert.ok(now.distanceTo(eye) < 0.06, `the camera jumps ${now.distanceTo(eye).toFixed(3)} at ${p.toFixed(4)}`);
    eye = now;
    if (p > FLIES[1] - 0.03) continue;
    const all = corners(), mean = { x: 0, y: 0 };
    for (const { x, y } of all) (mean.x += x / all.length), (mean.y += y / all.length);
    // Steps cut the paper into other pieces, which moves the mean a little.
    if (middle) assert.ok(Math.hypot(mean.x - middle.x, mean.y - middle.y) < 40, `the paper jumps at ${p.toFixed(4)}`);
    middle = mean;
  }
});

test('home page: scrolling back up shows the same as on the way down', () => {
  const { opening } = build(SCREENS.phone);
  const at = (p: number) => {
    opening.update(p, 1, 1, false);
    const { position } = (opening.group.children[0].children[0] as unknown as { geometry: { attributes: { position: { array: Float32Array } } } }).geometry.attributes;
    return [...position.array, ...opening.group.matrix.elements];
  };
  const places = Array.from({ length: 60 }, (_, i) => i / 60);
  const down = places.map(at);
  [...places].reverse().forEach((p, i) => assert.deepEqual(at(p), down[places.length - 1 - i], `differs at ${p}`));
});

test('home page: it ends as the paper world, with the butterfly gone', () => {
  const { world, opening } = build(SCREENS.phone);
  const { camera } = world as unknown as { camera: PerspectiveCamera };
  world.draw(1, 0, true, ARRIVED);
  const end = camera.matrixWorld.toArray(), slide = { ...camera.view };
  world.host();
  world.draw(1, 0, true);
  assert.deepEqual(camera.matrixWorld.toArray(), end);
  assert.deepEqual({ ...camera.view }, slide);
  opening.update(1, 1, 1, false);
  assert.equal(opening.group.visible, false);
  assert.ok(STILLS.every((p) => p <= FOLDS[1] || p >= FOLDS[1] + 0.05), 'a still shows the paper at rest');
  assert.ok(last.flap, 'the butterfly can beat its wings');
});
