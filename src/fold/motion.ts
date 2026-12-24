import { Matrix4, Vector3 } from 'three';
import { PAIR, overlap, seams, sheets, side, split } from './geometry.ts';
import type { Body, CollapseStep, Direction, Fold, FormStep, Line, Model, Point, PlaceStep, PoseStep, Step, TurnStep, Turning } from './types.ts';

/** Gap between stacked layers, as a share of the sheet's width. Enough to stop flicker. */
export const LAYER_GAP = 0.0004;
/** Two sheets are drawn at about half the size of one, and end up in a much taller pile, so their paper is thinner. */
export const gapOf = ({ second }: Pick<Model, 'second'>): number => LAYER_GAP * (second ? PAIR * 0.65 : 1);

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
  /** The space between two layers. */
  gap: number;
  /** The paper as this step finds it. */
  start: Piece[];
  /** Which of the pieces move. */
  moves: boolean[];
  /** Where the folds lie on the table, for a dashed line. */
  lines: Line[];
  /** Which fold of the step moves each piece, by its place in the list. */
  by?: number[];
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

/** The paper before the first fold: one sheet, or two. */
export function blank({ width = 1, diamond, second }: Pick<Model, 'width' | 'diamond' | 'second'>): Piece[] {
  const place = diamond
    ? new Matrix4().makeTranslation(width / 2, 0.5, 0).multiply(new Matrix4().makeRotationZ(Math.PI / 4)).multiply(new Matrix4().makeTranslation(-width / 2, -0.5, 0))
    : new Matrix4();
  return sheets({ width, second }).map((outline, i) => ({ ...open(outline), place, names: second ? [['one', 'two'][i]] : [] }));
}

/** Follow a whole model from the blank sheet. Each step starts from the paper the last one left. */
export function follow(model: Model): Motion[] {
  const gap = gapOf(model);
  let now: Piece[] = blank(model);
  return model.steps.map((step) => {
    try {
      const motion = { ...motionOf(step, now, gap), gap };
      now = motion.end;
      return motion;
    } catch (error) {
      throw new Error(`Step "${step.id}": ${(error as Error).message}`);
    }
  });
}

/** A motion before it knows how thick its paper is. */
type Move = Omit<Motion, 'gap'>;

function motionOf(step: Step, from: Piece[], gap: number): Move {
  switch (step.type) {
    case 'crease': return foldAndOpen(step.folds, from, gap);
    case 'fold': return foldFlat(step.folds, from, gap);
    case 'collapse': return collapse(step, from, gap);
    case 'form': return form(step, from, gap);
    case 'turn': return turnOver(step, from, gap);
    case 'place': return lay(step, from, gap);
    case 'pose': return shape(step, from, gap);
  }
}

const CREASED = 0.45;

/** A crease folds, rests while you press it, then opens. */
function creaseProgress(t: number): number {
  if (t < CREASED) return smooth(t / CREASED);
  if (t < 0.6) return 1;
  return 1 - smooth((t - 0.6) / 0.4);
}

function foldAndOpen(folds: Fold[], from: Piece[], gap: number): Move {
  const { closed, ...motion } = folding(folds, from, gap);
  return {
    ...motion,
    pose: (t) => closed(creaseProgress(clamp(t))),
    closedAt: CREASED,
    // Open again, the paper is as it was: marked, but in one piece.
    end: from,
  };
}

function foldFlat(folds: Fold[], from: Piece[], gap: number): Move {
  const { closed, ...motion } = folding(folds, from, gap);
  return { ...motion, pose: (t) => closed(smooth(clamp(t))), closedAt: 1 };
}

