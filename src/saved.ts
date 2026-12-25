const KEY = 'orime';

interface Kept {
  /** The models that have been finished, with room for what each one was folded from. */
  folded: Record<string, object>;
  /** The screen each model was left on, to come back to. */
  left: Record<string, number>;
}

/**
 * What this device remembers: which models are finished, and where the others were left. It stays in this browser and
 * goes nowhere else. Where nothing can be kept, it lasts until the page is closed.
 */
export class Saved {
  private readonly kept: Kept;

  constructor() {
    this.kept = { folded: {}, left: {} };
    try {
      const { folded, left } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>;
      if (folded && typeof folded === 'object') this.kept.folded = folded;
      if (left && typeof left === 'object') this.kept.left = left;
    } catch {
      // Unreadable or not allowed: start with an empty world.
    }
  }

  /** Someone has been folding here before. */
  get any(): boolean {
    return Object.keys(this.kept.folded).length + Object.keys(this.kept.left).length > 0;
  }

  has(id: string): boolean {
    return id in this.kept.folded;
  }

  /** Returns true the first time. */
  fold(id: string): boolean {
    if (this.has(id)) return false;
    this.kept.folded[id] = {};
    this.keep();
    return true;
  }

  left(id: string): number {
    const screen = this.kept.left[id];
    return Number.isInteger(screen) && screen > 0 ? screen : 0;
  }

  leave(id: string, screen: number): void {
    if (this.left(id) === screen) return;
    if (screen) this.kept.left[id] = screen;
    else delete this.kept.left[id];
    this.keep();
  }

  private keep(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.kept));
    } catch {
      // Private windows may refuse. The page still works.
    }
  }
}
