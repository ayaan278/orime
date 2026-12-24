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

/** Part of the model that moves as one while several folds happen together. */
export interface Body {
  id: string;
  /** What it hangs from. Left out, it hangs from the table. */
  on?: string;
  /** The line it turns around, read on the model as it lies at the start of the step. Left out, it stays with what it hangs from. */
  line?: Line;
  /** Any point on the side of the line that rises when the angle is above zero. */
  rises?: Point;
  /**
   * How it turns, in degrees. One number is where it ends, on the way there at an even pace. With `lead`, it goes to 180
   * or -180 the way folds do that share a corner: tan(own / 2) = lead * tan(a / 2), where a is the step's own angle.
   * A list is read at even moments through the step.
   */
  turn?: number | number[];
  lead?: number;
  /** The height in the pile that it turns around, if that isn't the step's own `level`. Two numbers are before and after. */
  at?: number | [number, number];
  /**
   * How far it swings when the finished model comes alive, in degrees. A list is read from one end of the swing to the
   * other, with nothing in the middle.
   */
  flap?: number | number[];
  /** One point of the open sheet in each piece it takes. The last body without any takes the rest. */
  takes?: Point[];
  /** How far it rides above its place in the pile, in layers. Read like `turn`, and nothing at the end. */
  lift?: number[];
  /** Its place in the pile once the step is done, if the model is flat again. 0 is the bottom. */
  stack?: number;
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

/**
 * Several folds at once, from a model that is already folded. It splits into bodies that hang from each other and never
 * bend. It may end flat or standing up. Only the last step may leave the model standing.
 */
export interface FormStep extends StepBase {
  type: 'form';
  /** New folds to cut first, read on the model as it lies. */
  cuts?: Pick<Turning, 'line' | 'only' | 'not'>[];
  /** Where paper bows softly instead of folding, from edge to edge of a piece on the open sheet. These leave no mark. */
  bends?: Line[];
  bodies: Body[];
  /** The height in the pile that the folds turn around, before and after. Layers keep their distance from it. */
  level?: [number, number];
  /** Let the finished pile sink until it is only as thick as its paper. */
  settle?: true;
  /** Points of the open sheet to take hold of. */
  grips: Point[];
  /** Folds worth a dashed line. */
  lines?: Line[];
  /** `inside` leads straight to where a point ends up, however the paper gets there. */
  arrow?: 'over' | 'open' | 'inside';
}

/** Turn the whole model over. */
export interface TurnStep extends StepBase {
  type: 'turn';
  axis: Line;
  /** Turn only these pieces, by name. Left out, everything turns. */
  only?: string[];
}

/** Pick up one of two sheets and lay it on the other. */
export interface PlaceStep extends StepBase {
  type: 'place';
  /** The pieces that move, by name. */
  only: string[];
  /** The middle of what moves, and where that ends up. */
  from: Point;
  to: Point;
  /** How far it turns on the table on the way, in degrees. */
  spin: number;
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

export type Step = CreaseStep | FoldStep | CollapseStep | FormStep | TurnStep | PlaceStep | PoseStep;

/** How hard a model is to fold in real paper. docs/plan.md says what each one means. */
export type Level = 'Easy' | 'Medium' | 'Hard';

export interface Model {
  name: string;
  level: Level;
  credit: string;
  /** Colours of the face that is up and the face that is down at the start. */
  paper: { up: string; down: string };
  /** Colours of a second sheet, for a model that takes two. They lie side by side, and their pieces are named "one" and "two". */
  second?: { up: string; down: string };
  /** How wide the sheet is, if it isn't square. It is always 1 from bottom to top. */
  width?: number;
  /** Start with a corner towards you, instead of an edge. Everything on the table is measured with the sheet lying like that. */
  diamond?: true;
  intro: string;
  /** What to say once the model is finished. */
  finish: string;
  /** What a tap does then, in a few words. */
  tap: string;
  /** How the finished model comes alive. */
  ending: 'fly' | 'float' | 'hop' | 'flap' | 'waddle' | 'glide' | 'soar' | 'wag' | 'spin' | 'sail' | 'snap' | 'bounce' | 'crawl' | 'bloom' | 'swoop';
  steps: Step[];
}
