// The traditional crane.
import { Kit, table, D } from './kit.mjs';
import { hinge, at } from './hinge.mjs';
const h = Math.SQRT1_2,
  c = 0.5,
  V = 'valley',
  M = 'mountain';
const k = new Kit({
  name: 'Crane',
  level: 'Hard',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#c8505a' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, coloured side down.',
  finish: 'There it is. You made a crane.',
  tap: 'Tap it to make it flap.',
  ending: 'flap',
});
const cs = (o, deg, l) => [o[0] + l * Math.cos(deg / D), o[1] + l * Math.sin(deg / D)];
const O = [c, c],
  B = [c, c - h],
  q = h * Math.tan(Math.PI / 8) * 0 + 0.2071067811865,
  Pm = [c - q, c - q],
  Pp = [c + q, c - q],
  s = Math.SQRT1_2 / 2,
  Sm = [c - s, c - s],
  Sp = [c + s, c - s],
  HY = c - q;
const front = (p) => ['front', 'left up', 'right up'].some((n) => p.is(n)),
  back = (p) => !front(p);
const A = 22.5,
  GAP = 0.5;
const petal = (id, caption, F, mine) =>
  k.form({
    id,
    caption,
    arrow: 'over',
    cuts: [
      { line: [B, cs(B, 90 + A, 1)], only: F },
      { line: [B, cs(B, 90 - A, 1)], only: F },
      { line: [Pm, Pp], only: [F[0]] },
    ],
    bodies: [
      { id: 'stay', stack: 0 },
      {
        id: id + ' lift',
        line: [Pm, Pp],
        rises: B,
        turn: 180,
        lead: 1,
        pick: (p) => p.is(F[0]) && p.y < HY && Math.abs(p.x - c) < (p.y - B[1]) * Math.tan(A / D),
        stack: 1,
      },
      ...[-1, 1].flatMap((d) => {
        const P = d < 0 ? Pm : Pp,
          S = d < 0 ? Sm : Sp,
          out = (p) => d * (p.x - c) > Math.abs(p.y - B[1]) * Math.tan(A / D) && p.y < c - Math.abs(p.x - c) + 1e-9;
        return [
          {
            id: id + ' under ' + d,
            line: [B, P],
            rises: S,
            turn: 180,
            lead: Math.cos(67.5 / D),
            pick: (p) => mine(p) && !p.is(F[0]) && out(p) && p.y < HY + 0.2 && Math.abs(p.x - c) < s,
            stack: 2,
          },
          {
            id: id + ' over ' + d,
            on: id + ' lift',
            line: [B, P],
            rises: S,
            turn: -180,
            lead: Math.cos(67.5 / D),
            pick: (p) => p.is(F[0]) && out(p),
            stack: 2,
          },
        ];
      }),
    ],
    grips: [{ at: [c, B[1] + 0.003], pick: (p) => p.is(F[0]) }],
  });
const K0 = [c, 0.262],
  NA = 118,
  TA = 60,
  HEAD = 0.34,
  HA = 205;
