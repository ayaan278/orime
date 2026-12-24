// The traditional blow-up rabbit: a water bomb on one side, two long ears on the other.
import { D, Kit } from './kit.mjs';
import { bow } from './bow.mjs';
import { angle, basis, v } from './pull.mjs';
import { around } from './puff.mjs';
import { B, held, hinges, mesh, moments } from './swell.mjs';
import { waterbomb } from './waterbomb.mjs';

const V = 'valley', c = 0.5, T = Math.tan(Math.PI / 8), W = T / 2;
/** How far the ears stand off the face at the end, and how far they swing when it comes alive. */
const EAR = 12, WIGGLE = 8;
/** Where the soft bend in each ear runs, from the widest place of the face to the tip. */
const TIP = Math.atan2(2 * W - B, W - B) * D;
/**
 * Each ear stands on the edge of the face, and a web of paper ties it to the back. Those two fold away from each other
 * while the body fills, so the web lifts off the back, and pulls the rim of the ear round into a cup. There is just one
 * way for all of it to stay whole.
 */
function stand(at, lift) {
  const o = v([B, B, 0]), dir = (deg) => v([Math.cos(deg / D), Math.sin(deg / D), 0]);
  const out = { web: [], ear: [], rim: [] };
  let last = 0;
  at.forEach((x, k) => {
    const g = held(x), p = k / (at.length - 1), hold = lift * p;
    const spin = (deg, a, b) => around(a, b, deg / D);
    const ear = g.brow.clone().multiply(spin(hold, v([0, 0, 0]), o));
    const along = dir(TIP).transformDirection(ear);
    const web = (t) => g.back.clone().multiply(spin(t, v([0, W, 0]), o));
    const off = (t) => dir(45).transformDirection(web(t)).angleTo(along) - (TIP - 45) / D;
    let t = 0;
    if (k) {
      const roots = [];
      for (let a = 0; a < 170; a += 0.25) if (off(a) * off(a + 0.25) <= 0) {
        let [lo, hi] = [a, a + 0.25];
        for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (off(lo) * off(m) <= 0) hi = m; else lo = m; }
        roots.push(lo);
      }
      t = roots.sort((a, b) => Math.abs(a - last) - Math.abs(b - last))[0] ?? last;
    }
    last = t;
    const from = web(t), corner = o.clone().applyMatrix4(from);
    const rim = basis(corner, dir(45).transformDirection(from), along).multiply(basis(o, dir(45), dir(TIP)).invert());
    out.web.push(t);
    out.ear.push(hold);
    out.rim.push(k ? angle(from, rim, [[B, B], [W, W]], [B, W]) : 0);
  });
  return out;
}
export const k = new Kit({
  name: 'Rabbit',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#b98d74' },
  intro: 'Lay a square sheet in front of you, coloured side down.',
  finish: 'All ears. You made a rabbit.',
  tap: 'Tap it to make it hop.',
  ending: 'wag',
});
const { flaps, lock, over } = waterbomb(k);
flaps('front', ['far', 'left high', 'right high'], ['Take the two loose corners, top layers only. Fold them up to the top point.', 'Fold the two side corners in to the middle, top layers only.']);
lock('front', ['Fold the two loose tips at the top down to the middle.', 'Now the lock. Curl each little triangle over the edge below it, and tuck it all the way into the pocket.']);
over('over', 'Turn it over. This side gets the ears.');
const S = [-1, 1], back = ['near', 'left low', 'right low'], n = (d) => (d < 0 ? 'left' : 'right');
const at = (d, x, y) => [c + d * x, y];
k.add({ id: 'long', type: 'fold', caption: 'Fold the two long side edges in to the middle line, both layers at once.', folds: S.map((d) => ({ line: [at(d, 0, c), at(d, W, 0)], moving: at(d, 0.45, 0.01), fold: V, only: back, name: `${n(d)} ear` })) });
k.add({ id: 'out', type: 'fold', caption: 'Fold the two loose points out to the sides, as far as they go.', folds: S.map((d) => ({ line: [at(d, 0, W), at(d, W, 0)], moving: at(d, 0.01, -0.1), fold: V, only: [`${n(d)} ear`], name: `${n(d)} out` })) });
k.add({ id: 'up', type: 'fold', caption: 'Fold both sides up, along the slanted edges underneath. There are the ears.', folds: S.map((d) => ({ line: [at(d, 0, 0), at(d, 0.5, 0.5)], moving: at(d, W, 0.05), fold: V, only: back, name: `${n(d)} tip` })) });
{
  // Blowing it up. The belly with its locks, the back and the face stay flat. The sides buckle and unfold.
  const FRAMES = 40, u = 0.125, M = mesh(), H = hinges(M, moments(M, FRAMES));
  const angles = (f) => H.angles.map((x) => f(...x) * D);
  const ears = (p) => p.is('left tip') || p.is('right tip');
  const belly = (p) => p.is('far') || p.is('left high') || p.is('right high');
  const side = (p) => !p.is('far') && !p.is('near') && !p.names.some((m) => / (up|side|ear|out|tip)$/.test(m));
  /** Which side of a line from the widest place of the face a piece is on. */
  const past = (p, deg) => Math.cos(deg / D) * (p.y - B) - Math.sin(deg / D) * (Math.abs(p.x - c) - B);
  const FOLD = Math.atan2(W - B, -B) * D;
  const web = (p) => !ears(p) && (p.is('left out') || p.is('right out')) && past(p, FOLD) < 0;
  const mine = (p, d) => (p.x - c) * d > 0;
  const across = (y) => [[0, y], [1, y]];
  const cuts = [u, 3 * u].map((y) => ({ line: across(y), only: ['far'] }));
  const bends = [];
  const bend = (line, who) => { for (const q of k.pieces(cuts, bends).filter(who)) bends.push(...bow(q, line)); };
  for (const d of S) {
    bend([at(d, B, B), at(d, 0, W)], (p) => !ears(p) && p.is(`${n(d)} out`));
    bend([at(d, B, B), at(d, W, 2 * W)], (p) => ears(p) && mine(p, d));
  }
  bend(across(B), (p) => !belly(p) && !ears(p) && !web(p));
  // Whatever is folded onto the belly bends with it, without a mark of its own.
  for (const y of [u, 3 * u]) bend(across(y), (p) => belly(p) && !side(p));
  const spot = (d, i) => at(d, M.P[i].x, M.P[i].y);
  for (const d of S) for (const e of M.edges.filter((e) => e.t.length === 2 && e.e.some((i) => M.P[i].x > 0))) {
    const t = M.T[e.t[0]];
    bend(e.e.map((i) => spot(d, i)), (p) => side(p) && belly(p) === (t.side === 'high') && mine(p, d));
  }
  const within = (p, t, d) => {
    const o = t.v.map((i) => spot(d, i));
    const w = o.map((a, i) => { const b = o[(i + 1) % 3]; return Math.sign((b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0])); });
    return w[0] === w[1] && w[1] === w[2];
  };
  const flat = (p) => !side(p) && !ears(p) && !web(p);
  const E = stand(H.angles, EAR);
  // How the ears swing, from one end to the other, without coming apart.
  const swing = (([low, high]) => Object.fromEntries(Object.keys(E).map((id) => [id, [low[id].at(-1) - E[id].at(-1), 0, high[id].at(-1) - E[id].at(-1)]])))([EAR - WIGGLE, EAR + WIGGLE].map((a) => stand(H.angles, a)));
  const bodies = [
    { id: 'face', pick: (p) => flat(p) && belly(p) && p.y > u && p.y < 3 * u },
    { id: 'far end', on: 'face', line: across(3 * u), rises: [c, 4 * u], turn: angles((far) => far), pick: (p) => flat(p) && belly(p) && p.y > 3 * u },
    { id: 'near end', on: 'face', line: across(u), rises: [c, 0], turn: angles((_, near) => near), pick: (p) => flat(p) && belly(p) && p.y < u },
    { id: 'back', on: 'far end', line: across(c), rises: [c, 0.4], turn: angles((far, _, slope) => far + slope), pick: (p) => flat(p) && !belly(p) && p.y > B },
    { id: 'brow', on: 'back', line: across(B), rises: [c, 0.4], turn: angles((_a, _b, _c, brow) => brow), pick: (p) => flat(p) && !belly(p) && p.y < B },
    ...S.flatMap((d) => [
      { id: `${n(d)} web`, on: 'back', line: [at(d, 0, W), at(d, B, B)], rises: at(d, W, W), turn: E.web, flap: swing.web, pick: (p) => web(p) && mine(p, d) },
      { id: `${n(d)} ear`, on: 'brow', line: [at(d, 0, 0), at(d, B, B)], rises: at(d, 0, W), turn: E.ear, flap: swing.ear, pick: (p) => ears(p) && mine(p, d) && past(p, TIP) > 0 },
      { id: `${n(d)} rim`, on: `${n(d)} web`, line: [at(d, B, B), at(d, W, W)], rises: at(d, B, W), turn: E.rim, flap: swing.rim, pick: (p) => ears(p) && mine(p, d) && past(p, TIP) < 0 },
    ]),
    ...S.flatMap((d) => H.tree.map(({ t, on, e, rises, turns }) => ({
      id: `${n(d)} ${t}`, on: typeof on === 'number' ? `${n(d)} ${on}` : on, line: e.map((i) => spot(d, i)), rises: at(d, rises.x, rises.y), turn: turns.map((a) => a * D),
      pick: (p) => side(p) && belly(p) === (M.T[t].side === 'high') && mine(p, d) && within(p, M.T[t], d),
    }))),
  ];
  const layers = (f) => k.pieces().filter(f).map((p) => p.layer);
  const half = (Math.max(...layers((p) => side(p) && belly(p))) + Math.min(...layers((p) => side(p) && !belly(p)))) / 2;
  k.form({
    id: 'blow', arrow: 'inside', level: [half, half], cuts, bends, bodies,
    caption: 'Lift the ears a little. Find the small hole between them, and blow. The body fills with air.',
    grips: S.map((d) => ({ at: at(d, 0.185, 0.385), pick: ears })),
  });
}
if (process.argv[2]) k.dump();
k.save('rabbit.json');
