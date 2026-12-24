// The traditional water bomb: a triangle with four loose flaps, locked into a packet, and blown up into a cube.
import { Kit, D, table } from './kit.mjs';
import { angle, basis, unwrap, v } from './pull.mjs';
import { eighth, hinges, puff } from './puff.mjs';

const V = 'valley', c = 0.5, u = 0.125;
export const k = new Kit({
  name: 'Water bomb',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#3f9c9a' },
  intro: 'Lay a square sheet in front of you, coloured side down.',
  finish: 'Full of air. You made a water bomb.',
  tap: 'Tap it to toss it up.',
  ending: 'bounce',
});
k.add({ id: 'diagonal-one', type: 'crease', caption: 'Bring the near left corner up to the far right corner. Press, then open it.', folds: [{ line: [[0, 1], [1, 0]], moving: [0.1, 0.1], fold: V }] });
k.add({ id: 'diagonal-two', type: 'crease', caption: 'Do the same with the other two corners, so the lines cross.', folds: [{ line: [[0, 0], [1, 1]], moving: [0.9, 0.1], fold: V }] });
k.add({ id: 'behind', type: 'crease', caption: 'Fold the far half away behind, edge to edge. Press well, then open it.', folds: [{ line: [[0, c], [1, c]], moving: [c, 0.9], fold: 'mountain' }] });
{
  // The far part comes down onto the near part, and the two sides go in between them.
  const N = 32, M = [c, c];
  const lay = (a, b) => basis(v([c, c, 0]), v([a[0] - c, a[1] - c, 0]), v([b[0] - c, b[1] - c, 0])).invert();
  const g = table((p) => {
    // Near and far rise towards each other. The middles of the sides always stay in the plane halfway between them.
    const lean = (p * Math.PI) / 2, s = Math.sin(lean), t = Math.cos(lean);
    const o = v([c, c, 0]);
    const at = (x, y) => v([x, y * t, Math.abs(y) * s]);
    const half = 2 * Math.atan(s);
    const S = (d) => v([d * Math.cos(half), 0, Math.sin(half)]);
    const near = basis(o, at(-1, -1), at(1, -1)).multiply(lay([0, 0], [1, 0]));
    const far = basis(o, at(1, 1), at(-1, 1)).multiply(lay([1, 1], [0, 1]));
    const side = (d, y) => basis(o, at(d, y), S(d)).multiply(lay([c + d * c, c + y * c], [c + d * c, c]));
    return { near, far, 'left low': side(-1, -1), 'left high': side(-1, 1), 'right low': side(1, -1), 'right high': side(1, 1) };
  }, N);
  const body = (id, on, line, rises, stack, pick) => ({ id, ...(on ? { on } : {}), ...(line ? { line, rises, turn: unwrap(g.map((x) => angle(x[on], x[id], line, rises))) } : {}), stack, pick });
  const low = (p) => p.y < c, left = (p) => p.x < c, flat = (p) => Math.abs(p.x - c) < Math.abs(p.y - c);
  k.form({
    id: 'collapse', arrow: 'over', caption: 'Push the two sides in, and bring the far edge down to the near edge. It closes into a triangle.',
    cuts: [[[0, 0], [1, 1]], [[0, 1], [1, 0]], [[0, c], [1, c]]].map((line) => ({ line })),
    bodies: [
      { id: 'near', stack: 0, pick: (p) => flat(p) && low(p) },
      ...[['left', 0, left], ['right', 1, (p) => !left(p)]].flatMap(([n, x, mine]) => [
        body(`${n} low`, 'near', [M, [x, 0]], [x, 0.4], 1, (p) => !flat(p) && low(p) && mine(p)),
        body(`${n} high`, `${n} low`, [M, [x, c]], [x, 0.6], 2, (p) => !flat(p) && !low(p) && mine(p)),
      ]),
      body('far', 'left high', [M, [0, 1]], [c, 1], 3, (p) => flat(p) && !low(p)),
    ],
    grips: [{ at: [c, 0.98] }],
  });
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How long a folded tip is, and where it bows while it curls into its pocket. The strips get narrower towards the fold, where the pocket is tight. */
const TIP = u * Math.SQRT1_2, BENDS = [0, 0.045, 0.075, 0.115, 0.17, 0.25, 0.36, 0.52, 0.75, 1], STRIPS = BENDS.length - 1, SAMPLES = 96;
/** How wide the curl is, compared with how far it still is from the fold, and how far the pocket stands off it. */
const CURL = 0.4, CLEAR = 0.004;
/** The mouth of a pocket runs from FROM to TO. It bows up most at PEAK, and not at all at BACK, deep inside. In sheet widths from the middle line and the near edge, to the side and up. */
const FROM = [u, 3 * u], TO = [0, 2 * u], PEAK = [u / 2, 2.5 * u], DEEP = [0.94 * u, 1.55 * u];
/** How far the peak is from each line it turns around. */
const ARM = [FROM, TO].map((e) => Math.abs((e[0] - DEEP[0]) * (PEAK[1] - DEEP[1]) - (e[1] - DEEP[1]) * (PEAK[0] - DEEP[0])) / Math.hypot(e[0] - DEEP[0], e[1] - DEEP[1]));

/** The pocket never opens further than this. Paper that is held at both ends can't bow more. */
const MOST = 0.013;
/** How much of the peak's height the edge has at a point: so far along the mouth from its middle, and so deep inside. */
const inPocket = ([x, y]) => [(x - PEAK[0] + y - PEAK[1]) * Math.SQRT1_2, (x - PEAK[0] - y + PEAK[1]) * Math.SQRT1_2];
function share(along, deep) {
  const [B, E] = [inPocket(DEEP), inPocket(along < 0 ? TO : FROM)];
  // The point as a mix of the peak, at 0, the deep point and the end of the mouth.
  const det = B[0] * E[1] - B[1] * E[0];
  const b = (along * E[1] - deep * E[0]) / det, e = (B[0] * deep - B[1] * along) / det;
  return 1 - b - e;
}

/**
 * A tip on its way in. It curls back over itself, and the curl travels from its end to its fold, so that the end goes
 * under the edge of the pocket while the rest is still outside.
 */
const long = (i) => (BENDS[i + 1] - BENDS[i]) * TIP;
function curl(p) {
  // Up to the mouth, then in part of the way, a short rest where it is tight, and home.
  const at = 1.02 - 0.55 * smooth(0, 0.42, p) - 0.25 * smooth(0.42, 0.68, p) - 0.225 * smooth(0.7, 0.95, p);
  const strips = (tilt) => Array.from({ length: STRIPS }, (_, i) => {
    const x = Math.min(1, Math.max(0, ((BENDS[i] + BENDS[i + 1]) / 2 - at) / (CURL * Math.max(at, 0) + 0.004)));
    return (180 + tilt) * x;
  });
  const end = (tilt) => strips(tilt).reduce(([x, z], a, i) => [x + (Math.cos(a / D) * long(i)), z + (Math.sin(a / D) * long(i))], [0, 0]);
  // Past the mouth, the end points down until it lies on the floor of the pocket.
  let tilt = 0;
  if (end(0)[1] > 1e-6 && p > 0.3) {
    let [low, high] = [0, 40];
    for (let i = 0; i < 50; i++) { const m = (low + high) / 2; if (end(m)[1] > 0) low = m; else high = m; }
    tilt = low * smooth(0.3, 0.46, p);
  }
  const ways = strips(tilt), last = ways.at(-1);
  if (p === 1) ways.fill(180);
  // How far the pocket has to stand open for every corner of the tip that is inside it.
  let [x, z, s, high] = [0, 0, 0, 0];
  for (const [i, a] of ways.entries()) {
    const nx = x + (Math.cos(a / D) * long(i)), nz = z + (Math.sin(a / D) * long(i)), ns = s + long(i);
    // Where the strip crosses the mouth, and its end.
    for (const q of [...(x > 0 && nx < 0 ? [x / (x - nx)] : []), ...(nx < 0 ? [1] : [])]) {
      const deep = -(x + (nx - x) * q), up = z + (nz - z) * q, wide = TIP - (s + (ns - s) * q);
      for (const d of [-1, 1]) high = Math.max(high, up / Math.max(0.02, share(0.96 * d * wide, deep)));
    }
    [x, z, s] = [nx, nz, ns];
  }
  return { turns: ways.map((a, i) => a - (i ? ways[i - 1] : 0)), high, x, last };
}

/** Both tips of one side go into the pockets next to them. */
function tuck(tag, caption) {
  const steps = table(curl, SAMPLES);
  const need = steps.map((s) => s.high);
  // Open before the tip gets there, never quite touching it, and closing smoothly.
  const open = steps.map((_, i) => {
    const near = need.slice(Math.max(0, i - 3), i + 4);
    const p = i / SAMPLES;
    return (Math.min(MOST, Math.max(...near)) + CLEAR) * smooth(0.2, 0.42, p) * (1 - smooth(0.95, 1, p));
  });
  // The pocket makes room for the layers of the tip before they come.
  const room = steps.map((_, i) => 4 * (Math.max(i / SAMPLES, smooth(0.15, 0.42, i / SAMPLES)) - i / SAMPLES));
  if (open.at(-1) > 1e-9) throw new Error('the pocket stays open');
  const F = (d) => ([x, y]) => [c + d * x, y];
  const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const across = (p) => (Math.abs(p.x - c) + 0 * p.y);
  // How far a point is past the fold line, towards the tip.
  const past = (p) => (p.y - (2 * u + across(p))) * Math.SQRT1_2;
  const cuts = [], bends = [], bodies = [], grips = [];
  const bend = (line, who) => { for (const q of k.pieces(cuts, bends).filter(who)) bends.push(...bow(q, line)); };
  const arms = [-1, 1].map((d) => ({ d, n: `${tag} ${d < 0 ? 'left' : 'right'}`, f: F(d) }));
  for (const { d, n, f } of arms) cuts.push({ line: [f(FROM), f(TO)], only: [`${n} up`], not: [`${n} side`] });
  const mine = (p, n) => p.is(`${n} up`) && !p.is(`${n} side`) && past(p) > 1e-9;
  const lid = (p, n) => p.is(`${n} side`) && !p.is(`${n} up`);
  for (const { n, f } of arms) {
    for (let i = 1; i < STRIPS; i++) {
      const o = BENDS[i] * TIP * Math.SQRT2;
      bend([f([-1, 2 * u - 1 + o]), f([1, 2 * u + 1 + o])], (p) => mine(p, n));
    }
    for (const to of [FROM, PEAK, TO]) bend([f(DEEP), f(to)], (p) => lid(p, n));
  }
  for (const { d, n, f } of arms) {
    [[FROM, 0], [TO, 1]].forEach(([to, i]) => bodies.push({
      id: `${n} edge ${i + 1}`, line: [f(DEEP), f(to)], rises: f(PEAK), turn: open.map((h) => Math.asin(Math.min(1, h / ARM[i])) * D), lift: room, stack: 2,
      pick: (p) => {
        const q = [(p.x - c) * d, p.y];
        const s = (a, b) => Math.sign(side(a, b, q));
        return lid(p, n) && s(DEEP, to) === Math.sign(side(DEEP, to, PEAK)) && s(DEEP, PEAK) === Math.sign(side(DEEP, PEAK, to)) ;
      },
    }));
    bodies.push({ id: `${n} lid`, lift: room, stack: 2, pick: (p) => lid(p, n) });
    for (let i = 0; i < STRIPS; i++) {
      const o = BENDS[i] * TIP * Math.SQRT2;
      bodies.push({
        id: `${n} lock ${i + 1}`, ...(i ? { on: `${n} lock ${i}` } : {}), stack: 1,
        line: [f([-0.1, 2 * u - 0.1 + o]), f([0.3, 2 * u + 0.3 + o])], rises: f([0, 4 * u]), turn: steps.map((s) => s.turns[i]),
        pick: (p) => mine(p, n) && past(p) > BENDS[i] * TIP && past(p) < BENDS[i + 1] * TIP,
      });
    }
    grips.push({ at: f([0.006, 3 * u - 0.012]), pick: (p) => mine(p, n) });
  }
  const layers = (f) => k.pieces(cuts).filter(f).map((p) => p.layer);
  const top = Math.max(...layers((p) => arms.some(({ n }) => mine(p, n)))) + 0.5;
  k.form({ id: `${tag}-tuck`, type: 'form', arrow: 'inside', caption, cuts, bends, level: [top, top], bodies: [{ id: `${tag} rest`, stack: 0 }, ...bodies], grips });
}
/** A soft bend along a line on the table, in one piece. */
function bow(p, [a, b]) {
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

const pairs = (tag, f) => [-1, 1].map((d) => f(d, `${tag} ${d < 0 ? 'left' : 'right'}`));
/** Two loose flaps up to the point, and then the corners in. `only` names the layers of those two flaps. */
function flaps(tag, only, words) {
  k.add({ id: `${tag}-up`, type: 'fold', caption: words[0], folds: pairs(tag, (d, n) => ({ line: [[c, 0], [c + d * 0.25, 0.25]], moving: [c + d * 0.45, 0.02], fold: V, only, name: `${n} up` })) });
  k.add({ id: `${tag}-sides`, type: 'fold', caption: words[1], folds: pairs(tag, (d, n) => ({ line: [[c + d * u, 0], [c + d * u, 1]], moving: [c + d * 0.2, 0.25], fold: V, only, name: `${n} side` })) });
}
function lock(tag, words) {
  k.add({ id: `${tag}-tips`, type: 'fold', caption: words[0], folds: pairs(tag, (d, n) => ({ line: [[0, c - u], [1, c - u]], moving: [c + d * 0.02, c - 0.03], fold: V, only: [`${n} up`], name: `${n} tip` })) });
  tuck(tag, words[1]);
}
const over = (id, caption) => k.add({ id, type: 'turn', caption, axis: [[c, 0], [c, 1]] });
flaps('front', ['far', 'left high', 'right high'], ['Take the two loose corners, top layers only. Fold them up to the top point.', 'Fold the two side corners in to the middle, top layers only.']);
over('over', 'Turn it over.');
flaps('back', ['near', 'left low', 'right low'], ['The same again on this side. Fold the two loose corners up to the top point.', 'And the two side corners in to the middle.']);
lock('back', ['Fold the two loose tips at the top down to the middle.', 'Now the lock. Curl each little triangle over the edge below it, and tuck it all the way into the pocket.']);
over('over-again', 'Turn it over again.');
lock('front', ['Fold the two loose tips down on this side too.', 'Tuck these two into their pockets as well. Now nothing can come undone.']);
{
  // Blowing it up. The front and back stay whole, with their flaps, and so do both ends. The sides buckle and unfold.
  const HALVES = 2, FRAMES = 48;
  const M = eighth(HALVES), H = hinges(M, puff(M, FRAMES));
  const lean = table((p) => p * 90, FRAMES), middle = 2 * u;
  const loose = (p) => p.is('left low') || p.is('left high') || p.is('right low') || p.is('right high');
  const inner = (p) => loose(p) && !p.names.some((n) => / (up|side)$/.test(n));
  const isFront = (p) => p.is('far') || p.is('left high') || p.is('right high');
  const cuts = [{ line: [[0, u], [1, u]] }, { line: [[0, 3 * u], [1, 3 * u]] }];
  // The small triangles of the sides.
  const bends = [];
  const bend = (line, who = () => true) => { for (const q of k.pieces(cuts, bends).filter((p) => inner(p) && who(p))) bends.push(...bow(q, line)); };
  const h = u / HALVES, sides = [-1, 1];
  for (const d of sides) for (let i = 1; i < HALVES; i++) bend([[c + d * i * h, 0], [c + d * i * h, 1]]);
  for (let i = 1 - 2 * HALVES; i < 2 * HALVES; i++) bend([[0, middle + i * h], [1, middle + i * h]]);
  for (const d of sides) for (let i = 0; i < HALVES; i++) for (let j = -2 * HALVES; j < 2 * HALVES; j++) {
    const [x, y] = [c + d * i * h, middle + j * h];
    const cell = (p) => (p.x - x) * d > 0 && (p.x - x) * d < h && p.y > y && p.y < y + h;
    const wall = j >= -HALVES && j < HALVES;
    // On an end, only the diagonal that points to its middle.
    if (wall || j >= HALVES) bend([[x + d * h, y], [x, y + h]], cell);
    if (wall || j < -HALVES) bend([[x, y], [x + d * h, y + h]], cell);
  }
  /** From the mesh of one eighth, two units wide, to the packet on the table. */
  const spot = ([X, Y], d, e) => [c + d * X * u, middle + e * Y * u];
  const within = (p, t, d, e) => {
    const o = M.T[t].map((i) => spot([1 - M.P[i][0], M.P[i][1]], d, e));
    const turn = (a, b) => Math.sign((b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]));
    const w = o.map((a, i) => turn(a, o[(i + 1) % 3]));
    return w[0] === w[1] && w[1] === w[2];
  };
  const rigid = [1, -1].flatMap((f) => {
    const n = f > 0 ? 'top' : 'bottom', mine = (p) => !inner(p) && isFront(p) === f > 0;
    const across = (y) => [[0, y], [1, y]];
    return [
      { id: `${n} far end`, line: across(4 * u), rises: [c, 3.5 * u], turn: lean.map((a) => f * a), pick: (p) => mine(p) && p.y > 3 * u },
      { id: `${n} face`, on: `${n} far end`, line: across(3 * u), rises: [c, middle], turn: lean.map((a) => -f * a), pick: (p) => mine(p) && p.y > u && p.y < 3 * u },
      { id: `${n} near end`, on: `${n} face`, line: across(u), rises: [c, 0.5 * u], turn: lean.map((a) => -f * a), pick: (p) => mine(p) && p.y < u },
    ];
  });
  const small = [1, -1].flatMap((f) => sides.flatMap((d) => [1, -1].flatMap((e) => {
    const n = f > 0 ? 'top' : 'bottom', id = (t) => `${n} ${d < 0 ? 'left' : 'right'} ${e > 0 ? 'far' : 'near'} ${t}`;
    return H.tree.map(({ t, on, e: edge, rises, turns }) => ({
      id: id(t), on: on === 'front' ? `${n} face` : on === 'end' ? `${n} ${e > 0 ? 'far' : 'near'} end` : id(on),
      line: edge.map((i) => spot([1 - M.P[i][0], M.P[i][1]], d, e)), rises: spot([rises.x, rises.y], d, e), turn: turns.map((a) => f * a * D),
      pick: (p) => inner(p) && isFront(p) === f > 0 && within(p, t, d, e),
    }));
  })));
  const layers = (f) => k.pieces().filter(f).map((p) => p.layer);
  const half = (Math.max(...layers((p) => inner(p) && !isFront(p))) + Math.min(...layers((p) => inner(p) && isFront(p)))) / 2;
  k.form({
    id: 'blow', arrow: 'open', level: [half, half], cuts, bends,
    caption: 'Hold it loosely. Find the small hole at the end near you, and blow. It puffs up into a cube.',
    bodies: [...rigid, ...small],
    grips: [{ at: [c - 0.01, middle + 0.01], pick: isFront }],
  });
}
if (process.argv[2]) k.dump();
k.save('bomb.json');
