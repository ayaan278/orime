import { Vector3 } from 'three';
import { side } from './geometry.ts';
import { LAYER_GAP, onTable, type Motion, type Piece } from './motion.ts';
import type { Line, Point, Step } from './types.ts';

/** A corner or edge to take hold of. */
export interface Grip {
  /** The piece it is on, and where on the open sheet. */
  piece: number;
  at: Point;
  /** Everywhere it goes while the fold closes, at even steps of time. */
  path: Vector3[];
  /** How much of the straight way from start to finish it has covered at each of those steps. It only ever grows. */
  share: number[];
}

/** What a step asks for, worked out from the fold itself, so it can never point the wrong way. */
export interface Guide {
  /** Where the folds will be. */
  lines: [Vector3, Vector3][];
  grips: Grip[];
  /** The middle of the model as it lies, and how wide it is. */
  centre: Vector3;
  width: number;
  arrow: 'over' | 'inside' | 'open-again' | 'behind' | 'turn' | 'open' | 'inside';
}

const SAMPLES = 48;

export function guideOf(step: Step, motion: Motion): Guide {
  const { start, end } = motion;
  const height = (Math.max(...start.map((p) => p.layer)) + 1) * LAYER_GAP;
  const flat = ([x, y]: Point) => new Vector3(x, y, height);
  // Where one sheet of two turns over, its arrow belongs on that sheet.
  const mine = step.type === 'turn' && start.length > 1 ? start.filter((_, i) => motion.moves[i]) : start;
  const corners = mine.flatMap((p) => p.outline.map((q) => onTable(p.place, q)));
  const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
  return {
    lines: motion.lines.map(([a, b]) => [flat(a), flat(b)]),
    grips: gripsOf(step, motion, start.length === 1 ? undefined : end),
    centre: flat([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]),
    width: Math.max(...xs) - Math.min(...xs),
    arrow: arrowOf(step),
  };
}

function arrowOf(step: Step): Guide['arrow'] {
  switch (step.type) {
    case 'crease': return step.folds[0].fold === 'mountain' ? 'behind' : 'open-again';
    case 'form': return step.arrow ?? 'over';
    case 'turn': return 'turn';
    case 'place': return 'over';
    case 'pose': return 'open';
    case 'collapse': return 'over';
    case 'fold': return step.folds[0].fold === 'mountain' ? 'behind' : 'over';
  }
}

function gripsOf(step: Step, motion: Motion, end?: Piece[]): Grip[] {
  const onTop = (i: number) => motion.pose(0)[i].elements[14] + (end?.[i]?.layer ?? 0) * 1e-6;
  /** The corner of the moving paper that is furthest from a line, or the middle of an edge that is equally far. */
  const furthest = (line: Line, takes: (i: number, centre: Point) => boolean, facing?: number): Grip => {
    const place = motion.pose(0);
    let best: { d: number; points: { i: number; p: Point; q: Point }[] } = { d: 1e-6, points: [] };
    motion.outlines.forEach((outline, i) => {
      const onIt = outline.map((p) => onTable(place[i], p));
      const centre: Point = [avg(onIt.map((q) => q[0])), avg(onIt.map((q) => q[1]))];
      if (!motion.moves[i] || !takes(i, centre)) return;
      onIt.forEach((q, k) => {
        const d = facing ? facing * side(line, q) : Math.abs(side(line, q));
        if (d > best.d + 1e-6) best = { d, points: [] };
        if (Math.abs(d - best.d) <= 1e-6) best.points.push({ i, p: outline[k], q });
      });
    });
    const xs = best.points.map((c) => c.q[0]), ys = best.points.map((c) => c.q[1]);
    const middle: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const holds = best.points.map((c) => c.i);
    // Between two legs there is nothing to hold. Then take a corner.
    return hold(motion, middle, holds, onTop) ?? hold(motion, best.points[0].q, holds, onTop)!;
  };

  switch (step.type) {
    case 'crease':
    case 'fold':
      return step.folds.map(({ line }, n) => furthest(line, (i) => motion.by![i] === n));
    case 'turn':
      return [furthest(step.axis, (_, centre) => side(step.axis, centre) > -1e-9, 1)];
    case 'place':
      return [hold(motion, step.from, motion.moves.flatMap((m, i) => (m ? [i] : [])), onTop)!];
    case 'collapse':
      return step.parts.flatMap(({ hinge }, i) =>
        hinge && !step.parts.find((p) => p.id === hinge.on)!.hinge ? [furthest(hinge.line, (k) => k === i)] : []);
    case 'form':
      return step.grips.map((at) => {
        const piece = motion.outlines.findIndex((o) => o.every((a, k) => side([a, o[(k + 1) % o.length]], at) >= -1e-9) && motion.moves[motion.outlines.indexOf(o)]);
        if (piece < 0) throw new Error(`Step "${step.id}": nothing that moves is at ${at}.`);
        const grip = follow(motion, piece, at);
        // The point goes a long way round, so the finger's own way sets the pace.
        return step.arrow === 'inside' ? { ...grip, share: grip.share.map((_, i) => i / SAMPLES) } : grip;
      });
    case 'pose':
      return step.turnings.filter((t) => t.flap).map((t) =>
        furthest(t.line, (i) => t.only!.some((name) => motion.start[i].names.includes(name))));
  }
}

/** Fix a grip to the topmost of the pieces that hold this point, and follow it through the fold. */
function hold(motion: Motion, spot: Point, among: number[], height: (i: number) => number): Grip | undefined {
  const place = motion.pose(0);
  const holds = [...new Set(among)].sort((a, b) => height(b) - height(a));
  const candidates = holds.map((i) => {
    const local = new Vector3(spot[0], spot[1], 0).setZ(place[i].elements[14]).applyMatrix4(place[i].clone().invert());
    return { i, at: [local.x, local.y] as Point };
  });
  const inside = candidates.find(({ i, at }) => {
    const o = motion.outlines[i];
    return o.every((a, k) => side([a, o[(k + 1) % o.length]], at) >= -1e-6);
  });
  return inside && follow(motion, inside.i, inside.at);
}

function follow(motion: Motion, piece: number, at: Point): Grip {
  const path = Array.from({ length: SAMPLES + 1 }, (_, k) =>
    new Vector3(...at, 0).applyMatrix4(motion.pose((k / SAMPLES) * motion.closedAt)[piece]));
  return { piece, at, path, share: shareOf(path) };
}

/** The straight way is where a finger goes. The paper rises above it on its own. */
function shareOf(path: Vector3[]): number[] {
  const way = path.at(-1)!.clone().sub(path[0]);
  const STEADY = 0.2;
  let most = 0;
  return path.map((p, i) => {
    const covered = p.clone().sub(path[0]).dot(way) / way.lengthSq();
    // A page curls back a little before it comes across. Count that as slow progress, never as going backwards.
    most = Math.min(1, Math.max(most, covered));
    return (1 - STEADY) * most + (STEADY * i) / SAMPLES;
  });
}

const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
