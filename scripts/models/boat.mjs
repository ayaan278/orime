// The traditional paper boat, from an A4 or Letter sheet. Run `npm run models` to write its JSON.
import { Kit, table, D } from './kit.mjs';
const w = 0.70710678118,
  c = w / 2,
  b = 0.5 - c;
const k = new Kit({
  name: 'Boat',
  level: 'Easy',
  credit: 'Traditional',
  paper: { up: '#4f8fb5', down: '#fbf4e9' },
  width: w,
  intro: 'Lay a sheet of printer paper upright in front of you, coloured side up.',
  finish: 'Afloat. You made a boat.',
  tap: 'Tap it to rock it.',
  ending: 'float',
});
const L = (a, b) => [a, b];
const V = 'valley',
  M = 'mountain';
k.add({
  id: 'half-down',
  type: 'fold',
  caption: 'Fold the top edge down to the bottom, like closing a laptop.',
  folds: [
    {
      line: [
        [0, 0.5],
        [w, 0.5],
      ],
      moving: [c, 0.75],
      fold: V,
      name: 'front',
    },
  ],
});
k.add({
  id: 'middle',
  type: 'crease',
  caption: 'Bring the left edge over to the right. Press, then open it. That line is your guide.',
  folds: [
    {
      line: [
        [c, 0],
        [c, 0.5],
      ],
      moving: [0.1, 0.2],
      fold: V,
    },
  ],
});
k.add({
  id: 'corners',
  type: 'fold',
  caption: 'Fold both top corners down to the middle line, like a roof.',
  folds: [
    {
      line: [
        [0, b],
        [c, 0.5],
      ],
      moving: [0.01, 0.49],
      fold: V,
      name: 'corners',
    },
    {
      line: [
        [w, b],
        [c, 0.5],
      ],
      moving: [w - 0.01, 0.49],
      fold: V,
      name: 'corners',
    },
  ],
});
k.add({
  id: 'brim',
  type: 'fold',
  caption: 'Fold the front strip up, like the brim of a hat.',
  folds: [
    {
      line: [
        [0, b],
        [w, b],
      ],
      moving: [c, 0.05],
      fold: V,
      only: ['front'],
      name: 'front brim',
    },
  ],
});
k.add({
  id: 'over',
  type: 'turn',
  caption: 'Turn it over, like a page.',
  axis: [
    [c, 0],
    [c, 0.5],
  ],
});
k.add({
  id: 'tuck',
  type: 'fold',
  caption: 'Two small corners stick out. Fold them in over the edge.',
  folds: [
    {
      line: [
        [0, b],
        [c, 0.5],
      ],
      moving: [0.02, 0.28],
      fold: V,
      only: ['front brim'],
      name: 'tucked in',
    },
    {
      line: [
        [w, b],
        [c, 0.5],
      ],
      moving: [w - 0.02, 0.28],
      fold: V,
      only: ['front brim'],
      name: 'tucked in',
    },
  ],
});
k.add({
  id: 'brim-two',
  type: 'fold',
  caption: 'Fold this strip up too, over those corners. Now you have a hat.',
  folds: [
    {
      line: [
        [0, b],
        [w, b],
      ],
      moving: [c, 0.05],
      fold: V,
      not: ['front', 'corners'],
      name: 'back brim',
    },
  ],
});
k.add({
  id: 'tuck-two',
  type: 'fold',
  caption: 'Fold the last two corners behind.',
  folds: [
    {
      line: [
        [0, b],
        [c, 0.5],
      ],
      moving: [0.02, 0.28],
      fold: M,
      only: ['back brim'],
      name: 'tucked behind',
    },
    {
      line: [
        [w, b],
        [c, 0.5],
      ],
      moving: [w - 0.02, 0.28],
      fold: M,
      only: ['back brim'],
      name: 'tucked behind',
    },
  ],
});
const hat = (id, caption, A, h, near, L1, L2) => {
  const ps = k.pieces(),
    lo = Math.max(...ps.filter((p) => !near(p)).map((p) => p.layer)),
    lv = lo + 0.5; // open a triangle with apex A and height h into a square standing on its corner
  const N = [c, A[1] - h];
  const om = (p) => 90 * p,
    ch = (p) => D * Math.atan(Math.sin(om(p) / D));
  const mid = [
      [c, A[1]],
      [c, N[1] - 0.2],
    ],
    across = [
      [0, A[1]],
      [w, A[1]],
    ];
  const isNear = near;
  k.form({
    id,
    caption,
    arrow: 'open',
    level: [lv, lv],
    cuts: [{ line: mid }],
    bodies: [
      { id: 'whole', virtual: true, line: mid, rises: [0, N[1]], turn: 90 },
      { id: id + ' near', virtual: true, on: 'whole', line: across, rises: [c, 0], turn: table(ch) },
      { id: id + ' far', virtual: true, on: 'whole', line: across, rises: [c, 0], turn: table((p) => -ch(p)) },
      {
        id: L1 + ' near',
        on: id + ' near',
        line: mid,
        rises: [0, N[1]],
        turn: -90,
        pick: (p) => isNear(p) && p.x < c,
        stack: 1,
      },
      {
        id: L2 + ' near',
        on: id + ' near',
        line: mid,
        rises: [w, N[1]],
        turn: -90,
        pick: (p) => isNear(p) && p.x > c,
        stack: 0,
      },
      {
        id: L1 + ' far',
        on: id + ' far',
        line: mid,
        rises: [0, N[1]],
        turn: 90,
        pick: (p) => !isNear(p) && p.x < c,
        stack: 1,
      },
      {
        id: L2 + ' far',
        on: id + ' far',
        line: mid,
        rises: [w, N[1]],
        turn: 90,
        pick: (p) => !isNear(p) && p.x > c,
        stack: 0,
      },
    ],
    grips: [{ at: N }, { at: N, under: true }],
  });
};
// after the turn the back lies on top
hat(
  'open-hat',
  'Put your thumbs inside, pull front and back apart, and flatten it into a square.',
  [c, 0.5],
  c,
  (p) => p.is('tucked in') || (!p.is('front') && !p.is('corners') && !p.is('tucked behind')),
  'port',
  'starboard',
);
k.add({
  id: 'point-up',
  type: 'fold',
  caption: 'Fold the front point up to the top.',
  folds: [
    {
      line: [
        [0, 0.25],
        [w, 0.25],
      ],
      moving: [c, 0.02],
      fold: V,
      only: ['port near', 'port far'],
      name: 'bow',
    },
  ],
});
k.add({
  id: 'point-behind',
  type: 'fold',
  caption: 'Fold the other point up behind, to match. It is a hat again, only smaller.',
  folds: [
    {
      line: [
        [w, 0.25],
        [0, 0.25],
      ],
      moving: [c, 0.02],
      fold: M,
      only: ['starboard near', 'starboard far'],
      name: 'stern',
    },
  ],
});
hat(
  'open-again',
  'Same trick again: thumbs in, pull front and back apart, and flatten it into a square.',
  [c, 0.5],
  0.25,
  (p) => p.is('port near') || p.is('port far'),
  'left',
  'right',
);
const s2 = Math.SQRT1_2,
  q = 0.25 * s2,
  yk = 0.5 - q,
  bot = 0.5 - 2 * q; // the keel line, and the bottom point
