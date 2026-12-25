import type { WebGLRenderer } from 'three';
import type { Model } from '../fold/types.ts';
import type { Saved } from '../saved.ts';
import type { Dweller } from './dweller.ts';
import { Opening } from './opening.ts';
import { prepare, World } from './world.ts';

/** Further than this, in CSS pixels, and a finger is turning the world, not tapping it. */
const SLIP = 8;

interface Parts {
  root: HTMLElement;
  list: HTMLElement;
  title: HTMLElement;
  more: HTMLElement;
  go: HTMLButtonElement;
  /** The words at the bottom, which the world must leave room for. */
  say: HTMLElement;
}

/** The world with its words. Every home has a real button over it, so it works with a finger, a mouse, keys and a screen reader. */
export class WorldScreen {
  /** The world is there to be drawn. */
  open = false;
  private readonly world: World;
  private readonly parts: Parts;
  private readonly models: Record<string, Model>;
  private readonly saved: Saved;
  private readonly fold: (id: string) => void;
  private readonly still: () => boolean;
  private readonly request: () => void;
  /** The home page's sheet. It is made when it is first needed. */
  private opening?: Opening;
  private readonly buttons = new Map<Dweller, { button: HTMLButtonElement; at: string }>();
  private chosen?: Dweller;
  /** Someone who was folded a moment ago. */
  private newcomer?: string;
  private sky = '';
  /** Shown full, to try it out. Nothing is remembered. */
  private full = false;

  constructor(renderer: WebGLRenderer, parts: Parts, models: Record<string, Model>, saved: Saved, still: () => boolean, fold: (id: string) => void, request: () => void) {
    this.world = new World(renderer);
    prepare(renderer);
    this.parts = parts;
    this.models = models;
    this.saved = saved;
    this.still = still;
    this.fold = fold;
    this.request = request;
    parts.go.onclick = () => fold(this.next);

    let from: { x: number; y: number } | undefined, slipped = false;
    parts.root.addEventListener('pointerdown', (e) => {
      if (e.isPrimary) from = { x: e.clientX, y: e.clientY };
      slipped = false;
    });
    addEventListener('pointermove', (e) => {
      if (!from || !e.isPrimary) return;
      if (!slipped && Math.hypot(e.clientX - from.x, e.clientY - from.y) < SLIP) return;
      if (slipped) this.world.look((e.clientX - from.x) / innerWidth);
      slipped = true;
      from = { x: e.clientX, y: e.clientY };
      request();
    });
    for (const done of ['pointerup', 'pointercancel']) addEventListener(done, () => (from = undefined));
    // A drag that ends on a home isn't a tap on it. A press on a key has no `detail`.
    parts.root.addEventListener('click', (e) => {
      if (slipped && e.detail) {
        e.stopPropagation();
        slipped = false;
      } else if (e.target === parts.root || e.target === parts.list) {
        this.choose();
        request();
      }
    }, true);
  }

  /** Bring in the models one by one, so that the page answers meanwhile. */
  async furnish(): Promise<void> {
    for (const [id, model] of Object.entries(this.models)) {
      await new Promise((next) => setTimeout(next));
      const dweller = this.world.add(id, model);
      const button = document.createElement('button');
      button.type = 'button';
      const name = document.createElement('span');
      name.textContent = model.name;
      button.append(name);
      button.onclick = () => this.tap(dweller);
      this.buttons.set(dweller, { button, at: '' });
      const item = document.createElement('li');
      item.append(button);
      this.parts.list.append(item);
      this.settle(dweller);
      this.request();
    }
  }

  /** @param sheet the butterfly to fold on the way down, if this is the home page. */
  show(sheet?: Model): void {
    this.open = true;
    if (sheet) {
      this.opening ??= new Opening(sheet);
      this.world.host(this.opening);
    } else this.world.host();
    this.parts.root.hidden = false;
    this.chosen = undefined;
    for (const dweller of this.world.dwellers) this.settle(dweller);
    this.words();
  }

  hide(): void {
    this.open = false;
    this.newcomer = undefined;
    this.parts.root.hidden = true;
  }

  /** This one has just been folded, and moves in when the world is next shown. */
  welcome(id: string): void {
    this.newcomer = id;
  }

  /** Fill the world, or go back to what has really been folded. */
  fill(full: boolean): void {
    this.full = full;
    const now = performance.now() / 1000;
    this.world.dwellers.filter((d) => !this.saved.has(d.id)).forEach((d, i) => {
      if (!full) d.leave();
      else if (this.still()) d.stay();
      else d.foldItself(now + i * 0.35);
      this.name(d);
    });
    this.choose();
    this.request();
  }

