// The traditional turtle from one square. Its shell is a flat kite until the last step, when a pinch at the back domes it.
import { Kit, D, table } from './kit.mjs';
import { angle, basis, unwrap, v } from './pull.mjs';
import { bow } from './bow.mjs';

const V = 'valley', c = 0.5;
/** Half the sheet is one unit here. X runs to the side, and Y away from you, both from the middle of the sheet. */
const at = (x, y) => [c + x / 2, c + y / 2];
const S = [['left', -1], ['right', 1]];
const T = Math.tan(Math.PI / 8), R = Math.SQRT1_2;
export const k = new Kit({
  name: 'Turtle',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#2f8c80', down: '#f6efdc' },
  intro: 'Lay a square sheet in front of you, coloured side up.',
  finish: 'Slow and steady. You made a turtle.',
  tap: 'Tap it to send it for a walk.',
  ending: 'crawl',
});
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const middle = [at(0, -1), at(0, 1)];
const top = (f = () => true) => Math.max(...k.pieces().filter(f).map((p) => p.layer));

k.add({ id: 'middle', type: 'crease', caption: 'Bring the left edge over to the right edge. Press, then open it. That line is the middle.', folds: [{ line: middle, moving: at(-0.8, 0), fold: V }] });
// They are named by the side they are on once the paper is turned over.
k.add({ id: 'corners', type: 'fold', caption: 'Fold the two near corners in to the middle line.', folds: S.map(([n, d]) => ({ line: [at(0, -1), at(-d, 0)], moving: at(-d * 0.9, -0.9), fold: V, name: `${n} arm` })) });
k.add({ id: 'over', type: 'turn', caption: 'Turn it over.', axis: middle });

// The near edges come in to the middle, and the loose corners behind them swing out to the sides.
const slope = (d) => [at(0, -1), at(d * 2 * T, 1)];
k.form({
  id: 'kite', arrow: 'inside', lines: S.map(([, d]) => slope(d)), caption: 'Fold the two near edges in to the middle. Let the corners behind them swing out to the sides.',
  level: [1, 0.5],
  cuts: S.map(([n, d]) => ({ line: slope(d), not: [`${n} arm`] })),
  bodies: [
    { id: 'shell', stack: 0, pick: (p) => !S.some(([n]) => p.is(`${n} arm`)) && Math.abs(p.x - c) < (p.y * T) },
    ...S.flatMap(([n, d]) => [
      { id: `${n} side`, line: slope(d), rises: at(d, 0.3), turn: 180, stack: 1, pick: (p) => !p.is(`${n} arm`) && !S.some(([m]) => p.is(`${m} arm`)) && (p.x - c) * d > p.y * T },
      { id: `${n} paw`, on: `${n} side`, line: [at(0, -1), at(d, 0)], rises: at(0, 0), turn: table((p) => -80 * Math.sin(Math.PI * p) ** 2), stack: 2, pick: (p) => p.is(`${n} arm`) },
    ]),
  ],
  grips: S.map(([, d]) => ({ at: at(d * 0.55, -0.4), pick: (p) => p.layer === 1 })),
});

