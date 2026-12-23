import { SOFT, THIN, landing, page, press, rustle, tick, wingbeat, type Paper } from './paper-sounds.ts';

const REMEMBER = 'orime-muted';

type Make = (rate: number, paper: Paper, take: number) => Float32Array<ArrayBuffer>;

/** How many versions there are of each sound, so that no two folds in a row sound the same. */
const SCRAPS = 14;
const TAKES = 4;
/** Scraps of handling in a second, when the paper moves at full speed. */
const BUSY = 15;

/**
 * Soft paper sounds. Nothing is created until `wake`, which must be called from a touch, click or key press, so the page
 * is silent until someone asks it for something. Without Web Audio, everything here quietly does nothing.
 */
export class Sound {
  muted: boolean;
  private context?: AudioContext;
  private out?: GainNode;
  /** When the paper last moved, and how much more it must move before the next scrap of sound. */
  private heard = 0;
  private until = 0.3;
  private readonly last = new Map<Make, number>();
  private readonly made = new Map<Make, Map<string, AudioBuffer>>();
  private paper = THIN;

  constructor() {
    this.muted = remembered() === 'yes';
  }

  wake(): void {
    if (this.muted) return;
    try {
      if (!this.context) this.build();
      if (this.context!.state !== 'running') void this.context!.resume().catch(() => {});
    } catch {
      // No sound here. The folding still works.
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(REMEMBER, muted ? 'yes' : 'no');
    } catch {
      // Private windows may refuse. The choice still holds until the page closes.
    }
    if (this.context && this.out) this.out.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.02);
    this.wake();
  }

  /** Stop while the app is out of sight, and carry on when it is back. */
  rest(hidden: boolean): void {
    if (hidden) void this.context?.suspend().catch(() => {});
    else if (this.context) this.wake();
  }

  /** Which paper it sounds like. */
  set feel(feel: 'thin' | 'soft') {
    this.paper = feel === 'thin' ? THIN : SOFT;
    if (this.context) this.prepare();
  }

  /**
   * How fast the paper is moving, from 0 to 1. Call it on every frame. The further it moves, the more it crackles, so a
   * slow finger gets a tick now and then, and paper held still is silent.
   */
  move(speed: number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const passed = Math.min(0.1, now - this.heard);
    this.heard = now;
    const fast = Math.min(1, speed);
    this.until -= passed * BUSY * fast ** 0.6;
    for (let n = 0; this.until < 0 && n < 3; n++) {
      this.until += 0.35 + 1.3 * Math.random();
      // Slow paper ticks. Quick paper rustles as well. Mostly faint, now and then a clear one.
      const rubbing = Math.random() < fast * 0.75;
      const level = rubbing ? 0.05 + 0.2 * Math.random() ** 2 : 0.03 + 0.24 * Math.random() ** 2.5;
      this.play(rubbing ? rustle : tick, level * (0.5 + 0.5 * fast), 0.9 + 0.2 * Math.random(), SCRAPS, passed * Math.random());
    }
    this.until = Math.max(0, this.until);
  }

  press(firm = false): void {
    this.play(press, firm ? 0.5 : 0.38, firm ? 0.94 : 1.04, TAKES);
  }

  turn(): void {
    this.play(page, 0.34, 1, TAKES);
  }

  land(): void {
    this.play(landing, 0.42);
  }

  flap(strength: number): void {
    this.play(wingbeat, 0.3 * strength);
  }

  private build(): void {
    // On an iPhone: stay quiet when the silent switch is on, and play over other music without stopping it.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    const context = new AudioContext();
    this.context = context;
    this.out = new GainNode(context, { gain: 1 });
    this.out.connect(context.destination);
    this.prepare();
  }

  /** Work the sounds out one at a time, so that the first touch isn't held up. */
  private prepare(): void {
    const paper = this.paper;
    const jobs: [Make, number][] = [[press, 0], ...Array.from({ length: SCRAPS }, (_, i): [Make, number][] => [[tick, i], [rustle, i]]).flat(), [page, 0]];
    for (let i = 1; i < TAKES; i++) jobs.push([press, i], [page, i]);
    const next = () => {
      const job = jobs.shift();
      if (!job || paper !== this.paper) return;
      this.buffer(...job);
      setTimeout(next, 30);
    };
    setTimeout(next, 0);
  }

  private play(sound: Make, gain: number, pitch = 1, takes = 1, later = 0): void {
    if (this.muted || !this.context || !this.out || this.context.state !== 'running') return;
    // Never quite the same twice.
    const before = this.last.get(sound) ?? -1;
    const take = takes === 1 ? 0 : (before + 1 + Math.floor(Math.random() * (takes - 1))) % takes;
    this.last.set(sound, take);
    const playbackRate = pitch * (0.94 + Math.random() * 0.12);
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer(sound, take), playbackRate });
    source.connect(new GainNode(this.context, { gain })).connect(this.out);
    source.start(this.context.currentTime + later);
  }

  private buffer(sound: Make, take: number): AudioBuffer {
    const key = `${this.paper.tone} ${take}`;
    const kept = this.made.get(sound) ?? new Map<string, AudioBuffer>();
    this.made.set(sound, kept);
    let buffer = kept.get(key);
    if (!buffer) {
      const samples = sound(this.context!.sampleRate, this.paper, take);
      buffer = new AudioBuffer({ length: samples.length, sampleRate: this.context!.sampleRate });
      buffer.copyToChannel(samples, 0);
      kept.set(key, buffer);
    }
    return buffer;
  }
}

function remembered(): string | null {
  try {
    return localStorage.getItem(REMEMBER);
  } catch {
    return null;
  }
}
