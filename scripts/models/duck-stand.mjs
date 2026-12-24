// The duck's last step: stand it up and open its wings.
import { k } from './duck.mjs';
import { setup, open, cost } from './duck-wings.mjs';
import { settle } from './settle.mjs';
import { bodies } from './pose.mjs';
import { around } from './hinge.mjs';
import { D } from './kit.mjs';
const N = 24,
  S = setup(5, [], [0.5, 0.75], [], [0.35, 0.65]);
const { m, cons, soft } = S.M;
const { V, T } = m;
const c = 0.5;
const xs = [];
let g = open(S, 0.12, 0.1);
for (let i = N; i > 0; i--) {
  const p = i / N;
  g = settle(g.x, cons, cost(S, 0.12 * p, 0.1 * p, 3, 0.04, 0.0002 * p), 40);
  xs[i] = g.x;
}
xs[0] = Float64Array.from(V.flatMap((v) => [v.t[0], 0, v.t[1] - 0.5]));
const cut = soft;
const groups = []; // join triangles over bends that stay flat
const par = T.map((_, i) => i);
const root = (i) => (par[i] === i ? i : root(par[i]));
soft
  .filter((e) => !cut.includes(e))
  .forEach((e) => {
    par[root(e.t[0])] = root(e.t[1]);
  });
T.forEach((_, i) => {
  const r = root(i);
  (groups[r] ??= []).push(i);
});
const G = groups.filter(Boolean);
const keel = [
  [0, c],
  [1, c],
];
const whole = (p) => around(keel, (p * Math.PI) / 2);
const rootG = G.findIndex((g) => g.some((t) => [2, 7].every((v) => T[t].v.includes(v))));
const lo = bodies(m, G, xs, whole, rootG, keel, [c, c + 0.2], 'far', 1),
  hi = bodies(m, G, xs, whole, rootG, keel, [c, c + 0.2], 'near', -1);
const flip = ([x, y]) => [1 - y, 1 - x];
const bend = cut.map((e) => [V[e.a].s, V[e.b].s]);
const ps = k.pieces();
const lv =
  (Math.max(...ps.filter((p) => !p.is('front')).map((p) => p.layer)) +
    Math.min(...ps.filter((p) => p.is('front')).map((p) => p.layer))) /
  2;
const B = (o, front) =>
  o.out.map(({ takesSheet, group, ...b }) => ({
    ...b,
    pick: (p) => p.is('front') === front && takesSheet(front ? flip(p.sc) : p.sc),
  }));
k.form({
  id: 'stand',
  caption: 'Stand it up and gently open both wings, until it stands on them.',
  arrow: 'open',
  level: [lv, lv],
  bends: [...bend, ...bend.map((l) => l.map(flip))],
  bodies: [{ id: 'whole', virtual: true, line: keel, rises: [c, c + 0.2], turn: 90 }, ...B(lo, false), ...B(hi, true)],
  grips: [{ at: [0.63, 0.504], pick: (p) => p.is('front') }],
});
k.save('duck.json');