// The far corners in to the middle, one over the other, and part of the way out again.
const FAR = (d) => [at(0, 1), at(d, 0)], FOOT = 0.73;
const past = (p, d, s) => ((p.x - c) * d + (p.y - c)) * 2 - s;
const back = (p) => !p.is('left arm') && !p.is('right arm');
k.form({
  id: 'far', arrow: 'over', lines: S.map(([, d]) => [at(0, 1), at(d * (2 - Math.SQRT2), Math.SQRT2 - 1)]), caption: 'Fold the far left corner in to the middle, then the far right corner over it.',
  level: [0.5, 1.5],
  cuts: S.map(([n, d]) => ({ line: FAR(d), not: ['left arm', 'right arm'] })),
  bodies: [
    { id: 'rest', stack: 0 },
    ...S.map(([n, d], i) => ({ id: `${n} back`, line: FAR(d), rises: at(d, 1), turn: table((p) => 180 * (i ? ease(0.22, 1, p) : ease(0, 0.78, p)), 60), stack: 1 + i, pick: (p) => back(p) && past(p, d, 1) > 0 && (p.x - c) * d > 0 })),
  ],
  grips: S.map(([, d]) => ({ at: at(d * 0.8, 0.985) })),
});
const ROUND = 0.09;
k.add({ id: 'round', type: 'fold', caption: 'Fold the two side corners in a little, through all the layers. This rounds the shell.', folds: S.map(([n, d]) => ({ line: [at(d * (2 - Math.SQRT2 - ROUND), -1), at(d * (2 - Math.SQRT2 - ROUND), 1)], moving: at(d * 0.55, 0.4), fold: V, not: ['left arm', 'right arm'], name: `${n} round` })) });
{
  const loose = (p, n) => p.is(`${n} back`) && !p.is(`${n} round`);
  const l = (d) => [at(0, FOOT), at(d * FOOT, 0)];
  k.form({
    id: 'feet', arrow: 'over', lines: S.map(([, d]) => [at(0, FOOT), at(d * 0.39, FOOT - 0.39)]), caption: 'Fold the two loose points back out, past the edge. These are the back feet.',
    level: [top() - 1, top()],
    cuts: S.map(([n, d]) => ({ line: l(d), only: [`${n} back`], not: [`${n} round`] })),
    bodies: [
      { id: 'rest', stack: 0 },
      ...S.map(([n, d], i) => ({ id: `${n} foot`, line: l(d), rises: at(-d * 0.1, 0.3), turn: table((p) => 180 * (i ? ease(0, 0.78, p) : ease(0.22, 1, p)), 60), stack: 1, pick: (p) => loose(p, n) && past(p, d, FOOT) < 0 })),
    ],
    grips: S.map(([n, d]) => ({ at: at(d * 0.02, 0.27), pick: (p) => loose(p, n) })),
  });
}
const NECK = R - 1, H = 0.293 * R, HEAD = NECK + H;
const across = (y) => [at(-1, y), at(1, y)];
k.add({ id: 'point-down', type: 'fold', caption: 'Fold the near point away from you, along the line between the two side points.', folds: [{ line: across(NECK), moving: at(0, -0.8), fold: V, name: 'fore' }] });
k.add({ id: 'point-up', type: 'fold', caption: 'Fold the point back towards you, so it looks out past the edge. This is the head.', folds: [{ line: across(HEAD), moving: at(0, 0.2), fold: V, only: ['fore'], name: 'head' }] });
{
  // The wide head gets a neck. On each side the top layer opens, slides in, and lies down again.
  const P = [T * (R - H), HEAD], TIP = [R, NECK], Q = [R - H, HEAD];
  const ray = (deg, d) => v([d * Math.cos(deg / D), Math.sin(deg / D), 0]);
  const SIDE = -90, IN = -67.5, LEG = -22.5;
  const N = 48;
  const moments = table((p) => {
    const turn = (a, axis, deg) => a.clone().applyAxisAngle(axis, deg / D);
    const leg = ray(LEG, 1), side = ray(SIDE, 1);
    const b = 180 * p;
    const F = turn(ray(0, 1), leg, b);
    if (F.z < -1e-9) F.copy(turn(ray(0, 1), leg, -b));
    const inn = (a) => { const m = turn(ray(IN, 1), side, a); return m.z < -1e-9 ? turn(ray(IN, 1), side, -a) : m; };
    const off = (a) => inn(a).angleTo(F) - 67.5 / D;
    return { p, F, inn, off };
  }, N);
  let last = 0;
  const places = moments.map(({ p, F, inn, off }) => {
    // Of the ways the layer can lie at this moment, take the one nearest the moment before.
    let a = p === 0 ? 0 : p === 1 ? 180 : undefined;
    if (a === undefined) {
      const roots = [];
      for (let x = 0; x < 180; x += 0.5) if (off(x) * off(x + 0.5) <= 0) {
        let [lo, hi] = [x, x + 0.5];
        for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (off(lo) * off(m) <= 0) hi = m; else lo = m; }
        roots.push(lo);
      }
      a = roots.sort((x, y) => Math.abs(x - last) - Math.abs(y - last)).find((x) => x > 0.01) ?? last;
    }
    last = a;
    const M = inn(a);
    return S.map(([, d]) => {
      const o = v([...at(d * P[0], P[1]), 0]), f = (w) => v([d * w.x, w.y, w.z]);
      const seat = (x, y, x0, y0) => basis(o, f(x), f(y)).multiply(basis(o, f(x0), f(y0)).invert());
      return { rest: basis(o, v([1, 0, 0]), v([0, 1, 0])).multiply(basis(o, v([1, 0, 0]), v([0, 1, 0])).invert()), cheek: seat(ray(SIDE, 1), M, ray(SIDE, 1), ray(IN, 1)), leg: seat(ray(LEG, 1), F, ray(LEG, 1), ray(0, 1)), neck: seat(M, F, ray(IN, 1), ray(0, 1)) };
    });
  });
  const loose = (p, n) => p.is(`${n} arm`) && p.is('fore');
  const l = (d, deg) => [at(d * P[0], P[1]), at(d * (P[0] + Math.cos(deg / D)), P[1] + Math.sin(deg / D))];
  const turnOf = (i, on, id, line, rises) => unwrap(places.map((q) => angle(q[i][on], q[i][id], line, rises)));
  const deg = (p, d) => Math.atan2((p.y - c) * 2 - P[1], (p.x - c) * 2 * d - P[0]) * D;
  const bends = [];
  for (const [n, d] of S) for (const [a, up] of [[SIDE, true], [IN, true], [LEG, false]])
    for (const q of k.pieces([], bends).filter((p) => loose(p, n) && p.is('head') === up)) bends.push(...bow(q, l(d, a)));
  k.form({
    id: 'neck', arrow: 'inside', caption: 'Lift the top layer on each side of the head. Slide it in to make a neck, and press it flat.',
    level: [top(), top()],
    bends, lines: S.flatMap(([, d]) => [[at(d * P[0], P[1]), at(d * P[0], NECK - 0.086)], [at(d * P[0], P[1]), at(d * TIP[0], TIP[1])]]),
    bodies: [
      { id: 'rest', stack: 0 },
      ...S.flatMap(([n, d], i) => {
        const cheek = [l(d, SIDE), at(d * 0.4, -0.3)], leg = [l(d, LEG), at(d * 0.4, -0.1)], open = [[at(d * P[0], P[1]), at(d * Q[0], Q[1])], at(d * 0.3, -0.2)];
        return [
          { id: `${n} cheek`, line: cheek[0], rises: cheek[1], turn: turnOf(i, 'rest', 'cheek', ...cheek), stack: 1, pick: (p) => loose(p, n) && p.is('head') && deg(p, d) > SIDE && deg(p, d) < IN },
          { id: `${n} thigh`, line: leg[0], rises: leg[1], turn: turnOf(i, 'rest', 'leg', ...leg), stack: 2, pick: (p) => loose(p, n) && !p.is('head') && deg(p, d) > LEG && deg(p, d) < 30 },
          { id: `${n} neck`, on: `${n} thigh`, line: open[0], rises: open[1], turn: turnOf(i, 'leg', 'neck', ...open), stack: 2, pick: (p) => loose(p, n) && p.is('head') && deg(p, d) > IN && deg(p, d) < 30 },
        ];
      }),
    ],
    grips: S.map(([n, d]) => ({ at: at(d * (Q[0] - 0.03), Q[1] - 0.01), pick: (p) => loose(p, n) && p.is('head') })),
  });
}
k.add({ id: 'over-again', type: 'turn', caption: 'Turn it over again. There is the shell.', axis: middle });
{
  // A pinch at the back takes a narrow wedge out of the shell. The front halves then have to tip down to the sides, and
  // the back has to fall away: with square corners in front, the two always go together, and the paper never bends.
  const PITCH = 1.3, LEG = [62, 25, 12], LIFT = 14;
  // As it walks, the two feet on one side come up while it leans on the other.
  const raised = (d) => (d > 0 ? [0, 0, LIFT] : [LIFT, 0, 0]);
  const PEAK = Math.SQRT2 - 1; // where the two side corners meet the middle line
  const SIDE = 20 / D, FALL = 28 / D, DART = Math.asin(Math.sin(SIDE) * Math.sin(FALL));
  const KNEE = 0.45, ANKLE = 0.58, HEEL = 1.04;
  const o = v([...at(0, PEAK), 0]);
  const flat = (deg) => v([Math.sin(deg), Math.cos(deg), 0]);
  const spots = table((p) => {
    const w = SIDE * p, e = Math.PI / 2 - FALL * p;
    const out = (d) => v([d * Math.cos(w), 0, -Math.sin(w)]);
    const A = Math.hypot(Math.cos(w), Math.cos(e) * Math.sin(w));
    const open = Math.max(0, Math.asin(Math.min(1, Math.sin(DART) / A)) - Math.atan2(Math.cos(e) * Math.sin(w), Math.cos(w)));
    const m = v([0, Math.sin(e), -Math.cos(e)]), down = v([0, -Math.cos(e), -Math.sin(e)]);
    const edge = (d) => m.clone().multiplyScalar(Math.cos(open)).add(v([d * Math.sin(open), 0, 0]));
    const deep = Math.acos(Math.min(1, Math.cos(DART) / Math.cos(open)));
    const keel = m.clone().multiplyScalar(Math.cos(deep)).addScaledVector(down, Math.sin(deep));
    const seat = (a, b, a0, b0) => basis(o, a, b).multiply(basis(o, a0, b0).invert());
    const g = { whole: seat(v([1, 0, 0]), v([0, 1, 0]), v([1, 0, 0]), v([0, 1, 0])) };
    for (const [n, d] of S) {
      g[`${n} front`] = seat(out(d), v([0, -1, 0]), v([d, 0, 0]), v([0, -1, 0]));
      g[`${n} rear`] = seat(out(d), edge(d), v([d, 0, 0]), flat(d * DART));
      if (open > 1e-6 && deep > 1e-6) g[`${n} dart`] = seat(edge(d), keel, flat(d * DART), flat(0));
      else g[`${n} dart`] = p < 0.5 ? g[`${n} rear`] : null;
    }
    return g;
  }, 48);
  const last = spots.at(-1);
  // Closed, the two sides of the pinch hang straight down from the ridge.
  for (const [n, d] of S) last[`${n} dart`] ??= (() => {
    const e = Math.PI / 2 - FALL, m = v([0, Math.sin(e), -Math.cos(e)]), down = v([0, -Math.cos(e), -Math.sin(e)]);
    return basis(o, m, m.clone().multiplyScalar(Math.cos(DART)).addScaledVector(down, Math.sin(DART))).multiply(basis(o, flat(d * DART), flat(0)).invert());
  })();
  const rear = (p) => (p.y - c) * 2 > PEAK, lean = (p) => Math.atan2((p.x - c) * 2, (p.y - c) * 2 - PEAK);
  const line = (a) => [at(0, PEAK), at(Math.sin(a), PEAK + Math.cos(a))];
  const cuts = [{ line: across(PEAK) }, { line: middle }];
  const body = (id, on, l, rises, pick) => ({ id, on, line: l, rises, turn: unwrap(spots.map((g) => angle(g[on], g[id], l, rises))), pick });
  const foot = (p, d) => p.names.some((n) => / foot$/.test(n)) && past(p, d, HEEL) > 0;
  const paw = (p, x) => p.names.some((n) => / arm$/.test(n)) && Math.abs(p.x - c) * 2 > x;
  const mine = (p, d) => (p.x - c) * d > 0;
  const bends = [];
  const bend = (l, who) => { for (const q of k.pieces(cuts, bends).filter(who)) bends.push(...bow(q, l)); };
  for (const d of [1, -1]) {
    bend(line(d * DART), rear);
    bend([at(d * HEEL, 0), at(0, HEEL)], (p) => p.names.some((n) => / foot$/.test(n)) && mine(p, d));
    for (const x of [KNEE, ANKLE]) bend([at(d * x, -1), at(d * x, 1)], (p) => paw(p, 0) && mine(p, d));
  }
  const inPleat = [...new Set(k.pieces(cuts, bends).filter((p) => rear(p) && Math.abs(lean(p)) < DART).map((p) => p.layer))].sort((a, b) => b - a);
  k.form({
    id: 'stand', arrow: 'inside', caption: 'Pinch a small pleat under the back of the shell, and it domes up. Bend the four feet down, and it stands.',
    level: [top(), top()], cuts, bends,
    bodies: [
      { id: 'whole', virtual: true, line: across(PEAK), rises: at(0, -1), turn: PITCH },
      ...S.flatMap(([n, d]) => [
        body(`${n} front`, 'whole', middle, at(d, 0), (p) => !rear(p) && mine(p, d) && !paw(p, KNEE) && !p.is('head')),
        // The head lies deeper in the pile, so it bends at its own height.
        { ...body(`${n} front`, 'whole', middle, at(d, 0), (p) => mine(p, d) && p.is('head')), id: `${n} head`, at: top((p) => p.is('head')) },
        { id: `${n} leg`, on: `${n} front`, line: [at(d * KNEE, -1), at(d * KNEE, 1)], rises: at(d, 0), turn: -LEG[0], flap: raised(d), pick: (p) => !rear(p) && mine(p, d) && paw(p, KNEE) && !paw(p, ANKLE) },
        { id: `${n} toes`, on: `${n} leg`, line: [at(d * ANKLE, -1), at(d * ANKLE, 1)], rises: at(d, 0), turn: LEG[1], pick: (p) => !rear(p) && mine(p, d) && paw(p, ANKLE) },
        body(`${n} rear`, `${n} front`, across(PEAK), at(0, 1), (p) => rear(p) && lean(p) * d > DART && !foot(p, d)),
        { id: `${n} heel`, on: `${n} rear`, line: [at(d * HEEL, 0), at(0, HEEL)], rises: at(d, 1), turn: -LEG[2], flap: raised(d), pick: (p) => rear(p) && foot(p, d) },
        // Inside the pleat, each layer bends at its own height too.
        ...inPleat.map((h) => ({ ...body(`${n} dart`, `${n} rear`, line(d * DART), at(0, 1), (p) => p.layer === h && rear(p) && lean(p) * d > 0 && lean(p) * d < DART), id: `${n} dart ${h}`, at: top() - 0.45 * (top() - h) })),
      ]),
    ].map(({ on, ...b }) => ({ ...b, ...(on ? { on } : {}) })),
    lines: [[at(0, PEAK), at(0, 1)], ...S.flatMap(([, d]) => [[at(0, PEAK), at(d * 0.0835, 0.9)], [at(d * KNEE, NECK), at(d * KNEE, NECK + R - KNEE)]])],
    grips: S.map(([, d]) => ({ at: at(d * 0.68, NECK + 0.012), pick: (p) => paw(p, ANKLE) })),
  });
}
if (process.argv[2]) k.dump();
k.save('turtle.json');
