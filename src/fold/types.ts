/** A point on the sheet, or on the model as it lies on the table. The open sheet runs from (0,0) to (1,1). */
export type Point = [number, number];
export type Line = [Point, Point];

/** Seen from above the table: valley folds up towards you, mountain folds away behind. */
export type Direction = 'valley' | 'mountain';

/** Turns part of the model around a line, read on the model as it lies. */
export interface Turning {
  line: Line;
  /** Any point on the side that moves. */
  moving: Point;
  fold: Direction;
  /** Which pieces can move, by name. Left out, every piece can. */
  only?: string[];
  not?: string[];
}

export interface Fold extends Turning {
  /** A name for whatever this fold moves, so that later steps can point to it. */
  name?: string;
}

export interface Hinge {
  /** The part this one hangs from. */
  on: string;
  line: Line;
  fold: Direction;
  /**
   * How far this hinge runs ahead of the step's own angle a:
   * tan(own / 2) = lead * tan(a / 2). 1 means they turn together.
   */
  lead: number;
}

/** One flat part of a collapse, drawn on the open sheet. */
export interface Part {
  id: string;
  outline: Point[];
  /** Height in the stack once the step is done. 0 is the bottom. */
  layer: number;
  hinge?: Hinge;
}

interface StepBase {
  id: string;
  caption: string;
}

/** Fold and open again, leaving a mark. */
export interface CreaseStep extends StepBase {
  type: 'crease';
  folds: Fold[];
}

/** Fold flat and stay folded. */
export interface FoldStep extends StepBase {
  type: 'fold';
  folds: Fold[];
}

/** Several creases fold at once, starting from the open sheet. */
export interface CollapseStep extends StepBase {
  type: 'collapse';
  parts: Part[];
}

/** Turn the whole model over. */
export interface TurnStep extends StepBase {
  type: 'turn';
  axis: Line;
}

/**
 * The last shaping, where the model stops being flat. Each turning takes everything it names,
 * and `moving` only says which way is up. They are listed from the inside out.
 */
export interface PoseStep extends StepBase {
  type: 'pose';
  /** `flap` is how far this turning swings when the finished model comes alive. All angles are in degrees. */
  turnings: (Turning & { angle: number; flap?: number })[];
}

export type Step = CreaseStep | FoldStep | CollapseStep | TurnStep | PoseStep;

export interface Model {
  name: string;
  credit: string;
  /** Colours of the face that is up and the face that is down at the start. */
  paper: { up: string; down: string };
  intro: string;
  /** What to say once the model is finished. */
  finish: string;
  steps: Step[];
}
