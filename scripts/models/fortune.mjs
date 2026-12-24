// The traditional fortune teller, also known as a salt cellar. All its moving parts are flat triangles around the middle,
// so every place it can be in follows from how far its four tips are apart.
import { Matrix4, Vector3 } from 'three';
import { Kit, D } from './kit.mjs';
import { angle, basis, unwrap, v } from './pull.mjs';

const V = 'valley';
const k = new Kit({
  name: 'Fortune teller',
  level: 'Easy',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#e0719a' },
  intro: 'Lay a square sheet in front of you, coloured side down.',
  finish: 'Pick a number! You made a fortune teller. Write your fortunes under the flaps.',
  tap: 'Tap it to open and close it.',
  ending: 'snap',
});
const c = 0.5, q = 0.25;
const M = [c, c];
const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const ways = [[1, 0], [0, 1], [-1, 0], [0, -1]];
k.add({ id: 'corner-one', type: 'crease', caption: 'Bring the near left corner up to the far right corner. Press, then open it.', folds: [{ line: [[0, 1], [1, 0]], moving: [0.1, 0.1], fold: V }] });
k.add({ id: 'corner-two', type: 'crease', caption: 'Do the same with the other two corners. Where the lines cross is the middle.', folds: [{ line: [[0, 0], [1, 1]], moving: [0.9, 0.1], fold: V }] });
k.add({ id: 'envelope', type: 'fold', caption: 'Fold all four corners in to the middle, like an envelope.', folds: corners.map(([x, y]) => ({ line: [[c + x * c, c], [c, c + y * c]], moving: [c + x * 0.45, c + y * 0.45], fold: V })) });
k.add({ id: 'over', type: 'turn', caption: 'Turn it over.', axis: [[c, 0], [c, 1]] });
k.add({ id: 'smaller', type: 'fold', caption: 'Fold the four new corners in to the middle too. This is the side with the numbers.', folds: ways.map(([x, y]) => {
  const at = (s) => [c + x * q - y * s, c + y * q + x * s];
  return { line: [at(-0.5), at(0.5)], moving: [c + x * 0.45, c + y * 0.45], fold: V };
}) });
k.add({ id: 'half-up', type: 'crease', caption: 'Bring the near edge up to the far edge. Press well, then open it.', folds: [{ line: [[0, c], [1, c]], moving: [c, 0.3], fold: V }] });
k.add({ id: 'half-across', type: 'crease', caption: 'Now the left edge over to the right. Press well, then open it.', folds: [{ line: [[c, 0], [c, 1]], moving: [0.3, c], fold: V }] });

/** Each eighth of the small square: the middle of a side, and the corner next to it. They follow each other round. */
const EIGHTHS = ways.flatMap((w, i) => {
  const before = corners[(i + 3) % 4], after = corners[i];
  return [{ side: i, corner: (i + 3) % 4, w, k: before }, { side: i, corner: i, w, k: after }];
});
const sideAt = (w) => [c + w[0] * q, c + w[1] * q], cornerAt = (e) => [c + e[0] * q, c + e[1] * q];
/**
 * Where everything is when the tips point this way from the middle: `x` and `y` along the table, and the rest up. The sides
 * follow, because the angle between a side and a tip never changes.
 */
