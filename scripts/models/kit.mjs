// A small kit for writing models. Folds are described on the model as it lies, and the app's own code follows them.
import { Matrix4, Vector3 } from 'three';
import { follow, blank, bent } from '../../src/fold/motion.ts';
import { side, split, area, seams } from '../../src/fold/geometry.ts';
import fs from 'fs';
export const r = (v, n = 12) => +v.toFixed(n);
export const rp = (p) => p.map((v) => r(v));
export const P = (m, p) => {
  const v = new Vector3(p[0], p[1], 0).applyMatrix4(m);
  return [v.x, v.y];
};
export class Kit {
  constructor(meta) {
    this.meta = meta;
    this.steps = [];
  }
  state() {
    if (!this.steps.length) return blank(this.meta);
    const m = follow({ ...this.meta, steps: this.steps });
    return m.at(-1).end;
  }
  add(s) {
    this.steps.push(s);
    const e = this.state();
    return e;
  }
  pieces(cuts = [], bends = []) {
    let ps = this.state();
    for (const c of cuts)
      ps = ps.flatMap((p) => {
        const nm = (l) => l.some((n) => p.names.includes(n));
        if ((c.only && !nm(c.only)) || (c.not && nm(c.not))) return [p];
        const { above, below } = split(p.outline, (q) => side(c.line, P(p.place, q)));
        return above.length && below.length
          ? [
              { ...p, outline: above },
              { ...p, outline: below },
            ]
          : [p];
      });
    for (const b of bends) ps = ps.flatMap((p) => bent(p, b));
    return ps.map((p) => {
      const o = p.outline.map((q) => P(p.place, q));
      const n = o.length;
      const c = [0, 1].map((k) => o.reduce((s, q) => s + q[k], 0) / n);
      const sc = [0, 1].map((k) => p.outline.reduce((s, q) => s + q[k], 0) / n);
      return { ...p, o, c, sc, x: c[0], y: c[1], up: p.place.elements[10] > 0, is: (n) => p.names.includes(n) };
    });
  }
  // build a form; bodies carry pick:predicate
  // With `joined`, every fold turns around the paper it joins: halfway between its two layers, before and after.
  form({ cuts = [], bends = [], bodies, grips = [], joined = false, ...s }) {
    bends = bends.map((l) => l.map(rp));
    const ps = this.pieces(cuts, bends);
    const got = bodies.map(() => []);
    const rest = bodies.findLastIndex((b) => !b.pick && !b.virtual);
    ps.forEach((p) => {
      const i = bodies.findIndex((b) => b.pick?.(p));
      if (i >= 0) got[i].push(rp(p.sc));
      else if (rest < 0) throw Error(s.id + ' nobody takes ' + p.names + ' ' + p.c + ' ' + p.layer);
    });
    const B = bodies.map(({ pick, virtual, ...b }, i) => ({
      ...b,
      ...(b.line ? { line: b.line.map(rp), rises: rp(b.rises) } : {}),
      ...(Array.isArray(b.turn) ? { turn: b.turn.map((v) => r(v, 5)) } : {}),
      ...(b.lift ? { lift: b.lift.map((v) => r(v, 3)) } : {}),
      ...(pick ? { takes: got[i] } : virtual ? { takes: [] } : {}),
    }));
    bodies.forEach((b, i) => {
      if (b.pick && !got[i].length) console.log('WARN', s.id, b.id, 'takes nothing');
    });
    const G = grips.map((g) => {
      const c = ps
        .filter((p) => (g.pick ?? (() => true))(p) && inside(p.o, g.at))
        .sort((a, b) => (g.under ? 1 : -1) * (a.layer - b.layer))[0];
      if (!c) throw Error(s.id + ' no grip at ' + g.at);
      return rp(P(c.place.clone().invert(), g.at));
    });
    if (joined) this.join({ ...s, type: 'form', cuts, bends, bodies: B, grips: G }, B);
    return this.add({
      ...s,
      type: 'form',
      ...(cuts.length ? { cuts: cuts.map((c) => ({ ...c, line: c.line.map(rp) })) } : {}),
      ...(bends.length ? { bends } : {}),
      bodies: B,
      grips: G,
    });
  }
  join(step, bodies) {
    const before = this.pieces(step.cuts, step.bends);
    this.steps.push(step);
    const after = this.state();
    this.steps.pop();
    const on = after.map((p) => p.names.at(-1));
    const all = seams(before.map((p) => p.outline));
    for (const b of bodies) {
      if (!b.line || b.at !== undefined) continue;
      const long = Math.hypot(b.line[1][0] - b.line[0][0], b.line[1][1] - b.line[0][1]);
      const mine = all.filter(({ a, b: z, edge }) => (on[a] === b.id) !== (on[z] === b.id) && (!b.on || on[a] === b.on || on[z] === b.on)
        && edge.every((q) => Math.abs(side(b.line, P(before[a].place, q))) / long < 1e-6));
      if (!mine.length) { console.log('WARN', step.id, b.id, 'joins nothing on its line'); continue; }
      const mean = (l) => r(l.reduce((x, y) => x + y) / l.length, 3);
      b.at = [before, after].map((ps) => mean(mine.flatMap(({ a, b: z }) => [ps[a].layer, ps[z].layer])));
    }
  }
  dump(t = '') {
    console.log('--', t);
    this.pieces()
      .sort((a, b) => b.layer - a.layer)
      .forEach((p) =>
        console.log(
          p.layer,
          p.up ? 'pale' : 'COL ',
          p.names.join(','),
          p.o.map((q) => q.map((v) => v.toFixed(3)).join(',')).join(' '),
        ),
      );
  }
  save(f) {
    fs.writeFileSync(
      new URL('../../src/models/' + f, import.meta.url),
      fmt({ ...this.meta, steps: this.steps }) + '\n',
    );
  }
}
export const inside = (o, p) => {
  const s = Math.sign(area(o));
  return o.every((a, k) => s * side([a, o[(k + 1) % o.length]], p) >= -1e-6);
};
export const table = (f, n = 24) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const D = 180 / Math.PI;
function fmt(v, ind = '') {
  const flat = JSON.stringify(v);
  if (v === null || typeof v !== 'object') return flat;
  const s = flat.replace(/,(?=[^ ])/g, ', ').replace(/":/g, '": ');
  if (
    (Array.isArray(v) &&
      (v.every((x) => typeof x === 'number') ||
        v.every((x) => Array.isArray(x) && x.every((y) => typeof y === 'number' || Array.isArray(y))))) ||
    flat.length < 90
  )
    return JSON.stringify(v, null, 1)
      .replace(/\n\s*/g, ' ')
      .replace(/\[ /g, '[')
      .replace(/ \]/g, ']')
      .replace(/\{ /g, '{ ');
  const n = ind + '  ';
  return Array.isArray(v)
    ? '[\n' + v.map((x) => n + fmt(x, n)).join(',\n') + '\n' + ind + ']'
    : '{\n' +
        Object.entries(v)
          .map(([k, x]) => `${n}${JSON.stringify(k)}: ${fmt(x, n)}`)
          .join(',\n') +
        '\n' +
        ind +
        '}';
}
