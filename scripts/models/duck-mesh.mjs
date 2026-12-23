// Half the flat duck as triangles that keep their edges' lengths, with the order of its layers.
import { k } from './duck.mjs';
import { mesh } from './mesh.mjs';
import { settle } from './settle.mjs';
export const ps = k.pieces().filter((p) => !p.is('front'));
export function build(fan, extra) {
  const m = mesh(ps, fan, extra);
  const { V, T, edges } = m;
  const n = V.length;
  const spine = V.map((v, i) => (Math.abs(v.s[0] + v.s[1] - 1) < 1e-9 ? i : -1)).filter((i) => i >= 0);
  const P = (x, i) => [x[3 * i], x[3 * i + 1], x[3 * i + 2]];
  const sub = (a, b) => a.map((v, i) => v - b[i]),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const by = (x, y) => V.findIndex((v) => Math.hypot(v.t[0] - x, v.t[1] - y) < 0.004);
  const cons = (x) =>
    [
      ...edges.map((e) => {
        const d = sub(P(x, e.a), P(x, e.b));
        return (dot(d, d) - e.L * e.L) / (2 * e.L);
      }),
      ...spine.map((i) => x[3 * i + 1]),
      x[3 * 2],
      x[3 * 2 + 2],
      x[3 * 7 + 2],
    ].map((v, i, a) => (i === a.length - 3 ? v - V[2].t[0] : v));
  const dihedral = (x, e) => {
    const [t1, t2] = e.t.map((t) => T[t].v),
      o = (t) => t.find((v) => v !== e.a && v !== e.b);
    const A = P(x, e.a),
      B = P(x, e.b),
      u = sub(B, A),
      L = Math.hypot(...u);
    const n1 = X(u, sub(P(x, o(t1)), A)),
      n2 = X(sub(P(x, o(t2)), A), u);
    return Math.atan2(dot(X(n1, n2), u) / L, dot(n1, n2));
  };
  const soft = edges.filter((e) => e.soft);
  function targets(f, w, ws = 1) {
    return (x) => [
      ...soft.map((e) => ws * 0.1 * dihedral(x, e)),
      3 * x[3 * 14 + 2],
      3 * x[3 * 15 + 2],
      3 * (x[3 * 14 + 1] - f),
      3 * (x[3 * 15 + 1] - f),
      1 * (x[3 * 5 + 1] - w),
    ];
  }
  const start = V.flatMap((v) => {
    const l = v.layers.reduce((a, b) => a + b) / v.layers.length;
    return [v.t[0], (17 - l) * 0.004 + (v.t[1] - 0.5) * 0.12, v.t[1] - 0.5];
  });
  // creases that lie folded: how far each is open, negative when the paper has gone through itself
  const folded = edges
    .filter((e) => e.t.length === 2 && !e.soft)
    .map((e) => {
      const [a, b] = e.t.map((t) => T[t]);
      const oa = a.v.find((v) => v !== e.a && v !== e.b),
        ob = b.v.find((v) => v !== e.a && v !== e.b);
      const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      const same = Math.sign(s(V[e.a].t, V[e.b].t, V[oa].t)) === Math.sign(s(V[e.a].t, V[e.b].t, V[ob].t));
      if (!same) return null;
      const la = ps[a.piece].layer,
        lb = ps[b.piece].layer; // the higher one lifts towards the middle, which is y = -1
      const x = V.flatMap((v) => [v.t[0], 0, v.t[1] - 0.5]);
      const hi = la > lb ? oa : ob;
      x[3 * hi + 1] = -0.01;
      return {
        e,
        want: Math.sign(dihedral(x, e)),
        name: ps[a.piece].layer + '/' + ps[b.piece].layer + ' ' + e.a + '-' + e.b,
      };
    })
    .filter(Boolean);
  const opening = (x, f) => {
    const d = dihedral(x, f.e);
    return (Math.PI - Math.abs(d)) * (d * f.want > 0 ? 1 : -1);
  };

  // Paper keeps its order: wherever two pieces lie over each other, the lower layer stays on the outside.
  const clip = (P, Q) => {
    let o = P;
    const sg = Math.sign(
      Q.reduce((s, a, i) => s + a[0] * Q[(i + 1) % Q.length][1] - a[1] * Q[(i + 1) % Q.length][0], 0),
    );
    Q.forEach((a, i) => {
      const b = Q[(i + 1) % Q.length];
      const d = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
      const n = [];
      o.forEach((p, k) => {
        const q = o[(k + 1) % o.length],
          u = d(p),
          w = d(q);
        if (u >= 0) n.push(p);
        if (u * w < 0) n.push([p[0] + ((q[0] - p[0]) * u) / (u - w), p[1] + ((q[1] - p[1]) * u) / (u - w)]);
      });
      o = n;
    });
    return o;
  };
  const bary = (t, p) => {
    const [a, b, c] = t.map((i) => V[i].t),
      D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const v = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / D,
      w = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / D;
    return [1 - v - w, v, w];
  };
  const order = [];
  T.forEach((A, i) =>
    T.forEach((B, j) => {
      const la = ps[A.piece].layer,
        lb = ps[B.piece].layer;
      if (la >= lb || A.v.filter((v) => B.v.includes(v)).length >= 2) return;
      const o = clip(
        A.v.map((v) => V[v].t),
        B.v.map((v) => V[v].t),
      );
      if (o.length < 3) return;
      const ar =
        Math.abs(o.reduce((s, a, i) => s + a[0] * o[(i + 1) % o.length][1] - a[1] * o[(i + 1) % o.length][0], 0)) / 2;
      if (ar < 1e-5) return;
      const c = [0, 1].map((k) => o.reduce((s, p) => s + p[k], 0) / o.length);
      for (const p of o) {
        const q = [0, 1].map((k) => p[k] + (c[k] - p[k]) * 0.06);
        order.push({ a: A.v, b: B.v, A: bary(A.v, q), B: bary(B.v, q) });
      }
    }),
  );
  const mixp = (x, t, w) => [0, 1, 2].map((k) => t.reduce((s, v, i) => s + w[i] * x[3 * v + k], 0));
  const gapOf = (x, o) => {
    const p = mixp(x, o.a, o.A),
      q = mixp(x, o.b, o.B);
    let n = X(sub(P(x, o.b[1]), P(x, o.b[0])), sub(P(x, o.b[2]), P(x, o.b[0])));
    const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
    return dot(sub(p, q), n) / l;
  };
  return { order, gapOf, m, cons, dihedral, soft, start, folded, opening, P };
}
