// Turns solved positions back into hinge angles that a form step can store.
// From solved positions of a mesh to hinge angles for a form step.
import { Matrix4, Vector3 } from 'three';
import { around } from './hinge.mjs';
import { inside } from './kit.mjs';
const v3 = (a) => new Vector3(...a);
const frame = (a, b, c) => {
  const x = b.clone().sub(a).normalize(),
    z = x.clone().cross(c.clone().sub(a)).normalize(),
    y = z.clone().cross(x);
  return new Matrix4().makeBasis(x, y, z).setPosition(a);
};
/** groups: arrays of triangle indices. xs: positions per sample, in world terms. whole(p): the step's own turning */
export function bodies({ V, T, edges }, groups, xs, whole, root, rootLine, rootRises, tag, sign = 1) {
  const n = xs.length;
  const lay = (i) => new Vector3(V[i].t[0], V[i].t[1], 0);
  const now = (x, i) => new Vector3(x[3 * i], 0.5 + x[3 * i + 1], x[3 * i + 2]);
  const big = (g) => g.map((t) => T[t].v).sort((a, b) => area(b) - area(a))[0];
  const area = (t) =>
    Math.abs(
      (V[t[1]].t[0] - V[t[0]].t[0]) * (V[t[2]].t[1] - V[t[0]].t[1]) -
        (V[t[1]].t[1] - V[t[0]].t[1]) * (V[t[2]].t[0] - V[t[0]].t[0]),
    );
  const W = whole(1).invert();
  const S = xs.map((x) =>
    groups.map((g) => {
      const t = big(g);
      return W.clone()
        .multiply(frame(...t.map((i) => now(x, i))))
        .multiply(frame(...t.map(lay)).invert());
    }),
  );
  const of = (t) => groups.findIndex((g) => g.includes(t));
  const out = [],
    seen = new Set([root]);
  const angle = (M, line, rises) => {
    const a = v3([...line[0], 0]),
      u = v3([...line[1], 0])
        .sub(a)
        .normalize(),
      r = v3([...rises, 0]);
    const q = r.clone().sub(a);
    const perp = q.clone().addScaledVector(u, -q.dot(u));
    const m = r.clone().applyMatrix4(M).sub(a);
    const mp = m.clone().addScaledVector(u, -m.dot(u));
    const off = Math.abs(m.dot(u) - q.dot(u)) + Math.abs(mp.length() - perp.length());
    worst = Math.max(worst, off);
    return (Math.atan2(mp.z, mp.dot(perp) / perp.length()) * 180) / Math.PI;
  };
  let worst = 0;
  const poly = (g) => g.map((t) => T[t].v.map((i) => V[i].s));
  const pick = (g) => {
    const P = poly(g);
    return (s) => P.some((o) => inside(o, s));
  };
  const push = (i, on, line, rises, Ms) =>
    out.push({
      id: tag + (i === root ? '' : ' ' + i),
      on,
      line,
      rises,
      turn: Ms.map((M) => sign * angle(M, line, rises)),
      takesSheet: pick(groups[i]),
      group: i,
    });
  push(
    root,
    'whole',
    rootLine,
    rootRises,
    S.map((s) => s[root]),
  );
  const q = [root];
  while (q.length) {
    const a = q.shift();
    for (const e of edges) {
      if (e.t.length < 2) continue;
      const [x, y] = e.t.map(of);
      if (x === y || (x !== a && y !== a)) continue;
      const b = x === a ? y : x;
      if (seen.has(b)) continue;
      seen.add(b);
      q.push(b);
      const line = [V[e.a].t, V[e.b].t];
      const o = big(groups[b]).map((i) => V[i].t);
      const far = [...groups[b].flatMap((t) => T[t].v)]
        .map((i) => V[i].t)
        .sort((p, q) => Math.abs(dist(line, q)) - Math.abs(dist(line, p)))[0];
      push(
        b,
        tag + (a === root ? '' : ' ' + a),
        line,
        far,
        S.map((s) => s[a].clone().invert().multiply(s[b])),
      );
    }
  }
  return { out, worst };
}
const dist = ([a, b], p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