  resize(width: number, height: number, ratio: number): void {
    // A phone's browser may cover the bottom of the picture with its own buttons.
    this.world.resize(width, height, ratio, this.parts.say.offsetHeight + 8 + Math.max(0, height - innerHeight));
  }

  /** @param p how far down the home page, from 0 to 1. */
  draw(now: number, passed: number, p = 1): void {
    this.world.draw(now / 1000, passed, this.still(), p);
    const sky = `${Math.round(this.world.horizon)}px`;
    if (sky !== this.sky) document.body.style.setProperty('--horizon', (this.sky = sky));
    // Keep each button on its model. Those further back lie under those in front.
    for (const [dweller, kept] of this.buttons) {
      const { x, y, r } = this.world.spot(dweller);
      const wide = 2 * Math.max(24, r);
      const at = `translate(${Math.round(x - wide / 2)}px, ${Math.round(y - wide / 2)}px)`;
      if (at === kept.at) continue;
      kept.at = at;
      Object.assign(kept.button.style, { transform: at, width: `${Math.round(wide)}px`, height: `${Math.round(wide)}px`, zIndex: String(Math.max(0, Math.round(y))) });
    }
  }

  private tap(dweller: Dweller): void {
    // The first tap says what it is, and wakes it. A second tap on a waiting sheet starts folding.
    if (this.chosen === dweller && dweller.waiting) {
      this.fold(dweller.id);
      return;
    }
    if (!dweller.waiting) dweller.wake(performance.now() / 1000);
    this.choose(dweller);
    this.request();
  }

  private choose(dweller?: Dweller): void {
    if (this.chosen) this.buttons.get(this.chosen)!.button.className = '';
    this.chosen = dweller;
    this.newcomer = undefined;
    if (dweller) this.buttons.get(dweller)!.button.className = 'chosen';
    this.words();
  }

  private settle(dweller: Dweller): void {
    if (dweller.id === this.newcomer && !this.still()) dweller.arrive(performance.now() / 1000);
    else if (this.full || this.saved.has(dweller.id)) dweller.stay();
    else dweller.leave();
    this.name(dweller);
  }

  private name(dweller: Dweller): void {
    const { name } = dweller.model;
    this.buttons.get(dweller)!.button.ariaLabel = dweller.waiting ? `${name}, a sheet waiting to be folded` : `${name}, folded. Press to wake it.`;
  }

  /** What the main button folds: the one that was tapped, one that was left halfway, or the next one that is missing. */
  private get next(): string {
    if (this.chosen) return this.chosen.id;
    const ids = Object.keys(this.models);
    const missing = ids.filter((id) => !this.saved.has(id));
    return missing.find((id) => this.saved.left(id) > 1) ?? missing[0] ?? ids[0];
  }

  private words(): void {
    const { title, more, go } = this.parts;
    const ids = Object.keys(this.models);
    const home = ids.filter((id) => this.saved.has(id)).length;
    const { name, level, steps } = this.models[this.next];
    const next = name.toLowerCase();
    const started = !this.saved.has(this.next) && this.saved.left(this.next) > 1;
    go.textContent = started ? `Carry on with the ${next}` : `Fold the ${next}`;
    if (this.chosen) {
      const { waiting } = this.chosen;
      title.textContent = name;
      more.textContent = started ? `You stopped at step ${this.saved.left(this.next)} of ${steps.length}.` : waiting ? `${level}, ${steps.length} steps. Fold it, and it moves in here.` : `${level}, ${steps.length} steps.`;
      if (!waiting && !started) go.textContent = 'Fold it again';
    } else if (this.newcomer) {
      title.textContent = `Your ${this.models[this.newcomer].name.toLowerCase()} has moved in`;
      more.textContent = home === ids.length ? 'That was the last one. Everyone is here.' : 'Tap it whenever you like, and it wakes up.';
    } else if (home === 0) {
      title.textContent = 'Your paper world';
      more.textContent = `${ids.length} sheets are waiting. Fold one, and it comes alive and moves in.`;
      if (!started) go.textContent = `Start with a ${next}`;
    } else {
      title.textContent = 'Your paper world';
      more.textContent = home === ids.length ? 'Everyone is here. Tap one to wake it.' : `${home} of ${ids.length} live here. Tap one to wake it, or pick a sheet to fold.`;
    }
  }
}
