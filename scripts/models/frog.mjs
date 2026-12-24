// The traditional jumping frog.
import { Kit, table, D } from './kit.mjs';
import { hinge, at } from './hinge.mjs';
const LV = 20;
const c = 0.75,
  V = 'valley',
  M = 'mountain';
const k = new Kit({
  name: 'Jumping frog',
  level: 'Medium',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#6fa35b' },
  intro: 'Lay a square sheet in front of you, coloured side down.',
  finish: 'Ready to jump. You made a frog.',
  tap: 'Tap it to make it jump.',
  ending: 'hop',
});
const S = [
  () =>
    k.add({
      id: 'half-over',
      type: 'fold',
      caption: 'Fold the left edge over to the right edge. Two layers make a stronger spring.',
      folds: [
        {
          line: [
            [0.5, 0],
            [0.5, 1],
          ],
          moving: [0.2, 0.5],
          fold: V,
        },
      ],
    }),
  () =>
    k.add({
      id: 'corner-one',
      type: 'crease',
      caption: 'Bring the top right corner down to the left edge. Press, then open it.',
      folds: [
        {
          line: [
            [0.5, 1],
            [1, 0.5],
          ],
          moving: [0.95, 0.95],
          fold: V,
        },
      ],
    }),
  () =>
    k.add({
      id: 'corner-two',
      type: 'crease',
      caption: 'Same with the top left corner: down to the right edge, press, and open. You have an X.',
      folds: [
        {
          line: [
            [0.5, 0.5],
            [1, 1],
          ],
          moving: [0.55, 0.95],
          fold: V,
        },
      ],
    }),
  () =>
    k.add({
      id: 'across',
      type: 'crease',
      caption: 'Fold the top behind, right through the middle of the X. Press, then open it.',
      folds: [
        {
          line: [
            [0.5, 0.75],
            [1, 0.75],
          ],
          moving: [0.75, 0.9],
          fold: M,
        },
      ],
    }),
  () =>
    k.form({
      id: 'collapse',
      caption: 'Push the two sides in along that line and bring the top down. It closes into a triangle.',
      arrow: 'over',
      cuts: [
        {
          line: [
            [0.5, 1],
            [1, 0.5],
          ],
        },
        {
          line: [
            [0.5, 0.5],
            [1, 1],
          ],
        },
        {
          line: [
            [0.5, 0.75],
            [1, 0.75],
          ],
        },
      ].map((q, i) => (i < 2 ? q : q)),
      bodies: [
        { id: 'back', stack: 0 },
        {
          id: 'left inside',
          line: [
            [0.5, 0.5],
            [c, 0.75],
          ],
          rises: [0.5, 0.7],
          turn: 180,
          lead: 1,
          pick: (p) => p.y > 0.5 && p.y < 0.75 && p.x - 0.5 < p.y - 0.5 && p.x < c && p.y < 1.5 - p.x,
          stack: 1,
        },
        {
          id: 'right inside',
          line: [
            [1, 0.5],
            [c, 0.75],
          ],
          rises: [1, 0.7],
          turn: 180,
          lead: 1,
          pick: (p) => p.y > 0.5 && p.y < 0.75 && 1 - p.x < p.y - 0.5 && p.x > c,
          stack: 1,
        },
        {
          id: 'left flap',
          on: 'left inside',
          line: [
            [0.5, 0.75],
            [c, 0.75],
          ],
          rises: [0.5, 0.9],
          turn: -180,
          lead: Math.SQRT1_2,
          pick: (p) => p.y > 0.75 && p.x < c && p.y < 1.5 - p.x,
          stack: 2,
        },
        {
          id: 'right flap',
          on: 'right inside',
          line: [
            [1, 0.75],
            [c, 0.75],
          ],
          rises: [1, 0.9],
          turn: -180,
          lead: Math.SQRT1_2,
          pick: (p) => p.y > 0.75 && p.x > c && p.y < 0.5 + p.x,
          stack: 2,
        },
        {
          id: 'front',
          on: 'left flap',
          line: [
            [0.5, 1],
            [c, 0.75],
          ],
          rises: [0.7, 1],
          turn: 180,
          lead: 1,
          pick: (p) => p.y > 0.75,
          stack: 3,
        },
      ],
      grips: [{ at: [c, 0.995] }],
    }),
  () =>
    k.add({
      id: 'bottom-up',
      type: 'fold',
      caption: 'Fold the bottom edge up to the base of the triangle.',
      folds: [
        {
          line: [
            [0.5, 0.25],
            [1, 0.25],
          ],
          moving: [c, 0.05],
          fold: V,
        },
      ],
    }),
  () => {
    const ease = (p, a, b) => {
      const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const flap = table((p) => 90 * ease(p, 0, 0.34) * ease(1 - p, 0, 0.34), 36),
      sd = table((p) => 180 * ease(p, 0.12, 0.74), 36);
    const under = (p) => !p.is('front') && !p.is('left flap') && !p.is('right flap');
    const xl = [
        [0.625, 0],
        [0.625, 1],
      ],
      xr = [
        [0.875, 0],
        [0.875, 1],
      ],
      mid = [
        [c, 0],
        [c, 1],
      ];
    return k.form({
      id: 'sides',
      caption: 'Lift the two loose flaps, fold both sides in to the middle, and lay the flaps back on top.',
      arrow: 'over',
      level: [15.5, 15.5],
      cuts: [
        { line: mid, only: ['front'] },
        { line: xl, not: ['front', 'left flap'] },
        { line: xr, not: ['front', 'right flap'] },
      ],
      bodies: [
        { id: 'body', stack: 0 },
        { id: 'left side', line: xl, rises: [0.5, 0.3], turn: sd, pick: (p) => under(p) && p.x < 0.625, stack: 1 },
        { id: 'right side', line: xr, rises: [1, 0.3], turn: sd, pick: (p) => under(p) && p.x > 0.875, stack: 1 },
        { id: 'left leaf', line: mid, rises: [0.5, 0.6], turn: flap, pick: (p) => !under(p) && p.x < c, stack: 2 },
        { id: 'right leaf', line: mid, rises: [1, 0.6], turn: flap, pick: (p) => !under(p) && p.x > c, stack: 2 },
      ],
      lines: [
        [
          [0.625, 0.25],
          [0.625, 0.5],
        ],
        [
          [0.875, 0.25],
          [0.875, 0.5],
        ],
      ],
      grips: [{ at: [0.505, 0.35] }, { at: [0.995, 0.35] }],
    });
  },
  () =>
    k.add({
      id: 'front-legs',
      type: 'fold',
      caption: 'Fold the two loose points up and out, past the edges. These are the front legs.',
      folds: [-1, 1].map((d) => ({
        line: [
          [c, 0.5],
          [c + d * 0.25 * Math.cos(Math.PI / 8), 0.5 + 0.25 * Math.sin(Math.PI / 8)],
        ],
        moving: [c + d * 0.24, 0.503],
        fold: V,
        only: ['left leaf', 'right leaf'],
        name: 'front leg',
      })),
    }),
  () =>
    k.add({
      id: 'half-crease',
      type: 'crease',
      caption: 'Fold the bottom edge up to the legs. Press, then open it.',
      folds: [
        {
          line: [
            [0.5, 0.375],
            [1, 0.375],
          ],
          moving: [c, 0.3],
          fold: V,
          only: ['body', 'left side', 'right side'],
        },
      ],
    }),
  () => {
    const side = (d, n) => {
      const V0 = [c - d * 0.125, 0.375];
      return [
        {
          id: n + ' foot',
          on: 'seat',
          line: [V0, [V0[0], 0]],
          rises: [c, 0.3],
          turn: 180,
          lead: 1 + Math.SQRT2,
          pick: (p) => p.is(n + ' side') && p.y < 0.375 && d * (p.x - V0[0]) < 0.375 - p.y,
          stack: 2,
        },
        {
          id: n + ' web',
          on: n + ' foot',
          line: [V0, [c, 0.25]],
          rises: [c, 0.37],
          turn: -180,
          lead: 1,
          pick: (p) => p.is(n + ' side') && d * (p.x - V0[0]) > Math.abs(p.y - 0.375) && p.y < 0.5,
          stack: 1,
        },
      ];
    };
    return k.form({
      id: 'pull',
      caption: 'Take the two inner corners and pull them out to the sides. The bottom edge follows them up.',
      arrow: 'open',
      level: [15.5, 15.5],
      cuts: [
        {
          line: [
            [0, 0.375],
            [1, 0.375],
          ],
          only: ['body'],
        },
        {
          line: [
            [0.625, 0.375],
            [c, 0.25],
          ],
          only: ['left side'],
        },
        {
          line: [
            [0.625, 0.375],
            [c, 0.5],
          ],
          only: ['left side'],
        },
        {
          line: [
            [0.875, 0.375],
            [c, 0.25],
          ],
          only: ['right side'],
        },
        {
          line: [
            [0.875, 0.375],
            [c, 0.5],
          ],
          only: ['right side'],
        },
      ],
      bodies: [
        { id: 'top', stack: 0 },
        {
          id: 'seat',
          line: [
            [0.5, 0.375],
            [1, 0.375],
          ],
          rises: [c, 0.3],
          turn: 180,
          lead: 1,
          pick: (p) => p.is('body') && p.y < 0.375,
          stack: 2,
        },
        ...side(1, 'left'),
        ...side(-1, 'right'),
      ],
      grips: [
        { at: [c - 0.004, 0.253], pick: (p) => p.is('left side') },
        { at: [c + 0.004, 0.253], pick: (p) => p.is('right side') },
      ],
    });
  },
  () =>
    k.add({
      id: 'points-down',
      type: 'fold',
      caption: 'Fold both points of this boat shape down, so they meet at the bottom.',
      folds: [-1, 1].map((d) => ({
        line: [
          [c + d * 0.125, 0.375],
          [c, 0.5],
        ],
        moving: [c + d * 0.23, 0.49],
        fold: V,
        only: ['seat', (d < 0 ? 'left' : 'right') + ' foot', (d < 0 ? 'left' : 'right') + ' web'],
        name: (d < 0 ? 'left' : 'right') + ' hind leg',
      })),
    }),
  () =>
    k.add({
      id: 'hind-legs',
      type: 'fold',
      caption: 'Fold the two inner edges out to the slanted edges. These are the back legs.',
      folds: [-1, 1].map((d) => ({
        line: [
          [c, 0.5],
          [c + d * 0.25 * Math.sin(Math.PI / 8), 0.5 - 0.25 * Math.cos(Math.PI / 8)],
        ],
        moving: [c + d * 0.004, 0.26],
        fold: V,
        only: [(d < 0 ? 'left' : 'right') + ' hind leg'],
        name: (d < 0 ? 'left' : 'right') + ' hind foot',
      })),
    }),
  () =>
    k.add({
      id: 'pleat-up',
      type: 'fold',
      caption: 'Fold the whole bottom part up, right where the front legs start.',
      folds: [
        {
          line: [
            [0.4, 0.5],
            [1.1, 0.5],
          ],
          moving: [c, 0.4],
          fold: V,
          name: 'rear',
        },
      ],
    }),
  () =>
    k.add({
      id: 'pleat-down',
      type: 'fold',
      caption: 'Fold half of it back down. This zigzag is the spring.',
      folds: [
        {
          line: [
            [0.4, 0.5625],
            [1.1, 0.5625],
          ],
          moving: [c, 0.62],
          fold: V,
          only: ['rear'],
          name: 'rump',
        },
      ],
    }),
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
  () => {
    const UP = 30,
      NOSE = 16,
      A = [
        [0.4, 0.5],
        [1.1, 0.5],
      ],
      B = [
        [0.4, 0.5625],
        [1.1, 0.5625],
      ];
    const leg = (d) => [
        [c, 0.5],
        [c + d * 0.25 * Math.cos(Math.PI / 8), 0.5 + 0.25 * Math.sin(Math.PI / 8)],
      ],
      tip = (d) => [c + d * 0.25 * Math.SQRT1_2, 0.5 + 0.25 * Math.SQRT1_2];
    const lift = (p) => UP * p,
      open = (p) => (UP + NOSE) * p;
    const down = table((p) => {
      if (!p) return 0;
      const M = hinge(B, [c, 0.5], lift(p)).multiply(hinge(A, [c, 0.7], open(p)));
      let lo = 0,
        hi = 170;
      for (let i = 0; i < 60; i++) {
        const m = (lo + hi) / 2;
        at(M.clone().multiply(hinge(leg(1), tip(1), -m)), tip(1))[2] > 0 ? (lo = m) : (hi = m);
      }
      return -lo;
    }, 30);
    return k.form({
      id: 'stand',
      caption: 'Let the zigzag spring open a little, and bend the front legs down. Your frog sits up.',
      arrow: 'open',
      level: [LV, LV],
      bodies: [
        { id: 'rump' },
        { id: 'spring', line: B, rises: [c, 0.5], turn: UP, pick: (p) => p.is('rear') && !p.is('rump') },
        {
          id: 'back up',
          on: 'spring',
          line: A,
          rises: [c, 0.7],
          turn: UP + NOSE,
          pick: (p) => !p.is('rear') && !p.is('front leg'),
        },
        ...[-1, 1].map((d) => ({
          id: (d < 0 ? 'left' : 'right') + ' front foot',
          on: 'back up',
          line: leg(d),
          rises: tip(d),
          turn: down,
          pick: (p) => p.is('front leg') && d * (p.x - c) > 0,
        })),
      ],
      grips: [{ at: [c, 0.748], pick: (p) => !p.is('rear') && !p.is('front leg') }],
    });
  },
];
S.forEach((f) => f());
k.save('frog.json');
