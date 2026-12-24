import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { side } from '../src/fold/geometry.ts';
import { guideOf } from '../src/fold/guide.ts';
import { follow } from '../src/fold/motion.ts';
import { hidden, models } from '../src/models/index.ts';

const flat = (v: Vector3) => [v.x, v.y].map((n) => Math.round(n * 1000) / 1000);

for (const [id, model] of Object.entries({ ...models, ...hidden })) {
  const motions = follow(model);
  model.steps.forEach((step, n) => {
    const guide = guideOf(step, motions[n]);

    test(`${id} ${n + 1} ${step.id}: there is something to hold, and it is on the paper`, () => {
      assert.ok(guide.grips.length > 0);
      for (const { piece, at, path } of guide.grips) {
        const o = motions[n].outlines[piece];
        assert.ok(motions[n].moves[piece], 'the grip is on a part that moves');
        assert.ok(o.every((a, i) => side([a, o[(i + 1) % o.length]], at) > -1e-6));
        const now = new Vector3(...at, 0).applyMatrix4(motions[n].pose(motions[n].closedAt)[piece]);
        assert.ok(now.distanceTo(path.at(-1)!) < 1e-9, 'its path ends where the fold does');
        assert.ok(path[0].distanceTo(path.at(-1)!) > 0.09, 'it goes somewhere');
      }
    });

    test(`${id} ${n + 1} ${step.id}: the grip never jumps along its path, and a finger only ever moves it on`, () => {
      for (const { path, share } of guide.grips) {
        assert.ok(share[0] === 0 && share.at(-1) === 1);
        share.forEach((s, i) => assert.ok(!i || s > share[i - 1]));
        const length = path.reduce((s, p, i) => s + (i ? p.distanceTo(path[i - 1]) : 0), 0);
        path.forEach((p, i) => assert.ok(!i || p.distanceTo(path[i - 1]) < length / (step.type === 'form' && step.arrow === 'inside' ? 6 : 12)));
      }
    });

    if (step.type === 'crease' || step.type === 'fold') {
      test(`${id} ${n + 1} ${step.id}: the arrow lands where the fold line says`, () => {
        step.folds.forEach(({ line: [a, b] }, i) => {
          const { path } = guide.grips[i];
          const middle = path[0].clone().add(path.at(-1)!).multiplyScalar(0.5);
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          assert.ok(Math.abs(side([a, b], [middle.x, middle.y])) / long < 0.01, 'halfway is on the line');
          const [p, q] = guide.lines[i];
          for (const end of [p, q]) assert.ok(Math.abs(side([a, b], [end.x, end.y])) / long < 1e-6, 'the dashes are on the line');
          assert.ok(p.distanceTo(q) > 0.03);
        });
      });
    }
  });
}

test('the first and last grips of the butterfly are where a folder would take hold', () => {
  const model = models.butterfly;
  const motions = follow(model);
  const at = (n: number) => guideOf(model.steps[n], motions[n]).grips.map((g) => flat(g.path[0]));
  assert.deepEqual(at(0), [[0.5, 0]], 'the middle of the bottom edge');
  assert.deepEqual(at(2), [[0, 0]], 'the bottom left corner');
  assert.equal(at(5).length, 4, 'all four corners');
  assert.equal(at(9).length, 4, 'all four sides');
  assert.equal(at(17).length, 2, 'both wings');
});
