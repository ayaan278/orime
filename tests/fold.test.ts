import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { area, overlap, seams, sheets, side } from '../src/fold/geometry.ts';
import { follow, onTable, type Motion } from '../src/fold/motion.ts';
import type { Model, Point } from '../src/fold/types.ts';
import { hidden, models } from '../src/models/index.ts';

const motions = follow(models.butterfly);
const times = Array.from({ length: 101 }, (_, i) => i / 100);
const at = (m: Matrix4, p: Point) => new Vector3(p[0], p[1], 0).applyMatrix4(m);

for (const [id, model] of Object.entries({ ...models, ...hidden })) check(id, model, follow(model));

function check(id: string, model: Model, motions: Motion[]): void {
  model.steps.forEach((step, n) => {
    const { outlines, pose, end, gap } = motions[n];
    const name = `${id} ${n + 1} ${step.id}`;
    const deepest = 1 + Math.max(...end.map((p) => p.layer), ...(n ? motions[n - 1].end.map((p) => p.layer) : [0]));
    const slack = 2 * deepest * gap;
  
    test(`${name}: the pieces make exactly one sheet`, () => {
      for (const o of outlines) assert.ok(area(o) > 1e-6, 'every piece is a real shape and runs anticlockwise');
      assert.ok(Math.abs(outlines.reduce((s, o) => s + area(o), 0) - sheets(model).reduce((s, o) => s + area(o), 0)) < 1e-9);
      outlines.forEach((a, i) => outlines.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b))));
    });
  
    test(`${name}: no piece stretches or flips inside out`, () => {
      for (const t of times) {
        for (const m of pose(t)) {
          const e = new Matrix4().extractRotation(m).elements;
          m.elements.forEach((v, i) => {
            if (i < 12) assert.ok(Math.abs(v - e[i]) < 1e-9);
          });
          assert.ok(Math.abs(m.determinant() - 1) < 1e-9);
        }
      }
    });
  
    test(`${name}: the paper never tears at a crease`, () => {
      const joins = seams(outlines);
      for (const t of times) {
        const ms = pose(t);
        for (const { a, b, edge } of joins) {
          for (const p of edge) {
            const gap = at(ms[a], p).distanceTo(at(ms[b], p));
            assert.ok(gap <= slack, `${a} and ${b} are ${gap} apart at t=${t}, more than ${slack}`);
          }
        }
      }
    });
  
    test(`${name}: no piece passes through another`, () => {
      for (const t of times) {
        const ms = pose(t);
        const back = ms.map((m) => m.clone().invert());
        outlines.forEach((a, i) => outlines.forEach((b, j) => {
          if (i !== j) assert.ok(!pierces(a, ms[i], b, back[j], gap), `${i} cuts ${j} at t=${t}`);
        }));
      }
    });
  
    test(`${name}: nothing goes through the table`, () => {
      for (const t of times) {
        pose(t).forEach((m, i) => outlines[i].forEach((p) => assert.ok(at(m, p).z > -1e-9)));
      }
    });
  
    test(`${name}: it starts exactly where the last step ended`, () => {
      if (n === 0) return;
      const before = motions[n - 1];
      const a = before.pose(1), b = pose(0);
      for (const p of samples(model)) {
        const from = at(a[before.outlines.findIndex((o) => contains(o, p))], p);
        const to = at(b[outlines.findIndex((o) => contains(o, p))], p);
        assert.ok(from.distanceTo(to) < 1e-9, `the paper jumps by ${from.distanceTo(to)} at ${p}`);
      }
    });
  
    if (n < model.steps.length - 1) {
      test(`${name}: it ends flat, with overlapping pieces in separate layers`, () => {
        const shapes = end.map((p) => p.outline.map((q) => onTable(p.place, q)));
        end.forEach((a, i) => end.forEach((b, j) => {
          if (i < j && overlap(shapes[i], shapes[j])) assert.notEqual(a.layer, b.layer);
        }));
        for (const [i, m] of pose(1).entries()) {
          const heights = outlines[i].map((p) => at(m, p).z);
          assert.ok(Math.max(...heights) - Math.min(...heights) < 1e-9);
        }
      });
    }
  });
}

for (const [id, model] of Object.entries({ ...models, ...hidden })) {
  if (!['fly', 'flap', 'soar', 'wag', 'sail', 'snap', 'crawl', 'bloom', 'swoop'].includes(model.ending)) continue;
  test(`${id}: what beats or wags can go all the way without tearing, touching or leaving the table`, () => {
    const last = follow(model).at(-1)!;
    const { outlines, flap, end, gap } = last;
    const slack = 2 * (1 + Math.max(...end.map((p) => p.layer))) * gap;
    const joins = seams(outlines);
    for (let swing = -1; swing <= 1.001; swing += 0.05) {
      const ms = flap!(swing);
      const back = ms.map((m) => m.clone().invert());
      for (const { a, b, edge } of joins) for (const p of edge) assert.ok(at(ms[a], p).distanceTo(at(ms[b], p)) <= slack);
      outlines.forEach((a, i) => outlines.forEach((b, j) => {
        if (i !== j) assert.ok(!pierces(a, ms[i], b, back[j], gap), `${i} cuts ${j} at ${swing.toFixed(2)}`);
        if (j === 0) for (const p of a) assert.ok(at(ms[i], p).z > -1e-9);
      }));
    }
    flap!(0).forEach((m, i) => m.elements.forEach((v, k) => assert.ok(Math.abs(v - last.pose(1)[i].elements[k]) < 1e-9)));
  });
}

