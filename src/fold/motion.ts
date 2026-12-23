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
  /** The moment those marks appear. The paper is always at rest then. */
  creasedAt: number;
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

/** A crease folds, rests while you press it, then opens. */
function creaseProgress(t: number): number {
  if (t < 0.45) return smooth(t / 0.45);
  if (t < 0.6) return 1;
  return 1 - smooth((t - 0.6) / 0.4);
}

function foldAndOpen(folds: Fold[], from: Piece[]): Motion {
  const { closed, ...motion } = folding(folds, from);
  return {
    ...motion,
    pose: (t) => closed(creaseProgress(clamp(t))),
    creasedAt: 0.5,
    // Open again, the paper is as it was: marked, but in one piece.
    end: from,
  };
}

function foldFlat(folds: Fold[], from: Piece[]): Motion {
  const { closed, ...motion } = folding(folds, from);
  return { ...motion, pose: (t) => closed(smooth(clamp(t))), creasedAt: 1 };
}

/** Cuts the paper along the folds. `closed` says where everything is, from 0 (not folded) to 1 (flat again). */
function folding(folds: Fold[], from: Piece[]): Pick<Motion, 'outlines' | 'creases' | 'end'> & { closed(p: number): Matrix4[] } {
  let pieces: (Piece & { fold?: Fold })[] = from;
  const creases: Line[] = [];
  for (const fold of folds) {
    const before = pieces.filter((p) => p.fold).length;
    pieces = pieces.flatMap((piece) => {
      if (piece.fold || !canMove(piece, fold)) return [piece];
      const { above, below, cut } = split(piece.outline, heightOver(piece, fold));
      if (cut) creases.push(cut);
      return [
        ...(below.length ? [{ ...piece, outline: below }] : []),
        ...(above.length ? [{ ...piece, outline: above, fold, names: fold.name ? [...piece.names, fold.name] : piece.names }] : []),
      ];
    });
    if (pieces.filter((p) => p.fold).length === before) throw new Error('a fold moves nothing. Check its line and names.');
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
  const top = Math.max(...from.map((p) => p.layer));
  const over = (angle: number) => around(axis, angle);
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    creasedAt: 1,
    end: from.map((p) => ({ ...p, place: over(Math.PI).multiply(p.place), layer: top - p.layer })),
    pose(t) {
      const p = smooth(clamp(t));
      return rest(from, from.map((piece) => over(p * Math.PI).multiply(up(piece.layer * LAYER_GAP)).multiply(piece.place)));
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
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    creasedAt: 1,
    end: from,
    pose(t) {
      const p = smooth(clamp(t));
      return rest(from, from.map((piece, i) => {
        const m = up(piece.layer * LAYER_GAP).multiply(piece.place);
        for (const move of moves) {
          if (!move.who[i]) continue;
          const angle = (p * move.t.angle * Math.PI) / 180;
          m.premultiply(up(move.h).multiply(turning(move.t, angle)).multiply(up(-move.h)));
        }
        return m;
      }));
    },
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
    creasedAt: 1,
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