/** Cuts the paper along the folds. `closed` says where everything is, from 0 (not folded) to 1 (flat again). */
function folding(folds: Fold[], from: Piece[], gap: number): Omit<Move, 'pose' | 'closedAt'> & { closed(p: number): Matrix4[] } {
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
    by: pieces.map((p) => (p.fold ? folds.indexOf(p.fold) : -1)),
    end,
    closed(p) {
      return rest(pieces, pieces.map((piece, i) => {
        if (!piece.fold) return up(mix(piece.layer, end[i].layer, p) * gap).multiply(piece.place);
        const h = hinge.get(piece.fold)!;
        // Layers are spaced along the turning paper, not straight up, so they stay apart at every angle.
        return up(h * gap)
          .multiply(turning(piece.fold, p * Math.PI))
          .multiply(up(mix(piece.layer - h, h - end[i].layer, p) * gap))
          .multiply(piece.place);
      }));
    },
  };
}

function turnOver({ axis, only }: TurnStep, from: Piece[], gap: number): Move {
  if (from.length === 1) return curlOver(axis, from[0]);
  const turns = from.map((piece) => canMove(piece, { only }));
  const top = Math.max(...from.filter((_, i) => turns[i]).map((p) => p.layer));
  const over = (angle: number) => around(axis, angle);
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    lines: [],
    closedAt: 1,
    start: from,
    moves: turns,
    end: from.map((p, i) => (turns[i] ? { ...p, place: over(Math.PI).multiply(p.place), layer: top - p.layer } : p)),
    pose(t) {
      const p = smooth(clamp(t));
      const flat = from.map((piece) => up(piece.layer * gap).multiply(piece.place));
      if (turns.every(Boolean)) return rest(from, flat.map((m) => over(p * Math.PI).multiply(m)));
      // The other sheet stays on the table, so only this one is lifted.
      const mine = from.filter((_, i) => turns[i]);
      const turned = rest(mine, flat.filter((_, i) => turns[i]).map((m) => over(p * Math.PI).multiply(m)));
      return flat.map((m, i) => (turns[i] ? turned.shift()! : m));
    },
  };
}

/** How high a sheet is carried on its way to the other. */
const CARRY = 0.16;

/** Pick up one sheet, bring it over, and lay it on top. */
function lay({ only, from: here, to, spin }: PlaceStep, from: Piece[], gap: number): Move {
  const moves = from.map((piece) => canMove(piece, { only }));
  const under = Math.max(...from.filter((_, i) => !moves[i]).map((p) => p.layer)) + 1;
  const carried = (p: number) => new Matrix4()
    .makeTranslation(mix(here[0], to[0], p), mix(here[1], to[1], p), 0)
    .multiply(new Matrix4().makeRotationZ((p * spin * Math.PI) / 180))
    .multiply(new Matrix4().makeTranslation(-here[0], -here[1], 0));
  return {
    outlines: from.map((p) => p.outline),
    creases: [],
    lines: [],
    closedAt: 1,
    start: from,
    moves,
    end: from.map((p, i) => (moves[i] ? { ...p, place: carried(1).multiply(p.place), layer: p.layer + under } : p)),
    pose(t) {
      const p = smooth(clamp(t));
      return from.map((piece, i) => (moves[i]
        ? up((piece.layer + under * p) * gap + CARRY * 4 * p * (1 - p)).multiply(carried(p)).multiply(piece.place)
        : up(piece.layer * gap).multiply(piece.place)));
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
function curlOver(axis: Line, sheet: Piece): Move {
  const [a, b] = axis;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const left = new Vector3(-(b[1] - a[1]) / length, (b[0] - a[0]) / length, 0);
  const reach = sheet.outline.map((p) => side(axis, onTable(sheet.place, p)) / length);
  const right = Math.min(...reach), wide = Math.max(...reach) - right;
  // How far across a point lies, from 0 at the right edge to 1 at the left.
  const across = (p: Point) => (side(axis, onTable(sheet.place, p)) / length - right) / wide;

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
        joints.push({ out: out + (Math.cos(turn) * wide) / STRIPS, z: z + (Math.sin(turn) * wide) / STRIPS });
      }
      const middle = joints.reduce((s, j) => s + j.out, 0) / joints.length;
      return angle.map((turn, i) => {
        const to = left.clone().multiplyScalar(joints[i].out - middle).setZ(joints[i].z);
        const from = left.clone().multiplyScalar(-right - (i / STRIPS) * wide);
        return new Matrix4()
          .makeTranslation(to)
          .multiply(around(axis, turn))
          .multiply(new Matrix4().makeTranslation(from))
          .multiply(sheet.place);
      });
    },
  };
}

