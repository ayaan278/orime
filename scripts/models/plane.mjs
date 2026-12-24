// The classic dart, from a sheet of printer paper.
import { Kit } from './kit.mjs';

const W = Math.SQRT1_2, c = W / 2;
/** How far each side of the keel leans out, and how far each wing points up from level. */
const KEEL = 6, RISE = 7;
const V = 'valley';
const k = new Kit({
  name: 'Paper plane',
  level: 'Easy',
  credit: 'Traditional',
  paper: { up: '#fbf7ee', down: '#5f9bd1' },
  width: W,
  intro: 'Lay a sheet of printer paper upright in front of you. If one side is coloured, put it face down.',
  finish: 'Ready for take-off. You made a paper plane.',
  tap: 'Tap it to let it fly.',
  ending: 'sail',
});
const T = Math.PI / 180;
/** The nose, and a point on a line that leaves it at an angle from the middle. */
const nose = [c, 1];
const from = (deg, l = 1.2) => [c + Math.sin(deg * T) * l, 1 - Math.cos(deg * T) * l];
const middle = [[c, 0], [c, 1]];
const both = (deg, moving) => [-1, 1].map((d) => ({ line: [nose, from(d * deg)], moving: [c + d * moving[0], moving[1]], fold: V }));
k.add({ id: 'middle', type: 'crease', caption: 'Bring the left edge over to the right. Press, then open it. That line is your guide.', folds: [{ line: middle, moving: [0.1, 0.5], fold: V }] });
k.add({ id: 'corners', type: 'fold', caption: 'Fold the two far corners in to the middle line, like a roof.', folds: both(45, [0.34, 0.99]) });
k.add({ id: 'slants', type: 'fold', caption: 'Fold the two slanted edges in to the middle line. The nose gets sharp.', folds: both(22.5, [0.3, 0.68]) });
k.add({ id: 'half', type: 'fold', caption: 'Close it like a book, left side over to the right. Press well.', folds: [{ line: middle, moving: [0.1, 0.1], fold: V, name: 'near' }] });
k.add({ id: 'wing', type: 'fold', caption: 'Take just the top layer. Bring its slanted edge over to the long folded edge. That is one wing.', folds: [{ line: [nose, from(11.25)], moving: [c + 0.3, 0.1], fold: V, only: ['near'], name: 'near wing' }] });
k.add({ id: 'over', type: 'turn', caption: 'Turn it over.', axis: [[0.5, 0], [0.5, 1]] });
// Now it lies the other way round, with its long folded edge on the right.
const c2 = 1 - c, nose2 = [c2, 1], keelLine = [[c2, 0], [c2, 1]], wingLine = [nose2, [c2 - Math.sin(11.25 * T) * 1.2, 1 - Math.cos(11.25 * T) * 1.2]];
k.add({ id: 'wing-two', type: 'fold', caption: 'Fold the other wing over to match.', folds: [{ line: wingLine, moving: [c2 - 0.3, 0.1], fold: V, not: ['near'], name: 'far wing' }] });
{
  const layers = (f) => k.pieces().filter(f).map((p) => p.layer);
  const gap = (low, high) => (Math.max(...layers(low)) + Math.min(...layers(high))) / 2;
  const wing = (p) => p.is('near wing') || p.is('far wing');
  const lv = gap((p) => p.is('near') && !wing(p), (p) => !p.is('near') && !wing(p));
  const keel = [c2 - 0.05, 0.1], out = [c2 + 0.1, 0.02];
  /** Where a point of the wing lies while the wing is folded. */
  const folded = (p) => {
    const [x, y] = [p[0] - nose2[0], p[1] - nose2[1]], a = 2 * (-90 - 11.25) * T;
    return [nose2[0] + x * Math.cos(a) + y * Math.sin(a), nose2[1] + x * Math.sin(a) - y * Math.cos(a)];
  };
  k.form({
    id: 'open', arrow: 'open', level: [lv, lv],
    caption: 'Hold it underneath and lift both wings until they are level. Point it where you like.',
    bodies: [
      { id: 'left side', line: keelLine, rises: keel, turn: 90 - KEEL, pick: (p) => p.is('near') && !wing(p) },
      { id: 'right side', line: keelLine, rises: keel, turn: 90 + KEEL, pick: (p) => !p.is('near') && !wing(p) },
      { id: 'left wing', on: 'left side', line: wingLine, rises: out, turn: -(90 + RISE - KEEL), flap: -3, at: gap((p) => p.is('near wing'), (p) => p.is('near') && !wing(p)), pick: (p) => p.is('near wing') },
      { id: 'right wing', on: 'right side', line: wingLine, rises: out, turn: 90 + RISE - KEEL, flap: 3, at: gap((p) => !p.is('near') && !wing(p), (p) => p.is('far wing')), pick: (p) => p.is('far wing') },
    ],
    grips: [{ at: folded([c2 - 0.33, 0.03]), pick: (p) => p.is('far wing') }],
  });
}
k.save('plane.json');
