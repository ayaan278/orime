// The traditional easy dove, with its head and tail pushed inside before the wings go up.
import { Kit, D, table } from './kit.mjs';
import { from } from './pull.mjs';

const h = Math.SQRT1_2, c = 0.5, L = c - h, R = c + h, V = 'valley';
/** How deep the body is, and how far each wing ends up from upright. */
const BODY = 0.225, WING = 42, OPEN = 13;
const FRONT = c - h / 3;
/** Where each end turns on the back, the way it points now, and the way it will point. */
const E = {
  head: { K: [c - 0.035, c], from: 180, to: 238, tip: [FRONT, c] },
  tail: { K: [c + 0.25, c], from: 0, to: -28, tip: [R, c] },
};
const k = new Kit({
  name: 'Dove',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#c3b1d6', down: '#fcfaf5' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, white side down.',
  finish: 'Wings out, ready to go. You made a dove.',
  tap: 'Tap it to let it fly.',
  ending: 'soar',
});
const back = [[L, c], [R, c]];
k.add({ id: 'middle', type: 'crease', caption: 'Bring the near corner up to the far corner. Press, then open it.', folds: [{ line: back, moving: [c, 0.1], fold: V }] });
k.add({ id: 'half', type: 'fold', caption: 'Fold the left corner over to the right corner. Now it is a triangle.', folds: [{ line: [[c, 0], [c, 1]], moving: [L, c], fold: V, name: 'top' }] });
k.add({ id: 'beak', type: 'fold', caption: 'Bring the top corner back, until it pokes out past the long side. About a third stays put.', folds: [{ line: [[c + h / 3, 0], [c + h / 3, 1]], moving: [R, c], fold: V, only: ['top'], name: 'chest' }] });
k.add({ id: 'close', type: 'fold', caption: 'Fold the far half down onto the near half.', folds: [{ line: back, moving: [c, 0.8], fold: V, name: 'front' }] });

