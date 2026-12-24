// The traditional sitting fox. Its face is a corner opened and pressed flat between the two ears.
import { Matrix4 } from 'three';
import { Kit, D, table } from './kit.mjs';
import { angle, basis, v } from './pull.mjs';

const V = 'valley';
const k = new Kit({
  name: 'Fox',
  level: 'Easy',
  credit: 'Traditional',
  paper: { up: '#fbf3e8', down: '#e37f42' },
  intro: 'Lay a square sheet with one edge towards you, coloured side down.',
  finish: 'There it sits. You made a fox. Draw two eyes on yours, if you like.',
  tap: 'Tap it to make it wag its tail.',
  ending: 'wag',
});
/** The front foot, the tip of the paper, and the end of the tail, once the paper is folded down to a small triangle. */
const S = [0.5, 0.5], T = [0.5, 1], B = [1, 0.5];
/** How far along its back the head begins, where the tail bends, and how the finished fox is held. */
const HEAD = 0.25, TAIL = 0.81, TAIL_OUT = 62, FACE = 118, EAR = 136;
const Q = [T[0] + HEAD * (B[0] - T[0]), T[1] + HEAD * (B[1] - T[1])];
k.add({ id: 'middle', type: 'crease', caption: 'Bring the near right corner up to the far left corner. Press, then open it.', folds: [{ line: [[0, 0], [1, 1]], moving: [1, 0], fold: V }] });
k.add({ id: 'half', type: 'fold', caption: 'Fold the near left corner up to the far right corner.', folds: [{ line: [[0, 1], [1, 0]], moving: [0, 0], fold: V }] });
k.add({ id: 'ears', type: 'fold', caption: 'Fold the two pointed corners up to the same place. Now it is a small square.', folds: [
  { line: [[0, 0.5], [1, 0.5]], moving: [1, 0], fold: V, name: 'back ear' },
  { line: [[0.5, 0], [0.5, 1]], moving: [0, 1], fold: V, name: 'front ear' },
] });
k.add({ id: 'over', type: 'turn', caption: 'Turn it over, like a page.', axis: [[0.75, 0], [0.75, 1]] });
k.add({ id: 'close', type: 'fold', caption: 'Fold it in half, from the far right corner to the near left corner.', folds: [{ line: [T, B], moving: [1, 1], fold: V, name: 'front' }] });
// The top flap only, to be the front ear.
const ear = k.pieces().some((p) => p.is('front') && p.is('front ear')) ? 'front ear' : 'back ear';
k.add({ id: 'ear', type: 'fold', caption: 'Take just the front flap at the top, and fold it to the right. That is one ear.', folds: [{ line: [S, Q], moving: T, fold: V, only: [ear], name: 'near ear' }] });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(...a);
const dirS = Math.atan2(...sub(S, Q).reverse()), dirT = Math.atan2(...sub(T, Q).reverse());
let wide = dirS - dirT;
while (wide > Math.PI) wide -= 2 * Math.PI;
while (wide < -Math.PI) wide += 2 * Math.PI;
const half = Math.abs(wide) / 2, sign = -Math.sign(wide);
const turnedTo = (a) => [Math.cos(dirS + sign * a), Math.sin(dirS + sign * a)];
const cheek = turnedTo(half);
// The new crease runs from the head to the front edge.
const W = [0.5, Q[1] + (cheek[1] * (0.5 - Q[0])) / cheek[0]];
const mirror = (p) => {
  const u = sub(Q, S), q = sub(p, S), t = (u[0] * q[0] + u[1] * q[1]) / (u[0] ** 2 + u[1] ** 2);
  return [S[0] + 2 * t * u[0] - q[0], S[1] + 2 * t * u[1] - q[1]];
};
const s3 = v([Math.cos(dirS), Math.sin(dirS), 0]), n3 = v([...turnedTo(Math.PI / 2), 0]), z3 = v([0, 0, 1]);
const at = v([...Q, 0]);
/**
 * The middle flap with its two layers `open` degrees apart. The back layer stays down, the front one swings over, and
 * the tip between them comes down as a nose.
 */
