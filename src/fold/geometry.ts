import type { Line, Point } from './types.ts';

export const SHEET: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Above zero when p is to the left of the line, below when it is to the right. */
export function side([a, b]: Line, p: Point): number {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

export function area(outline: Point[]): number {
  let sum = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    sum += a[0] * b[1] - b[0] * a[1];
  });
  return sum / 2;
}

/** The piece of a convex outline that lies on the same side of the line as `towards`. */
export function cut(outline: Point[], line: Line, towards: Point): Point[] {
  const sign = Math.sign(side(line, towards));
  const kept: Point[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const da = sign * side(line, a);
    const db = sign * side(line, b);
    if (da >= 0) kept.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      kept.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  });
  return kept;
}
