// How the packet of a blow-up rabbit fills with air. Its belly and its back stay flat between a few folds. The two sides
// are folded in between them and have to buckle on the way out, as real paper does. So they are cut into small triangles,
// and this finds places for them where the paper stretches as little as it can. One half is enough, by symmetry.
import { Matrix4, Vector3 } from 'three';
import { around, bite, fit } from './puff.mjs';
import { basis } from './pull.mjs';

const u = 0.125, T = Math.tan(Math.PI / 8);
/** On the packet, from its middle line to the side and from the hole to the point: where the ears fold out, and its widest place. */
export const B = T / (2 * (1 + T));
/** Where the sides can bend on the middle line. */
const JOINTS = [0.0654, 0.2006, 0.2299, 0.2774];
const wide = { high: (y) => Math.min(y, u, 0.5 - y), low: (y) => Math.min(y, T * (0.5 - y)) };

/**
 * The mesh of one side: `high` belongs to the belly, `low` to the back. They share the middle line. Every triangle reaches
 * from there to a corner of a flat part. More points along the flat parts would only hold the paper stiffer.
 */
export function mesh() {
  const P = [0, ...JOINTS, 0.5].map((y) => ({ side: 'mid', x: 0, y, edge: false }));
  const last = P.length - 1, half = P.findIndex(({ y }) => y > 0.25 - 1e-9);
  const corner = (side, x, y) => P.push({ side, x, y, edge: true }) - 1;
  const [low, high, wing] = [corner('high', u, u), corner('high', u, 3 * u), corner('low', B, B)];
  const fan = (side, tip, a, b) => Array.from({ length: b - a }, (_, i) => ({ side, v: [a + i, tip, a + i + 1] }));
  const T3 = [...fan('high', low, 0, half), { side: 'high', v: [low, high, half] }, ...fan('high', high, half, last), ...fan('low', wing, 0, last)];
  const joins = new Map();
  T3.forEach(({ v }, t) => v.forEach((a, k) => {
    const e = [a, v[(k + 1) % 3]].sort((x, y) => x - y), key = e.join();
    joins.set(key, { e, t: [...(joins.get(key)?.t ?? []), t] });
  }));
  const edges = [...joins.values()].map(({ e, t }) => ({ e, t, long: Math.hypot(P[e[0]].x - P[e[1]].x, P[e[0]].y - P[e[1]].y) }));
  return { P, T: T3, edges };
}

const add3 = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) + 1e-15; return a.map((v) => v / l); };
const spin = (p, o, w, angle) => {
  const d = add3(p, o, -1), c = Math.cos(angle), s = Math.sin(angle), x = cross(w, d), k = dot(w, d) * (1 - c);
  return [0, 1, 2].map((i) => o[i] + d[i] * c + x[i] * s + w[i] * k);
};
/** The four angles that place every flat part: the belly's two ends, the slope of the back, and how far the face hangs from it. */
export function parts([far, near, slope, brow]) {
  const belly = ([x, y]) => (y > 3 * u ? [x, 3 * u + (y - 3 * u) * Math.cos(far), (y - 3 * u) * Math.sin(far)]
    : y < u ? [x, u - (u - y) * Math.cos(near), (u - y) * Math.sin(near)] : [x, y, 0]);
  const [, ay, az] = belly([0, 0.5]);
  const along = (a, l, y, z) => [y - l * Math.cos(a), z + l * Math.sin(a)];
  const back = ([x, y]) => {
    const top = along(slope, 0.5 - Math.max(y, B), ay, az);
    return [x, ...(y < B ? along(slope - brow, B - y, ...top) : top)];
  };
  return { belly, back };
}
const ANGLES = 4;
/** How stiff the bends are, how strongly each moment leans towards its neighbours, and how much facing the same way counts. */
const SOFT = 0.001, PULL = 0.5, FACE = 0.002;
/** The same for the angles, how often they settle, and how much it counts when triangles meet: strangers, and those that share a point. */
const EVEN = 0.025, ROUNDS = 200, APART = 10, NEAR = 2;
/** How much the small pieces count for the pace, and how fast it goes through where triangles are in each other's way. */
const PIECES = 0.1, POP = 0.05;

