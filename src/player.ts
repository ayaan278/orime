import type { Step } from './fold/types.ts';

const DURATION: Record<Step['type'], number> = {
  crease: 2900, fold: 2100, collapse: 3400, form: 3200, turn: 2300, pose: 2900,
};
const BACK_SPEED = 1.6;
const REWIND_SPEED = 7;
/** A breath after each fold, before the next one is asked for. */
const BEAT = 650;
const STILL_TIME = 1000;
/** Let go past this share of the way and the fold finishes itself. Before it, the paper springs back. */
const HALFWAY = 0.5;

export type Moment = 'lift' | 'press' | 'turn' | 'finish';

type Mode =
  | { is: 'waiting' }
  | { is: 'held'; goal: number }
  | { is: 'folding' }
  | { is: 'pausing'; since: number }
  | { is: 'undoing' }
  | { is: 'rewinding' }
  | { is: 'springing' }
  | { is: 'stills'; left: number[]; since: number };

/**
 * Keeps the place in the model. Screen 0 is the blank sheet. Screens 1 to n each ask for one fold and wait for it, by
 * hand or by button. Screen n + 1 is the finished model.
 */
export class Player {
  screen = 0;
  /** How far through this screen's fold the paper is. */
  t = 0;
  private mode: Mode = { is: 'waiting' };
  private last = 0;

  private readonly steps: Step[];
  /** When each step's fold is fully closed. */
  private readonly closedAt: number[];
  private readonly reduced: () => boolean;
  private readonly tell: (moment: Moment, step: Step) => void;

  constructor(steps: Step[], closedAt: number[], reduced: () => boolean, tell: (moment: Moment, step: Step) => void = () => {}, screen = 0) {
    this.steps = steps;
    this.closedAt = closedAt;
    this.reduced = reduced;
    this.tell = tell;
    this.screen = screen;
  }

  /** The step the paper is in. */
  get step(): number {
    return Math.min(this.steps.length, Math.max(1, this.screen)) - 1;
  }

  get finished(): boolean {
    return this.screen > this.steps.length;
  }

  /** Waiting for someone to make this screen's fold. */
  get asking(): boolean {
    return this.mode.is === 'waiting' && this.screen > 0 && !this.finished;
  }

  get moving(): boolean {
    return this.mode.is === 'held' ? this.t !== this.mode.goal : this.mode.is !== 'waiting';
  }

  get held(): boolean {
    return this.mode.is === 'held';
  }

  get canReplay(): boolean {
    return this.screen > 1 || (this.screen === 1 && !this.asking);
  }

  next(now: number): void {
    if (this.finished) return;
    if (this.screen === 0) {
      this.arrive(1);
      return;
    }
    // Pressed again before the last fold is done: take that one as read.
    if (this.mode.is === 'folding' || this.mode.is === 'pausing' || this.mode.is === 'rewinding' || this.mode.is === 'stills') {
      this.arrive(this.screen + 1);
      if (this.finished) return;
    }
    this.fold(now);
  }

  back(now: number): void {
    if (this.screen === 0) return;
    if (this.mode.is === 'undoing') this.arrive(this.screen);
    if (this.mode.is === 'waiting') {
      if (this.screen === 1) {
        this.arrive(0);
        return;
      }
      this.screen -= 1;
      this.t = 1;
    }
    if (this.reduced()) this.arrive(this.screen);
    else this.go({ is: 'undoing' }, now);
  }

  /** Show the latest fold again. */
  replay(now: number): void {
    if (!this.canReplay) return;
    if (this.mode.is === 'waiting') {
      this.screen -= 1;
      this.t = 1;
    }
    if (this.reduced()) {
      this.t = 0;
      this.fold(now);
    } else {
      this.go({ is: 'rewinding' }, now);
    }
  }

  /** Back to the blank sheet at once, to fold another. */
  restart(): void {
    this.arrive(0);
  }

  /** Take hold of the paper. It can be caught in mid-air, but not once the fold is closed. */
  grab(): boolean {
    if (this.screen === 0 || this.finished || this.mode.is === 'pausing' || this.mode.is === 'stills') return false;
    if (this.t >= this.closedAt[this.step]) return false;
    if (this.t === 0) this.tell('lift', this.steps[this.step]);
    this.mode = { is: 'held', goal: this.t };
    return true;
  }

  /** Draw the paper towards a point in the fold. It follows a moment behind, as paper does. */
  pull(t: number): void {
    if (this.mode.is === 'held') this.mode.goal = Math.min(this.closedAt[this.step], Math.max(0, t));
  }

  /** Let go. `snap` finishes the fold from wherever it is. */
  release(now: number, snap = false): void {
    if (this.mode.is !== 'held') return;
    if (snap || this.mode.goal >= this.closedAt[this.step] * HALFWAY) this.go({ is: 'folding' }, now);
    else if (this.reduced() || this.t === 0) this.arrive(this.screen);
    else this.go({ is: 'springing' }, now);
  }

  /** Move time on to `now`, in milliseconds. */
  tick(now: number): void {
    const mode = this.mode;
    // A long gap means the tab was hidden. Carry on from where it was.
    const passed = Math.min(64, now - this.last);
    this.last = now;
    const by = passed / DURATION[this.steps[this.step].type];
    switch (mode.is) {
      case 'held': {
        const left = (mode.goal - this.t) * Math.exp(-passed / 45);
        this.reach(Math.abs(left) < 0.001 ? mode.goal : mode.goal - left);
        break;
      }
      case 'folding':
        this.reach(Math.min(1, this.t + by));
        if (this.t === 1) this.mode = { is: 'pausing', since: now };
        break;
      case 'pausing':
        if (now - mode.since >= BEAT) this.arrive(this.screen + 1);
        break;
      case 'undoing':
        this.t = Math.max(0, this.t - by * BACK_SPEED);
        if (this.t === 0) this.arrive(this.screen);
        break;
      case 'rewinding':
        this.t = Math.max(0, this.t - by * REWIND_SPEED);
        if (this.t === 0) this.fold(now);
        break;
      case 'springing':
        this.t *= Math.exp(-passed / 90);
        if (this.t < 0.002) this.arrive(this.screen);
        break;
      case 'stills':
        if (now - mode.since < STILL_TIME) break;
        mode.since = now;
        if (mode.left.length > 0) this.reach(mode.left.shift()!);
        else this.arrive(this.screen + 1);
        break;
    }
  }

  private fold(now: number): void {
    if (this.reduced()) {
      const closed = this.closedAt[this.step];
      // Nothing glides: show the fold half made, then closed, then as it ends.
      const moments = [closed / 2, closed, 1].filter((t, i, all) => t > this.t && all.indexOf(t) === i);
      this.mode = { is: 'stills', left: moments.slice(1), since: now };
      this.reach(moments[0] ?? 1);
      return;
    }
    if (this.t === 0) this.tell('lift', this.steps[this.step]);
    this.go({ is: 'folding' }, now);
  }

  private reach(t: number): void {
    const step = this.steps[this.step];
    const crossed = (at: number) => this.t < at && t >= at;
    if (step.type === 'turn') {
      if (crossed(0.3)) this.tell('turn', step);
    } else if (step.type !== 'pose' && crossed(this.closedAt[this.step])) {
      this.tell('press', step);
    }
    this.t = t;
  }

  private go(mode: Mode, now: number): void {
    this.mode = mode;
    this.last = now;
  }

  private arrive(screen: number): void {
    this.screen = screen;
    this.mode = { is: 'waiting' };
    this.t = this.finished ? 1 : 0;
    if (this.finished) this.tell('finish', this.steps[this.step]);
  }
}
