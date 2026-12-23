/** A point on the unfolded sheet. The sheet runs from (0,0) to (1,1). */
export type Point = [number, number];
export type Line = [Point, Point];

/** Seen from the face that is up at the start: valley folds towards you, mountain folds away. */
export type Direction = 'valley' | 'mountain';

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

/** A flat piece of paper between creases. Parts turn, they never bend or stretch. */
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
  note?: string;
  /** Creases already in the paper when this step starts. */
  creases?: Line[];
  angle: number;
}

/** Fold along one line and open again, leaving a mark. */
export interface CreaseStep extends StepBase {
  type: 'crease';
  line: Line;
  /** Any point on the side that moves. */
  moving: Point;
  fold: Direction;
}

/** Several creases fold at once. */
export interface CollapseStep extends StepBase {
  type: 'collapse';
  parts: Part[];
}

export type Step = CreaseStep | CollapseStep;

export interface Model {
  name: string;
  credit: string;
  /** Colours of the face that is up and the face that is down at the start. */
  paper: { up: string; down: string };
  intro: string;
  steps: Step[];
}