function places(x, y) {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  // A side in the direction of x rises until it is 45 degrees from both its tips.
  const rise = (a) => Math.atan2(z, a) - Math.acos(Math.min(1, Math.SQRT1_2 / Math.hypot(a, z)));
  const up = [rise(x), rise(y)];
  const tips = corners.map(([a, b]) => v([a * x, b * y, z]).multiplyScalar(q * Math.SQRT2));
  const sides = ways.map(([a, b], i) => v([a * Math.cos(up[i % 2]), b * Math.cos(up[i % 2]), Math.sin(up[i % 2])]).multiplyScalar(q));
  const o = v([c, c, 0]);
  const g = {};
  EIGHTHS.forEach((e, i) => {
    const m = sides[e.side], t = tips[e.corner];
    const lay = (a, b, p) => basis(v([...p, 0]), v([...a, 0]), v([...b, 0])).invert();
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const S = sideAt(e.w), K = cornerAt(e.k);
    // `basis` follows the order of its two directions, so both sides use the same one.
    g[`part ${i + 1}`] = basis(o, m, t).multiply(lay(sub(S, M), sub(K, M), M));
    // The loose square outside lies on the part until it swings out. Then its far point is the middle, mirrored.
    const n = m.clone().cross(t).normalize();
    g[`mirror ${i + 1}`] = { n, m, t };
  });
  corners.forEach((_, j) => {
    const mine = EIGHTHS.map((e, i) => ({ ...e, i })).filter((e) => e.corner === j);
    // The middle, seen in the mirror that stands on the tip and both sides.
    const t = tips[j], [a, b] = mine.map((e) => sides[e.side]);
    const n = a.clone().sub(t).cross(b.clone().sub(t));
    const flat = n.length() < 1e-9;
    if (!flat) n.normalize();
    const far = flat ? v([0, 0, 0]) : n.clone().multiplyScalar(2 * n.dot(t));
    for (const e of mine) {
      const K = cornerAt(e.k), S = sideAt(e.w);
      const m = sides[e.side];
      g[`flap ${e.i + 1}`] = far.length() < 1e-7
        ? g[`part ${e.i + 1}`]
        : basis(o.clone().add(t), m.clone().sub(t), far.clone().sub(t)).multiply(basis(v([...K, 0]), v([S[0] - K[0], S[1] - K[1], 0]), v([c - K[0], c - K[1], 0])).invert());
    }
  });
  return g;
}
/** The tips start flat, and end half closed. `OPEN` and `SHUT` are how it opens one way and closes the other. */
const REST = 0.30, OPEN = 0.60, SHUT = 0.1;
const N = 48;
const list = (f) => Array.from({ length: N + 1 }, (_, i) => f(i / N));
const h = Math.SQRT1_2;
const tipAngle = (p) => { const a = p * Math.acos(REST * Math.SQRT2); return [Math.cos(a) * h, Math.cos(a) * h]; };
const now = list((p) => places(...tipAngle(p)));
const smooth = (t) => t * t * (3 - 2 * t);
const life = list((p) => {
  const s = 2 * p - 1, e = smooth(Math.abs(s));
  const wide = REST + (OPEN - REST) * e, thin = REST + (SHUT - REST) * e;
  return s > 0 ? places(wide, thin) : places(thin, wide);
});
const turn = (on, id, line, rises) => {
  const read = (g) => angle(on ? g[on] : new Matrix4(), g[id], line, rises);
  const turns = unwrap(now.map(read));
  const end = turns.at(-1);
  const swing = unwrap(life.map(read), end).map((x) => x - end);
  if (Math.abs(swing[N / 2]) > 1e-6) throw new Error(`${id} jumps by ${swing[N / 2]} when it comes alive`);
  swing[N / 2] = 0;
  return { turn: turns, flap: swing.map((x) => +x.toFixed(4)) };
};
{
  // The first side rises straight up. Everything else hangs from it, round the middle.
  const tilt = [[c, 0], [c, 1]], first = sideAt(ways[0]);
  for (const g of [...now, ...life]) {
    const m = v([...first, 0]).applyMatrix4(g['part 1']);
    g.lean = new Matrix4().makeTranslation(c, c, 0).multiply(new Matrix4().makeRotationY(-Math.atan2(m.z, m.x - c))).multiply(new Matrix4().makeTranslation(-c, -c, 0));
  }
  const top = Math.max(...k.pieces().map((p) => p.layer));
  const cuts = [[[c, 0], [c, 1]], [[0, c], [1, c]], [[0, 0], [1, 1]], [[0, 1], [1, 0]]].map((line) => ({ line }));
  const all = k.pieces(cuts);
  const which = (p) => {
    const a = (Math.atan2(p.y - c, p.x - c) * D + 360 + 45) % 360;
    return Math.floor(a / 45);
  };
  // The loose squares lie at the bottom: two layers would mean another way of folding.
  const low = Math.min(...all.map((p) => p.layer));
  const isFlap = (p) => p.layer === low;
  const high = low + 0.5;
  k.form({
    id: 'open', arrow: 'open', level: [high, high],
    caption: 'Put a finger under each of the four squares below. Push them up and together, until the tips stand up.',
    cuts,
    bodies: [
      { id: 'lean', virtual: true, line: tilt, rises: first, ...turn(undefined, 'lean', tilt, first) },
      ...EIGHTHS.map((e, i) => {
        const line = i ? [M, i % 2 ? sideAt(e.w) : cornerAt(e.k)] : [M, first];
        const rises = i ? [0, 1].map((j) => (sideAt(e.w)[j] + cornerAt(e.k)[j]) / 2) : [0, 1].map((j) => (sideAt(e.w)[j] + cornerAt(e.k)[j]) / 2);
        const on = i ? `part ${i}` : 'lean';
        return { id: `part ${i + 1}`, on, line, rises, ...(i % 2 ? { at: top + 0.5 } : {}), ...turn(on, `part ${i + 1}`, line, rises), pick: (p) => !isFlap(p) && which(p) === i };
      }),
      ...EIGHTHS.map((e, i) => {
        const line = [cornerAt(e.k), sideAt(e.w)], on = `part ${i + 1}`;
        return { id: `flap ${i + 1}`, on, line, rises: M, ...turn(on, `flap ${i + 1}`, line, M), pick: (p) => isFlap(p) && which(p) === i };
      }),
    ],
    grips: [{ at: [c + 0.24, c - 0.23], pick: (p) => !isFlap(p) }, { at: [c - 0.24, c + 0.23], pick: (p) => !isFlap(p) }],
  });
}
k.save('fortune.json');