function swell(M) {
  const { P, T: tri, edges } = M;
  const free = P.flatMap((p, i) => (p.edge || p.y < 1e-9 || p.y > 0.5 - 1e-9 ? [] : [0, 1, 2].filter((c) => true).map((c) => [i, c])));
  const whole = (x) => {
    const g = parts(x);
    const q = P.map((p) => (p.side === 'low' ? g.back([p.x, p.y]) : g.belly([p.x, p.y])));
    free.forEach(([i, c], k) => (q[i][c] = x[ANGLES + k]));
    return { q, g };
  };
  const shell = [];
  const cell = (name, up, ...v) => shell.push({ name, up, v });
  cell('belly', -1, [0, 0], [u, u], [0, u]); cell('belly', -1, [0, u], [u, u], [u, 3 * u]); cell('belly', -1, [0, u], [u, 3 * u], [0, 3 * u]); cell('belly', -1, [0, 3 * u], [u, 3 * u], [0, 0.5]);
  cell('back', 1, [0, 0], [B, B], [0, B]); cell('back', 1, [0, B], [B, B], [0, 0.5]);
  const bulk = (a, b, c) => ((a[0] + b[0] + c[0]) / 6) * cross(add3(b, a, -1), add3(c, a, -1))[0];
  const volume = ({ q, g }) => shell.reduce((s, { name, up, v }) => s + up * bulk(...v.map((p) => g[name](p))), 0)
    + tri.reduce((s, { side, v }) => {
      const [a, b, c] = v, turn = Math.sign((P[b].x - P[a].x) * (P[c].y - P[a].y) - (P[b].y - P[a].y) * (P[c].x - P[a].x));
      return s + turn * (side === 'high' ? 1 : -1) * bulk(q[a], q[b], q[c]);
    }, 0);
  const bends = edges.filter(({ t }) => t.length === 2).map(({ e, t }) => ({ v: [...e, ...t.map((k) => tri[k].v.find((v) => !e.includes(v)))], mid: e.every((i) => P[i].x < 1e-9) }));
  const normal = (a, b, c) => unit(cross(add3(b, a, -1), add3(c, a, -1)));
  const errors = (goal) => (x) => {
    const { q, g } = whole(x);
    const hole = add3(g.back([0, 0]), g.belly([0, 0]), -1);
    return [
      ...hole.map((v) => 3 * v),
      ...edges.map(({ e: [i, j], long }) => Math.hypot(...add3(q[i], q[j], -1)) - long),
      ...q.map((p) => 3 * Math.min(0, p[0])), ...q.map((p) => 3 * Math.min(0, p[2])),
      ...x.slice(0, ANGLES).map((a) => Math.min(0, a)),
      ...bends.map(({ v: [i, j, k, l], mid }) => { const m = normal(q[i], q[j], q[k]), n = normal(q[j], q[i], q[l]); return (mid ? 0.1 : 1) * goal.soft * Math.hypot(...add3(m, n, -1)); }),
      ...(goal.apart ?? []).map(([i, j, t]) => 4 * bite(q[i], q[j], ...tri[t].v.map((n) => q[n]))),
      ...(goal.facing ?? []).flatMap((m, t) => { const n = normal(...tri[t].v.map((i) => q[i])); return n.map((w, i) => FACE * (w - m[i])); }),
      goal.push * (goal.volume - volume({ q, g })),
      ...(goal.near ? Array.from(x, (v, i) => goal.pull * (i < ANGLES ? 0.15 : 1) * (v - goal.near[i])) : []),
    ];
  };
  const normals = (x) => { const { q } = whole(x); return tri.map(({ v: [a, b, c] }) => normal(q[a], q[b], q[c])); };
  const stretch = (x) => { const { q, g } = whole(x); return Math.max(Math.hypot(...add3(g.back([0, 0]), g.belly([0, 0]), -1)), ...edges.map(({ e: [i, j], long }) => Math.abs(Math.hypot(...add3(q[i], q[j], -1)) - long))); };
  const flat = Float64Array.from([...Array(ANGLES).fill(0), ...free.map(([i, c]) => [P[i].x, P[i].y, 0][c])]);
  // Every edge that could run through a triangle, and the ones that do.
  const pairs = edges.flatMap(({ e: [i, j] }) => tri.flatMap(({ v }, t) => (v.includes(i) || v.includes(j) ? [] : [[i, j, t]])));
  const clashes = (x) => { const { q } = whole(x); return pairs.filter(([i, j, t]) => bite(q[i], q[j], ...tri[t].v.map((n) => q[n])) > 0.0004); };
  return { errors, clashes, normals, stretch, whole, volume: (x) => volume(whole(x)), flat, free };
}
/** Every moment from the flat packet to the full rabbit. */
export function moments(M, steps, rounds = 14) {
  const { P } = M;
  const S = swell(M);
  // The sides start folded in between belly and back, like two links with a joint. Keep that joint inside for as long as
  // it bends at all, then nothing has to pass through anything.
  const tucked = (angles) => {
    const { belly, back } = parts(angles), q = new Map();
    const joint = (y) => {
      const a = wide.high(y), b = wide.low(y), p = belly([a, y]), r = back([b, y]), way = add3(r, p, -1), D = Math.hypot(...way);
      if (D < 1e-9) return p;
      const along = unit(way), far = (D * D + a * a - b * b) / (2 * D), high = Math.sqrt(Math.max(0, a * a - far * far));
      const t = high > 0 ? far : (D * a) / (a + b);
      const inward = unit(add3([-1, 0, 0], along, along[0]));
      return add3(add3(p, along, t), inward, high);
    };
    P.forEach((p, i) => {
      const m = joint(p.y), w = wide[p.side]?.(p.y);
      q.set(i, w ? add3(m, add3((p.side === 'high' ? belly : back)([w, p.y]), m, -1), p.x / w) : m);
    });
    return Float64Array.from([...angles, ...S.free.map(([i, c]) => q.get(i)[c])]);
  };
  const FULL = [50, 86, 29, 107].map((a) => (a * Math.PI) / 180);
  let full = tucked(FULL);
  for (const push of [0.1, 0.3, 1]) full = fit(S.errors({ soft: 0.003, push, volume: 0.012 }), full, 60);
  const mix = (a, b) => Float64Array.from(a, (v, i) => (v + b[i]) / 2);
  // Start with a few moments on the way there. Let each lean towards its neighbours until the paper hardly stretches, then
  // put new ones in between.
  let at = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (k === 0 ? S.flat : k === 8 ? full : tucked(Array.from(full.slice(0, ANGLES), (a) => (a * k) / 8))));
  const settle = (n, careful) => {
    for (let r = 0; r < n; r++) for (let k = 1; k < at.length - 1; k++) {
      const near = mix(at[k - 1], at[k + 1]), turned = [S.normals(at[k - 1]), S.normals(at[k + 1])];
      const goal = { soft: SOFT, push: 0, volume: 0, pull: PULL, near, facing: turned[0].map((a, t) => a.map((w, i) => (w + turned[1][t][i]) / 2)) };
      if (!careful) { at[k] = fit(S.errors(goal), mix(near, at[k]), 8); continue; }
      // Keep the triangles out of each other. What ran into something before stays on the list.
      for (let t = 0; t < 3; t++) {
        const found = S.clashes(at[k]).filter((c) => !lists[k].includes(c));
        if (t && !found.length) break;
        lists[k].push(...found);
        at[k] = fit(S.errors({ ...goal, apart: lists[k] }), t ? at[k] : mix(near, at[k]), 8);
      }
    }
  };
  // Then spread them out again, so that every step on the way is equally long.
  const spread = (count) => {
    const long = at.map((x, k) => (k ? Math.hypot(...x.map((v, i) => (i < ANGLES ? 0.15 : 1) * (v - at[k - 1][i]))) : 0));
    const gone = long.map(((s) => (v) => (s += v))(0));
    at = Array.from({ length: count + 1 }, (_, n) => {
      if (n === 0 || n === count) return at.at(n && -1);
      const want = (gone.at(-1) * n) / count, k = gone.findIndex((v) => v >= want), t = (want - gone[k - 1]) / long[k];
      return Float64Array.from(at[k], (v, i) => at[k - 1][i] + t * (v - at[k - 1][i]));
    });
  };
  const lists = Array.from({ length: steps + 1 }, () => []);
  settle(8, true);
  while (at.length - 1 < steps) {
    spread(Math.min(steps, 2 * (at.length - 1)));
    settle(rounds, true);
  }
  spread(steps);
  settle(2, true);
  settle(20, true);
  return { S, at };
}
const v3 = (a) => new Vector3(...a);
const lean = ([y, z], angle, from) => new Matrix4().makeTranslation(0, y, z).multiply(new Matrix4().makeRotationX(angle)).multiply(new Matrix4().makeTranslation(0, -from, 0));
/** The flat parts as places in space, for a packet that lies on the table. */
export function held([far, near, slope, brow]) {
  const { belly, back } = parts([far, near, slope, brow]);
  const yz = ([, y, z]) => [y, z];
  return {
    face: new Matrix4(), 'far end': lean([3 * u, 0], far, 3 * u), 'near end': lean([u, 0], -near, u),
    back: lean(yz(belly([0, 0.5])), -slope, 0.5), brow: lean(yz(back([0, B])), brow - slope, B),
  };
}
/** The flat part that holds an edge of the mesh, if one does. */
const holder = (P, e) => {
  const [a, b] = e.map((i) => P[i]);
  const side = a.side === 'mid' ? b.side : a.side, y = (a.y + b.y) / 2;
  const on = (p) => p.edge || p.y < 1e-9 || p.y > 0.5 - 1e-9;
  if (!on(a) || !on(b) || side === 'mid') return undefined;
  return side === 'low' ? (y < B ? 'brow' : 'back') : y < u - 1e-9 ? 'near end' : y > 3 * u + 1e-9 ? 'far end' : 'face';
};
/**
 * Each small triangle on a neighbour, starting from the flat parts. The paper stretches a little on the way, which flat
 * triangles can't, so the angles share out what is left as small gaps.
 */