function face(open) {
  const f = open / D;
  const nose = 2 * Math.atan(Math.tan(half) * Math.cos(f / 2));
  const place = (a, dist, up) => s3.clone().multiplyScalar(Math.cos(a)).addScaledVector(n3, Math.sin(a) * Math.cos(up)).addScaledVector(z3, Math.sin(a) * Math.sin(up));
  const tip = place(nose, 1, f / 2);
  return { tip, back: place(half, 1, 0), front: place(half, 1, f) };
}
const lay = (a, b) => basis(at, v([...a, 0]), v([...b, 0])).invert();
const front3 = (f) => basis(at, s3, f.front).multiply(lay([s3.x, s3.y], cheek));
const noseIn = (cheekNow, f, c, t) => basis(at, cheekNow, f.tip).multiply(lay(c, t));
const N = 40;
const ease = (p) => p * p * (3 - 2 * p);
const beyond = (p) => (Q[0] - S[0]) * (p.y - S[1]) - (Q[1] - S[1]) * (p.x - S[0]) > 1e-9;
const past = (p) => {
  // Above the crease from the head to the front edge.
  const s = (q) => (W[0] - Q[0]) * (q[1] - Q[1]) - (W[1] - Q[1]) * (q[0] - Q[0]);
  return s([p.x, p.y]) * s(T) > 0;
};
const flapPiece = (p) => p.is('back ear') || p.is('front ear');
{
  const poses = Array.from({ length: N + 1 }, (_, i) => face(180 * ease(i / N)));
  const upT = turnedTo(2 * half);
  const base = new Matrix4();
  const frontNow = poses.map((f) => (f === poses[0] ? new Matrix4() : front3(f)));
  k.form({
    id: 'face', arrow: 'over',
    caption: 'Open the middle flap. Swing its front layer onto the ear, and press the tip down for the face.',
    cuts: [{ line: [S, Q], not: ['back ear', 'front ear'] }, { line: [Q, W], not: ['back ear', 'front ear'] }],
    bodies: [
      { id: 'rest', stack: 0 },
      { id: 'near cheek', line: [S, Q], rises: T, turn: poses.map((_, i) => 180 * ease(i / N)), stack: 1, pick: (p) => p.is('front') && !flapPiece(p) && beyond(p) && !past(p) },
      { id: 'far nose', line: [Q, W], rises: T, stack: 2, turn: poses.map((f, i) => (i ? angle(base, noseIn(f.back, f, cheek, upT), [Q, W], T) : 0)), pick: (p) => !p.is('front') && !flapPiece(p) && beyond(p) && past(p) },
      { id: 'near nose', on: 'near cheek', line: [Q, W], rises: T, stack: 2, turn: poses.map((f, i) => (i ? angle(frontNow[i], noseIn(f.front, f, cheek, upT), [Q, W], T) : 0)), pick: (p) => p.is('front') && !flapPiece(p) && beyond(p) && past(p) },
    ],
    grips: [{ at: [T[0] + 0.012, T[1] - 0.02], pick: (p) => p.is('front') && !flapPiece(p) }],
  });
}
{
  // Everything in this step starts from the folded face, and opens again a little.
  const poses = Array.from({ length: N + 1 }, (_, i) => face(180 - (180 - FACE) * (i / N)));
  const W2 = mirror(W), T2 = [Q[0] + Math.cos(dirS) * len(sub(T, Q)), Q[1] + Math.sin(dirS) * len(sub(T, Q))];
  const cheek2 = sub(W2, Q).map((x) => x / len(sub(W2, Q))), nose2 = sub(T2, Q).map((x) => x / len(sub(T2, Q)));
  const frontNow = poses.map((f) => basis(at, s3, f.front).multiply(lay([s3.x, s3.y], cheek2)));
  const layers = (f) => k.pieces().filter(f).map((p) => p.layer);
  const body = k.pieces().filter((p) => !p.is('near ear') && !p.is('near cheek') && !p.is('far nose') && !p.is('near nose'));
  const lv = (Math.max(...body.map((p) => p.layer)) + Math.min(...layers((p) => p.is('near ear')))) / 2;
  const tail = (p) => p.x > TAIL;
  k.form({
    id: 'sit', arrow: 'over', level: [lv, lv],
    caption: 'Fold the end of the tail towards you, let the face and ear open a little, and sit your fox up.',
    cuts: [{ line: [[TAIL, 0], [TAIL, 1]] }],
    bodies: [
      { id: 'whole', line: [S, B], rises: T, turn: 90, pick: (p) => !tail(p) && body.some((b) => b.layer === p.layer && b.names.join() === p.names.join()) },
      { id: 'tail', on: 'whole', line: [[TAIL, 0], [TAIL, 1]], rises: B, turn: TAIL_OUT, flap: 16, at: Math.max(...body.map((p) => p.layer)), pick: tail },
      { id: 'ear up', on: 'whole', line: [S, Q], rises: B, turn: 180 - EAR, pick: (p) => p.is('near ear') },
      { id: 'cheek up', on: 'whole', line: [S, Q], rises: B, turn: 180 - FACE, pick: (p) => p.is('near cheek') },
      { id: 'far nose up', on: 'whole', line: [Q, W], rises: T2, turn: poses.map((f, i) => (i ? angle(new Matrix4(), noseIn(f.back, f, cheek, nose2), [Q, W], T2) : 0)), pick: (p) => p.is('far nose') },
      { id: 'near nose up', on: 'cheek up', line: [Q, W2], rises: T2, turn: poses.map((f, i) => (i ? angle(frontNow[i], noseIn(f.front, f, cheek2, nose2), [Q, W2], T2) : 0)), pick: (p) => p.is('near nose') },
    ],
    grips: [{ at: [0.985, 0.507] }],
  });
}
k.save('fox.json');