const sides = ['left', 'right'];
const isTip = (p) => p.is('bow') || p.is('stern');
const up = (p) => p.is('left near') || p.is('left far'); // this half lies on top
const flap = table((p) => D * Math.atan2(s2 * Math.sin(Math.PI * p), Math.cos(Math.PI * p)));
const keel = [
  [0, yk],
  [w, yk],
];
const tips = (id, on, lift, isUp, layers) =>
  sides.map((n, i) => {
    const x = i ? c + q : c - q;
    return {
      id: id + ' ' + n,
      on,
      line: [
        [x, yk],
        [c, bot],
      ],
      rises: [c, 0.5],
      turn: flap.map((v) => lift * v),
      pick: (p) => isTip(p) && up(p) === isUp && p.x < c === (i === 0),
      stack: layers,
    };
  });
const split2 = (() => {
  const ps = k.pieces();
  const a = Math.min(...ps.filter(up).map((p) => p.layer)),
    b = Math.max(...ps.filter((p) => !up(p)).map((p) => p.layer));
  return (a + b) / 2;
})();
const pull = (lv) =>
  k.form({
    id: 'pull',
    caption: 'Now the magic. Hold the two loose points at the top and pull them gently apart.',
    arrow: 'open',
    level: [split2, lv],
    cuts: [{ line: keel, not: ['bow', 'stern'] }],
    bodies: [
      { id: 'sail', stack: 2 },
      {
        id: 'front hull',
        line: keel,
        rises: [c, bot],
        turn: 180,
        pick: (p) => !isTip(p) && p.y < yk && up(p),
        stack: 3,
      },
      {
        id: 'back hull',
        line: keel,
        rises: [c, bot],
        turn: -180,
        pick: (p) => !isTip(p) && p.y < yk && !up(p),
        stack: 1,
      },
      ...tips('front', 'front hull', 1, true, 3),
      ...tips('back', 'back hull', -1, false, 1),
    ],
    grips: [
      { at: [c - 0.03, 0.5 - 0.035], pick: (p) => isTip(p) },
      { at: [c + 0.03, 0.5 - 0.035], pick: (p) => isTip(p) },
    ],
  });