function shape({ turnings }: PoseStep, from: Piece[], gap: number): Move {
  const moves = turnings.map((t) => {
    // Every piece it names turns, wherever it lies.
    const who = from.map((piece) => canMove(piece, t));
    const levels = from.filter((_, i) => who[i]).map((p) => p.layer);
    if (!levels.length) throw new Error('a turning moves nothing. Check its names.');
    // Hinge on the layer that touches the rest of the model.
    const h = t.fold === 'valley' ? Math.min(...levels) : Math.max(...levels);
    return { t, who, h: h * gap };
  });
  const place = (p: number, swing: number) => from.map((piece, i) => {
    const m = up(piece.layer * gap).multiply(piece.place);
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

function collapse({ parts }: CollapseStep, from: Piece[], gap: number): Move {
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
      return turned(p * Math.PI).map((m, i) => up(parts[i].layer * gap * p).multiply(m));
    },
  };
}

/** Several folds at once, on a model that is already folded. */
function form({ cuts = [], bends = [], bodies, lines = [], level = [0, 0], settle }: FormStep, from: Piece[], gap: number): Move {
  let pieces = from;
  const creases: Line[] = [];
  for (const cut of cuts) {
    pieces = pieces.flatMap((piece) => {
      if (!canMove(piece, cut)) return [piece];
      const { above, below, cut: line } = split(piece.outline, (p) => side(cut.line, onTable(piece.place, p)));
      if (!line || !above.length || !below.length) return [piece];
      creases.push(line);
      return [{ ...piece, outline: above }, { ...piece, outline: below }];
    });
  }
  for (const bend of bends) pieces = pieces.flatMap((piece) => bent(piece, bend));
  const at = new Map(bodies.map((b, i) => [b.id, i]));
  bodies.forEach(({ id, on }, i) => {
    if (on && !(at.get(on)! < i)) throw new Error(`"${id}" must come after "${on}", the body it hangs from.`);
  });
  const others = bodies.findLastIndex((b) => !b.takes);
  const taken = new Set<string>();
  const body = pieces.map((piece) => {
    const mine = bodies.findIndex((b) => b.takes?.some((p, i) => {
      const inside = piece.outline.every((a, k) => side([a, piece.outline[(k + 1) % piece.outline.length]], p) > 0);
      if (inside) taken.add(`${b.id} ${i}`);
      return inside;
    }));
    return mine < 0 ? others : mine;
  });
  for (const b of bodies) b.takes?.forEach((p, i) => {
    if (!taken.has(`${b.id} ${i}`)) throw new Error(`"${b.id}" takes a point that lies on a fold: ${p}`);
  });

  const hang = (b: Body, on: Matrix4 | undefined, angle: number, high: number, own = high) => {
    const hung = on ? on.clone() : new Matrix4();
    if (!b.line) return hung;
    return hung.multiply(up(high)).multiply(around(b.line, Math.sign(side(b.line, b.rises!)) * angle)).multiply(up(-own));
  };
  // The height each body turns around, seen from what it hangs from, before and after. Where it ends up standing, only the
  // line itself moves, and the paper keeps its distance from it.
  const heights: { from: number; to: number; stands: boolean }[] = [];
  const closed: Matrix4[] = [];
  const level180 = (m?: Matrix4) => !m || Math.abs(Math.abs(m.elements[10]) - 1) < 1e-6;
  for (const b of bodies) {
    const on = b.on ? closed[at.get(b.on)!] : undefined;
    const two = typeof b.at === 'object';
    const stands = !level180(on) || Math.abs(Math.sin(turnAt(b, 1))) > 1e-6;
    const first = ((two ? (b.at as number[])[0] : (b.at as number | undefined) ?? level[0]) - level[0]) * gap;
    const last = !two ? first : stands ? ((b.at as number[])[1] - level[0]) * gap
      : (((b.at as number[])[1] - level[1]) * gap - (on?.elements[14] ?? 0)) * Math.sign(on?.elements[10] ?? 1);
    heights.push({ from: first, to: last, stands });
    closed.push(hang(b, on, turnAt(b, 1), last, stands ? first : last));
  }
  // A fold that closes changes over as it turns. Anything else, as time goes by.
  const share = (b: Body, p: number) => (Math.abs(Math.abs(turnAt(b, 1)) - Math.PI) < 1e-6 ? Math.abs(turnAt(b, p)) / Math.PI : p);
  const turned = (p: number, swing = 0) => {
    const done: Matrix4[] = [];
    bodies.forEach((b, i) => {
      const on = b.on ? done[at.get(b.on)!] : undefined;
      const { from: first, to: last, stands } = heights[i];
      const high = mix(first, last, share(b, p));
      done.push(hang(b, on, turnAt(b, p) + (swung(b, swing) * Math.PI) / 180, high, stands ? first : high));
    });
    return done;
  };
  // Which way each body faces at the end: 1 as it was, -1 turned over, 0 standing.
  const facing = closed.map((m) => (Math.abs(Math.abs(m.elements[10]) - 1) < 1e-6 ? Math.sign(m.elements[10]) : 0));
  const flat = pieces.every((_, i) => facing[body[i]] !== 0);
  const pile = flat ? piled(pieces, body, bodies, facing) : pieces.map((p) => p.layer);
  const layers = flat && settle ? settled(pieces, pile, pieces.map((piece, i) => closed[body[i]].clone().multiply(piece.place))) : pile;
  const end = pieces.map((piece, i) => ({
    ...piece,
    // Flat again, its height is its layer, and nothing else.
    place: (flat ? up(-closed[body[i]].elements[14]) : new Matrix4()).multiply(closed[body[i]]).multiply(piece.place),
    layer: layers[i],
    names: [...piece.names, bodies[body[i]].id],
  }));
  const still = body.map((b) => {
    for (let i: number | undefined = b; i !== undefined; i = bodies[i].on ? at.get(bodies[i].on!) : undefined) if (bodies[i].line) return false;
    return true;
  });
  const place = (p: number, swing = 0) => {
    const places = turned(p, swing);
    // Layers change sides while their body stands on edge, not before.
    const over = bodies.map((b) => share(b, p));
    const lifted = bodies.map((b) => (b.lift ? between(b.lift, p) : 0));
    return rest(pieces, pieces.map((piece, i) => {
      const first = piece.layer - level[0];
      const last = flat ? (layers[i] - level[1] - closed[body[i]].elements[14] / gap) * facing[body[i]] : first;
      return up(mix(...level, p) * gap)
        .multiply(places[body[i]])
        .multiply(up((mix(first, last, over[body[i]]) + facing[body[i]] * lifted[body[i]]) * gap))
        .multiply(piece.place);
    }));
  };
  return {
    outlines: pieces.map((p) => p.outline),
    creases,
    lines,
    closedAt: 1,
    start: from,
    moves: still.map((s) => !s),
    end,
    pose: (t) => place(smooth(clamp(t))),
    ...(bodies.some((b) => b.flap) ? { flap: (swing: number) => place(1, swing) } : {}),
  };
}

/** The piece in two, if this line runs through it from one edge to another. */
export function bent(piece: Piece, bend: Line): Piece[] {
  const middle: Point = [(bend[0][0] + bend[1][0]) / 2, (bend[0][1] + bend[1][1]) / 2];
  const { outline } = piece;
  const inside = outline.every((a, k) => side([a, outline[(k + 1) % outline.length]], middle) > 1e-9);
  const { above, below } = split(outline, (p) => side(bend, p));
  return inside && above.length && below.length ? [{ ...piece, outline: above }, { ...piece, outline: below }] : [piece];
}

/**
 * The pile after a form. Bodies on the same level lie side by side, so they are lined up to keep each sheet of paper
 * level where it runs from one to the next.
 */
function piled(pieces: Piece[], body: number[], bodies: Body[], facing: number[]): number[] {
  const inner = pieces.map((p, i) => (facing[body[i]] > 0 ? p.layer : -p.layer));
  const level = (b: number) => bodies[b].stack ?? 0;
  const joins = seams(pieces.map((p) => p.outline)).filter(({ a, b }) => body[a] !== body[b] && level(body[a]) === level(body[b]));
  const shift = new Map<number, number>();
  for (const first of new Set(body)) {
    if (shift.has(first)) continue;
    shift.set(first, 0);
    const reached = [first];
    for (const from of reached) {
      const steps = new Map<number, number[]>();
      for (const { a, b } of joins) {
        const [near, far] = body[a] === from ? [a, b] : [b, a];
        if (body[near] !== from || shift.has(body[far])) continue;
        steps.set(body[far], [...(steps.get(body[far]) ?? []), inner[near] + shift.get(from)! - inner[far]]);
      }
      for (const [to, by] of steps) {
        shift.set(to, Math.round(by.reduce((x, y) => x + y) / by.length));
        reached.push(to);
      }
    }
  }
  const height = inner.map((v, i) => v + shift.get(body[i])!);
  const result: number[] = [];
  let under = 0;
  for (const l of [...new Set(body.map(level))].sort((x, y) => x - y)) {
    const here = pieces.flatMap((_, i) => (level(body[i]) === l ? [i] : []));
    const low = Math.min(...here.map((i) => height[i]));
    for (const i of here) result[i] = under + height[i] - low;
    under = Math.max(...here.map((i) => result[i])) + 1;
  }
  // Close the gaps, so the pile is no higher than its paper.
  const levels = [...new Set(result)].sort((x, y) => x - y);
  return result.map((v) => levels.indexOf(v));
}

/**
 * Let the pile sink until every piece lies on whatever is under it, so that it is only as thick as its paper. Pieces of
 * one sheet that run on into each other stay level.
 */
function settled(pieces: Piece[], pile: number[], places: Matrix4[]): number[] {
  const up = places.map((m) => Math.sign(m.elements[10]));
  const group = pieces.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : root(group[i]));
  for (const { a, b } of seams(pieces.map((p) => p.outline))) if (pile[a] === pile[b] && up[a] === up[b]) group[root(a)] = root(b);
  const shapes = pieces.map((p, i) => p.outline.map((q) => onTable(places[i], q)));
  const level = new Map<number, number>();
  const groups = [...new Set(pieces.map((_, i) => root(i)))].sort((a, b) => pile[a] - pile[b]);
  for (const g of groups) {
    let high = 0;
    pieces.forEach((_, i) => {
      if (root(i) !== g) return;
      pieces.forEach((_, j) => {
        if (pile[j] < pile[i] && overlap(shapes[i], shapes[j])) high = Math.max(high, level.get(root(j))! + 1);
      });
    });
    level.set(g, high);
  }
  return pieces.map((_, i) => level.get(root(i))!);
}

function turnAt({ turn = 0, lead }: Body, p: number): number {
  if (typeof turn !== 'number') return (between(turn, p) * Math.PI) / 180;
  return lead === undefined ? (p * turn * Math.PI) / 180 : (leadAngle(p * Math.PI, lead) * turn) / 180;
}

function swung({ flap = 0 }: Body, swing: number): number {
  return typeof flap === 'number' ? swing * flap : between(flap, (swing + 1) / 2);
}

/** Read a list at a share of the way through, along a smooth curve. */
function between(list: number[], p: number): number {
  const x = p * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(x));
  const t = x - i;
  const v = (k: number) => list[k] ?? (k < 0 ? 3 * list[0] - 3 * list[1] + list[2] : 3 * list.at(-1)! - 3 * list.at(-2)! + list.at(-3)!);
  const [a, b, c, d] = [v(i - 1), v(i), v(i + 1), v(i + 2)];
  return b + (t / 2) * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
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

function canMove(piece: Piece, { only, not }: Pick<Turning, 'only' | 'not'>): boolean {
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
