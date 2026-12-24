// The bird base with its two legs narrowed, and the inside reverse folds that turn those legs into necks, tails and heads.
import { D, table } from './kit.mjs';
import { square } from './square.mjs';

const h = Math.SQRT1_2,
  c = 0.5,
  V = 'valley',
  M = 'mountain';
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
/** Which of the two halves of the base a piece belongs to. */
export { B, c, cs, front };

/** Folds the whole base, up to the two narrow legs. */
export function bird(k) {
const petal = (id, caption, F, mine) =>
  k.form({
    id,
    caption,
    arrow: 'over',
    lines: [[Pm, Pp], [B, Pm], [B, Pp]],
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
  square(k);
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
  });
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
  });
  petal(
    'petal',
    'Lift the near corner of the top layer all the way up. The sides fold in along your creases.',
    ['front', 'left up', 'right up'],
    front,
  );
  k.add({
    id: 'over',
    type: 'turn',
    caption: 'Turn it over, like a page.',
    axis: [
      [c, 0],
      [c, 1],
    ],
  });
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
  });
  petal(
    'petal-two',
    'Lift the near corner up here too, and let the sides fold in.',
    ['back', 'left low', 'right low'],
    back,
  );
  narrow(
    'narrow',
    'Fold the lower edges in once more, almost to the middle line. These will be a thin neck and tail.',
    ['back', 'left low', 'right low'],
  );
  k.add({
    id: 'over-two',
    type: 'turn',
    caption: 'Turn it over again.',
    axis: [
      [c, 0],
      [c, 1],
    ],
  });
  narrow('narrow-two', 'Same on this side: lower edges in, almost to the middle line.', [
    'front',
    'left up',
    'right up',
  ]);
}

/**
 * The legs of the base, each a chain of parts that bend away from each other. A part starts `at` so far below the first
 * bend, and then points in the direction `to`, in degrees on the table. A part that bends away from the closed edge of the
 * leg goes in between its halves. One that bends towards it wraps around the outside. With `thin`, the pile sinks after
 * every fold.
 */
