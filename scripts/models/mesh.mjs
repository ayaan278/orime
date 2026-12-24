// Turns folded paper into flat triangles. Lines inside a piece are where it may bow softly.
// Turn one half of a folded model into a mesh of flat triangles.
import { side } from '../../src/fold/geometry.ts';
const key = (p) => p.map((v) => v.toFixed(6)).join();
export function mesh(pieces, fan = {}, extra = []) {
  const V = [],
    id = new Map();
  const add = (s, t, l) => {
    const k = key(s);
    if (!id.has(k)) {
      id.set(k, V.length);
      V.push({ s, t, layers: [] });
    }
    const v = V[id.get(k)];
    v.layers.push(l);
    return id.get(k);
  };
  const polys = pieces.map((p) => ({ p, v: p.outline.map((q, i) => add(q, p.o[i], p.layer)) }));
  extra.forEach((e) => add(e.s, e.t, e.l));
  // vertices of a neighbour that lie on an edge
  for (const P of polys) {
    const out = [];
    P.v.forEach((a, i) => {
      const b = P.v[(i + 1) % P.v.length];
      out.push(a);
      const A = V[a].s,
        B = V[b].s,
        L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const on = V.map((v, j) => ({
        j,
        d: Math.abs(side([A, B], v.s)) / L,
        u: ((v.s[0] - A[0]) * (B[0] - A[0]) + (v.s[1] - A[1]) * (B[1] - A[1])) / L / L,
      }))
        .filter((o) => o.d < 1e-6 && o.u > 1e-6 && o.u < 1 - 1e-6)
        .sort((x, y) => x.u - y.u);
      out.push(...on.map((o) => o.j));
    });
    P.v = out;
  }
  const T = [];
  polys.forEach((P, pi) => {
    let v = [...P.v];
    const ar = (a, b, c) => side([V[a].s, V[b].s], V[c].s);
    const sgn = Math.sign(
      v.reduce(
        (s, a, i) => s + V[a].s[0] * V[v[(i + 1) % v.length]].s[1] - V[a].s[1] * V[v[(i + 1) % v.length]].s[0],
        0,
      ),
    );
    if (fan[pi] !== undefined) {
      const s = v.indexOf(fan[pi]);
      if (s < 0) throw Error('fan');
      v = [...v.slice(s), ...v.slice(0, s)];
      for (let i = 1; i < v.length - 1; i++) {
        if (sgn * ar(v[0], v[i], v[i + 1]) < 1e-9) throw Error('flat');
        T.push({ v: [v[0], v[i], v[i + 1]], piece: pi });
      }
      return;
    }
    while (v.length > 3) {
      let best = -1,
        q = -1;
      for (let i = 0; i < v.length; i++) {
        const a = v[(i + v.length - 1) % v.length],
          b = v[i],
          c = v[(i + 1) % v.length];
        const A = sgn * ar(a, b, c);
        if (A < 1e-9) continue;
        if (
          v.some(
            (o) =>
              o !== a &&
              o !== b &&
              o !== c &&
              sgn * ar(a, b, o) > -1e-9 &&
              sgn * ar(b, c, o) > -1e-9 &&
              sgn * ar(c, a, o) > -1e-9,
          )
        )
          continue;
        const d = (x, y) => Math.hypot(V[x].s[0] - V[y].s[0], V[x].s[1] - V[y].s[1]);
        const quality = A / (d(a, b) ** 2 + d(b, c) ** 2 + d(c, a) ** 2);
        if (quality > q) {
          q = quality;
          best = i;
        }
      }
      if (best < 0) throw Error('triangulate');
      const i = best;
      T.push({ v: [v[(i + v.length - 1) % v.length], v[i], v[(i + 1) % v.length]], piece: pi });
      v.splice(i, 1);
    }
    T.push({ v, piece: pi });
  });
  const E = new Map();
  T.forEach((t, ti) =>
    t.v.forEach((a, i) => {
      const b = t.v[(i + 1) % 3],
        k = a < b ? a + '-' + b : b + '-' + a;
      if (!E.has(k)) E.set(k, { a: Math.min(a, b), b: Math.max(a, b), t: [] });
      E.get(k).t.push(ti);
    }),
  );
  const edges = [...E.values()].map((e) => ({
    ...e,
    L: Math.hypot(V[e.a].s[0] - V[e.b].s[0], V[e.a].s[1] - V[e.b].s[1]),
    soft: e.t.length === 2 && T[e.t[0]].piece === T[e.t[1]].piece,
  }));
  return { V, T, edges, polys };
}
