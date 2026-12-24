// A point folded over a strip, then the strip folded in half along its middle, with the point on the outside. Pulling the
// point away from the strip moves the fold: the old crease opens and a new one closes, in both halves at once. Everything
// stays flat between the creases, and the two halves mirror each other, so each place can be worked out exactly.
import { Matrix4, Vector3 } from 'three';
import { D } from './kit.mjs';

const v = (a) => new Vector3(...a);
/** Two directions from a point, as a place for a flat part. */
const basis = (at, a, b) => {
  const x = a.clone().normalize(), z = a.clone().cross(b).normalize();
  return new Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(at);
};
export const dir = (deg) => [Math.cos(deg / D), Math.sin(deg / D)];
const flat = (deg) => v([...dir(deg), 0]);
export const from = (o, deg, l = 1) => [o[0] + dir(deg)[0] * l, o[1] + dir(deg)[1] * l];

/**
 * Where the parts of one pull are, in space. `at` is the point on the middle fold where the two creases meet. `along` runs
 * from there down the strip, and `low` and `high` lie in its two halves, square to `along`.
 * `lift` is the angle between the strip and the point, and `crease` is where the new crease runs, both in degrees. `facing`
 * is 1 or -1, and says which side is outside while the halves still lie together.
 */
export function pulled({ at, along, low, high }, lift, crease) {
  const away = low.clone().add(high).normalize().negate();
  const mix = (a, b, deg) => a.clone().multiplyScalar(Math.cos(deg / D)).addScaledVector(b, Math.sin(deg / D));
  const point = mix(along, away, lift);
  const half = (inner, other, facing) => {
    const p = mix(along, inner, crease);
    // The old crease stays square to the point's middle and keeps its angle to the new crease. Of the two places it can
    // be, take the one on the outside.
    const c = Math.cos((90 - crease) / D), pn = p.dot(point);
    const n = p.clone().cross(point);
    const s = n.lengthSq();
    const base = p.clone().multiplyScalar(c / s).addScaledVector(point, (-c * pn) / s);
    const t = Math.sqrt(Math.max(0, 1 - base.lengthSq()) / s);
    const outside = inner.clone().sub(other).lengthSq() > 1e-12 ? inner.clone().sub(other) : along.clone().cross(inner).multiplyScalar(facing);
    const [q, r] = [1, -1].map((k) => base.clone().addScaledVector(n, k * t));
    return { p, q: q.dot(outside) >= r.dot(outside) ? q : r };
  };
  return { point, half };
}
export { basis, flat, v };

/** The hinge angle of a child on its parent, both as places in space for paper that lies on the table. */
export function angle(parent, child, [a, b], rises) {
  const rel = parent.clone().invert().multiply(child);
  const o = v([...a, 0]), u = v([...b, 0]).sub(o).normalize();
  const arm = (p) => {
    const q = p.clone().sub(o);
    return q.addScaledVector(u, -q.dot(u));
  };
  const was = arm(v([...rises, 0])), now = arm(v([...rises, 0]).applyMatrix4(rel));
  const off = v([...a, 0]).applyMatrix4(rel).distanceTo(o) + v([...b, 0]).applyMatrix4(rel).distanceTo(v([...b, 0]));
  if (off > 1e-6) throw new Error(`a hinge comes apart by ${off}`);
  return Math.atan2(now.z, now.dot(was) / was.length()) * D;
}
/** Angles without jumps from 180 to -180, starting from the one nearest `start`. */
export const unwrap = (list, start = 0) => {
  let last = start;
  return list.map((x) => (last = x - 360 * Math.round((x - last) / 360)));
};
