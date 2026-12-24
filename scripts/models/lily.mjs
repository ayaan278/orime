// The traditional lily. A small square is squashed and petal folded on all four sides, narrowed, and opened into a flower.
//
// Seen from its closed corner the folded paper is eight thin plates around one line, the axis. Each plate is a slice of
// 45 degrees of the sheet, between a corner of the sheet and the middle of an edge, folded in two.
import { D, Kit, r, table } from './kit.mjs';
import { square } from './square.mjs';
import { bow } from './bow.mjs';
import { angle, basis, unwrap, v } from './pull.mjs';

const V = 'valley', M = 'mountain', c = 0.5, h = Math.SQRT1_2;
const k = new Kit({
  name: 'Lily',
  level: 'Hard',
  credit: 'Traditional',
  paper: { up: '#fff6ee', down: '#e58aa5' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, coloured side down.',
  finish: 'There it is. You made a lily.',
  tap: 'Tap it to make it bloom again.',
  ending: 'bloom',
});
square(k);

const O = [c, c], B = [c, c - h], AXIS = [[c, 0], [c, 1]];
const from = (o, deg, l = 1) => [o[0] + l * Math.cos(deg / D), o[1] + l * Math.sin(deg / D)];
/** Which plate a piece belongs to, and whether it is in the half next to a corner of the sheet, a petal, or next to an edge. */
const turned = (p) => ((Math.atan2(p.sc[1] - c, p.sc[0] - c) * D + 360) % 360);
const plate = (p) => Math.floor(turned(p) / 45);
const outer = (p) => Math.abs((turned(p) % 90) - 45) < 22.5;
const name = (n, o) => `plate ${n} ${o ? 'petal' : 'edge'}`;
/** The plates from top to bottom, on the left and on the right. */
let left = [1, 2, 3, 4], right = [0, 7, 6, 5];
const place = (n) => { const i = left.indexOf(n); return i < 0 ? [1, 3 - right.indexOf(n)] : [-1, 3 - i]; };

/** One flap opens and lies flat, with its folded edge on the axis. `over` is the plate on the outside of the pile. */
const squash = (id, caption, flaps, grips) => {
  k.form({
    id, caption, arrow: 'over', settle: true, joined: true,
    lines: flaps.filter((f) => f.up > 0).flatMap((f) => [[O, B], [O, from(O, 270 + f.d * 22.5, 0.5 / Math.cos(22.5 / D))]]),
    cuts: [...(flaps.some((f) => f.over % 8 === 1 || f.over === 5) ? [{ line: AXIS, only: ['front', 'back'] }] : []),
      ...flaps.map((f) => ({ line: [O, from(O, 270 + f.d * 22.5)], only: f.names }))],
    bodies: [
      { id: 'rest', stack: 10 },
      ...flaps.flatMap(({ over, under, d, up }) => {
        const wide = (p) => Math.abs(p.x - c) > (c - p.y) * Math.tan(22.5 / D);
        const line = [O, from(O, 270 + d * 22.5)], rises = from(O, 270 + d * 40);
        return [
          { id: name(under, true), stack: 10 + up, pick: (p) => plate(p) === under && !wide(p) },
          { id: name(over, true), line: AXIS, rises: [c + d * 0.2, c], turn: up * 180, lead: 1, stack: 10 + 2 * up, pick: (p) => plate(p) === over && !wide(p) },
          { id: name(over, false), on: name(over, true), line, rises, turn: -up * 180, lead: Math.cos(22.5 / D), stack: 10 + 3 * up, pick: (p) => plate(p) === over && wide(p) },
          { id: name(under, false), line, rises, turn: up * 180, lead: Math.cos(22.5 / D), stack: 10 + 3 * up, pick: (p) => plate(p) === under && wide(p) },
        ];
      }),
    ],
    grips,
  });
  // The plate on the outside has gone over to the other side.
  for (const { over, d, up } of flaps) {
    const [a, b] = d < 0 ? [left, right] : [right, left];
    if (up > 0) b.unshift(a.shift()); else b.push(a.pop());
  }
};
const flip = (id, caption) => {
  k.add({ id, type: 'turn', caption, axis: AXIS });
  [left, right] = [[...right].reverse(), [...left].reverse()];
};
/** Turn plates over like pages: `n` in front from right to left, and as many behind from left to right. */
const pages = (id, caption, n) => {
  const front = right.slice(0, n), behind = left.slice(-n);
  left = [...front.toReversed(), ...left.slice(0, -n)];
  right = [...right.slice(n), ...behind.toReversed()];
  k.form({
    id, caption, arrow: 'over', settle: true, joined: true, lines: [[O, B]],
    bodies: Array.from({ length: 8 }, (_, i) => ({
      id: `plate ${i}`, stack: place(i)[1], pick: (p) => plate(p) === i,
      ...(front.includes(i) ? { line: AXIS, rises: [c + 0.2, c], turn: 180 } : behind.includes(i) ? { line: AXIS, rises: [c - 0.2, c], turn: -180 } : {}),
    })),
    grips: [{ at: [c + 0.12, c - 0.35] }],
  });
};

k.add({ id: 'flap-crease', type: 'crease', caption: 'Top left flap only: fold its upper edge in to the middle line. Press, then open it.',
  folds: [{ line: [O, from(O, 270 - 22.5)], moving: from(O, 270 - 40, 0.4), fold: V, only: ['front', 'left up'] }] });
squash('squash', 'Lift that flap, open it like a small book, and press it flat, so that its edge lies on the middle line.',
  [{ over: 1, under: 2, d: -1, up: 1, names: ['front', 'left up'] }], [{ at: [c - 0.33, c - 0.36] }]);
flip('over', 'Turn it over, like a page.');
squash('squash-two', 'Same here: lift the top left flap, open it, and press it flat.',
  [{ over: 5, under: 6, d: -1, up: 1, names: ['back', 'right low'] }], [{ at: [c - 0.33, c - 0.36] }]);
pages('page', 'Turn the right half of the top layer over to the left. Do the same behind.', 1);
squash('squash-three', 'Now the top right flap: open it and press it flat. Do the same behind.',
  [{ over: 4, under: 3, d: 1, up: 1, names: ['back', 'left low'] }, { over: 0, under: 7, d: -1, up: -1, names: ['front', 'right up'] }], [{ at: [c + 0.33, c - 0.36] }]);

/** The petal fold: how far below the closed corner its middle line runs, and where the sides of its small tab meet. */
const HY = c - h / 2, X = (h / 2) * Math.tan(22.5 / D), TIP = [c, c - 0.5];
const faces = { front: () => [left[0], right[0], 1], behind: () => [left[3], right[3], -1] };
const LEAD = Math.cos(56.25 / D) / Math.cos(11.25 / D);
const petal = (id, caption, which) => k.form({
  id, caption, arrow: 'over', settle: true, joined: true,
  lines: [[[c - X, HY], [c + X, HY]], ...[-1, 1].map((d) => [B, [c + d * X, HY]])],
  cuts: which.flatMap((w) => {
    const [l, r] = faces[w]();
    return [
      ...[-1, 1].map((d) => ({ line: [B, from(B, 90 + d * 22.5)], only: [name(d > 0 ? l : r, true)] })),
      { line: [[0, HY], [1, HY]], only: [name(l, false), name(r, false)] },
      ...[-1, 1].map((d) => ({ line: [TIP, from(TIP, 90 + d * 45)], only: [name(d > 0 ? l : r, false)] })),
    ];
  }),
  bodies: [
    { id: 'rest', stack: 10 },
    ...which.flatMap((w) => {
      const [l, r, up] = faces[w]();
      const mine = (p, o) => (plate(p) === l || plate(p) === r) && outer(p) === o;
      const tab = (p) => mine(p, false) && p.y < HY && Math.abs(p.x - c) < p.y - TIP[1];
      return [
        ...[l, r].map((n) => ({ id: `plate ${n} tab`, line: [[0, HY], [1, HY]], rises: B, turn: up * 180, lead: 1, stack: 10 + up, pick: (p) => tab(p) && plate(p) === n })),
        ...[-1, 1].flatMap((d) => {
          const n = d < 0 ? l : r, E = [c + d * X, HY], his = (p) => d * (p.x - c) > 0;
          return [
            { id: `plate ${n} under`, line: [B, E], rises: [c + d * 0.2, c - 0.5], turn: up * 180, lead: LEAD, stack: 10 + 2 * up, pick: (p) => mine(p, true) && his(p) && d * (p.x - c) > (p.y - B[1]) * Math.tan(22.5 / D) && p.y < HY + 0.08 },
            { id: `plate ${n} side`, on: `plate ${n} tab`, line: [TIP, E], rises: [c + d * 0.2, c - 0.5], turn: -up * 180, lead: LEAD, stack: 10 + 2 * up, pick: (p) => mine(p, false) && his(p) && p.y < HY && !tab(p) },
          ];
        }),
      ];
    }),
  ],
  grips: [{ at: [c, TIP[1] + 0.003] }],
});

/** Fold the small tabs back down, on both faces. */
const tabs = (id, caption) => k.add({
  id, type: 'fold', caption,
  folds: ['front', 'behind'].map((w, i) => ({ line: [[0, HY], [1, HY]], moving: [c, HY + 0.05], fold: i ? M : V, only: faces[w]().slice(0, 2).flatMap((n) => [`plate ${n} tab`, `plate ${n} side`]), not: ['down'], name: 'down' })),
});
k.add({ id: 'petal-crease', type: 'crease', caption: 'Top layers only: fold the two lower edges in to the middle line. Press, then open them.',
  folds: [-1, 1].map((d) => ({ line: [B, from(B, 90 + d * 22.5)], moving: [c - d * 0.17, c - 0.5], fold: V, only: [`plate ${d > 0 ? left[0] : right[0]} petal`, `plate ${d > 0 ? left[0] : right[0]} edge`] })) });
petal('petal', 'Lift the edge in the middle all the way up, and let the two sides fold in along your creases.', ['front']);
flip('over-two', 'Turn it over again.');
petal('petal-two', 'The same on this side: lift the middle edge up, and let the sides fold in.', ['front']);
tabs('tabs', 'Fold the small tab on top back down. Do the same behind.');
pages('page-two', 'Turn two layers over from right to left. Do the same behind.', 2);
petal('petal-three', 'These last two faces the same way: lift the middle edge, and the sides fold in. Front and back.', ['front', 'behind']);
tabs('tabs-two', 'Fold both small tabs back down, front and back.');
pages('page-three', 'Turn one layer over, front and back, until you see two smooth faces.', 1);

/** The sides of the smooth faces go in to the middle line, almost. That makes the narrow neck of the flower. */
const NARROW = 11.75;
const narrow = (id, caption) => k.add({
  id, type: 'fold', caption,
  folds: [[left[0], right[0], V], [left[3], right[3], M]].flatMap(([l, r, fold]) => [[l, -1], [r, 1]].map(([n, d]) => (
    { line: [O, from(O, 270 + d * NARROW)], moving: from(O, 270 + d * 20, 0.35), fold, only: [`plate ${n}`], name: 'narrow' }))),
});
narrow('narrow', 'Fold the two long upper edges in to the middle line. Do the same behind.');
pages('page-four', 'Turn two layers over again, front and back, until you see the last two smooth faces.', 2);
narrow('narrow-two', 'Fold the long edges in on these faces too, front and back.');

/**
 * Opening the flower. The plates spread around the axis, two and two together, and every petal bends away from it. There
 * is less room outside than the paper is wide, so where a petal leaves the neck a small pleat on each side goes in behind it.
 */
const SPREAD = 7, LEVEL = 0.43, K = [c, c - LEVEL], OUT = 62;
/** How many layers the near and far petals stand off the axis, so that the plates of all four fit between them. */
const ROOM = 10;
const cosd = (a) => Math.cos(a / D), sind = (a) => Math.sin(a / D);
/** Half the angle of a petal where it starts, just wide enough to reach the plates, and each half of a pleat. */
const WIDE = Math.atan(Math.tan((45 - SPREAD) / D) * sind(OUT)) * D, PLEAT = (90 - WIDE) / 2;
const ease = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far each plate goes around the axis, seen from the mouth, and which way the petal goes that it is half of. */
const PLATES = [
  ...[45 + SPREAD, 45 - SPREAD, SPREAD - 45, -45 - SPREAD].map((to, i) => ({ n: right[i], d: 1, i, to, face: [90, 0, 0, -90][i] })),
  ...[45 + SPREAD, 45 - SPREAD, SPREAD - 45, -45 - SPREAD].map((to, i) => ({ n: left[i], d: -1, i, to, face: [90, 180, 180, 270][i] })),
];
const away = (deg) => v([cosd(deg), 0, sind(deg)]);
/** Where the parts of one petal half are, with the plates opened by `open` from 0 to 1 and the petal bent out by `out` degrees. */
const parts = ({ d, i, to, face }, open, out) => {
  const phi = d > 0 ? to * open : 180 - to * open;
  const u = away(phi), x = away(face), a = v([0, -1, 0]);
  const half = Math.abs(phi - face), y = away(face + 90 * (i === 0 || i === 3 ? -d * Math.sign(to) : d * Math.sign(to)));
  const tip = a.clone().multiplyScalar(cosd(out)).addScaledVector(x, sind(out));
  const n = a.clone().multiplyScalar(sind(out)).addScaledVector(x, -cosd(out));
  const edge = (bow) => tip.clone().multiplyScalar(cosd(WIDE)).addScaledVector(y, sind(WIDE) * cosd(bow)).addScaledVector(n, sind(WIDE) * sind(bow));
  // Flat if there is room for it, and otherwise bent back along its middle until it fits between the plates.
  const past = (bow) => { const e = edge(bow); return Math.atan2(e.dot(y), e.dot(x)) * D - half; };
  let bow = 0;
  if (past(0) > 1e-9) {
    let [low, high] = [-90, 0];
    for (let k = 0; k < 60; k++) { const m = (low + high) / 2; if (past(m) > 0) high = m; else low = m; }
    bow = low;
  }
  const e = edge(bow), gap = Math.min(2 * PLEAT, u.angleTo(e) * D);
  // The bottom of the pleat lies behind the petal, on the side of the closed end.
  const mid = u.clone().add(e).normalize(), deep = Math.acos(Math.min(1, cosd(PLEAT) / cosd(gap / 2)));
  const across = u.clone().cross(e).normalize();
  if (across.dot(x) < 0) across.negate();
  const w = gap > 2 * PLEAT - 1e-6 ? mid : mid.multiplyScalar(Math.cos(deep)).addScaledVector(across, Math.sin(deep));
  const at = v([...K, 0]), way = (deg) => v([d * cosd(deg), -sind(deg), 0]);
  const lay = (p, q, pf, qf) => basis(at, p, q).multiply(basis(at, pf, qf).invert());
  const flat = [0, PLEAT, 2 * PLEAT, 90].map(way);
  return [lay(a, u, flat[3], flat[0]), lay(u, w, flat[0], flat[1]), lay(w, e, flat[1], flat[2]), lay(e, tip, flat[2], flat[3])];
};
const line = (d, j) => [K, [K[0] + d * 0.25 * cosd(j * PLEAT), K[1] - 0.25 * sind(j * PLEAT)]];
/** Where the petals curl, measured from the closed end, and by how much at each. */
const CURL = [0.532, 0.557, 0.582, 0.607, 0.632, 0.657, 0.68], BEND = [6, 9, 11, 13, 14, 14, 12];
const moment = (p) => ({ open: ease(p, 0, 0.5), out: OUT * ease(p, 0.25, 0.78), curl: ease(p, 0.68, 1) });
/** The finished flower closes to a bud at -1, tips first, and curls a little more at 1. */
const bloom = (q) => (q < 0 ? { open: 1, out: OUT * (1 - 0.4 * ease(-q, 0.25, 1)), curl: 1 - ease(-q, 0, 0.55) } : { open: 1, out: OUT, curl: 1 + 0.3 * q });
/** It ends up lying on its closed end and two petals, turned aside, with its mouth up. A turn around one line on the table does that. */
const ASIDE = 28, UP = 22, ROLL = 58;
const mouth = v([sind(ASIDE) * cosd(UP), -cosd(ASIDE) * cosd(UP), sind(UP)]);
const hingeline = Math.atan2(mouth.x, -mouth.y - 1), over = v([Math.cos(hingeline), Math.sin(hingeline), 0]);
const square_ = (p) => p.clone().addScaledVector(over, -p.dot(over));
const [was, now] = [square_(v([0, -1, 0])), square_(mouth)];
const LEAN = Math.atan2(was.clone().cross(now).dot(over), was.dot(now)) * D;
{
  const N = 40, S = 16, cuts = [], bends = [], bodies = [];
  const side = ([a, b], p) => (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]);
  const isPetal = (p) => outer(p) && p.y < K[1];
  for (const d of [-1, 1]) for (const j of [0, 1, 2]) cuts.push({ line: line(d, j), only: PLATES.filter((q) => q.d === d).map((q) => name(q.n, true)) });
  for (const y of CURL) for (const p of k.pieces(cuts, bends).filter(isPetal)) bends.push(...bow(p, [[0, c - y], [1, c - y]]));
  const lean = [O, [c + over.x, c + over.y]], rising = [c + over.y * -0.2, c + over.x * 0.2];
  bodies.push({ id: 'lean', line: lean, rises: rising, turn: table((p) => LEAN * ease(p, 0.05, 1), N) }, { id: 'roll', on: 'lean', line: AXIS, rises: [1, c], turn: table((p) => ROLL * ease(p, 0.05, 1), N) });
  for (const q of PLATES) {
    const { n, d, to } = q, id = `plate ${n}`;
    const both = (f) => ({ turn: unwrap(table((p) => f(moment(p)), N)), flap: (() => { const rest = f(bloom(0)); return Array.from({ length: S + 1 }, (_, i) => r(unwrap([f(bloom((2 * i) / S - 1))], rest)[0] - rest, 4)); })() });
    const mine = (p) => plate(p) === n;
    // Each plate turns around the layer that joins it to the other half of its petal, so that the two halves stay together.
    const at = k.pieces().find((p) => mine(p) && outer(p) && !p.is(`plate ${n} under`) && !p.is('narrow') && Math.abs(p.x - c) < 0.08).layer;
    const beyond = (p, j) => Math.sign(side(line(d, j), p)) === Math.sign(side(line(d, j), { x: c, y: B[1] }));
    bodies.push({ id, on: 'roll', line: AXIS, rises: [c + d, c], at: [at, [ROOM, 0, 0, -ROOM][q.i]], ...both((m) => to * m.open), pick: (p) => mine(p) && !isPetal(p) });
    ['pleat', 'pleat back', 'out'].forEach((w, j) => {
      const rises = [c + d * 0.01, B[1]];
      bodies.push({ id: `${id} ${w}`, on: [id, `${id} pleat`, `${id} pleat back`][j], line: line(d, j), rises, at,
        ...both((m) => { const g = parts(q, m.open, m.out); return angle(g[j], g[j + 1], line(d, j), rises); }),
        pick: (p) => mine(p) && isPetal(p) && beyond(p, j) && !(j < 2 && beyond(p, j + 1)) && !(j === 2 && p.y < c - CURL[0]) });
    });
    // Front petals bend up and away, back petals down and away.
    const sign = [1, -1, 1, -1][q.i];
    CURL.forEach((y, i) => bodies.push({
      id: `${id} curl ${i + 1}`, on: i ? `${id} curl ${i}` : `${id} out`, line: [[0, c - y], [1, c - y]], rises: B, at, ...both((m) => sign * BEND[i] * m.curl),
      pick: (p) => mine(p) && isPetal(p) && p.y < c - y && !(p.y < c - (CURL[i + 1] ?? 9)),
    }));
  }
  k.form({ id: 'open', caption: 'Hold the closed end. Pull the four petals out one by one, and curl their tips over your finger.', arrow: 'open', lines: [[[c - 0.083, K[1]], [c + 0.083, K[1]]]], cuts, bends, bodies, grips: [{ at: [c - 0.002, B[1] + 0.012], pick: outer }] });
}
k.save('lily.json');
export { k };
