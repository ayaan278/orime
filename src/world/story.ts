import { ARRIVED, STILLS } from './opening.ts';

/** When each of the words shows, as a share of the way down. */
const SHOWN: [number, number][] = [[-1, 0.032], [0.1, 0.245], [0.275, 0.395], [0.455, 0.645], [0.715, 0.8]];
const FADE = 0.028;
/** The paper follows the scrolling a moment behind, in milliseconds, so that a wheel's jerks don't show. */
const BEHIND = 110;
/** How long the whole way down takes by itself. */
const GLIDE = 5200;

/** The words over the folding sheet, and how far down the page someone is. */
export class Story {
  /** How far the paper has come, from 0 to 1. */
  p = 0;
  private readonly root: HTMLElement;
  private readonly beats: HTMLElement[];
  private readonly still: () => boolean;
  /** Where the page was left, to come back to. */
  private left = 0;
  private gliding?: { from: number; since: number; then: () => void };

  constructor(root: HTMLElement, still: () => boolean, request: () => void) {
    this.root = root;
    this.beats = [...root.querySelectorAll<HTMLElement>('.beat')];
    this.still = still;
    history.scrollRestoration = 'manual';
    addEventListener('scroll', request, { passive: true });
    // Anyone who takes over is in charge.
    for (const hand of ['wheel', 'touchstart', 'keydown']) addEventListener(hand, () => (this.gliding = undefined), { passive: true });
  }

  show(): void {
    this.root.hidden = false;
    scrollTo(0, this.left);
    this.p = this.asked;
  }

  /** Remember the place, before the page changes. */
  hide(): void {
    if (this.root.hidden) return;
    this.left = scrollY;
    this.gliding = undefined;
    this.root.hidden = true;
    document.body.classList.remove('arrived');
  }

  /** Next time, start from the top. */
  rewind(): void {
    this.left = 0;
  }

  /** All the way down, without scrolling. `then` is for when it gets there. */
  glide(now: number, then: () => void): void {
    this.gliding = { from: this.asked, since: this.still() ? -Infinity : now, then };
  }

  /** Move on to `now`, in milliseconds, and show the words that belong there. */
  tick(now: number, passed: number): void {
    let done: (() => void) | undefined;
    if (this.gliding) {
      const { from, since, then } = this.gliding;
      const s = Math.min(1, Math.max(0, (now - since) / (GLIDE * (1 - from) + 1)));
      // It sets off gently and slows down at the end.
      const to = from + (1 - from) * (s - Math.sin(2 * Math.PI * s) / (2 * Math.PI) * 0.75);
      scrollTo(0, to * this.long);
      this.p = to;
      if (s >= 1) {
        this.gliding = undefined;
        done = then;
      }
    } else if (this.still()) {
      // Nothing glides: the paper goes from one still to the next.
      const { asked } = this;
      this.p = STILLS.reduce((a, b) => (Math.abs(b - asked) < Math.abs(a - asked) ? b : a));
    } else {
      this.p += (this.asked - this.p) * (1 - Math.exp(-passed / BEHIND));
      if (Math.abs(this.asked - this.p) < 0.0002) this.p = this.asked;
    }
    this.beats.forEach((beat, i) => {
      const [from, to] = SHOWN[i];
      const seen = Math.min(1, Math.max(0, Math.min((this.p - from) / FADE + 0.5, (to - this.p) / FADE + 0.5)));
      beat.style.opacity = seen.toFixed(2);
      beat.style.translate = this.still() ? '' : `0 ${(((this.p < (from + to) / 2 ? 1 : -1) * (1 - seen)) * 14).toFixed(1)}px`;
      beat.inert = seen < 0.5;
    });
    document.body.classList.toggle('arrived', this.p >= ARRIVED);
    done?.();
  }

  private get long(): number {
    return Math.max(1, document.documentElement.scrollHeight - innerHeight);
  }

  private get asked(): number {
    return Math.min(1, Math.max(0, scrollY / this.long));
  }
}
