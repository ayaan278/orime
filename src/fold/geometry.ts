import type { Line, Point } from './types.ts';

/** The open sheet, `width` across and 1 from bottom to top. */
export const sheet = (width = 1): Point[] => [[0, 0], [width, 0], [width, 1], [0, 1]];

/** Two sheets share the space of one, so each is this wide. The first is on the left. */
export const PAIR = 0.48;
export const pair = (): [Point[], Point[]] => [0, 1 - PAIR].map((x) => [[x, 0], [x + PAIR, 0], [x + PAIR, PAIR], [x, PAIR]]) as [Point[], Point[]];

/** Every open sheet of a model. */
export const sheets = ({ width, second }: { width?: number; second?: unknown }): Point[][] => (second ? pair() : [sheet(width)]);

const TINY = 1e-9;

/** Above zero when p is to the left of the line, below when it is to the right. */
export function side([a, b]: Line, p: Point): number {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

/** Above zero when the outline runs anticlockwise. */
export function area(outline: Point[]): number {
  let sum = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    sum += a[0] * b[1] - b[0] * a[1];
  });
  return sum / 2;
}

/**
 * Cut a convex outline where `height` changes sign. Returns the piece above zero, the piece below, and the cut.
 * An outline that lies wholly on one side comes back uncut.
 */
export function split(outline: Point[], height: (p: Point) => number): { above: Point[]; below: Point[]; cut?: Line } {
  const h = outline.map((p) => {
    const v = height(p);
    return Math.abs(v) < TINY ? 0 : v;
  });
  if (h.every((v) => v <= 0)) return { above: [], below: outline };
  if (h.every((v) => v >= 0)) return { above: outline, below: [] };
  const above: Point[] = [];
  const below: Point[] = [];
  const cut: Point[] = [];
  outline.forEach((a, i) => {
    const j = (i + 1) % outline.length;
    const b = outline[j];
    if (h[i] >= 0) above.push(a);
    if (h[i] <= 0) below.push(a);
    if (h[i] === 0) cut.push(a);
    if (h[i] * h[j] < 0) {
      const t = h[i] / (h[i] - h[j]);
      const p: Point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      above.push(p);
      below.push(p);
      cut.push(p);
    }
  });
  return { above, below, cut: [cut[0], cut[1]] };
}

/** Do two convex outlines share more than an edge? */
export function overlap(a: Point[], b: Point[]): boolean {
  const turn = Math.sign(area(b));
  let rest = a;
  for (let i = 0; i < b.length && rest.length > 2; i++) {
    const edge: Line = [b[i], b[(i + 1) % b.length]];
    rest = split(rest, (p) => turn * side(edge, p)).above;
  }
  return rest.length > 2 && Math.abs(area(rest)) > 1e-7;
}

/** A stretch of crease or cut that two pieces share. Piece `a` lies to the left of the edge, `b` to the right. */
export interface Seam {
  a: number;
  b: number;
  edge: Line;
}

/** Everywhere two pieces meet on the open sheet. */
export function seams(outlines: Point[][]): Seam[] {
  const found: Seam[] = [];
  const edges = (o: Point[]) => o.map((p, i): Line => [p, o[(i + 1) % o.length]]);
  outlines.forEach((left, a) => outlines.forEach((right, b) => {
    if (b <= a) return;
    for (const edge of edges(left)) {
      const [p, q] = edge;
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const along = (r: Point) => ((r[0] - p[0]) * (q[0] - p[0]) + (r[1] - p[1]) * (q[1] - p[1])) / length;
      const point = (d: number): Point => [p[0] + ((q[0] - p[0]) * d) / length, p[1] + ((q[1] - p[1]) * d) / length];
      for (const [r, s] of edges(right)) {
        if (Math.abs(side(edge, r)) > TINY || Math.abs(side(edge, s)) > TINY) continue;
        const from = Math.max(0, Math.min(along(r), along(s)));
        const to = Math.min(length, Math.max(along(r), along(s)));
        if (to - from > 1e-6) found.push({ a, b, edge: [point(from), point(to)] });
      }
    }
  }));
  return found;
}