export function limbs(k, chains, K0, thin) {
  const E = {};
  for (const { d, parts } of chains) {
    let was = 270, on = null, flip = 1, order = [];
    for (const { id, at = 0, to } of parts) {
      const turn = ((to - was + 540) % 360) - 180;
      // The closed edge is on the inner side of the leg, and changes sides with every bend.
      const inside = Math.sign(turn) === d * flip;
      const [low, high] = [`${id} low`, `${id} high`];
      if (!on) order = [low, high];
      else { order.splice(order.indexOf(`${on} low`) + (inside ? 1 : 0), 0, low); order.splice(order.indexOf(`${on} high`) + (inside ? 0 : 1), 0, high); }
      E[id] = { out: inside ? 1 : -1, order: [...order], id, d, on, depth: on ? E[on].depth + 1 : 0, K: cs(K0, 270, at), line: 270 + (flip * turn) / 2, beta: Math.abs(turn) / 2 };
      [was, on, flip] = [to, id, -flip];
    }
  }
  const done = [];
  const flat = (e) => [e.K, cs(e.K, e.line, 0.5)];
  const mirror = (p, [a, b]) => {
    const u = [b[0] - a[0], b[1] - a[1]], w = [p[0] - a[0], p[1] - a[1]], t = (u[0] * w[0] + u[1] * w[1]) / (u[0] ** 2 + u[1] ** 2);
    return [a[0] + 2 * t * u[0] - w[0], a[1] + 2 * t * u[1] - w[1]];
  };
  /** Where a point of the straight leg is once this part and everything it hangs from is folded. */
  const folded = (p, x) => { for (let e = x && E[x]; e; e = E[e.on]) p = mirror(p, flat(e)); return p; };
  const lineNow = (w) => flat(E[w]).map((p) => folded(p, E[w].on));
  const tipNow = (w) => folded(B, E[w].on);
  const near = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const side = (l, p) => (l[1][0] - l[0][0]) * (p[1] - l[0][1]) - (l[1][1] - l[0][1]) * (p[0] - l[0][0]);
  const all = Object.keys(E);
  /** The part a piece is in by now, if any. */
  const partOf = (p) => all.filter((x) => p.is(`${x} low`) || p.is(`${x} high`)).sort((x, y) => E[y].depth - E[x].depth)[0];
  const legs = (w) => (E[w].on ? [`${E[w].on} low`, `${E[w].on} high`] : E[w].d < 0 ? ['left low', 'left up'] : ['right low', 'right up']);
  const precrease = (w, caption, id = `${w}-crease`) => k.add({
    id, type: 'crease', caption,
    folds: [{ line: lineNow(w), moving: near(folded(E[w].K, E[w].on), tipNow(w), 0.7), fold: V, only: legs(w) }],
  });
  const BR = 0.42;
  function reverse(w, caption, id = `${w}-inside`) {
    const [o, e] = lineNow(w), way = [(e[0] - o[0]) * 2, (e[1] - o[1]) * 2];
    const hits = k.pieces([{ line: lineNow(w), only: legs(w) }]).filter((p) => legs(w).some((l) => p.is(l)) && partOf(p) === (E[w].on ?? undefined))
      .flatMap((p) => p.o).filter((q) => Math.abs(side(lineNow(w), q)) < 1e-9).map((q) => (q[0] - o[0]) * way[0] + (q[1] - o[1]) * way[1]);
    const lines = [[Math.min(...hits), Math.max(...hits)].map((t) => [o[0] + way[0] * t, o[1] + way[1] * t])];
    const ease = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lead = (e) => 1 / Math.cos(e.beta / D);
    const n = 60;
    const op = (p) => (p >= 1 ? 0 : p < BR ? 180 * ease(p, 0, BR) : 180 - 2 * D * Math.atan(Math.tan(Math.min(179.9999, 180 * ease(p, BR, 1)) / 2 / D) / Math.sqrt(lead(E[w]))));
    const gam = (e, o) => { const r = 180 - o; return r >= 179.9999 ? 180 : 2 * D * Math.atan(lead(e) * Math.tan(r / 2 / D)); };
    const { d, on } = E[w];
    const chain = [];
    for (let e = E[w]; e; e = E[e.on]) chain.unshift(e.id);
    const still = done.filter((x) => !chain.includes(x));
    const inNew = (p) => legs(w).some((l) => p.is(l)) && partOf(p) === (on ?? undefined) && (on || d * (p.x - c) > 0)
      && side(lineNow(w), [p.x, p.y]) * side(lineNow(w), tipNow(w)) > 1e-9;
    const which = (p, x) => (x === w ? inNew(p) : partOf(p) === x && !inNew(p));
    const free = (p) => !chain.some((x) => which(p, x)) && !still.some((x) => partOf(p) === x);
    const go = (level) => k.form({
      id, caption, arrow: 'inside', ...(thin ? { lines } : {}), ...(thin ? { settle: true, joined: true } : { level }),
      cuts: [{ line: [[c, 0], [c, 1]], only: ['front'] }, { line: lineNow(w), only: legs(w) }],
      bodies: [
        { id: 'behind', stack: 0 },
        ...still.map((x) => ({ id: x + ' at rest', pick: (p) => partOf(p) === x, stack: 1 })),
        { id: 'before', pick: (p) => free(p) && front(p) && d * (p.x - c) < 0, stack: 3 },
        { id: 'page', ...(thin ? { at: level } : {}), line: [[c, 0], [c, 1]], rises: [c + d * 0.2, c], turn: table(op, n), pick: (p) => free(p) && front(p) && d * (p.x - c) > 0, stack: 3 },
        ...chain.flatMap((x) => ['low', 'high'].map((hh) => {
          const e = E[x], sg = (hh === 'low' ? 1 : -1) * e.out;
          return {
            id: x + ' ' + hh, on: e.on ? e.on + ' ' + hh : hh === 'low' ? 'behind' : 'page',
            line: lineNow(x), rises: x === w ? tipNow(x) : folded(B, x),
            turn: table((p) => (x === w ? (p < BR ? 0 : sg * gam(e, op(p))) : sg * (180 - gam(e, op(p)))), n),
            pick: (p) => which(p, x) && front(p) === (hh === 'high'),
            stack: 1 + (1.5 * E[w].order.indexOf(`${x} ${hh}`)) / (E[w].order.length - 1),
          };
        })),
      ],
      grips: [{ at: near(tipNow(w), on ? folded(E[w].K, on) : K0, 0.03), pick: (p) => front(p) && legs(w).some((l) => p.is(l)) }],
    });
    const top = () => Math.max(...k.pieces().map((p) => p.layer)) + 0.5;
    const before = top();
    go([before, before]);
    const after = top();
    k.steps.pop();
    go([before, after]);
    done.push(w);
  }
  return { precrease, reverse, tipNow: (w) => folded(B, w) };
}
