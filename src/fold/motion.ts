import { Matrix4, Vector3 } from 'three';
import { SHEET, cut, side } from './geometry.ts';
import type { Direction, Line, Part, Point, Step } from './types.ts';

/** Gap between stacked layers, as a share of the sheet's width. Enough to stop flicker. */
export const LAYER_GAP = 0.0006;

export interface Motion {
  parts: Part[];
  /** Where each part sits at time t, from 0 (step not started) to 1 (step done). */
  pose(t: number): Matrix4[];
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** A crease folds, rests while you press it, then opens. */
function creaseProgress(t: number): number {
  if (t < 0.45) return smooth(t / 0.45);
  if (t < 0.6) return 1;
  return 1 - smooth((t - 0.6) / 0.4);
}

function hingeTurn(line: Line, moving: Point, fold: Direction, angle: number): Matrix4 {
  const [a, b] = line;
  const axis = new Vector3(b[0] - a[0], b[1] - a[1], 0).normalize();
  const lifts = side(line, moving) > 0 ? 1 : -1;
  const turn = fold === 'valley' ? lifts : -lifts;
  return new Matrix4()
    .makeTranslation(a[0], a[1], 0)
    .multiply(new Matrix4().makeRotationAxis(axis, turn * angle))
    .multiply(new Matrix4().makeTranslation(-a[0], -a[1], 0));
}

/** The angle of a hinge that runs ahead of the driving angle. Safe all the way to 180 degrees. */
export function leadAngle(angle: number, lead: number): number {
  return 2 * Math.atan2(lead * Math.sin(angle / 2), Math.cos(angle / 2));
}

function middle(outline: Point[]): Point {
  const n = outline.length;
  return [outline.reduce((s, p) => s + p[0], 0) / n, outline.reduce((s, p) => s + p[1], 0) / n];
}

function partsOf(step: Step): Part[] {
  if (step.type === 'collapse') return step.parts;
  const { line, moving, fold } = step;
  const still: Point = [line[0][0] + line[1][0] - moving[0], line[0][1] + line[1][1] - moving[1]];
  return [
    { id: 'still', layer: 0, outline: cut(SHEET, line, still) },
    { id: 'moving', layer: 1, outline: cut(SHEET, line, moving), hinge: { on: 'still', line, fold, lead: 1 } },
  ];
}

export function motionOf(step: Step): Motion {
  const parts = partsOf(step);
  const full = (step.angle * Math.PI) / 180;
  const progress = step.type === 'crease' ? creaseProgress : smooth;
  const byId = new Map(parts.map((p, i) => [p.id, i]));

  parts.forEach((part, i) => {
    if (!part.hinge) return;
    const parent = byId.get(part.hinge.on);
    if (parent === undefined || parent >= i) {
      throw new Error(`Step "${step.id}": part "${part.id}" must come after "${part.hinge.on}", the part it hangs from.`);
    }
  });

  return {
    parts,
    pose(t) {
      const p = progress(clamp(t));
      const turned: Matrix4[] = [];
      for (const { outline, hinge } of parts) {
        if (!hinge) {
          turned.push(new Matrix4());
          continue;
        }
        const turn = hingeTurn(hinge.line, middle(outline), hinge.fold, leadAngle(p * full, hinge.lead));
        turned.push(turned[byId.get(hinge.on)!].clone().multiply(turn));
      }
      // Lift each part to its place in the stack as the fold closes.
      return turned.map((m, i) => new Matrix4().makeTranslation(0, 0, parts[i].layer * LAYER_GAP * p).multiply(m));
    },
  };
}