export function hinges({ P, T: tri, edges }, { S, at }) {
  const lie = P.map(({ x, y }) => v3([x, y, 0])), centre = (t) => tri[t].v.reduce((o, i) => o.add(lie[i]), new Vector3()).divideScalar(3);
  const tree = [], seen = new Set(), tied = new Set();
  for (const e of edges) {
    const on = e.t.length === 1 && holder(P, e.e);
    if (!on || seen.has(e.t[0])) continue;
    seen.add(e.t[0]); tied.add(e);
    tree.push({ t: e.t[0], on, e: e.e });
  }
  for (const { t } of tree) for (const e of edges) {
    if (!e.t.includes(t) || e.t.length < 2) continue;
    const to = e.t.find((x) => x !== t);
    if (seen.has(to)) continue;
    seen.add(to); tied.add(e);
    tree.push({ t: to, on: t, e: e.e });
  }
  const sign = tree.map(({ t, e }) => Math.sign(lie[e[1]].clone().sub(lie[e[0]]).cross(centre(t).sub(lie[e[0]])).z));
  const places = (z) => {
    const m = held(z);
    tree.forEach(({ t, on, e }, i) => (m[t] = m[on].clone().multiply(around(lie[e[0]], lie[e[1]], sign[i] * z[ANGLES + i]))));
    return m;
  };
  const spots = (m) => tri.map(({ v }, t) => v.map((i) => lie[i].clone().applyMatrix4(m[t])));
  /** How far the paper comes apart at every edge that no angle takes care of. */
  const gaps = (z) => {
    const m = places(z), out = [];
    const go = (t, i) => lie[i].clone().applyMatrix4(m[t]);
    for (const e of edges) {
      if (tied.has(e)) continue;
      for (const i of e.e) out.push(...go(e.t[0], i).sub(go(e.t[1] ?? holder(P, e.e), i)).toArray());
    }
    const nose = v3(parts(z).back([0, 0])).sub(v3(parts(z).belly([0, 0])));
    const q = spots(m);
    for (const p of q.flat()) out.push(3 * Math.min(0, p.x), 3 * Math.min(0, p.z));
    return { out: [...out, ...nose.toArray().map((v) => 3 * v)], q };
  };
  // Which edge of one triangle could run through another. Neighbours count too, where a small gap lies between them.
  const joined = new Set(tree.flatMap(({ t, on }) => [`${t} ${on}`, `${on} ${t}`]));
  const pairs = tri.flatMap((_, i) => tri.flatMap((_, j) => (i === j || joined.has(`${i} ${j}`) ? [] : [[0, 1], [1, 2], [2, 0]].map(([a, b]) => [i, a, b, j, tri[j].v.includes(tri[i].v[a]) || tri[j].v.includes(tri[i].v[b]) ? NEAR : APART]))));
  const through = (q, [i, a, b, j]) => bite(q[i][a].toArray(), q[i][b].toArray(), ...q[j].map((p) => p.toArray()));
  let last = tree.map(() => 0);
  // A first guess from where the triangles are.
  let path = at.map((x, k) => {
    if (!k) return Float64Array.from([...x.slice(0, ANGLES), ...last]);
    const { q } = S.whole(x), m = held(x);
    const sit = (t) => { const [a, b, c] = tri[t].v, f = (o) => basis(o(a), o(b).sub(o(a)), o(c).sub(o(a))); return f((i) => v3(q[i])).multiply(f((i) => lie[i].clone()).invert()); };
    last = tree.map(({ t, on, e }, i) => {
      m[t] = sit(t);
      const rel = m[on].clone().invert().multiply(m[t]), o = lie[e[0]], axis = lie[e[1]].clone().sub(o).normalize();
      const arm = (p) => { const d = p.clone().sub(o); return d.addScaledVector(axis, -d.dot(axis)); };
      const was = arm(centre(t)), now = arm(centre(t).applyMatrix4(rel));
      const turn = sign[i] * Math.atan2(was.clone().cross(now).dot(axis), was.dot(now));
      return turn + 2 * Math.PI * Math.round((last[i] - turn) / (2 * Math.PI));
    });
    return Float64Array.from([...x.slice(0, ANGLES), ...last]);
  });
  // Then the angles find their own way: as even as they can be, with the smallest gaps, and nothing running through anything.
  const lists = path.map(() => new Set());
  for (let r = 0; r < ROUNDS; r++) for (let k = path.length - 1; k > 0; k--) {
    const next = path[k + 1] ?? path[k], near = path[k].map((_, i) => (k + 1 < path.length ? (path[k - 1][i] + next[i]) / 2 : path[k][i]));
    // Half way to its neighbours counts as well, since the paper moves evenly from one moment to the next.
    const half = (z) => [path[k - 1], path[k + 1]].filter(Boolean).map((w) => z.map((v, i) => (v + w[i]) / 2));
    for (const z of [path[k], ...half(path[k])]) { const { q } = gaps(z); pairs.forEach((c, n) => { if (through(q, c) > 0.0002) [k - 1, k, k + 1].forEach((m) => lists[m]?.add(n)); }); }
    const mine = [...lists[k]].map((n) => pairs[n]);
    path[k] = fit((z) => {
      const g = gaps(z), clear = (q) => mine.map((c) => c[4] * through(q, c));
      return [...g.out, ...clear(g.q), ...(mine.length ? half(z).flatMap((w) => clear(gaps(w).q)) : []), ...Array.from(z, (v, i) => EVEN * (v - near[i]))];
    }, path[k], 4);
  }
  // The same way again, at an even pace for the whole body, however much its small pieces move on the way. Where the sides
  // are squeezed so much that two small pieces touch, they pop through in a blink, as paper does.
  const tight = path.map((z, k) => k > 0 && [0.1, 0.3, 0.5, 0.7, 0.9].some((f) => {
    const { q } = gaps(z.map((v, i) => path[k - 1][i] + f * (v - path[k - 1][i])));
    return pairs.some((c) => through(q, c) > 0.001);
  }));
  const long = path.map((z, k) => (k ? Math.hypot(...z.map((v, i) => (i < ANGLES ? 1 : PIECES) * (v - path[k - 1][i]))) * (tight[k] ? POP : 1) : 0));
  const gone = long.map(((s) => (v) => (s += v))(0));
  path = path.map((z, n) => {
    if (n === 0 || n === path.length - 1) return z;
    const want = (gone.at(-1) * n) / (path.length - 1), k = gone.findIndex((v) => v >= want), t = (want - gone[k - 1]) / long[k];
    return path[k].map((v, i) => path[k - 1][i] + t * (v - path[k - 1][i]));
  });
  const off = path.map((z) => Math.max(...gaps(z).out.map(Math.abs)));
  const clash = path.map((z) => { const { q } = gaps(z); return pairs.filter((c) => through(q, c) > 0.0008).length; });
  return { off, clash, angles: path.map((z) => Array.from(z.slice(0, ANGLES))), tree: tree.map((b, i) => ({ ...b, rises: centre(b.t), turns: path.map((x) => x[ANGLES + i]) })) };
}
if (process.argv[1].endsWith('swell.mjs')) {
  const M = mesh(), { S, at } = moments(M, 32);
  at.forEach((x, k) => console.log(k, 'clash', S.clashes(x).length, 'volume', S.volume(x).toFixed(5), 'stretch', S.stretch(x).toFixed(4), 'angles', Array.from(x.slice(0, 4), (a) => (a * 57.3).toFixed(0)).join(' '), 'jump', k ? Math.max(...x.slice(4).map((v, i) => Math.abs(v - at[k - 1][i + 4]))).toFixed(4) : ''));
}
if (process.argv[1].endsWith('swell.mjs')) {
  const M = mesh(), H = hinges(M, moments(M, 32));
  console.log('gaps', H.off.map((v) => v.toFixed(4)).join(' '));
  console.log('most turn', Math.max(...H.tree.flatMap(({ turns }) => turns.map((v, k) => (k ? Math.abs(v - turns[k - 1]) * 57.3 : 0)))).toFixed(0));
}
