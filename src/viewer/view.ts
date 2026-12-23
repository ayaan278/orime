import type { WebGLRenderer } from 'three';
import { motionOf, type Motion } from '../fold/motion.ts';
import type { Line, Model } from '../fold/types.ts';
import { Paper } from './paper.ts';
import { Stage } from './stage.ts';

/** Shows any model at any moment. It only reads the step data. */
export class View {
  readonly stage: Stage;
  private readonly paper: Paper;
  private readonly motions: Motion[];
  private readonly renderer: WebGLRenderer;
  private readonly model: Model;

  constructor(renderer: WebGLRenderer, model: Model) {
    this.renderer = renderer;
    this.model = model;
    this.stage = new Stage(renderer);
    this.paper = new Paper(model.paper);
    this.motions = model.steps.map(motionOf);
    this.stage.scene.add(this.paper.group);
    // Get every face ready now, so nothing stutters in the middle of a fold.
    model.steps.forEach((_, i) => {
      for (const t of [0, 1]) for (const face of this.paper.faces(this.creasesAt(i, t))) renderer.initTexture(face);
    });
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.stage.resize(width, height);
  }

  draw(step: number, t: number): void {
    this.paper.show(this.motions[step], this.creasesAt(step, t));
    this.paper.pose(t);
    this.renderer.render(this.stage.scene, this.stage.camera);
  }

  /** Marks left by earlier steps, plus this one's once it has been pressed. */
  private creasesAt(step: number, t: number): Line[] {
    return this.model.steps.slice(0, step + 1).flatMap((s, i) => {
      const own = s.type === 'crease' && (i < step || t >= 0.5) ? [s.line] : [];
      return [...(s.creases ?? []), ...own];
    });
  }
}