const E = {
  neck: { K: K0, from: 270, to: NA, tip: B, on: null, d: -1 },
  tail: { K: K0, from: -90, to: TA, tip: B, on: null, d: 1 },
};
E.head = { K: cs(K0, 270, HEAD), from: 270, to: 270 + NA - HA, tip: B, on: 'neck', d: -1 };
const line = (e) => [e.K, cs(e.K, (e.from + e.to) / 2, 0.5)];
const beta = (e) => Math.abs(e.from - e.to) / 2;
const lead = (e) => 1 / Math.cos(beta(e) / D);
const mirror = (p, [a, b]) => {
  const u = [b[0] - a[0], b[1] - a[1]],
    w = [p[0] - a[0], p[1] - a[1]],
    t = (u[0] * w[0] + u[1] * w[1]) / (u[0] ** 2 + u[1] ** 2);
  return [a[0] + 2 * t * u[0] - w[0], a[1] + 2 * t * u[1] - w[1]];
};
const raise = (l) => l.map((p) => mirror(p, line(E.neck)));
const done = [];
const isEnd = (p, w) => p.is(w + ' low') || p.is(w + ' high');
const lineNow = (w) => (w === 'head' && done.includes('neck') ? raise(line(E.head)) : line(E[w]));
const tipNow = (w) => (w === 'head' && done.includes('neck') ? mirror(B, line(E.neck)) : B);
const near = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const legs = { neck: ['left low', 'left up'], tail: ['right low', 'right up'], head: ['neck low', 'neck high'] };
const side = (l, p) => (l[1][0] - l[0][0]) * (p[1] - l[0][1]) - (l[1][1] - l[0][1]) * (p[0] - l[0][0]);
const BR = 0.42;
const LW = { neck: [1, 1], tail: [1, 1], head: [1, 1] };
const precrease = (w, caption) => {
  const e = E[w];
  const K = e.on && done.includes(e.on) ? mirror(e.K, line(E.neck)) : e.K;
  return k.add({
    id: w + '-crease',
    type: 'crease',
    caption,
    folds: [{ line: lineNow(w), moving: near(K, tipNow(w), 0.7), fold: V, only: legs[w] }],
  });
};
function reverse(w, caption) {
  const ease = (p, a, b) => {
    const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const n = 60,
    op = (p) =>
      p >= 1
        ? 0
        : p < BR
          ? 180 * ease(p, 0, BR)
          : 180 - 2 * D * Math.atan(Math.tan(Math.min(179.9999, 180 * ease(p, BR, 1)) / 2 / D) / Math.sqrt(lead(E[w])));
  const gam = (e, o) => {
    const r = 180 - o;
    return r >= 179.9999 ? 180 : 2 * D * Math.atan(lead(e) * Math.tan(r / 2 / D));
  };
  const d = E[w].d,
    all = [...(w === 'head' ? ['neck'] : []), w],
    still = ['neck', 'tail', 'head'].filter((x) => done.includes(x) && !all.includes(x));
  const inNew = (p) =>
    legs[w].some((l) => p.is(l)) &&
    d * (p.x - c) > (w === 'head' ? -9 : 0) &&
    side(lineNow(w), [p.x, p.y]) * side(lineNow(w), tipNow(w)) > 1e-9 &&
    !still.some((x) => isEnd(p, x));
  const which = (p, x) => (x === w ? inNew(p) : isEnd(p, x) && !inNew(p));
  const free = (p) => !all.some((x) => which(p, x)) && !still.some((x) => isEnd(p, x));
  const go = (level) =>
    k.form({
      id: w + '-inside',
      caption,
      arrow: 'inside',
      level,
      cuts: [
        {
          line: [
            [c, 0],
            [c, 1],
          ],
          only: ['front'],
        },
        { line: lineNow(w), only: legs[w] },
      ],
      bodies: [
        { id: 'behind', stack: 0 },
        ...still.map((x) => ({ id: x + ' at rest', pick: (p) => isEnd(p, x), stack: 1 })),
        { id: 'before', pick: (p) => free(p) && front(p) && d * (p.x - c) < 0, stack: 3 },
        {
          id: 'page',
          line: [
            [c, 0],
            [c, 1],
          ],
          rises: [c + d * 0.2, c],
          turn: table(op, n),
          pick: (p) => free(p) && front(p) && d * (p.x - c) > 0,
          stack: 3,
        },
        ...all.flatMap((x) =>
          ['low', 'high'].map((hh) => {
            const sg = hh === 'low' ? 1 : -1,
              e = E[x];
            return {
              id: x + ' ' + hh,
              on: e.on && all.includes(e.on) ? e.on + ' ' + hh : hh === 'low' ? 'behind' : 'page',
              line: lineNow(x),
              rises: x === w || x === 'head' ? tipNow(x) : mirror(tipNow(x), lineNow(x)),
              turn: table((p) => (x === w ? (p < BR ? 0 : sg * gam(e, op(p))) : sg * (180 - gam(e, op(p)))), n),
              pick: (p) => which(p, x) && front(p) === (hh === 'high'),
              stack: { neck: [1, 2.5], tail: [1, 2.5], head: [1.5, 2] }[x][hh === 'low' ? 0 : 1],
            };
          }),
        ),
      ],
      grips: [
        {
          at: near(tipNow(w), E[w].on ? mirror(E[w].K, line(E.neck)) : K0, 0.03),
          pick: (p) => front(p) && legs[w].some((l) => p.is(l)),
        },
      ],
    });
  const gap = () => {
    const ps = k.pieces().filter((p) => d * (p.x - c) > 0);
    return (
      (Math.max(...ps.filter((p) => !front(p)).map((p) => p.layer)) +
        Math.min(...ps.filter(front).map((p) => p.layer))) /
      2
    );
  };
  const topp = () => Math.max(...k.pieces().map((p) => p.layer)) + 0.5;
  const [Wa, Wb] = LW[w];
  const a0 = gap(),
    a = a0 + (topp() - a0) * Wa;
  go([a, a]);
  const b0 = gap(),
    b = b0 + (topp() - b0) * Wb;
  k.steps.pop();
  go([a, b]);
  done.push(w);
}
const narrow = (id, caption, F) =>
  k.add({
    id,
    type: 'fold',
    caption,
    folds: [-1, 1].map((d) => ({
      line: [B, cs(B, 90 - d * (A / 2 + GAP), 1.2)],
      moving: [c + d * 0.19, HY - 0.02],
      fold: V,
      only: F,
      name: 'narrow',
    })),
  });
const S = [
  () =>
    k.add({
      id: 'upright',
      type: 'crease',
      caption: 'Bring the left corner over to the right corner. Press, then open it.',
      folds: [
        {
          line: [
            [c, c - h],
            [c, c + h],
          ],
          moving: [0.1, c],
          fold: V,
        },
      ],
    }),
  () =>
    k.add({
      id: 'across',
      type: 'crease',
      caption: 'Fold the far corner behind, to meet the near one. Press, then open it.',
      folds: [
        {
          line: [
            [c - h, c],
            [c + h, c],
          ],
          moving: [c, 0.9],
          fold: M,
        },
      ],
    }),
  () =>
    k.add({
      id: 'edge-one',
      type: 'crease',
      caption: 'Now edges: bring the far left edge down to the near right edge. Press, then open it.',
      folds: [{ line: [cs(O, 45, 0.5), cs(O, 225, 0.5)], moving: [0.3, 0.7], fold: V }],
    }),
  () =>
    k.add({
      id: 'edge-two',
      type: 'crease',
      caption: 'Same the other way: far right edge to near left edge. Press, then open it.',
      folds: [{ line: [cs(O, 135, 0.5), cs(O, 315, 0.5)], moving: [0.7, 0.7], fold: V }],
    }),
  () =>
    k.form({
      id: 'collapse',
      caption:
        'Bring the two side corners in to the near corner. The far corner follows, and it closes into a small square.',
      arrow: 'over',
      cuts: [
        { line: [cs(O, 45, 0.5), cs(O, 225, 0.5)] },
        { line: [cs(O, 135, 0.5), cs(O, 315, 0.5)] },
        {
          line: [
            [c - h, c],
            [c + h, c],
          ],
        },
      ],
      bodies: [
        { id: 'back', stack: 0 },
        ...[-1, 1].map((d) => ({
          id: (d < 0 ? 'left' : 'right') + ' low',
          line: [O, d < 0 ? Sm : Sp],
          rises: [c + d * 0.4, 0.4],
          turn: 180,
          lead: 1,
          pick: (p) => p.y < c && d * (p.x - c) > c - p.y,
          stack: 1,
        })),
        ...[-1, 1].map((d) => ({
          id: (d < 0 ? 'left' : 'right') + ' up',
          on: (d < 0 ? 'left' : 'right') + ' low',
          line: [O, [c + d * h, c]],
          rises: [c + d * 0.4, 0.6],
          turn: -180,
          lead: Math.SQRT1_2,
          pick: (p) => p.y > c && d * (p.x - c) > p.y - c,
          stack: 2,
        })),
        {
          id: 'front',
          on: 'left up',
          line: [O, cs(O, 135, 0.5)],
          rises: [c, 1],
          turn: 180,
          lead: 1,
          pick: (p) => p.y > c && Math.abs(p.x - c) < p.y - c,
          stack: 3,
        },
      ],
      grips: [{ at: [c - h + 0.004, c - 0.0005] }, { at: [c + h - 0.004, c - 0.0005] }, { at: [c, c + h - 0.004] }],
    }),
  () =>
    k.add({
      id: 'kite-crease',
      type: 'crease',
      caption: 'Top layers only: fold the two lower edges in to the middle line. Press, then open them.',
      folds: [-1, 1].map((d) => ({
        line: [B, cs(B, 90 - d * A, 1)],
        moving: [c + d * 0.3, c - 0.3],
        fold: V,
        only: ['front', 'left up', 'right up'],
      })),
    }),
  () =>
    k.add({
      id: 'top-crease',
      type: 'crease',
      caption: 'Fold the closed top corner down, where those two creases end. Press, then open it.',
      folds: [
        {
          line: [
            [0, HY],
            [1, HY],
          ],
          moving: [c, 0.45],
          fold: V,
        },
      ],
    }),
  () =>
    petal(
      'petal',
      'Lift the near corner of the top layer all the way up. The sides fold in along your creases.',
      ['front', 'left up', 'right up'],
      front,
    ),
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
      id: 'kite-two',
      type: 'crease',
      caption: 'Same on this side: fold the lower edges in to the middle line. Press, then open them.',
      folds: [-1, 1].map((d) => ({
        line: [B, cs(B, 90 - d * A, 1)],
        moving: [c + d * 0.3, c - 0.3],
        fold: V,
        only: ['back', 'left low', 'right low'],
      })),
    }),
  () =>
    petal(
      'petal-two',
      'Lift the near corner up here too, and let the sides fold in.',
      ['back', 'left low', 'right low'],
      back,
    ),
  () =>
    narrow(
      'narrow',
      'Fold the lower edges in once more, almost to the middle line. These will be a thin neck and tail.',
      ['back', 'left low', 'right low'],
    ),
  () =>
    k.add({
      id: 'over-two',
      type: 'turn',
      caption: 'Turn it over again.',
      axis: [
        [c, 0],
        [c, 1],
      ],
    }),
  () =>
    narrow('narrow-two', 'Same on this side: lower edges in, almost to the middle line.', [
      'front',
      'left up',
      'right up',
    ]),
  () => precrease('neck', 'Fold the left leg up and out to the side. Press, then open it.'),
  () => reverse('neck', 'Open the left side like a page, push that leg up inside, and close it. That is the neck.'),
  () => precrease('tail', 'Now the right leg: fold it up and out. Press, then open it.'),
  () => reverse('tail', 'Open the right side like a page, push the leg up inside, and close it. That is the tail.'),
  () => precrease('head', 'Fold the tip of the neck down, for the head. Press, then open it.'),
  () => reverse('head', 'Open the left side once more, push the head down inside the neck, and close it.'),
  () => {
    const WY = 0.46,
      WA = 74,
      bot = Math.min(...k.pieces().flatMap((p) => p.o.map((q) => q[1])));
    const lift = (p) =>
      /petal/.test(p.names.join()) &&
      ['petal lift', 'petal over -1', 'petal over 1', 'petal-two lift', 'petal-two over -1', 'petal-two over 1'].some(
        (n) => p.is(n),
      );
    const names = [
      'petal lift',
      'petal over -1',
      'petal over 1',
      'petal-two lift',
      'petal-two over -1',
      'petal-two over 1',
    ];
    const lv =
      (Math.max(
        ...k
          .pieces()
          .filter((p) => !front(p))
          .map((p) => p.layer),
      ) +
        Math.min(
          ...k
            .pieces()
            .filter(front)
            .map((p) => p.layer),
        )) /
      2;
    const W = [
      [0, WY],
      [1, WY],
    ];
    return k.form({
      id: 'wings',
      caption: 'Hold it below the wings, and fold both wings down and out.',
      arrow: 'open',
      level: [lv, lv],
      cuts: [{ line: W, only: names }],
      bodies: [
        {
          id: 'body',
          line: [
            [0, bot],
            [1, bot],
          ],
          rises: [c, c],
          turn: 90,
        },
        {
          id: 'near wing',
          on: 'body',
          line: W,
          rises: [c, 0.7],
          turn: WA,
          flap: -26,
          at: Math.max(...k.pieces().map((p) => p.layer)) + 1,
          pick: (p) => lift(p) && front(p) && p.y > WY,
        },
        {
          id: 'far wing',
          on: 'body',
          line: W,
          rises: [c, 0.7],
          turn: -WA,
          flap: 26,
          at: -1,
          pick: (p) => lift(p) && !front(p) && p.y > WY,
        },
      ],
      grips: [{ at: [c - 0.001, 0.78], pick: front }],
    });
  },
];
S.forEach((f) => f());
k.save('crane.json');
export { k };
