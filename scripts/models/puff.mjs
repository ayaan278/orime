// How a flat packet with its sides folded in blows up into a cube. The front, the back and both ends stay flat, and move
// apart. The sides have to buckle on the way, as real paper does, so they are cut into small triangles, and this finds
// places for them where the paper stretches as little as it can. One eighth of the packet is enough, by symmetry.
import { Matrix4, Vector3 } from 'three';
import { basis, unwrap } from './pull.mjs';

const v3 = (a) => new Vector3(...a);

/** Least squares with a damped step. `f` gives the errors to make small. */
export function fit(f, start, rounds = 60) {
  let x = Float64Array.from(start), r = f(x), cost = sum(r), damp = 1e-4;
  for (let k = 0; k < rounds; k++) {
    const J = Array.from(x, (_, i) => {
      const y = Float64Array.from(x);
      y[i] += 1e-7;
      const s = f(y);
      return s.map((v, j) => (v - r[j]) / 1e-7);
    });
    const A = J.map((a) => J.map((b) => dot(a, b))), g = J.map((a) => -dot(a, r));
    let better = false;
    for (let t = 0; t < 12 && !better; t++) {
      const d = solve(A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + damp) + 1e-12 : v))), g);
      const y = x.map((v, i) => v + d[i]), s = f(y), c = sum(s);
      if (c < cost) {
        better = cost - c > 1e-13;
        [x, r, cost] = [y, s, c];
        damp = Math.max(1e-9, damp / 5);
        if (!better) return x;
      } else damp *= 6;
    }
    if (!better) break;
  }
  return x;
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const sum = (r) => dot(r, r);
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    [M[i], M[p]] = [M[p], M[i]];
    for (let j = i + 1; j < n; j++) {
      const q = M[j][i] / M[i][i];
      if (q) for (let k = i; k <= n; k++) M[j][k] -= q * M[i][k];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / M[i][i];
  return x;
}

/**
 * The mesh of one eighth, for a cube of two units: `s` runs from the edge of the front to the middle of the side, and `t`
 * from half way up the side to its top at 1, and on over the end to its middle at 2.
 */
export function eighth(n = 2) {
  const P = [], at = new Map(), T = [];
  const add = (s, t) => {
    const key = `${s.toFixed(6)},${t.toFixed(6)}`;
    if (!at.has(key)) { at.set(key, P.length); P.push([s, t]); }
    return at.get(key);
  };
  const h = 1 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const o = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => add((i + a) * h, (j + b) * h)), m = add((i + 0.5) * h, (j + 0.5) * h);
    o.forEach((a, k) => T.push([a, o[(k + 1) % 4], m]));
  }
  for (let j = 0; j < n; j++) for (let i = j; i < n; i++) {
    const [a, b, c] = [add(i * h, 1 + j * h), add((i + 1) * h, 1 + j * h), add((i + 1) * h, 1 + (j + 1) * h)];
    T.push([a, b, c]);
    if (i > j) T.push([a, c, add(i * h, 1 + (j + 1) * h)]);
  }
  const joins = new Map();
  T.forEach((t, i) => t.forEach((a, k) => {
    const e = [a, t[(k + 1) % 3]].sort((x, y) => x - y), key = e.join();
    joins.set(key, { e, t: [...(joins.get(key)?.t ?? []), i] });
  }));
  const edges = [...joins.values()].map(({ e, t }) => ({ e, t, long: Math.hypot(P[e[0]][0] - P[e[1]][0], P[e[0]][1] - P[e[1]][1]) }));
  return { P, T, edges };
}

/** Where the front and the end hold the side while the end leans `a` radians. X to the side, Y to the front, Z up. */
const held = ([s, t], a) => (s < 1e-9 && t <= 1 + 1e-9 ? [1, Math.sin(a), t]
  : Math.abs(s - (t - 1)) < 1e-9 ? [1 - s, Math.sin(a) * (1 - s), 1 + s * Math.cos(a)] : undefined);

/** How deep inside a triangle the line from p to q goes through it, or 0 if it doesn't. */
export function bite(p, q, a, b, c) {
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]];
  const cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const n = cross(sub(b, a), sub(c, a)), size = Math.sqrt(dot(n, n)) + 1e-12;
  const [f, g] = [dot(sub(p, a), n) / size, dot(sub(q, a), n) / size];
  if (f * g >= 0) return 0;
  const at = p.map((v, i) => v + ((q[i] - v) * f) / (f - g));
  const inside = [[a, b], [b, c], [c, a]].map(([x, y]) => dot(cross(sub(y, x), sub(at, x)), n) / size / Math.hypot(...sub(y, x)));
  return Math.max(0, Math.min(...inside, Math.abs(f), Math.abs(g)));
}

