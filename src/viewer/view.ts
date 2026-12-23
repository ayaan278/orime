import { Vector3, type WebGLRenderer } from 'three';
import { follow, type Motion } from '../fold/motion.ts';
import type { Line, Model } from '../fold/types.ts';
import { Paper } from './paper.ts';
import { Stage, type Frame } from './stage.ts';

/** The camera has settled into a step's view by this point. */
const SETTLED = 0.4;

const ease = (m: number) => m * m * (3 - 2 * m);

/** Shows any model at any moment. It only reads the step data. */
export class View {
  readonly stage: Stage;
  private readonly paper: Paper;
  private readonly motions: Motion[];
  private readonly renderer: WebGLRenderer;
  private readonly model: Model;
  /** Every mark in the paper before each step, and after it. */
  private readonly creases: Line[][];
  /** Everywhere the corners go during each step, then where the finished model rests. */
  private readonly reach: Vector3[][];
  private frames = new Map<number, Frame>();
  private framed = -1;

  constructor(renderer: WebGLRenderer, model: Model) {
    this.renderer = renderer;
    this.model = model;
    this.stage = new Stage(renderer);
    this.paper = new Paper(model.paper);
    this.motions = follow(model);
    this.creases = [[]];
    for (const { creases } of this.motions) this.creases.push([...this.creases.at(-1)!, ...creases]);
    const corners = (m: Motion, times: number[]) => times.flatMap((t) =>
      m.pose(t).flatMap((place, i) => m.outlines[i].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(place))));
    this.reach = this.motions.map((m) => corners(m, [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1]));
    this.reach.push(corners(this.motions.at(-1)!, [1]));
    this.stage.scene.add(this.paper.group);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.stage.resize(width, height);
  }

  draw(step: number, t: number): void {
    const motion = this.motions[step];
    this.paper.draw(motion.outlines, motion.pose(t), this.creases[t >= motion.creasedAt ? step + 1 : step]);
    if (step === this.motions.length - 1 && t > SETTLED) {
      // The model is nearly done. Move in close for the finish.
      this.stage.look(this.frame(step), this.frame(step + 1), ease((t - SETTLED) / (1 - SETTLED)));
    } else {
      this.stage.look(this.frame(Math.max(0, step - 1)), this.frame(step), ease(Math.min(1, t / SETTLED)));
    }
    this.renderer.render(this.stage.scene, this.stage.camera);
  }

  private frame(step: number): Frame {
    if (this.framed !== this.stage.version) {
      this.framed = this.stage.version;
      this.frames.clear();
    }
    let frame = this.frames.get(step);
    if (!frame) this.frames.set(step, (frame = this.stage.frame(this.reach[step], this.model.steps[Math.min(step, this.motions.length - 1)].type === 'pose')));
    return frame;
  }
}
