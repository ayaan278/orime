import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Ray, Vector3 } from 'three';
import { area, side } from '../src/fold/geometry.ts';
import { LAYER_GAP, motionOf } from '../src/fold/motion.ts';
import type { Model, Part, Point } from '../src/fold/types.ts';
import butterfly from '../src/models/butterfly.json' with { type: 'json' };

const model = butterfly as unknown as Model;
const times = Array.from({ length: 201 }, (_, i) => i / 200);
const at = (m: Matrix4, p: Point) => new Vector3(p[0], p[1], 0).applyMatrix4(m);
const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
const slack = 3 * LAYER_GAP + 1e-9;

for (const step of model.steps) {
  const { parts, pose } = motionOf(step);

  test(`${step.id}: the parts make exactly one sheet`, () => {
    for (const p of parts) assert.ok(area(p.outline) > 0, `${p.id} runs anticlockwise`);
    assert.ok(Math.abs(parts.reduce((s, p) => s + area(p.outline), 0) - 1) < 1e-12);
  });

  test(`${step.id}: no part stretches`, () => {
    for (const t of times) {
      pose(t).forEach((m, i) => {
        const o = parts[i].outline;
        o.forEach((a, j) => {
          const b = o[(j + 1) % o.length];
          const flat = Math.hypot(a[0] - b[0], a[1] - b[1]);
          assert.ok(Math.abs(at(m, a).distanceTo(at(m, b)) - flat) < 1e-9);
        });
      });
    }
  });

  test(`${step.id}: the paper never tears at a crease`, () => {
    for (const t of times) {
      const ms = pose(t);
      sharedCorners(parts).forEach(([i, j, p]) => {
        const gap = at(ms[i], p).distanceTo(at(ms[j], p));
        assert.ok(gap <= slack, `${parts[i].id} and ${parts[j].id} are ${gap} apart at t=${t}`);
      });
    }
  });

  test(`${step.id}: no part passes through another`, () => {
    for (const t of times) {
      const ms = pose(t);
      for (let i = 0; i < parts.length; i++) {
        for (let j = 0; j < parts.length; j++) {
          if (i !== j) assert.ok(!pierces(parts[i], ms[i], parts[j], ms[j]), `${parts[i].id} cuts ${parts[j].id} at t=${t}`);
        }
      }
    }
  });

  test(`${step.id}: layers stay in order as the fold closes`, () => {
    for (const t of step.type === 'crease' ? [0.42, 0.45, 0.5] : [0.94, 0.97, 0.99, 1]) {
      const ms = pose(t);
      parts.forEach((low, i) => parts.forEach((high, j) => {
        if (low.layer >= high.layer) return;
        for (const p of inside(low)) {
          const q = at(ms[i], p);
          const z = heightAbove(high, ms[j], q);
          if (z !== null) assert.ok(z > q.z, `${high.id} drops below ${low.id} at t=${t}`);
        }
      }));
    }
  });
}

test('a step starts where the one before it ended', () => {
  const [half, collapse] = model.steps.map(motionOf);
  for (const m of [...half.pose(1), ...collapse.pose(0)]) {
    assert.ok(m.elements.every((v, i) => Math.abs(v - new Matrix4().elements[i]) < 1e-12));
  }
});

test('the collapse ends as a flat six-sided shape, one sheet wide and half a sheet tall', () => {
  const { parts, pose } = motionOf(model.steps[1]);
  const pts = pose(1).flatMap((m, i) => parts[i].outline.map((p) => at(m, p)));
  const span = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
  assert.ok(Math.abs(span('x') - 1) < 1e-9);
  assert.ok(Math.abs(span('y') - 0.5) < 1e-9);
  assert.ok(span('z') <= slack);
});

function sharedCorners(parts: Part[]): [number, number, Point][] {
  const out: [number, number, Point][] = [];
  parts.forEach((a, i) => parts.forEach((b, j) => {
    if (j <= i) return;
    for (const p of a.outline) if (b.outline.some((q) => same(p, q))) out.push([i, j, p]);
  }));
  return out;
}

/** The outline pulled slightly inwards, so that parts which only touch don't count. */
function inset(o: Point[], by = 0.02): Point[] {
  const c = [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / o.length);
  return o.map((p) => [p[0] + (c[0] - p[0]) * by, p[1] + (c[1] - p[1]) * by]);
}

function contains(o: Point[], p: Point): boolean {
  return o.every((a, i) => side([a, o[(i + 1) % o.length]], p) >= 0);
}

/** Does an edge of a cross the face of b? */
function pierces(a: Part, ma: Matrix4, b: Part, mb: Matrix4): boolean {
  const toB = mb.clone().invert();
  const o = inset(a.outline).map((p) => at(ma, p).applyMatrix4(toB));
  return o.some((p, i) => {
    const q = o[(i + 1) % o.length];
    if (p.z * q.z >= 0) return false;
    const s = p.z / (p.z - q.z);
    return contains(inset(b.outline), [p.x + s * (q.x - p.x), p.y + s * (q.y - p.y)]);
  });
}

function inside(part: Part): Point[] {
  return [0.05, 0.3, 0.6, 0.9].flatMap((by) => inset(part.outline, by));
}

/** The height of a part directly above or below a point, or null when it isn't there. */
function heightAbove(part: Part, m: Matrix4, p: Vector3): number | null {
  const toPart = m.clone().invert();
  const ray = new Ray(new Vector3(p.x, p.y, 2), new Vector3(0, 0, -1)).applyMatrix4(toPart);
  if (Math.abs(ray.direction.z) < 1e-9) return null;
  const hit = ray.at(-ray.origin.z / ray.direction.z, new Vector3());
  return contains(inset(part.outline, 0.01), [hit.x, hit.y]) ? hit.applyMatrix4(m).z : null;
}
