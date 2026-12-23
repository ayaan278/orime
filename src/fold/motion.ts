import { Matrix4, Vector3 } from 'three';
import { SHEET, overlap, side, split } from './geometry.ts';
import type { CollapseStep, Direction, Fold, Line, Model, Point, PoseStep, Step, TurnStep, Turning } from './types.ts';

/** Gap between stacked layers, as a share of the sheet's width. Enough to stop flicker. */
export const LAYER_GAP = 0.0004;

/** A flat piece of paper between creases. Pieces turn, they never bend or stretch. */
export interface Piece {
  /** Where it is on the open sheet. */
  outline: Point[];
  /** Where it lies on the table, before stacking. */
  place: Matrix4;
  /** Its height in the stack. 0 is the bottom. */
  layer: number;
  /** The part it came from, and every named fold that moved it. */
  names: string[];
}

export interface Motion {
  outlines: Point[][];
  /** Where each piece sits at time t, from 0 (step not started) to 1 (step done). */
  pose(t: number): Matrix4[];
  /** Marks this step leaves in the paper, on the open sheet. */
  creases: Line[];
  /** The moment the fold is fully closed. The marks appear then, while the paper is at rest. */
  closedAt: number;
  /** The paper as this step finds it. */
  start: Piece[];
  /** Which of the pieces move. */
  moves: boolean[];
  /** Where the folds lie on the table, for a dashed line. */
  lines: Line[];
  /** The pieces are strips of one curling sheet, so shade across their joins. */
  curled?: boolean;
  /** The finished model with its wings swung by -1 to 1. */
  flap?(swing: number): Matrix4[];
  /** The paper as this step leaves it. */
  end: Piece[];
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const up = (z: number) => new Matrix4().makeTranslation(0, 0, z);
const open = (outline: Point[]): Piece => ({ outline, place: new Matrix4(), layer: 0, names: [] });

/** Follow a whole model from the blank sheet. Each step starts from the paper the last one left. */
export function follow(model: Model): Motion[] {
  let now: Piece[] = [open(SHEET)];
  return model.steps.map((step) => {
    try {
      const motion = motionOf(step, now);
      now = motion.end;
      return motion;
    } catch (error) {
      throw new Error(`Step "${step.id}": ${(error as Error).message}`);
    }
  });
}

function motionOf(step: Step, from: Piece[]): Motion {
  switch (step.type) {
    case 'crease': return foldAndOpen(step.folds, from);
    case 'fold': return foldFlat(step.folds, from);
    case 'collapse': return collapse(step, from);
    case 'turn': return turnOver(step, from);
    case 'pose': return shape(step, from);
  }
}

const CREASED = 0.45;

/** A crease folds, rests while you press it, then opens. */
function creaseProgress(t: number): number {
  if (t < CREASED) return smooth(t / CREASED);
  if (t < 0.6) return 1;
  return 1 - smooth((t - 0.6) / 0.4);
}

function foldAndOpen(folds: Fold[], from: Piece[]): Motion {
  const { closed, ...motion } = folding(folds, from);
  return {
    ...motion,
    pose: (t) => closed(creaseProgress(clamp(t))),
    closedAt: CREASED,
    // Open again, the paper is as it was: marked, but in one piece.
    end: from,
  };
}

function foldFlat(folds: Fold[], from: Piece[]): Motion {
  const { closed, ...motion } = folding(folds, from);
  return { ...motion, pose: (t) => closed(smooth(clamp(t))), closedAt: 1 };
}

/** Cuts the paper along the folds. `closed` says where everything is, from 0 (not folded) to 1 (flat again). */
function folding(folds: Fold[], from: Piece[]): Omit<Motion, 'pose' | 'closedAt'> & { closed(p: number): Matrix4[] } {
  let pieces: (Piece & { fold?: Fold })[] = from;
  const creases: Line[] = [];
  const lines: Line[] = [];
  for (const fold of folds) {
    const before = pieces.filter((p) => p.fold).length;
    const cuts: Point[] = [];
    pieces = pieces.flatMap((piece) => {
      if (piece.fold || !canMove(piece, fold)) return [piece];
      const { above, below, cut } = split(piece.outline, heightOver(piece, fold));
      if (cut) {
        creases.push(cut);
        cuts.push(...cut.map((p) => onTable(piece.place, p)));
      }
      return [
        ...(below.length ? [{ ...piece, outline: below }] : []),
        ...(above.length ? [{ ...piece, outline: above, fold, names: fold.name ? [...piece.names, fold.name] : piece.names }] : []),
      ];
    });
    if (pieces.filter((p) => p.fold).length === before) throw new Error('a fold moves nothing. Check its line and names.');
    // The fold also runs along pieces that already end on the line.
    for (const piece of pieces) {
      if (piece.fold !== fold) continue;
      cuts.push(...piece.outline.map((p) => onTable(piece.place, p)).filter((p) => Math.abs(side(fold.line, p)) < 1e-9));
    }
    lines.push(ends(fold.line, cuts));
  }

  const top = Math.max(...pieces.map((p) => p.layer));
  const end = restack(pieces.map(({ fold, ...piece }) => ({
    ...piece,
    place: fold ? turning(fold, Math.PI).multiply(piece.place) : piece.place,
    // Whatever moves lands on top of everything, or under it, with its own layers reversed.
    layer: !fold ? piece.layer : fold.fold === 'valley' ? 2 * top + 1 - piece.layer : -1 - piece.layer,
  })));

  // Each hinge sits halfway between where its layers start and where they land.
  const hinge = new Map(folds.map((fold) => {
    const levels = pieces.flatMap((p, i) => (p.fold === fold ? [p.layer, end[i].layer] : []));
    return [fold, levels.reduce((a, b) => a + b) / levels.length];
  }));

  return {
    outlines: pieces.map((p) => p.outline),
    creases,
    lines,
    start: from,
    moves: pieces.map((p) => Boolean(p.fold)),
    end,
    closed(p) {
      return rest(pieces, pieces.map((piece, i) => {
        if (!piece.fold) return up(mix(piece.layer, end[i].layer, p) * LAYER_GAP).multiply(piece.place);
        const h = hinge.get(piece.fold)!;
        // Layers are spaced along the turning paper, not straight up, so they stay apart at every angle.
        return up(h * LAYER_GAP)
          .multiply(turning(piece.fold, p * Math.PI))
          .multiply(up(mix(piece.layer - h, h - end[i].layer, p) * LAYER_GAP))
          .multiply(piece.place);
      }));
    },
  };
}

function turnOver({ axis }: TurnStep, from: Piece[]): Motion {
  if (from.length === 1) return curlOver(axis, from[0]);
  const top = Math.max(...from.map((p) => p.layer));
  const over = (angle: number) => around(axis, angle);
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    lines: [],
    closedAt: 1,
    start: from,
    moves: from.map(() => true),
    end: from.map((p) => ({ ...p, place: over(Math.PI).multiply(p.place), layer: top - p.layer })),
    pose(t) {
      const p = smooth(clamp(t));
      return rest(from, from.map((piece) => over(p * Math.PI).multiply(up(piece.layer * LAYER_GAP)).multiply(piece.place)));
    },
  };
}

