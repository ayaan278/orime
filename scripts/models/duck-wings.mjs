// Finds how far the duck's wings open while no edge changes length and no layer passes through another.
import { build } from './duck-mesh.mjs';
import { settle } from './settle.mjs';
const on = (V, a, b, u, l) => ({
  s: [0, 1].map((k) => V[a].s[k] * (1 - u) + V[b].s[k] * u),
  t: [0, 1].map((k) => V[a].t[k] * (1 - u) + V[b].t[k] * u),
  l,
});
export function setup(fan, a, cc, r, six) {
  const V0 = build({}).m.V;
  const ex = [
    ...a.map((u) => on(V0, 12, 13, u, 2)),
    ...cc.map((u) => on(V0, 9, 10, u, 0)),
    ...r.map((u) => on(V0, 13, 14, u, 2)),
    ...six.map((u) => on(V0, 14, 9, u, 1)),
  ];
  const M = build({ 2: fan, 4: 5, 8: 5, 9: 5 }, ex);
  const raw = [9, 10, 12, 13, 14, ...ex.map((_, i) => 15 + i)];
  return { M, raw };
}
export const cost =
  ({ M, raw }, f, w, q, B, gap) =>
  (x) => [
    ...M.soft.map((e) => B * M.dihedral(x, e)),
    x[3 * 9 + 1] - f,
    0.5 * (x[3 * 5 + 1] - w),
    3 * x[3 * 9 + 2],
    ...raw.map((i) => 5 * Math.min(0, x[3 * i + 2])),
    ...M.folded.map((e) => q * Math.min(0, M.opening(x, e))),
    ...M.order.map((o) => 5 * q * Math.min(0, M.gapOf(x, o) - gap)),
    ...M.m.V.map((_, i) => 5 * q * Math.min(0, x[3 * i + 1])),
  ];
export function open(S, f, w, B = 0.04) {
  let g = { x: S.M.start };
  for (const q of [0.05, 0.3, 1, 3, 3]) g = settle(g.x, S.M.cons, cost(S, f, w, q, B, 0.0002), 30);
  return g;
}
