// The traditional duck from one square, up to where it lies flat. duck-stand.mjs adds the last step.
import { Kit, table, D } from './kit.mjs';
import { hinge, at } from './hinge.mjs';
const h = Math.SQRT1_2,
  c = 0.5,
  V = 'valley',
  M = 'mountain',
  T = Math.tan(Math.PI / 8);
const k = new Kit({
  name: 'Duck',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#f0bf45' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, coloured side down.',
  finish: 'There it stands. You made a duck.',
  tap: 'Tap it to make it waddle.',
  ending: 'waddle',
});
const cs = (o, deg, l) => [o[0] + l * Math.cos(deg / D), o[1] + l * Math.sin(deg / D)];
const Lx = c - h,
  Rx = c + h;
const TAIL = 0.88,
  TA = 45,
  NA = 100,
  PX = c + h - 1,
  PY = c + (2 * h - 1) * T,
  NK = 0.4,
  HEAD = 0.42,
  HA = 190;
const dir = (a, b) => [Math.cos((a + b) / 2 / D), Math.sin((a + b) / 2 / D)];
// each end: K on the keel, the way the point runs now (from) and after (to), measured on the table
const E = {
  tail: { K: [TAIL, c], from: 0, to: TA, tip: [Rx, c], on: null },
  neck: { K: [NK, c], from: 180, to: NA, tip: [Lx, c], on: null },
};
E.head = { K: cs([NK, c], 180, HEAD), from: 180, to: 180 - (HA - NA), tip: [Lx, c], on: 'neck' }; // on the strip, before the neck is raised
const line = (e) => [e.K, cs(e.K, (e.from + e.to) / 2, 0.5)];
const beta = (e) => Math.abs(e.from - e.to) / 2;
const lead = (e) => 1 / Math.cos(beta(e) / D);
const mirror = (p, [a, b]) => {
  const u = [b[0] - a[0], b[1] - a[1]],
    q = [p[0] - a[0], p[1] - a[1]],
    t = (u[0] * q[0] + u[1] * q[1]) / (u[0] ** 2 + u[1] ** 2);
  return [a[0] + 2 * t * u[0] - q[0], a[1] + 2 * t * u[1] - q[1]];
};
const raise = (l) => l.map((p) => mirror(p, line(E.neck)));
const words = {
  tail: [
    'Fold the right point up, for the tail. Press, then open it.',
    'Open it like a book, push the tail up inside, and close it again.',
  ],
  neck: [
    'Fold the left point up, for the neck. Press, then open it.',
    'Open it again, push the neck up inside, and close it.',
  ],
  head: [
    'Fold the tip of the neck down, for the head. Press, then open it.',
    'Once more: open it, push the head down inside the neck, and close it.',
  ],
};
const done = [];
const isEnd = (p, w) => p.is(w + ' low') || p.is(w + ' high');
const lineNow = (w) => (w === 'head' && done.includes('neck') ? raise(line(E.head)) : line(E[w]));
const tipNow = (w) => (w === 'head' && done.includes('neck') ? mirror(E.head.tip, line(E.neck)) : E[w].tip);
const near = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function precrease(w) {
  const l = lineNow(w),
    e = E[w];
  return k.add({
    id: w + '-crease',
    type: 'crease',
    caption: words[w][0],
    folds: [
      {
        line: l,
        moving: near(e.on && done.includes(e.on) ? mirror(e.K, line(E.neck)) : e.K, tipNow(w), 0.7),
        fold: V,
        ...(e.on ? { only: [e.on + ' low', e.on + ' high'] } : {}),
      },
    ],
  });
}
function reverse(w) {
  const ease = (p, a, b) => {
    const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const n = 60,
    op = (p) => (p < 0.42 ? 180 * ease(p, 0, 0.42) : 180 * (1 - ease(p, 0.42, 1)));
  const gam = (e, o) => {
    const r = 180 - o;
    return r >= 180 ? 180 : 2 * D * Math.atan(lead(e) * Math.tan(r / 2 / D));
  };
  const all = [...done, w];
  const side = (l, p) => (l[1][0] - l[0][0]) * (p[1] - l[0][1]) - (l[1][1] - l[0][1]) * (p[0] - l[0][0]);
  const inNew = (p) => {
    const l = lineNow(w);
    return (
      (E[w].on ? isEnd(p, E[w].on) : !all.some((x) => x !== w && isEnd(p, x))) &&
      side(l, [p.x, p.y]) * side(l, tipNow(w)) > 1e-9
    );
  };
  const which = (p, x) => (x === w ? inNew(p) : isEnd(p, x) && !(x === 'neck' && w === 'head' && inNew(p)));
  const go = (level) =>
    k.form({
      id: w + '-inside',
      caption: words[w][1],
      arrow: 'inside',
      level,
      cuts: [{ line: lineNow(w), ...(E[w].on ? { only: [E[w].on + ' low', E[w].on + ' high'] } : {}) }],
      bodies: [
        { id: 'low', stack: 0 },
        {
          id: 'high',
          line: [
            [Lx, c],
            [Rx, c],
          ],
          rises: [c, c + 0.1],
          turn: table(op, n),
          pick: (p) => p.is('front') && !all.some((x) => which(p, x)),
          stack: 9,
        },
        ...all.flatMap((x) =>
          ['low', 'high'].map((h) => {
            const s = h === 'low' ? 1 : -1,
              e = E[x];
            const o = e.on || '';
            return {
              id: x + ' ' + h,
              on: (o ? o + ' ' : '') + h,
              line: lineNow(x),
              rises: x === w ? tipNow(x) : x === 'head' ? tipNow(x) : mirror(tipNow(x), lineNow(x)),
              turn: table((p) => (x === w ? (p < 0.42 ? 0 : s * gam(e, op(p))) : s * (180 - gam(e, op(p)))), n),
              pick: (p) => which(p, x) && p.is('front') === (h === 'high'),
              stack: { tail: [3, 6], neck: [3, 6], head: [4, 5] }[x][h === 'low' ? 0 : 1],
            };
          }),
        ),
      ],
      grips: [
        {
          at: near(
            tipNow(w),
            mirror(
              E[w].K,
              E[w].on
                ? line(E.neck)
                : [
                    [0, c],
                    [1, c],
                  ],
            ),
            0.02,
          ),
          pick: (p) => p.is('front'),
        },
      ],
    });
  const gap = () => {
    const ps = k.pieces();
    return (
      (Math.max(...ps.filter((p) => !p.is('front')).map((p) => p.layer)) +
        Math.min(...ps.filter((p) => p.is('front')).map((p) => p.layer))) /
      2
    );
  };
  const a = gap();
  const keep = [...done];
  go([a, a]);
  const b = gap();
  k.steps.pop();
  go([a, b]);
  done.push(w);
}
const S = [
  () =>
    k.add({
      id: 'middle',
      type: 'crease',
      caption: 'Bring the near corner up to the far corner. Press, then open it. That line is your guide.',
      folds: [
        {
          line: [
            [Lx, c],
            [Rx, c],
          ],
          moving: [c, 0.1],
          fold: V,
        },
      ],
    }),
  () =>
    k.add({
      id: 'kite',
      type: 'fold',
      caption: 'Fold the two right edges in to the middle line. It looks like a kite.',
      folds: [-1, 1].map((d) => ({
        line: [[Rx, c], cs([Rx, c], 180 - d * 22.5, 1.2)],
        moving: [c, c + d * 0.5],
        fold: V,
      })),
    }),
  () =>
    k.add({
      id: 'thin',
      type: 'fold',
      caption: 'Fold the two left edges in to the middle line too, over the others.',
      folds: [-1, 1].map((d) => ({
        line: [[Lx, c], cs([Lx, c], d * 22.5, 1.2)],
        moving: [c - 0.33, c + d * 0.3],
        fold: V,
      })),
    }),
  () =>
    k.add({
      id: 'over',
      type: 'turn',
      caption: 'Turn it over, like a page.',
      axis: [
        [c, 0],
        [c, 1],
      ],
    }),
  () =>
    k.add({
      id: 'half-up',
      type: 'fold',
      caption: 'Fold the near half up onto the far half.',
      folds: [
        {
          line: [
            [Lx, c],
            [Rx, c],
          ],
          moving: [c, c - 0.1],
          fold: V,
          name: 'front',
        },
      ],
    }),
  ...['tail', 'neck', 'head'].flatMap((w) => [() => precrease(w), () => reverse(w)]),
];
S.forEach((f) => f());
export { k };
