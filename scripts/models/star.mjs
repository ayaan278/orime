// The traditional ninja star with four points, from two sheets. The second unit is the mirror image of the first.
import { LAYER_GAP } from '../../src/fold/motion.ts';
import { Kit, D } from './kit.mjs';

const V = 'valley', SIDE = 0.48, GAP = 1 - 2 * SIDE;
/** The width of a folded strip. Every later fold is measured with it. */
const w = SIDE / 4;
const k = new Kit({
  name: 'Ninja star',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#f6efe4', down: '#c8423f' },
  second: { up: '#f6efe4', down: '#3b4350' },
  intro: 'This one takes two square sheets, the same size. Lay them side by side, coloured side down. Two colours look best.',
  finish: 'Four points, locked together. You made a ninja star.',
  tap: 'Tap it to send it spinning.',
  ending: 'spin',
});
const right = SIDE + GAP;
const mid = [SIDE / 2, right + SIDE / 2];
const upright = (x) => [[x, 0], [x, 1]];
const level = (y) => [[0, y], [1, y]];
const both = (f) => ['one', 'two'].map((n, i) => ({ only: [n], fold: V, ...f(i) }));
k.add({ id: 'long', type: 'crease', caption: 'Do the same to both sheets each time. Fold each in half to the side, press, and open.', folds: both((i) => ({ line: upright(mid[i]), moving: [i ? 0.99 : 0.01, 0.2] })) });
k.add({ id: 'across', type: 'crease', caption: 'Bring each near edge up to the far edge. Press, then open.', folds: both((i) => ({ line: level(SIDE / 2), moving: [mid[i], 0.01] })) });
k.add({ id: 'doors', type: 'fold', caption: 'Fold the long sides in to the middle line, like cupboard doors.', folds: both((i) => i).flatMap((_, i) => [-1, 1].map((d) => ({ line: upright(mid[i] + d * w), moving: [mid[i] + d * 1.5 * w, 0.2], fold: V, only: [['one', 'two'][i]] }))) });
k.add({ id: 'strip', type: 'fold', caption: 'Close both like books, so the two strips end up side by side.', folds: both((i) => ({ line: upright(mid[i]), moving: [mid[i] + (i ? 0.5 : -0.5) * w, 0.2] })) });
/** Points of the first unit in strip widths: 0 to 1 across, 0 to 4 up. The second is its mirror image. */
const at = (i) => ([x, y]) => [i ? mid[1] - x * w : mid[0] + x * w, y * w];
const pairs = (list) => both((i) => i).flatMap((_, i) => list.map(({ line, moving, name }) => ({ line: line.map(at(i)), moving: at(i)(moving), fold: V, only: [['one', 'two'][i]], ...(name ? { name: `${['one', 'two'][i]} ${name}` } : {}) })));
k.add({ id: 'tips', type: 'fold', caption: 'Fold each short end over to a side, to make slanted tips. The two strips lean opposite ways.', folds: pairs([
  { line: [[0, 4], [1, 3]], moving: [1, 4] },
  { line: [[1, 0], [0, 1]], moving: [0, 0] },
]) });
k.add({ id: 'arms', type: 'fold', caption: 'Fold the top of each strip out to one side, and the bottom out to the other.', folds: pairs([
  { line: [[0, 2], [1, 3]], moving: [0, 3.5], name: 'top' },
  { line: [[1, 2], [0, 1]], moving: [1, 0.5], name: 'bottom' },
]) });
const hub = at(0)([0.5, 2]), other = at(1)([0.5, 2]);
k.add({ id: 'turn-one', type: 'turn', caption: 'Turn over the red one only.', axis: upright(hub[0]), only: ['one'] });
k.add({ id: 'cross', type: 'place', caption: 'Turn the dark one sideways and lay it across the red one, middle on middle.', only: ['two'], from: other, to: hub, spin: 90 });

/**
 * One pair of tips goes into the other unit's pockets. In strip widths from the middle, the pockets open along x = 0, and
 * the tips fold over x = -0.5 and x = 0.5. Nothing else moves: each tip rolls over, lies down at the edge of the pocket,
 * and slides under it while the roll flattens. The far side of the star is the mirror image of this one.
 */