pull(0);
const gap = () => {
  const ps = k.pieces().filter((p) => p.is('sail'));
  const a = Math.min(...ps.filter(up).map((p) => p.layer)),
    b = Math.max(...ps.filter((p) => !up(p)).map((p) => p.layer));
  return (a + b) / 2;
};
const g = gap();
k.steps.pop();
pull(g);
const LEAN = 20;
const lean = (p) => LEAN * p,
  shut = (p) => D * Math.asin(Math.tan(lean(p) / D));
const isUp = (p) => p.is('front hull') || p.is('front left') || p.is('front right'),
  isDown = (p) => p.is('back hull') || p.is('back left') || p.is('back right');
const ribs = [c - q, c + q];
k.form({
  id: 'open-hull',
  caption: 'Stand it up, slip a finger in on each side of the sail, and open the hull.',
  arrow: 'open',
  level: [g, g],
  cuts: ribs.map((x) => ({
    line: [
      [x, 0],
      [x, 1],
    ],
    only: ['front hull', 'front left', 'front right', 'back hull', 'back left', 'back right'],
  })),
  bodies: [
    { id: 'boat', line: keel, rises: [c, 0.5], turn: 90 },
    {
      id: 'front side',
      on: 'boat',
      line: keel,
      rises: [c, 0.5],
      turn: LEAN,
      pick: (p) => isUp(p) && Math.abs(p.x - c) < q,
    },
    {
      id: 'back side',
      on: 'boat',
      line: keel,
      rises: [c, 0.5],
      turn: -LEAN,
      pick: (p) => isDown(p) && Math.abs(p.x - c) < q,
    },
    ...[0, 1].flatMap((i) => [
      {
        id: 'front end ' + i,
        on: 'front side',
        line: [
          [ribs[i], 0],
          [ribs[i], 1],
        ],
        rises: [i ? w : 0, 0.4],
        turn: table((p) => -shut(p)),
        pick: (p) => isUp(p) && (i ? p.x > c + q : p.x < c - q),
      },
      {
        id: 'back end ' + i,
        on: 'back side',
        line: [
          [ribs[i], 0],
          [ribs[i], 1],
        ],
        rises: [i ? w : 0, 0.4],
        turn: table(shut),
        pick: (p) => isDown(p) && (i ? p.x > c + q : p.x < c - q),
      },
    ]),
  ],
  grips: [{ at: [c - 0.02, 0.5 - 0.03], pick: isUp }],
});
k.save('boat.json');
export { k, hat, w, c, b, V, M };
