// The traditional crane.
import { Kit } from './kit.mjs';
import { B, bird, c, front, limbs } from './bird.mjs';
const k = new Kit({
  name: 'Crane',
  level: 'Hard',
  credit: 'Traditional',
  paper: { up: '#fbf4e9', down: '#c8505a' },
  diamond: true,
  intro: 'Lay a square sheet with one corner towards you, coloured side down.',
  finish: 'There it is. You made a crane.',
  tap: 'Tap it to make it flap.',
  ending: 'flap',
});
bird(k);
const { precrease, reverse } = limbs(k, [
  { d: -1, parts: [{ id: 'neck', to: 118 }, { id: 'head', at: 0.34, to: 205 }] },
  { d: 1, parts: [{ id: 'tail', to: 60 }] },
], [c, 0.262]);
precrease('neck', 'Fold the left leg up and out to the side. Press, then open it.');
reverse('neck', 'Open the left side like a page, push that leg up inside, and close it. That is the neck.');
precrease('tail', 'Now the right leg: fold it up and out. Press, then open it.');
reverse('tail', 'Open the right side like a page, push the leg up inside, and close it. That is the tail.');
precrease('head', 'Fold the tip of the neck down, for the head. Press, then open it.');
reverse('head', 'Open the left side once more, push the head down inside the neck, and close it.');
{
  const WY = 0.46,
    WA = 74,
    bot = Math.min(...k.pieces().flatMap((p) => p.o.map((q) => q[1])));
  const lift = (p) =>
    /petal/.test(p.names.join()) &&
    ['petal lift', 'petal over -1', 'petal over 1', 'petal-two lift', 'petal-two over -1', 'petal-two over 1'].some(
      (n) => p.is(n),
    );
  const names = [
    'petal lift',
    'petal over -1',
    'petal over 1',
    'petal-two lift',
    'petal-two over -1',
    'petal-two over 1',
  ];
  const lv =
    (Math.max(
      ...k
        .pieces()
        .filter((p) => !front(p))
        .map((p) => p.layer),
    ) +
      Math.min(
        ...k
          .pieces()
          .filter(front)
          .map((p) => p.layer),
      )) /
    2;
  const W = [
    [0, WY],
    [1, WY],
  ];
  k.form({
    id: 'wings',
    caption: 'Hold it below the wings, and fold both wings down and out.',
    arrow: 'open',
    level: [lv, lv],
    cuts: [{ line: W, only: names }],
    bodies: [
      {
        id: 'body',
        line: [
          [0, bot],
          [1, bot],
        ],
        rises: [c, c],
        turn: 90,
      },
      {
        id: 'near wing',
        on: 'body',
        line: W,
        rises: [c, 0.7],
        turn: WA,
        flap: -26,
        at: Math.max(...k.pieces().map((p) => p.layer)) + 1,
        pick: (p) => lift(p) && front(p) && p.y > WY,
      },
      {
        id: 'far wing',
        on: 'body',
        line: W,
        rises: [c, 0.7],
        turn: -WA,
        flap: 26,
        at: -1,
        pick: (p) => lift(p) && !front(p) && p.y > WY,
      },
    ],
    grips: [{ at: [c - 0.001, 0.78], pick: front }],
  });
}
k.save('crane.json');
export { k };
