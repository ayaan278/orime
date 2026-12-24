// The traditional water bomb: a triangle with four loose flaps, locked into a packet, and blown up into a cube.
import { D, Kit, table } from './kit.mjs';
import { eighth, hinges, puff } from './puff.mjs';
import { bow } from './bow.mjs';
import { waterbomb } from './waterbomb.mjs';

const c = 0.5, u = 0.125;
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
const { flaps, lock, over } = waterbomb(k);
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