/** The corners of every triangle at even steps from flat to a cube. */
export function puff(M, steps) {
  const { P, T, edges } = M;
  const free = P.flatMap((p, i) => (held(p, 0) ? [] : [0, 1, 2].filter((c) => !(c === 1 && p[0] > 1 - 1e-9) && !(c === 2 && p[1] < 1e-9)).map((c) => [i, c])));
  const angle = (k) => (k / steps) * (Math.PI / 2);
  const whole = (x, a) => {
    const q = P.map((p) => held(p, a) ?? [0, 0, 0]);
    free.forEach(([i, c], k) => (q[i][c] = x[k]));
    return q;
  };
  const pick = (q) => free.map(([i, c]) => q[i][c]);
  const bends = edges.filter(({ t }) => t.length === 2).map(({ e, t }) => [...e, ...t.map((k) => T[k].find((v) => !e.includes(v)))]);
  const normal = (a, b, c) => {
    const [x, y] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) + 1e-12;
    return n.map((v) => v / l);
  };
  // Triangles that share only a corner could run through each other: the far edge of one against the face of the other.
  const meet = T.flatMap((A, i) => T.flatMap((B, j) => {
    const same = A.filter((v) => B.includes(v));
    return i !== j && same.length === 1 ? [[...A.filter((v) => v !== same[0]), ...B]] : [];
  }));
  const errors = (a, soft, pull, goal) => (x) => {
    const q = whole(x, a);
    return [
      ...edges.map(({ e: [i, j], long }) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]) - long),
      // The two sides may not go through each other, and neither may the front and back of one side.
      ...q.flatMap((p) => [5 * Math.min(0, p[0]), 5 * Math.min(0, p[1])]),
      ...meet.map(([i, j, ...t]) => bite(q[i], q[j], ...t.map((k) => q[k]))),
      ...bends.map(([i, j, k, l]) => { const m = normal(q[i], q[j], q[k]), n = normal(q[j], q[i], q[l]); return soft * Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]); }),
      ...(goal ? Array.from(x, (v, i) => pull * (v - goal[i])) : []),
    ];
  };
  const flat = P.map(([s, t]) => [1 - s, 0, t]);
  const cube = P.map(([s, t]) => (t <= 1 ? [1, 1 - s, t] : [2 - t, 1 - s, 1]));
  const at = [pick(flat)];
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const worst = (x, a) => Math.max(...errors(a, 0, 0)(x).slice(0, edges.length).map(Math.abs));
  for (let k = 1; k < steps; k++) {
    const a = angle(k), last = at[k - 1];
    const tries = [0, 1, 2, 3, 4].map((n) => fit(errors(a, 0.02, 0), Array.from(last, (v) => v + (n ? 0.03 * random() : 0.0005 * random()))));
    const score = (x) => worst(x, a) + 0.02 * Math.max(...Array.from(x, (v, i) => Math.abs(v - last[i])));
    at.push(tries.sort((x, y) => score(x) - score(y))[0]);
  }
  at.push(pick(cube));
  // Then let every moment lean towards the ones around it, so nothing jumps.
  for (let round = 0; round < 80; round++) for (let k = 1; k < steps; k++) {
    const goal = Array.from(at[k], (_, i) => (at[k - 1][i] + at[k + 1][i]) / 2);
    at[k] = fit(errors(angle(k), 0.01, 0.8, goal), goal.map((v, i) => (v + at[k][i]) / 2), 12);
  }
  return at.map((x, k) => ({ a: angle(k), q: whole(x, angle(k)), worst: worst(x, angle(k)) }));
}

/** Turn around a line by an angle in radians. */
export const around = (a, b, angle) => new Matrix4().makeTranslation(...a.toArray())
  .multiply(new Matrix4().makeRotationAxis(b.clone().sub(a).normalize(), angle))
  .multiply(new Matrix4().makeTranslation(...a.clone().negate().toArray()));

/**
 * The same as hinges, each triangle on a neighbour, starting from the front and the end. The paper stretches a little on
 * the way, which flat triangles can't, so the angles share out what is left as small gaps.
 */
