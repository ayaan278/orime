// Moves points towards a goal while every length stays what it is.
// Constrained least squares: keep every edge its length, pull towards targets, keep soft bends small.
export function solveKKT(J, A, r, c, mu = 1e-7) {
  // min |J d + r|^2 + mu|d|^2  s.t. A d = -c
  const n = J[0].length,
    m = A.length,
    N = n + m;
  const K = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let q = 0; q < J.length; q++) s += J[q][i] * J[q][j];
      K[i][j] = K[j][i] = s;
    }
    K[i][i] += mu;
    let g = 0;
    for (let q = 0; q < J.length; q++) g -= J[q][i] * r[q];
    K[i][N] = g;
  }
  for (let a = 0; a < m; a++) {
    for (let i = 0; i < n; i++) K[n + a][i] = K[i][n + a] = A[a][i];
    K[n + a][n + a] = -1e-10;
    K[n + a][N] = -c[a];
  }
  for (let i = 0; i < N; i++) {
    let p = i;
    for (let j = i + 1; j < N; j++) if (Math.abs(K[j][i]) > Math.abs(K[p][i])) p = j;
    [K[i], K[p]] = [K[p], K[i]];
    const v = K[i][i] || 1e-14;
    for (let j = i + 1; j < N; j++) {
      const f = K[j][i] / v;
      if (f) for (let k = i; k <= N; k++) K[j][k] -= f * K[i][k];
    }
  }
  const x = new Float64Array(N);
  for (let i = N - 1; i >= 0; i--) {
    let s = K[i][N];
    for (let j = i + 1; j < N; j++) s -= K[i][j] * x[j];
    x[i] = s / (K[i][i] || 1e-14);
  }
  return x.slice(0, n);
}
const jac = (f, x) => {
  const b = f(x);
  const J = b.map(() => new Float64Array(x.length));
  const y = Float64Array.from(x);
  for (let i = 0; i < x.length; i++) {
    const e = 1e-6;
    y[i] += e;
    const q = f(y);
    y[i] -= 2 * e;
    const w = f(y);
    y[i] += e;
    for (let k = 0; k < b.length; k++) J[k][i] = (q[k] - w[k]) / (2 * e);
  }
  return J;
};
export function settle(x0, cons, res, it = 40) {
  let x = Float64Array.from(x0);
  for (let k = 0; k < it; k++) {
    const c = cons(x),
      r = res(x);
    const d = solveKKT(jac(res, x), jac(cons, x), r, c);
    const big = Math.max(...d.map(Math.abs));
    const s = Math.min(1, 0.04 / big);
    for (let i = 0; i < x.length; i++) x[i] += s * d[i];
    if (big < 1e-9) break;
  }
  const c = cons(x);
  return { x, err: Math.max(...c.map(Math.abs)), cost: res(x).reduce((s, v) => s + v * v, 0) };
}