/** How many flat strips stand in for a curling sheet, and how much of it curls at once. */
const STRIPS = 30;
const CURL = 0.9;

/**
 * Turn a single sheet over the way a page turns: the left edge lifts and curls across, and the rest follows. Both faces
 * stay in sight, so it never shrinks to a thin line. The strips are flat, so even here the paper doesn't stretch.
 */
function curlOver(axis: Line, sheet: Piece): Motion {
  const [a, b] = axis;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const left = new Vector3(-(b[1] - a[1]) / length, (b[0] - a[0]) / length, 0);
  // How far across a point lies, from 0 at the right edge to 1 at the left.
  const across = (p: Point) => side(axis, onTable(sheet.place, p)) / length + 0.5;

  const outlines: Point[][] = [];
  let rest = sheet.outline;
  for (let i = STRIPS - 1; i > 0; i--) {
    const { above, below } = split(rest, (p) => across(p) - i / STRIPS);
    outlines.unshift(above);
    rest = below;
  }
  outlines.unshift(rest);

  return {
    outlines,
    creases: [],
    lines: [],
    closedAt: 1,
    start: [sheet],
    moves: outlines.map(() => true),
    curled: true,
    end: [{ ...sheet, place: around(axis, Math.PI).multiply(sheet.place) }],
    pose(t) {
      const p = smooth(clamp(t));
      const angle = outlines.map((_, i) => Math.PI * smooth(clamp((p * (1 + CURL) - 1 + (i + 0.5) / STRIPS) / CURL)));
      // Follow the curl from the right edge, and keep its middle over the same spot on the table.
      const joints = [{ out: 0, z: 0 }];
      for (const turn of angle) {
        const { out, z } = joints.at(-1)!;
        joints.push({ out: out + Math.cos(turn) / STRIPS, z: z + Math.sin(turn) / STRIPS });
      }
      const middle = joints.reduce((s, j) => s + j.out, 0) / joints.length;
      return angle.map((turn, i) => {
        const to = left.clone().multiplyScalar(joints[i].out - middle).setZ(joints[i].z);
        const from = left.clone().multiplyScalar(0.5 - i / STRIPS);
        return new Matrix4()
          .makeTranslation(to)
          .multiply(around(axis, turn))
          .multiply(new Matrix4().makeTranslation(from))
          .multiply(sheet.place);
      });
    },
  };
}

