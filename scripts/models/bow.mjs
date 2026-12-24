// Soft bends, for forms.
/** A soft bend along a line on the table, in one piece. */
export function bow(p, [a, b]) {
  const z = p.place.clone().invert().elements;
  const over = (q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const hits = p.o.flatMap((q, i) => {
    const r = p.o[(i + 1) % p.o.length];
    if (Math.abs(over(q)) < 1e-9) return [q];
    if (over(q) * over(r) > -1e-12 || Math.abs(over(r)) < 1e-9) return [];
    const t = over(q) / (over(q) - over(r));
    return [[q[0] + t * (r[0] - q[0]), q[1] + t * (r[1] - q[1])]];
  });
  if (hits.length !== 2 || Math.hypot(hits[0][0] - hits[1][0], hits[0][1] - hits[1][1]) < 1e-6) return [];
  return [hits.map((q) => [z[0] * q[0] + z[4] * q[1] + z[12], z[1] * q[0] + z[5] * q[1] + z[13]])];
}