export function hinges(M, moments) {
  const { P, T, edges } = M;
  const lie = P.map(([s, t]) => v3([1 - s, t, 0])), centre = (t) => T[t].reduce((o, v) => o.add(lie[v]), v3([0, 0, 0])).divideScalar(3);
  const front = (i) => P[i][0] < 1e-9 && P[i][1] <= 1 + 1e-9, end = (i) => Math.abs(P[i][0] - (P[i][1] - 1)) < 1e-9;
  const tree = [], seen = new Set(), tied = new Set();
  for (const e of edges) for (const [on, holds] of [['front', front], ['end', end]]) {
    if (e.t.length > 1 || !e.e.every(holds)) continue;
    if (seen.has(e.t[0])) continue;
    seen.add(e.t[0]);
    tied.add(e);
    tree.push({ t: e.t[0], on, e: e.e });
  }
  for (const { t } of tree) for (const e of edges) {
    if (!e.t.includes(t) || e.t.length < 2) continue;
    const to = e.t.find((x) => x !== t);
    if (seen.has(to)) continue;
    seen.add(to);
    tied.add(e);
    tree.push({ t: to, on: t, e: e.e });
  }
  const held = (a) => {
    // The end leans on its middle line, and the front hangs from it and stays level.
    const E = around(v3([0, 2, 0]), v3([1, 2, 0]), 0);
    E.copy(around(v3([0, 2, 0]), v3([1, 2, 0]), -a));
    const F = E.clone().multiply(around(v3([0, 1, 0]), v3([1, 1, 0]), a));
    return { end: E, front: F };
  };
  // A positive angle lifts the triangle towards the front.
  const sign = tree.map(({ t, e }) => Math.sign(lie[e[1]].clone().sub(lie[e[0]]).cross(centre(t).sub(lie[e[0]])).z));
  const places = (turns, a) => {
    const at = { ...held(a) };
    tree.forEach(({ t, on, e }, i) => (at[t] = at[on].clone().multiply(around(lie[e[0]], lie[e[1]], sign[i] * turns[i]))));
    return at;
  };
  const shift = (a) => 1 - Math.cos(a);
  const gaps = (a, near) => (turns) => {
    const at = places(turns, a), out = [];
    const go = (t, i) => lie[i].clone().applyMatrix4(at[t]);
    for (const e of edges) {
      if (tied.has(e)) continue;
      for (const i of e.e) {
        const p = go(e.t[0], i);
        if (e.t.length > 1) out.push(...p.sub(go(e.t[1], i)).toArray());
        else if (e.e.every(front)) out.push(...p.sub(go('front', i)).toArray());
        else if (e.e.every(end)) out.push(...p.sub(go('end', i)).toArray());
        // The middle of the side stays in the middle, and so does the line half way up.
        else if (e.e.every((k) => P[k][0] > 1 - 1e-9)) out.push(2 * p.z);
        else out.push(2 * (p.y - shift(a)));
      }
    }
    for (const t of T.keys()) for (const i of T[t]) { const p = go(t, i); out.push(3 * Math.min(0, p.x), 3 * Math.min(0, p.z)); }
    return [...out, ...Array.from(turns, (v, i) => 0.003 * (v - near[i]))];
  };
  let last = tree.map(() => 0);
  const turns = moments.map(({ a, q }, k) => {
    if (!k) return last;
    // A first guess from where the triangles are.
    const at = { ...held(a) };
    const seat = (t) => basis(v3([q[T[t][0]][0], q[T[t][0]][2] + shift(a), q[T[t][0]][1]]), ...[1, 2].map((n) => v3([q[T[t][n]][0], q[T[t][n]][2], q[T[t][n]][1]]).sub(v3([q[T[t][0]][0], q[T[t][0]][2], q[T[t][0]][1]]))))
      .multiply(basis(lie[T[t][0]], ...[1, 2].map((n) => lie[T[t][n]].clone().sub(lie[T[t][0]]))).invert());
    const guess = tree.map(({ t, on, e }, i) => {
      at[t] = seat(t);
      const rel = at[on].clone().invert().multiply(at[t]);
      const [o, w] = e.map((x) => lie[x]), axis = w.clone().sub(o).normalize();
      const arm = (p) => { const d = p.clone().sub(o); return d.addScaledVector(axis, -d.dot(axis)); };
      const was = arm(centre(t)), now = arm(centre(t).applyMatrix4(rel));
      const turn = sign[i] * Math.atan2(was.clone().cross(now).dot(axis), was.dot(now));
      return turn + 2 * Math.PI * Math.round((last[i] - turn) / (2 * Math.PI));
    });
    last = Array.from(fit(gaps(a, guess), guess, 40));
    return last;
  });
  const off = moments.map(({ a }, k) => Math.max(...gaps(a, turns[k])(turns[k]).map(Math.abs)));
  return { tree: tree.map((b, i) => ({ ...b, rises: centre(b.t), turns: turns.map((x) => x[i]) })), off };
}
if (process.argv[1].endsWith('puff.mjs')) {
  const M = eighth(2), S = puff(M, 24), H = hinges(M, S);
  S.forEach(({ worst }, k) => console.log(k, worst.toFixed(4), 'gap', H.off[k].toFixed(4), k ? 'most turn ' + Math.max(...H.tree.map((b) => Math.abs(b.turns[k] - b.turns[k - 1]) * 57.3)).toFixed(0) : ''));
}