function shape({ turnings }: PoseStep, from: Piece[]): Motion {
  const moves = turnings.map((t) => {
    // Every piece it names turns, wherever it lies.
    const who = from.map((piece) => canMove(piece, t));
    const levels = from.filter((_, i) => who[i]).map((p) => p.layer);
    if (!levels.length) throw new Error('a turning moves nothing. Check its names.');
    // Hinge on the layer that touches the rest of the model.
    const h = t.fold === 'valley' ? Math.min(...levels) : Math.max(...levels);
    return { t, who, h: h * LAYER_GAP };
  });
  const place = (p: number, swing: number) => from.map((piece, i) => {
    const m = up(piece.layer * LAYER_GAP).multiply(piece.place);
    for (const move of moves) {
      if (!move.who[i]) continue;
      const angle = ((p * move.t.angle + swing * (move.t.flap ?? 0)) * Math.PI) / 180;
      m.premultiply(up(move.h).multiply(turning(move.t, angle)).multiply(up(-move.h)));
    }
    return m;
  });
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    lines: [],
    closedAt: 1,
    start: from,
    moves: from.map(() => true),
    end: from,
    pose: (t) => rest(from, place(smooth(clamp(t)), 0)),
    flap: (swing) => rest(from, place(1, swing)),
  };
}

function collapse({ parts }: CollapseStep, from: Piece[]): Motion {
  if (from.length !== 1 || !isIdentity(from[0].place)) throw new Error('a collapse starts from the open sheet, right way up.');
  const at = new Map(parts.map((p, i) => [p.id, i]));
  parts.forEach(({ id, hinge }, i) => {
    if (hinge && !(at.get(hinge.on)! < i)) throw new Error(`"${id}" must come after "${hinge.on}", the part it hangs from.`);
  });
  const turned = (angle: number) => {
    const done: Matrix4[] = [];
    for (const { outline, hinge } of parts) {
      if (!hinge) {
        done.push(new Matrix4());
        continue;
      }
      const turn = turning({ ...hinge, moving: middle(outline) }, leadAngle(angle, hinge.lead));
      done.push(done[at.get(hinge.on)!].clone().multiply(turn));
    }
    return done;
  };
  const closed = turned(Math.PI);
  return {
    outlines: parts.map((p) => p.outline),
    creases: [],
    lines: parts.flatMap((p) => (p.hinge ? [p.hinge.line] : [])),
    closedAt: 1,
    start: from,
    moves: parts.map((p) => Boolean(p.hinge)),
    end: parts.map(({ id, outline, layer }, i) => ({ outline, place: closed[i], layer, names: [id] })),
    pose(t) {
      const p = smooth(clamp(t));
      return turned(p * Math.PI).map((m, i) => up(parts[i].layer * LAYER_GAP * p).multiply(m));
    },
  };
}

