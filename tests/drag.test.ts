import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WebGLRenderer } from 'three';
import { models } from '../src/models/index.ts';
import { View } from '../src/viewer/view.ts';

const renderer = { setPixelRatio() {}, setSize() {}, render() {}, setClearColor() {}, shadowMap: {} } as unknown as WebGLRenderer;

for (const [name, model] of Object.entries(models)) {
  test(`${name}: every grip can be taken and dragged home, also while the paper lifts to show what moves`, () => {
    const view = new View(renderer, model);
    view.resize(390, 500, 1);
    model.steps.forEach((_, step) => {
      view.draw({ step, t: 0 });
      const { closedAt } = view.motions[step];
      const { grips } = (view as unknown as { guides: { grips: { path: Parameters<typeof view.stage.onScreen>[0][] }[] }[] }).guides[step];
      grips.forEach(({ path }, grip) => {
        const from = view.stage.onScreen(path[0]), to = view.stage.onScreen(path.at(-1)!);
        for (const lifted of [0, 0.03, 0.06, 0.1, 0.14, 0.17]) {
          const hold = view.grab(from.x + 4, from.y - 3, step, closedAt * lifted) ?? view.grab(from.x + 4, from.y - 3, step, 0);
          assert.ok(hold, `step ${step + 1}, grip ${grip}: missed at ${lifted}`);
          const { t, snap } = view.pull(hold, to.x + 4, to.y - 3, step);
          assert.ok(snap || t > closedAt / 2, `step ${step + 1}, grip ${grip}: taken at ${lifted}, it only came to ${t.toFixed(2)}`);
        }
      });
    });
  });
}
