import type { Step } from './fold/types.ts';

const DURATION: Record<Step['type'], number> = {
  crease: 3200, fold: 2400, collapse: 3600, turn: 2000, pose: 2800,
};
const BACK_SPEED = 1.6;
const REWIND_SPEED = 7;
/** With reduced motion nothing glides: a fold shows these moments, one after the other. */
const STILLS = [0, 0.5, 1];
const STILL_TIME = 1100;

type Move =
  | { kind: 'glide'; to: number; speed: number; then: () => void }
  | { kind: 'stills'; left: number[]; since: number };

/**
 * Keeps the place in the model. Screen 0 is the blank sheet and screen n shows step n folding.
 * Going back plays the same fold in reverse, so the paper never jumps.
 */
export class Player {
  screen = 0;
  /** Which step the paper is in, and how far through it. */
  step = 0;
  t = 0;
  private move?: Move;
  private last = 0;

  private readonly steps: Step[];
  private readonly reduced: () => boolean;

  constructor(steps: Step[], reduced: () => boolean) {
    this.steps = steps;
    this.reduced = reduced;
  }

  get moving(): boolean {
    return this.move !== undefined;
  }

  next(now: number): void {
    if (this.screen === this.steps.length) return;
    this.screen += 1;
    this.step = this.screen - 1;
    this.t = 0;
    this.play(now);
  }

  back(now: number): void {
    if (this.screen === 0) return;
    // Pressed again while still opening: finish that one at once.
    if (this.step === this.screen) this.rest();
    this.screen -= 1;
    if (this.reduced()) this.rest();
    else this.glide(0, BACK_SPEED, () => this.rest(), now);
  }

  /** Back to the blank sheet at once, to fold another. */
  restart(): void {
    this.screen = 0;
    this.rest();
  }

  replay(now: number): void {
    if (this.screen === 0) return;
    if (this.step === this.screen) this.rest();
    if (this.reduced()) this.play(now);
    else this.glide(0, REWIND_SPEED, () => this.play(this.last), now);
  }

  /** Move time on to `now`, in milliseconds. */
  tick(now: number): void {
    const move = this.move;
    if (!move) return;
    if (move.kind === 'stills') {
      if (now - move.since < STILL_TIME) return;
      move.since = now;
      this.t = move.left.shift()!;
      if (move.left.length === 0) this.move = undefined;
      return;
    }
    // A long gap means the tab was hidden. Carry on from where it was.
    const by = (Math.min(64, now - this.last) / DURATION[this.steps[this.step].type]) * move.speed;
    this.last = now;
    this.t = move.to > this.t ? Math.min(move.to, this.t + by) : Math.max(move.to, this.t - by);
    if (this.t === move.to) {
      this.move = undefined;
      move.then();
    }
  }

  private play(now: number): void {
    if (this.reduced()) {
      this.t = STILLS[0];
      this.move = { kind: 'stills', left: STILLS.slice(1), since: now };
    } else {
      this.glide(1, 1, () => {}, now);
    }
  }

  private glide(to: number, speed: number, then: () => void, now: number): void {
    this.move = { kind: 'glide', to, speed, then };
    this.last = now;
  }

  /** The paper as this screen leaves it: the step done, or the blank sheet. */
  private rest(): void {
    this.move = undefined;
    this.step = Math.max(0, this.screen - 1);
    this.t = this.screen === 0 ? 0 : 1;
  }
}
