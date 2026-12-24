// Turning around a line on the table, and a small solver for angles that depend on each other.
import { Matrix4, Vector3 } from 'three';
import { side } from '../../src/fold/geometry.ts';
export const around = ([a, b], ang) => {
  const ax = new Vector3(b[0] - a[0], b[1] - a[1], 0).normalize();
  return new Matrix4()
    .makeTranslation(a[0], a[1], 0)
    .multiply(new Matrix4().makeRotationAxis(ax, ang))
    .multiply(new Matrix4().makeTranslation(-a[0], -a[1], 0));
};
export const hinge = (line, rises, deg) => around(line, (Math.sign(side(line, rises)) * deg * Math.PI) / 180);
// Newton least squares. f(x)->residual array
export function newton(f, x0, it = 60) {
  let x = [...x0];
  for (let k = 0; k < it; k++) {
    const r = f(x),
      n = x.length;
    const J = x.map((_, i) => {
      const y = [...x];
      y[i] += 1e-5;
      const s = f(y);
      return s.map((v, j) => (v - r[j]) / 1e-5);
    });
    const A = J.map((a) => J.map((b) => a.reduce((s, v, j) => s + v * b[j], 0))),
      g = J.map((a) => -a.reduce((s, v, j) => s + v * r[j], 0));
    for (let i = 0; i < n; i++) A[i][i] += 1e-12;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      [A[i], A[p]] = [A[p], A[i]];
      [g[i], g[p]] = [g[p], g[i]];
      for (let j = i + 1; j < n; j++) {
        const m = A[j][i] / A[i][i];
        for (let c = i; c < n; c++) A[j][c] -= m * A[i][c];
        g[j] -= m * g[i];
      }
    }
    const d = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      d[i] = (g[i] - A[i].slice(i + 1).reduce((s, v, j) => s + v * d[i + 1 + j], 0)) / A[i][i];
    }
    const big = Math.max(...d.map(Math.abs));
    const sc = big > 15 ? 15 / big : 1;
    x = x.map((v, i) => v + d[i] * sc);
    if (big < 1e-11) break;
  }
  const e = Math.hypot(...f(x));
  return { x, e };
}
export const at = (M, p) => new Vector3(p[0], p[1], 0).applyMatrix4(M).toArray();
export const diff = (a, b) => a.map((v, i) => v - b[i]);
const t2 = (d) => Math.tan((d * Math.PI) / 360);
