// The small square that opens at one corner, for every model that starts this way.
import { D } from './kit.mjs';

const V = 'valley', M = 'mountain', c = 0.5, h = Math.SQRT1_2, s = h / 2;
const O = [c, c], Sm = [c - s, c - s], Sp = [c + s, c - s];
const cs = (o, deg, l) => [o[0] + l * Math.cos(deg / D), o[1] + l * Math.sin(deg / D)];
export function square(k) {
  k.add({
    id: 'upright',
    type: 'crease',
    caption: 'Bring the left corner over to the right corner. Press, then open it.',
    folds: [
      {
        line: [
          [c, c - h],
          [c, c + h],
        ],
        moving: [0.1, c],
        fold: V,
      },
    ],
  });
  k.add({
    id: 'across',
    type: 'crease',
    caption: 'Fold the far corner behind, to meet the near one. Press, then open it.',
    folds: [
      {
        line: [
          [c - h, c],
          [c + h, c],
        ],
        moving: [c, 0.9],
        fold: M,
      },
    ],
  });
  k.add({
    id: 'edge-one',
    type: 'crease',
    caption: 'Now edges: bring the far left edge down to the near right edge. Press, then open it.',
    folds: [{ line: [cs(O, 45, 0.5), cs(O, 225, 0.5)], moving: [0.3, 0.7], fold: V }],
  });
  k.add({
    id: 'edge-two',
    type: 'crease',
    caption: 'Same the other way: far right edge to near left edge. Press, then open it.',
    folds: [{ line: [cs(O, 135, 0.5), cs(O, 315, 0.5)], moving: [0.7, 0.7], fold: V }],
  });
  k.form({
    id: 'collapse',
    caption:
      'Bring the two side corners in to the near corner. The far corner follows, and it closes into a small square.',
    arrow: 'over',
    cuts: [
      { line: [cs(O, 45, 0.5), cs(O, 225, 0.5)] },
      { line: [cs(O, 135, 0.5), cs(O, 315, 0.5)] },
      {
        line: [
          [c - h, c],
          [c + h, c],
        ],
      },
    ],
    bodies: [
      { id: 'back', stack: 0 },
      ...[-1, 1].map((d) => ({
        id: (d < 0 ? 'left' : 'right') + ' low',
        line: [O, d < 0 ? Sm : Sp],
        rises: [c + d * 0.4, 0.4],
        turn: 180,
        lead: 1,
        pick: (p) => p.y < c && d * (p.x - c) > c - p.y,
        stack: 1,
      })),
      ...[-1, 1].map((d) => ({
        id: (d < 0 ? 'left' : 'right') + ' up',
        on: (d < 0 ? 'left' : 'right') + ' low',
        line: [O, [c + d * h, c]],
        rises: [c + d * 0.4, 0.6],
        turn: -180,
        lead: Math.SQRT1_2,
        pick: (p) => p.y > c && d * (p.x - c) > p.y - c,
        stack: 2,
      })),
      {
        id: 'front',
        on: 'left up',
        line: [O, cs(O, 135, 0.5)],
        rises: [c, 1],
        turn: 180,
        lead: 1,
        pick: (p) => p.y > c && Math.abs(p.x - c) < p.y - c,
        stack: 3,
      },
    ],
    grips: [{ at: [c - h + 0.004, c - 0.0005] }, { at: [c + h - 0.004, c - 0.0005] }, { at: [c, c + h - 0.004] }],
  });
}