const rad = (d) => d / D;
const N = 60, LAID = 80;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where the roll bends, counted from the fold. The last part goes under in two halves, which only differ in when they do. */
const PARTS = [0, 0.25, 0.5, 0.75, 1];
/** How high the roll stands on the near pocket, in strip widths, and the same in layers. */
const FOOT = 0.045, LAYERS = (FOOT * w) / LAYER_GAP;
function motion(p) {
  const over = smooth(0, 0.46, p), down = smooth(0, 0.56, p), roll = LAID * (1 - smooth(0.54, 1, p));
  // Which way each part points: 180 is out from the middle, 90 is up, 0 is in to the middle. The last part is level
  // before it touches down, and the roll sinks as it flattens.
  const foot = FOOT * smooth(8, 50, roll);
  const steep = (x) => -Math.asin(Math.max(0, Math.sin(rad(x)) - foot / 0.25)) * D;
  const [a, b, c] = p < 0.55 ? [180 - (180 - LAID) * over, 180 - (180 - steep(LAID)) * down, 180 - 180 * over] : [roll, steep(roll), 0];
  // Each half of the last part drops below the edge as it goes under the pocket.
  const sink = (from, to) => (p < 0.55 ? 0 : -((LAYERS * foot) / FOOT) * smooth(-from, -to, -roll));
  return { turns: [180 - a, a - b, b - c, 0], lifts: [0, 0, sink(62, 44), sink(LAID - 1, 66)] };
}
function tuck({ id, caption, tips, pockets, f }) {
  const m = Array.from({ length: N + 1 }, (_, i) => motion(i / N));
  const inv = (p) => { const q = [(p[0] - hub[0]) / w, (p[1] - hub[1]) / w]; return id === 'tuck' ? q : [q[1], q[0]]; };
  const used = (p) => p.names.some((n) => n.startsWith('tuck ') && !n.endsWith('pocket'));
  const parts = [-1, 1].flatMap((d) => {
    const s = ([x, y]) => f([-d * x, -d * y]);
    const mine = (p) => { const [x, y] = inv([p.x, p.y]); return [-d * x, -d * y]; };
    const n = d < 0 ? 'first' : 'second';
    const tip = (p) => tips.some((t) => p.is(t)) && mine(p)[0] < -0.5;
    return [
      { id: `${id} ${n} pocket`, stack: 2, pick: (p) => p.is(pockets[d < 0 ? 0 : 1]) && !used(p) },
      ...PARTS.slice(0, -1).map((from, i) => ({
        id: `${id} ${n} tip ${i + 1}`, ...(i ? { on: `${id} ${n} tip ${i}` } : {}),
        line: [s([-0.5 - from, 0]), s([-0.5 - from, 1])], rises: s([-1.6, 0]),
        turn: m.map((x) => x.turns[i]), ...(i > 1 ? { lift: m.map((x) => x.lifts[i]) } : {}), stack: i < 2 ? 3 : 1,
        pick: (p) => tip(p) && -0.5 - mine(p)[0] > from && -0.5 - mine(p)[0] < PARTS[i + 1],
      })),
    ];
  });
  const cut = [-0.5, 0.5].map((x) => ({ line: [f([x, -2]), f([x, 2])], only: tips }));
  // The end of each tip bows softly where it goes under the pocket, so it leaves no mark.
  const bends = k.pieces(cut).filter((p) => tips.some((t) => p.is(t))).flatMap((p) => {
    const inverse = p.place.clone().invert();
    return PARTS.slice(1, -1).flatMap((x) => [-0.5 - x, 0.5 + x]).flatMap((x) => {
      const a = f([x, -2]), b = f([x, 2]);
      const hits = [];
      p.o.forEach((q, i) => {
        const r = p.o[(i + 1) % p.o.length];
        const u = (z) => (b[0] - a[0]) * (z[1] - a[1]) - (b[1] - a[1]) * (z[0] - a[0]);
        if (u(q) * u(r) < -1e-12) { const t = u(q) / (u(q) - u(r)); hits.push([q[0] + t * (r[0] - q[0]), q[1] + t * (r[1] - q[1])]); }
        else if (Math.abs(u(q)) < 1e-9) hits.push(q);
      });
      if (hits.length !== 2 || Math.hypot(hits[0][0] - hits[1][0], hits[0][1] - hits[1][1]) < 1e-6) return [];
      return [hits.map((q) => { const z = inverse.elements; return [z[0] * q[0] + z[4] * q[1] + z[12], z[1] * q[0] + z[5] * q[1] + z[13]]; })];
    });
  });
  const ends = (f) => { const l = k.pieces().filter(f).map((p) => p.layer); return [Math.min(...l) - 0.5, Math.max(...l) + 0.5]; };
  const heights = (f) => { const l = k.pieces().filter(f).map((p) => p.layer); return (Math.min(...l) + Math.max(...l)) / 2; };
  const now = heights((p) => tips.some((t) => p.is(t)) && !used(p));
  // The roll bends around its inner layer, first one way and then the other, so its layers have room.
  const [low, high] = ends((p) => tips.some((t) => p.is(t)) && !used(p));
  const make = (level) => k.form({
    id, caption, arrow: 'inside', cuts: cut, bends, level: [level, level],
    bodies: [{ id: 'rest', stack: 0 }, ...parts.map((b) => ({ ...b, ...(b.id.endsWith('tip 2') ? { at: high } : b.id.endsWith('tip 3') ? { at: low } : b.id.endsWith('tip 4') ? { at: now } : {}) }))],
    grips: [f([-1.4, 0.04]), f([1.4, -0.04])].map((a) => ({ at: a, pick: (p) => tips.some((t) => p.is(t)) })),
  });
  // Each tip turns around the height halfway between where it starts and where it lands.
  make(0);
  const then = heights((p) => p.is(`${id} first tip 1`));
  k.steps.pop();
  make((now + then) / 2);
}
const plain = ([x, y]) => [hub[0] + x * w, hub[1] + y * w];
const mirrored = ([x, y]) => [hub[0] + y * w, hub[1] + x * w];
/** Which arm of a unit has its fold on this side of the middle. */
const armAt = (unit, f, spot) => {
  const target = f(spot);
  const p = k.pieces().filter((q) => q.is(unit)).find((q) => ['top', 'bottom'].some((n) => q.is(`${unit} ${n}`)) && q.o.some((a) => Math.hypot(a[0] - target[0], a[1] - target[1]) < 1e-6));
  return ['top', 'bottom'].map((n) => `${unit} ${n}`).find((n) => p.is(n));
};
{
  const a = armAt('two', plain, [1, 0.5]), b = armAt('two', plain, [-1, -0.5]);
  tuck({ id: 'tuck', caption: 'Fold the two red tips over the middle, and slide each one under the dark edge.', tips: ['one top', 'one bottom'], pockets: [a, b], f: plain });
}
k.add({ id: 'over', type: 'turn', caption: 'Turn the whole star over.', axis: upright(hub[0]) });
{
  const a = armAt('one', mirrored, [1, 0.5]), b = armAt('one', mirrored, [-1, -0.5]);
  tuck({ id: 'lock', caption: 'Do the same with the two dark tips. Slide them under the red edge, and press.', tips: ['two top', 'two bottom'], pockets: [a, b], f: mirrored });
}
k.save('star.json');
