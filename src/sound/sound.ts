import { page, press, rustle, wingbeat } from './paper-sounds.ts';

const REMEMBER = 'orime-muted';

/**
 * Soft paper sounds. Nothing is created until `wake`, which must be called from a touch, click or key press, so the page
 * is silent until someone asks it for something. Without Web Audio, everything here quietly does nothing.
 */
export class Sound {
  muted: boolean;
  private context?: AudioContext;
  private out?: GainNode;
  private moving?: GainNode;
  private readonly made = new Map<(rate: number) => Float32Array<ArrayBuffer>, AudioBuffer>();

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

  /** How fast the paper is moving, from 0 to 1. Call it on every frame. */
  move(speed: number): void {
    if (!this.context || !this.moving) return;
    this.moving.gain.setTargetAtTime(Math.min(1, speed) * 0.3, this.context.currentTime, speed > 0 ? 0.05 : 0.09);
  }

  press(firm = false): void {
    this.play(press, firm ? 0.62 : 0.42, firm ? 0.86 : 1);
  }

  turn(): void {
    this.play(page, 0.34);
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
    this.moving = new GainNode(context, { gain: 0 });
    this.moving.connect(this.out);
    const loop = new AudioBufferSourceNode(context, { buffer: this.buffer(rustle), loop: true });
    loop.connect(this.moving);
    loop.start();
  }

  private play(sound: (rate: number) => Float32Array<ArrayBuffer>, gain: number, pitch = 1): void {
    if (this.muted || !this.context || !this.out || this.context.state !== 'running') return;
    // Never quite the same twice.
    const playbackRate = pitch * (0.94 + Math.random() * 0.12);
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer(sound), playbackRate });
    source.connect(new GainNode(this.context, { gain })).connect(this.out);
    source.start();
  }

  private buffer(sound: (rate: number) => Float32Array<ArrayBuffer>): AudioBuffer {
    let buffer = this.made.get(sound);
    if (!buffer) {
      const samples = sound(this.context!.sampleRate);
      buffer = new AudioBuffer({ length: samples.length, sampleRate: this.context!.sampleRate });
      buffer.copyToChannel(samples, 0);
      this.made.set(sound, buffer);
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
