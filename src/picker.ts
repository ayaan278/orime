import type { WebGLRenderer } from 'three';
import type { Model } from './fold/types.ts';
import { View } from './viewer/view.ts';

/** The size of a picture, in CSS pixels. */
const PICTURE = { width: 150, height: 116 };

/** The list of all the models. It shows each one finished, with its name, its level and how long it is. */
export class Picker {
  private readonly root: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();

  constructor(root: HTMLElement, list: HTMLElement, models: Record<string, Model>, pick: (id: string) => void) {
    this.root = root;
    for (const [id, model] of Object.entries(models)) {
      const button = document.createElement('button');
      button.type = 'button';
      const picture = document.createElement('canvas');
      picture.ariaHidden = 'true';
      const name = document.createElement('span');
      name.textContent = model.name;
      const about = document.createElement('small');
      about.textContent = `${model.level}, ${model.steps.length} steps`;
      button.append(picture, name, about);
      button.onclick = () => pick(id);
      this.buttons.set(id, button);
      const item = document.createElement('li');
      item.append(button);
      list.append(item);
    }
  }

  /** Draw the pictures one by one, so that the screen answers while they appear. */
  async draw(renderer: WebGLRenderer, models: Record<string, Model>): Promise<void> {
    const sharp = Math.min(devicePixelRatio, 2);
    for (const [id, button] of this.buttons) {
      await new Promise((next) => setTimeout(next));
      // Someone who has already chosen needs the drawing for that model.
      while (this.root.hidden) await new Promise((next) => setTimeout(next, 400));
      const view = new View(renderer, models[id]);
      view.resize(PICTURE.width, PICTURE.height, sharp);
      view.draw({ step: models[id].steps.length - 1, t: 1 });
      const picture = button.querySelector('canvas')!;
      picture.width = renderer.domElement.width;
      picture.height = renderer.domElement.height;
      picture.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
      picture.className = 'ready';
      view.dispose();
    }
  }

  /** @param here tells which models live in the world already. */
  show(here: (id: string) => boolean, last?: string): void {
    this.root.hidden = false;
    for (const [id, button] of this.buttons) button.querySelector('small')!.className = here(id) ? 'here' : '';
    this.buttons.get(last ?? '')?.focus({ preventScroll: true });
  }

  hide(): void {
    this.root.hidden = true;
  }
}