test('the finished outline is the traditional butterfly: four wings, with a notch at the head, the tail and each side', () => {
  const places = motions.at(-1)!.pose(1);
  const pieces = motions.at(-1)!.outlines.map((o, i) => o.map((p) => at(places[i], p)));
  const xs = pieces.flat().map((p) => p.x), ys = pieces.flat().map((p) => p.y);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  // How far out the right side reaches, from the tail up to the head.
  const low = Math.min(...ys), tall = Math.max(...ys) - low;
  const reach = (h: number) => Math.max(...pieces.flatMap((o) => crossings(o, low + tall * h))) - mid;
  assert.ok(reach(0.4) - reach(0.3) < 0.01, 'the lower wing has a straight side');
  assert.ok(reach(0.5) - reach(0.4) > 0.04, 'the upper wing steps out past the lower one');
  assert.ok(reach(0.97) > 2.3 * reach(0.4), 'the upper wings spread much wider than the lower ones');
  const nearSpine = (y0: number, y1: number) => pieces.flat().some((p) => Math.abs(p.x - mid) < 0.02 && p.y >= y0 && p.y <= y1);
  assert.ok(!nearSpine(low, low + tall * 0.2), 'the lower wings part at the tail');
  assert.ok(!nearSpine(low + tall * 0.9, low + tall), 'the upper wings part at the head');
});

test('seen from above, the finished wings show the coloured side', () => {
  const places = motions.at(-1)!.pose(1);
  const outlines = motions.at(-1)!.outlines;
  const back = places.map((m) => m.clone().invert());
  let seen = 0, wrong = 0;
  for (let x = 0; x <= 1; x += 0.01) {
    for (let y = -0.2; y <= 0.8; y += 0.01) {
      let top = -Infinity, pale = false;
      outlines.forEach((o, i) => {
        const from = new Vector3(x, y, 2).applyMatrix4(back[i]);
        const down = new Vector3(0, 0, -1).transformDirection(back[i]);
        const hit = from.addScaledVector(down, -from.z / down.z);
        if (!contains(o, [hit.x, hit.y])) return;
        const z = at(places[i], [hit.x, hit.y]).z;
        if (z > top) [top, pale] = [z, down.z < 0];
      });
      // The spine is a fold, not a piece, so there is nothing to hit right along it.
      if (top === -Infinity || Math.abs(x - 0.49) < 0.015) continue;
      seen += 1;
      if (pale) wrong += 1;
    }
  }
  assert.ok(seen > 1000);
  // Real layers show a hair of their inner face at a slanted edge.
  assert.ok(wrong / seen < 0.01, `${wrong} of ${seen} points show pale paper`);
});

/** Points scattered over the open sheet, off the creases. */
function samples(model: Model): Point[] {
  return sheets(model).flatMap(([[x, y], , [right, top]]) =>
    Array.from({ length: 300 }, (_, i): Point => [x + ((i * 0.754877666 + 0.013) % 1) * (right - x), y + ((i * 0.569840291 + 0.017) % 1) * (top - y)]));
}

/** The outline pulled slightly inwards, so that pieces which only touch don't count. */
function inset(o: Point[], by = 0.04): Point[] {
  const c = [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / o.length);
  return o.map((p) => [p[0] + (c[0] - p[0]) * by, p[1] + (c[1] - p[1]) * by]);
}

function contains(o: Point[], p: Point): boolean {
  return o.every((a, i) => side([a, o[(i + 1) % o.length]], p) >= -1e-12);
}

/** Where two piles meet, their edges may rub by a few layers of paper. That is well under a pixel, and not a hole. */
const RUB = 8;

/** Does an edge of a cross the face of b? */
function pierces(a: Point[], ma: Matrix4, b: Point[], intoB: Matrix4, gap: number): boolean {
  const o = inset(a).map((p) => at(ma, p).applyMatrix4(intoB));
  return o.some((p, i) => {
    const q = o[(i + 1) % o.length];
    if (p.z * q.z >= 0) return false;
    const s = p.z / (p.z - q.z);
    const hit: Point = [p.x + s * (q.x - p.x), p.y + s * (q.y - p.y)];
    return contains(inset(b), hit) && b.every((c, k) => {
      const d = b[(k + 1) % b.length];
      return side([c, d], hit) / Math.hypot(d[0] - c[0], d[1] - c[1]) > RUB * gap;
    });
  });
}

function crossings(o: Vector3[], y: number): number[] {
  return o.flatMap((a, i) => {
    const b = o[(i + 1) % o.length];
    return (a.y - y) * (b.y - y) < 0 ? [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)] : [];
  });
}