const line = (e) => [e.K, from(e.K, (e.from + e.to) / 2)];
const lead = (e) => 1 / Math.cos(Math.abs(e.from - e.to) / 2 / D);
const words = {
  head: ['Fold the left point down, for the head. Press, then open it.', 'Open it like a book, push the head down inside, and close it again.'],
  tail: ['Fold the right point down a little, for the tail. Press, then open it.', 'Open it again, push the tail down inside, and close it.'],
};
/** How far an end is folded inside while the body stands open by this angle. */
const turned = (x, o) => (o <= 0 ? 180 : 2 * D * Math.atan(lead(x) * Math.tan((180 - o) / 2 / D)));
const done = [];
const side = ([a, b], p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const beyond = (p, w) => side(line(E[w]), [p.x, p.y]) * side(line(E[w]), E[w].tip) > 1e-9;
const is = (p, w) => p.is(`${w} low`) || p.is(`${w} high`);
const middleOf = () => {
  const ps = k.pieces();
  return (Math.max(...ps.filter((p) => !p.is('front')).map((p) => p.layer)) + Math.min(...ps.filter((p) => p.is('front')).map((p) => p.layer))) / 2;
};
for (const w of ['head', 'tail']) {
  const e = E[w];
  k.add({ id: `${w}-crease`, type: 'crease', caption: words[w][0], folds: [{ line: line(e), moving: [(e.tip[0] + e.K[0]) / 2, c - 1e-3], fold: V }] });
  const ease = (p, a, b) => {
    const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // Open flat, then close with the end going the other way.
  const open = (p) => (p < 0.42 ? 180 * ease(p, 0, 0.42) : 180 * (1 - ease(p, 0.42, 1)));
  const go = (level) => k.form({
    id: `${w}-inside`, caption: words[w][1], arrow: 'inside', level, cuts: [{ line: line(e), not: done.flatMap((x) => [`${x} low`, `${x} high`]) }],
    bodies: [
      { id: 'low', stack: 0 },
      { id: 'high', line: back, rises: [c, c - 0.1], turn: table(open, 60), stack: 9, pick: (p) => p.is('front') && !done.some((x) => is(p, x)) && !beyond(p, w) },
      ...[...done, w].flatMap((x) => ['low', 'high'].map((half) => {
        const s = half === 'low' ? 1 : -1;
        return {
          id: `${x} ${half}`, on: half, line: line(E[x]), stack: half === 'low' ? 3 : 6,
          // The side of the line that rises: where the end is before this step.
          rises: x === w ? from(E[x].K, E[x].from) : from(E[x].K, E[x].to),
          turn: table((p) => (x === w ? (p < 0.42 ? 0 : s * turned(E[x], open(p))) : s * (180 - turned(E[x], open(p)))), 60),
          pick: (p) => p.is('front') === (half === 'high') && (x === w ? !done.some((y) => is(p, y)) && beyond(p, w) : is(p, x)),
        };
      })),
    ],
    grips: [{ at: [e.tip[0] + (e.K[0] - e.tip[0]) * 0.1, c - 0.004], pick: (p) => p.is('front') }],
  });
  const a = middleOf();
  go([a, a]);
  const b = middleOf();
  k.steps.pop();
  go([a, b]);
  done.push(w);
}
const wing = [[L, c - BODY], [R, c - BODY]];
const ends = ['head low', 'head high', 'tail low', 'tail high'];
k.add({ id: 'wing', type: 'fold', caption: 'Fold the front wing up, so that it reaches well past the back.', folds: [{ line: wing, moving: [c, c - h], fold: V, only: ['front'], not: ends, name: 'near wing' }] });
k.add({ id: 'other-wing', type: 'fold', caption: 'Fold the other wing up behind, to match.', folds: [{ line: wing, moving: [c, c - h], fold: 'mountain', not: ['front', ...ends], name: 'far wing' }] });
{
  // It stands on the two folds at the bottom of the body, with the wings held out.
  const ps = k.pieces();
  const level = middleOf();
  const at = (n) => { const l = ps.filter((p) => p.is(n)).map((p) => p.layer); return n === 'near wing' ? Math.min(...l) - 0.5 : Math.max(...l) + 0.5; };
  const n = 24;
  const o = (p) => OPEN * p;
  const sit = (w) => table((p) => { const a = Math.max(o(p), 1e-6); return (180 - turned(E[w], 2 * a)); }, n);
  const bodies = [
    { id: 'whole', virtual: true, line: wing, rises: [c, c], turn: table((p) => p * 90 - o(p), n) },
    { id: 'low', on: 'whole', stack: 0, pick: (p) => !p.is('front') && !p.is('far wing') && !ends.some((x) => p.is(x)) },
    { id: 'high', on: 'low', line: back, rises: [c, c - 0.1], turn: table((p) => 2 * o(p), n), pick: (p) => p.is('front') && !p.is('near wing') && !ends.some((x) => p.is(x)) },
    ...['head', 'tail'].flatMap((w) => ['low', 'high'].map((half) => ({
      id: `${w} ${half}`, on: half, line: line(E[w]), rises: from(E[w].K, E[w].to), turn: sit(w).map((x) => (half === 'low' ? x : -x)), pick: (p) => p.is(`${w} ${half}`),
    }))),
    { id: 'far', on: 'low', line: wing, rises: [c, c], at: at('far wing'), turn: table((p) => -p * WING, n), flap: 34, pick: (p) => p.is('far wing') },
    { id: 'near', on: 'high', line: wing, rises: [c, c], at: at('near wing'), turn: table((p) => p * WING, n), flap: -34, pick: (p) => p.is('near wing') },
  ];
  const tip = (y) => [c + 0.012, c - 2 * BODY + h - y];
  k.form({ id: 'stand', caption: 'Stand it up, and open both wings out to the sides.', arrow: 'open', level: [level, level], bodies, grips: [{ at: tip(0.04), pick: (p) => p.is('near wing') }] });
}
k.save('dove.json');
