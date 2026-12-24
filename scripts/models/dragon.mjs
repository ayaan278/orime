// A dragon of our own, made for Orime from the traditional bird base. It has a curved neck, a crested head, a tail that
// droops at its end, and wings pleated like a bat's.
import { D, Kit, table } from './kit.mjs';
import { bird, c, front, limbs } from './bird.mjs';

const k = new Kit({
  name: 'Dragon',
  level: 'Hard',
  credit: 'Orime',
  paper: { up: '#f3cf7a', down: '#6a559c' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, coloured side down.',
  finish: 'There it is. You made a dragon.',
  tap: 'Tap it to make it fly.',
  ending: 'swoop',
});
bird(k);

const { precrease, reverse } = limbs(k, [
  { d: -1, parts: [{ id: 'chest', to: 150 }, { id: 'neck', at: 0.2, to: 84 }, { id: 'crest', at: 0.3, to: 42 }, { id: 'head', at: 0.385, to: 194 }] },
  { d: 1, parts: [{ id: 'tail', to: 48 }, { id: 'tip', at: 0.31, to: -12 }] },
], [c, 0.285], true);
precrease('chest', 'Fold the left leg up and far out to the side. Press, then open it.');
reverse('chest', 'Open the left side like a page, push that leg up inside, and close it.');
precrease('neck', 'Bend the same leg up, near its middle, for the neck. Press, then open it.');
reverse('neck', 'Open the left side again. This time wrap the neck around the outside of the fold, and close it.');
precrease('crest', 'Fold the end of the neck back, on a long slant. Press, then open it.');
reverse('crest', 'Open the left side, push the end back inside the neck, and close it. It slips in between the wings.');
reverse('head', 'Open the left side once more, push the tip forward, and close it. That is the head, with a crest behind it.');
precrease('tail', 'Now the right leg: fold it up and out. Press, then open it.');
reverse('tail', 'Open the right side like a page, push the leg up inside, and close it. That is the tail.');
precrease('tip', 'Fold the end of the tail down a little. Press, then open it.');
reverse('tip', 'Open the right side, push the end of the tail down inside, and close it.');

/** The wings fold along this line. Their pleats all start at its front end, and run out at these angles. */
const FLOOR = 0.386, P = [0.372, FLOOR], RIBS = [17, 33, 48, 62], EDGES = [0, ...RIBS, 180];
const wing = ['petal lift', 'petal over -1', 'petal over 1', 'petal-two lift', 'petal-two over -1', 'petal-two over 1'];
const from = (a) => [P[0] + Math.cos(a / D), P[1] + Math.sin(a / D)];
const deg = (p) => Math.atan2(p.y - P[1], p.x - P[0]) * D;
/** How far each pleat runs, to the edge of the wing that goes from its tip to its back corner. */
const LONG = RIBS.map((a) => { const e = (0.793 - 0.459) / (c - 0.638), t = (e * (P[0] - c) + 0.793 - P[1]) / (Math.sin(a / D) - e * Math.cos(a / D)); return t; });
const SIDES = [{ n: 'near', s: 1 }, { n: 'far', s: -1 }];
k.form({
  id: 'pleats',
  caption: 'Pleat the top wing back and forth like a fan, always from its front corner. Do the same behind.',
  arrow: 'over', settle: true, joined: true,
  lines: RIBS.map((a, i) => [P, [P[0] + LONG[i] * Math.cos(a / D), P[1] + LONG[i] * Math.sin(a / D)]]),
  cuts: [0, ...RIBS].map((a) => ({ line: [P, from(a)], only: wing })),
  bodies: [
    { id: 'middle', stack: 10 },
    ...SIDES.flatMap(({ n, s }) => EDGES.slice(0, -1).map((a, i) => ({
      id: `${n} wing ${i}`, ...(i ? { on: `${n} wing ${i - 1}`, line: [P, from(a)], rises: from(a + 10), turn: s * (i % 2 ? 180 : -180) } : {}),
      stack: 10 + s * (i + 1),
      pick: (p) => wing.some((w) => p.is(w)) && front(p) === s > 0 && p.y > FLOOR && deg(p) > a && deg(p) < EDGES[i + 1],
    }))),
  ],
  grips: [{ at: [c - 0.001, 0.78], pick: front }],
});
{
  const FOLD = 52, OUT = 38;
  const ps = k.pieces(), low = Math.min(...ps.flatMap((p) => p.o.map((q) => q[1])));
  const inner = (s) => ps.filter((p) => !SIDES.some(({ n }) => EDGES.some((_, i) => p.is(`${n} wing ${i}`))) && front(p) === s > 0).map((p) => p.layer);
  const lv = (Math.max(...inner(-1)) + Math.min(...inner(1))) / 2;
  // Where the ribs lie while the wings are pleated shut.
  const at = [0];
  RIBS.forEach((a, i) => at.push(i ? at[i] + (i % 2 ? -1 : 1) * (a - RIBS[i - 1]) : a));
  const tip = (at[4] + deg({ x: c, y: 0.793 }) - RIBS[3]) / D, reach = Math.hypot(c - P[0], 0.793 - P[1]) - 0.008;
  k.form({
    id: 'wings',
    caption: 'Fold both wings down and out, and let their pleats spring half open.',
    arrow: 'open',
    lines: [[P, [0.628, FLOOR]]],
    level: [lv, lv],
    bodies: [
      { id: 'body', line: [[0, low], [1, low]], rises: [c, c], turn: 90 },
      ...SIDES.flatMap(({ n, s }) => EDGES.slice(0, -1).map((_, i) => {
        const id = `${n} wing ${i}`, way = i % 2 ? -1 : 1, mine = ps.filter((p) => p.is(id)).map((p) => p.layer);
        return {
          id: `${id} open`, on: i ? `${n} wing ${i - 1} open` : 'body', line: [P, from(at[i])], rises: from(at[i] + way * 10),
          // Each pleat was shut, and opens until it only makes a small angle with the last one.
          turn: i ? table((p) => s * (180 - FOLD) * Math.min(1, p * 1.15), 24) : table((p) => s * OUT * p, 24),
          at: i ? (s > 0 ? Math.min(...mine) - 0.5 : Math.max(...mine) + 0.5) : s > 0 ? Math.min(...mine) : Math.max(...mine),
          // The pleats spread as the wings beat down, and close a little on the way up.
          flap: i ? [-s * 9, 0, s * 13] : [-s * 20, 0, s * 34],
          pick: (p) => p.is(id),
        };
      })),
    ],
    // The tip of the near wing.
    grips: [{ at: [P[0] + reach * Math.cos(tip), P[1] + reach * Math.sin(tip)], pick: front }],
  });
}
k.save('dragon.json');
export { k };
