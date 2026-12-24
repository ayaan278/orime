// The traditional swan: a kite, narrowed again on the back, with its point folded over for the neck and head.
import { Matrix4 } from 'three';
import { Kit, D } from './kit.mjs';
import { angle, basis, dir, flat, from, pulled, unwrap, v } from './pull.mjs';

const h = Math.SQRT1_2, c = 0.5, L = c - h, R = c + h;
const N = 48;
/** The head, how far the neck and head are pulled up, and how wide the body stands, from its middle to each side. */
const HEAD = 0.18, NECK_UP = 88, HEAD_UP = 76, OPEN = 15;
const k = new Kit({
  name: 'Swan',
  level: 'Easy',
  credit: 'Traditional',
  paper: { up: '#cddbe4', down: '#fbfaf6' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, white side down.',
  finish: 'There it is, neck held high. You made a swan.',
  tap: 'Tap it to send it for a swim.',
  ending: 'glide',
});
const middle = [[L, c], [R, c]];
k.add({ id: 'middle', type: 'crease', caption: 'Bring the near corner up to the far corner. Press, then open it. That line is your guide.', folds: [{ line: middle, moving: [c, 0.1], fold: 'valley' }] });
k.add({ id: 'kite', type: 'fold', caption: 'Fold the two right edges in to the middle line. It looks like a kite.', folds: [-1, 1].map((d) => ({ line: [[R, c], from([R, c], 180 - d * 22.5, 1.2)], moving: [c, c + d * 0.5], fold: 'valley' })) });
k.add({ id: 'over', type: 'turn', caption: 'Turn it over, like a page.', axis: [[c, 0], [c, 1]] });
k.add({ id: 'thin', type: 'fold', caption: 'Fold the two long edges in to the middle again. The kite gets thinner.', folds: [-1, 1].map((d) => ({ line: [[L, c], from([L, c], d * 11.25, 1.2)], moving: [c + 0.2, c + d * 0.3], fold: 'valley' })) });
k.add({ id: 'neck', type: 'fold', caption: 'Fold the thin point over to touch the other end. This will be the neck.', folds: [{ line: [[c, 0], [c, 1]], moving: [L, c], fold: 'valley', name: 'neck' }] });
k.add({ id: 'head', type: 'fold', caption: 'Fold a little of the tip back. This will be the head.', folds: [{ line: [[R - HEAD, 0], [R - HEAD, 1]], moving: [R, c], fold: 'valley', only: ['neck'], name: 'head' }] });
k.add({ id: 'half', type: 'fold', caption: 'Fold the far half behind the near half. The neck stays on the outside.', folds: [{ line: middle, moving: [c, 0.7], fold: 'mountain', name: 'back' }] });

/** Each pull as it lies now: where it turns, which way the strip runs from there, and on which side the paper is. */
const neck = { at: [c, c], along: 0, hand: -1, lift: 0, crease: 90 };
const head = { at: [R - HEAD, c], along: 180, hand: 1, lift: 0, crease: 90 };
const set = (j, lift) => ({ ...j, lift, crease: (180 - lift) / 2 });
/** A direction in the plane of the table, counted from the strip towards the paper. */
const way = (j, deg) => j.along + j.hand * deg;

/** Where every part is. `open` is the angle from the middle to each half of the body. */
function places(open, n, d) {
  const g = {};
  const u = flat(n.along), low = flat(way(n, 90));
  g['low'] = new Matrix4();
  g['high'] = new Matrix4().makeTranslation(...n.at, 0).multiply(new Matrix4().makeRotationAxis(u, (n.hand * 2 * open) / D)).multiply(new Matrix4().makeTranslation(-n.at[0], -n.at[1], 0));
  const high = low.clone().transformDirection(g['high']);
  const ends = {};
  const pull = (name, j, at, along, lo, hi) => {
    const { point, half } = pulled({ at, along, low: lo, high: hi }, j.now, j.crease);
    for (const [s, a, b] of [['low', lo, hi], ['high', hi, lo]]) {
      const { p, q } = half(a, b, s === 'low' ? -j.hand : j.hand);
      const P = flat(way(j, j.crease)), Q = flat(way(j, 90 - j.lift)), T = flat(way(j, -j.lift));
      const lay = (x, y) => basis(v([...j.at, 0]), x, y).invert();
      g[`${name} fold ${s}`] = basis(at, p, q).multiply(lay(P, Q));
      g[`${name} ${s}`] = basis(at, point, q).multiply(lay(T, Q));
      ends[s] = q;
    }
    return { point, ...ends };
  };
  const o = pull('neck', n, v([...n.at, 0]), u, low, high);
  if (d) {
    const far = Math.hypot(d.at[0] - n.at[0], d.at[1] - n.at[1]);
    pull('head', d, v([...n.at, 0]).addScaledVector(o.point, far), o.point.clone().negate(), o.low, o.high);
  }
  return g;
}
const named = (p, n) => p.is(n + ' low') || p.is(n + ' high');
const ease = (t) => t * t * (3 - 2 * t);
const list = (f) => Array.from({ length: N + 1 }, (_, i) => f(i / N));

/** One pull, or the last shaping. `during` gives the opening and both lifts through the step. */
function step({ id, caption, what, during, grips, arrow, stand }) {
  const n = { ...neck, crease: what === 'neck' ? (180 - NECK_UP) / 2 : neck.crease };
  const d = { ...head, crease: what === 'head' ? (180 - HEAD_UP) / 2 : head.crease };
  const now = list((p) => {
    const { open, neck: a = n.lift, head: b = d.lift } = during(p);
    return places(open, { ...n, now: a }, what === 'neck' ? undefined : { ...d, now: b });
  });
  const line = (j, deg) => [j.at, from(j.at, way(j, deg))];
  const hinges = [['high', 'low', [n.at, from(n.at, n.along)], from(n.at, way(n, 90))]];
  const add = (name, j, on) => ['low', 'high'].forEach((s) => {
    hinges.push([`${name} fold ${s}`, `${on}${s}`, line(j, j.crease), from(j.at, way(j, (j.crease + 90 - j.lift) / 2 + 1e-9))]);
    hinges.push([`${name} ${s}`, `${name} fold ${s}`, line(j, 90 - j.lift), from(j.at, way(j, 45 - j.lift))]);
  });
  add('neck', n, '');
  if (what !== 'neck') add('head', d, 'neck ');
  const j = what === 'neck' ? n : d;
  const cut = what === 'neck' || what === 'head' ? [{ line: line(j, j.crease), ...(what === 'neck' ? { not: ['neck'] } : { only: ['neck'], not: ['head'] }) }] : [];
  const half = (p) => (p.is('back') ? 'low' : 'high');
  // The part between the old crease and the new one.
  const between = (p) => {
    const o = [p.x - j.at[0], p.y - j.at[1]], a = dir(way(j, j.crease)), b = dir(way(j, 0));
    const s = (q) => a[0] * q[1] - a[1] * q[0];
    return s(o) * s(b) < 0;
  };
  const which = (p) => {
    const s = half(p);
    if (p.is('head')) return what === 'neck' ? `neck ${s}` : `head ${s}`;
    if (named(p, 'head fold') || (what === 'head' && p.is('neck') && between(p))) return `head fold ${s}`;
    if (p.is('neck')) return `neck ${s}`;
    if (named(p, 'neck fold') || (what === 'neck' && between(p))) return `neck fold ${s}`;
    return s;
  };
  const STACK = { 'head low': 0, 'head fold low': 0, 'neck low': 1, 'neck fold low': 1, low: 2, high: 3, 'neck high': 4, 'neck fold high': 4, 'head high': 5, 'head fold high': 5 };
  const mid = () => {
    const ps = k.pieces().filter((p) => !p.is('neck') && !named(p, 'neck fold'));
    return (Math.max(...ps.filter((p) => p.is('back')).map((p) => p.layer)) + Math.min(...ps.filter((p) => !p.is('back')).map((p) => p.layer))) / 2;
  };
  const make = (level) => k.form({
    id, caption, arrow, level, cuts: cut, grips,
    bodies: [
      ...(stand ? [{ id: 'whole', virtual: true, line: stand.line, rises: stand.rises, turn: stand.turn }] : []),
      { id: 'low', ...(stand ? { on: 'whole' } : {}), stack: STACK.low, pick: (p) => which(p) === 'low' },
      ...hinges.map(([name, on, l, rises]) => ({
        id: name, on, line: l, rises,
        turn: unwrap(now.map((g) => angle(g[on], g[name], l, rises))),
        stack: STACK[name], pick: (p) => which(p) === name,
      })),
    ],
  });
  const a = mid();
  make([a, a]);
  if (stand) return;
  const b = mid();
  k.steps.pop();
  make([a, b]);
}
const bump = (p) => Math.sin(Math.PI * p) ** 2;
step({
  id: 'neck-up', what: 'neck', arrow: 'inside', caption: 'Hold the body. Pull the neck up until it stands straight, then press the fold flat.',
  during: (p) => ({ open: 10 * bump(p), neck: NECK_UP * ease(p) }),
  grips: [{ at: [R - HEAD - 0.01, c - 0.02], pick: (p) => p.is('neck') && !p.is('back') && !p.is('head') }],
});
Object.assign(neck, set(neck, NECK_UP));
{
  const up = way(neck, -NECK_UP);
  Object.assign(head, { at: from(neck.at, up, R - HEAD - c), along: up + 180, hand: -neck.hand });
}
step({
  id: 'head-up', what: 'head', arrow: 'inside', caption: 'Pull the head up the same way, so it looks ahead. Press it flat.',
  during: (p) => ({ open: 8 * bump(p), head: HEAD_UP * ease(p) }),
  grips: [{ at: from(head.at, head.along + head.hand * 0.5, HEAD * 0.93), pick: (p) => p.is('head') && !p.is('back') }],
});
Object.assign(head, set(head, HEAD_UP));
{
  // It stands on the two long edges. Tip the near half up until the middle of the swan is upright.
  const edge = [[L, c], from([L, c], -11.25)];
  const upright = (open) => {
    const tilt = (deg) => {
      const m = new Matrix4().makeRotationAxis(flat(-11.25), deg / D);
      const g = places(open, { ...neck, now: neck.lift });
      const a = v([0, -1, 0]).transformDirection(m), b = v([0, -1, 0]).transformDirection(g.high).transformDirection(m);
      return a.sub(b).z;
    };
    let [lo, hi] = [30, 91];
    for (let i = 0; i < 60; i++) {
      const x = (lo + hi) / 2;
      if (Math.sign(tilt(x)) === Math.sign(tilt(lo))) lo = x;
      else hi = x;
    }
    return lo;
  };
  const open = (p) => OPEN * p;
  step({
    id: 'stand', what: 'stand', arrow: 'open', caption: 'Open the body a little underneath, and stand it on its two long edges.',
    during: (p) => ({ open: open(p) }),
    grips: [{ at: [R - 0.03, c - 0.01], pick: (p) => !p.is('back') && !p.is('neck') }],
    stand: { line: edge, rises: [c, c], turn: list((p) => p * upright(open(Math.max(p, 0.02)))) },
  });
}
k.save('swan.json');