/** The angle of a hinge that runs ahead of the driving angle. Safe all the way to 180 degrees. */
export function leadAngle(angle: number, lead: number): number {
  return 2 * Math.atan2(lead * Math.sin(angle / 2), Math.cos(angle / 2));
}

/** Turn around a line on the table. The side to its left rises. */
function around([a, b]: Line, angle: number): Matrix4 {
  const axis = new Vector3(b[0] - a[0], b[1] - a[1], 0).normalize();
  return new Matrix4()
    .makeTranslation(a[0], a[1], 0)
    .multiply(new Matrix4().makeRotationAxis(axis, angle))
    .multiply(new Matrix4().makeTranslation(-a[0], -a[1], 0));
}

function turning({ line, moving, fold }: { line: Line; moving: Point; fold: Direction }, angle: number): Matrix4 {
  const lifts = side(line, moving) > 0 ? 1 : -1;
  return around(line, (fold === 'valley' ? lifts : -lifts) * angle);
}

/** The two points that lie furthest apart along a line. */
function ends([a, b]: Line, points: Point[]): Line {
  const along = (p: Point) => (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]);
  const sorted = [...points].sort((p, q) => along(p) - along(q));
  return [sorted[0], sorted.at(-1)!];
}

function canMove(piece: Piece, { only, not }: Turning): boolean {
  const named = (names: string[]) => names.some((n) => piece.names.includes(n));
  return (!only || named(only)) && !(not && named(not));
}

/** How far a point of the piece lies on the moving side of a line on the table. */
function heightOver(piece: Piece, { line, moving }: Turning): (p: Point) => number {
  const sign = Math.sign(side(line, moving));
  return (p) => sign * side(line, onTable(piece.place, p));
}

export function onTable(place: Matrix4, p: Point): Point {
  const v = new Vector3(p[0], p[1], 0).applyMatrix4(place);
  return [v.x, v.y];
}

/** Let the stack settle: every piece drops until it rests on whatever is under it. */
function restack(pieces: Piece[]): Piece[] {
  const shapes = pieces.map((p) => p.outline.map((q) => onTable(p.place, q)));
  const order = pieces.map((_, i) => i).sort((a, b) => pieces[a].layer - pieces[b].layer);
  const level: number[] = [];
  order.forEach((i, n) => {
    const under = order.slice(0, n).filter((j) => pieces[j].layer < pieces[i].layer && overlap(shapes[i], shapes[j]));
    level[i] = Math.max(-1, ...under.map((j) => level[j])) + 1;
  });
  return pieces.map((p, i) => ({ ...p, layer: level[i] }));
}

/** Lift the model just enough that nothing goes through the table. */
function rest(pieces: Pick<Piece, 'outline'>[], places: Matrix4[]): Matrix4[] {
  const corner = new Vector3();
  let low = Infinity;
  places.forEach((m, i) => {
    for (const [x, y] of pieces[i].outline) low = Math.min(low, corner.set(x, y, 0).applyMatrix4(m).z);
  });
  return low < 0 ? places.map((m) => m.premultiply(up(-low))) : places;
}

function middle(outline: Point[]): Point {
  const n = outline.length;
  return [outline.reduce((s, p) => s + p[0], 0) / n, outline.reduce((s, p) => s + p[1], 0) / n];
}

function isIdentity(m: Matrix4): boolean {
  const one = new Matrix4().elements;
  return m.elements.every((v, i) => Math.abs(v - one[i]) < 1e-9);
}
