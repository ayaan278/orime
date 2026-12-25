import { Vector3, type Matrix4, type WebGLRenderer } from 'three';
import { guideOf, type Guide } from '../fold/guide.ts';
import { follow, type Motion } from '../fold/motion.ts';
import type { Line, Model, Point } from '../fold/types.ts';
import { LIVES } from './life.ts';
import { Guides, hooks } from './guides.ts';
import { Paper } from './paper.ts';
import { Stage, type Frame } from './stage.ts';
import { Water } from './water.ts';

/** What to show. Everything on screen follows from this. */
export interface Moment {
  step: number;
  t: number;
  /** How clearly the arrows show, from 0 to 1. */
  guide?: number;
  /** Seconds since the finished model came alive. */
  alive?: number;
}

/** A hold on the paper: the grips under the finger, and how far the finger is from the straight way of each. */
export type Hold = { grip: number; x: number; y: number }[];

/** A finger this near a grip takes it, in CSS pixels. */
const REACH = 44;
/** Within this share of the way to where it lands, the fold snaps shut. */
const SNAP = 0.14;
/** Grips closer than this, in pixels, are taken together. */
const TOGETHER = 16;
/** Up to this share of the fold, the paper has only been lifted, not folded. */
const LIFTED = 0.2;

/** How far down the camera comes for each finished model. A boat shows its side, a frog its back. */
const LOW: Record<Model['ending'], number> = { fly: 0, float: 1, hop: 0.35, flap: 0.8, waddle: 0.8, glide: 0.9, soar: 0.45, wag: 1, spin: 0, sail: 0.4, snap: 0.6, bounce: 0.6, crawl: 0.55, bloom: 0.6, swoop: 0.7 };
/** Endings that are best seen from another side, and how far the camera goes round for them. 1 looks straight along the table. */
const ROUND: Partial<Record<Model['ending'], number>> = { fly: 1, swoop: 3.4 };

/** Shows any model at any moment. It only reads the step data. */
export class View {
  readonly stage: Stage;
  readonly motions: Motion[];
  private readonly guides: Guide[];
  private readonly drawing = new Guides();
  private readonly paper: Paper;
  private readonly renderer: WebGLRenderer;
  /** Every mark in the paper before each step, and after it. */
  private readonly creases: Line[][];
  /** Everywhere the corners go in each scene, then the finished model with room to fly. */
  private readonly reach: Vector3[][];
  /** Which scene each step belongs to. Steps on the open sheet share one, so the camera holds still. */
  private readonly scene: number[];
  private readonly square: number[];
  /** Scenes where the model stands up, seen from lower down. */
  private readonly low: number[];
  private readonly life: (typeof LIVES)[Model['ending']];
  private readonly water?: Water;
  private readonly span: number;
  private readonly home: Vector3;
  private frames = new Map<number, Frame>();
  private framed = -1;

  constructor(renderer: WebGLRenderer, model: Model) {
    this.renderer = renderer;
    this.stage = new Stage(renderer);
    this.paper = new Paper(model);
    this.motions = follow(model);
    this.life = LIVES[model.ending];
    this.guides = this.motions.map((m, i) => guideOf(model.steps[i], m));
    this.creases = [[]];
    for (const { creases } of this.motions) this.creases.push([...this.creases.at(-1)!, ...creases]);

    const corners = (m: Motion, times: number[]) => times.flatMap((t) => everywhere(m, m.pose(t)));
    const all = [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1];
    this.reach = this.motions.map((m, i) => [...corners(m, all), ...hooks(this.guides[i]).flat()]);
    this.scene = this.motions.map((_, i) => i);
    this.motions.forEach((m, i) => {
      if (i === 0 || m.end.length > 1 || this.motions[i - 1].end.length > 1) return;
      this.scene[i] = this.scene[i - 1];
      this.reach[this.scene[i]] = this.reach[this.scene[i]].concat(this.reach[i]);
    });
    const done = corners(this.motions.at(-1)!, [1]);
    const mean = (k: 'x' | 'y') => (Math.min(...done.map((p) => p[k])) + Math.max(...done.map((p) => p[k]))) / 2;
    this.home = new Vector3(mean('x'), mean('y'), 0);
    this.span = (Math.max(...done.map((p) => p.x)) - Math.min(...done.map((p) => p.x)));
    // Leave room for the whole flight, but let a plane leave the screen.
    const last = this.motions.length - 1;
    this.reach.push(Array.from({ length: 60 }, (_, i) => (i / 60) * this.life.long)
      .filter((s) => !this.life.at(s, this.home).away)
      .flatMap((s) => everywhere(this.motions[last], this.places(last, 1, s))));
    this.square = [...model.steps.map((s) => (s.type === 'pose' ? 1 : 0)), ROUND[model.ending] ?? 0];
    if (model.ending === 'swoop') this.square[last] = this.square[last + 1];
    this.low = [...model.steps.map(() => 0), LOW[model.ending]];
    this.low[last] = this.low[last + 1];
    this.stage.scene.add(this.paper.group, this.drawing.group);
    if (model.ending === 'float' || model.ending === 'glide') {
      this.water = new Water();
      this.stage.scene.add(this.water.group);
    }
  }

  /** Free what the graphics chip holds for this model. */
  dispose(): void {
    this.stage.dispose();
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.stage.resize(width, height);
  }

  /** @param passed milliseconds since the last drawing. Leave it out to jump. Returns true while the camera moves. */
  draw({ step, t, guide = 0, alive }: Moment, passed?: number): boolean {
    const motion = this.motions[step];
    // After looking around or resizing, the view has already moved. Don't glide on top of that.
    const jump = this.framed !== this.stage.version;
    const goal = this.frame(alive === undefined ? this.scene[step] : this.motions.length);
    const arrived = this.stage.look(goal, jump ? undefined : passed);
    const places = this.places(step, t, alive);
    this.paper.draw(motion.outlines, places, this.creases[t >= motion.closedAt ? step + 1 : step], motion.curled);
    this.water?.draw(this.home, this.span, alive, alive === undefined ? undefined : this.home.clone().applyMatrix4(this.life.at(alive, this.home).place));
    const grips = guide > 0 ? this.guides[step].grips.map((g) => place(places[g.piece], g.at)) : [];
    this.drawing.draw(this.guides[step], grips, this.stage.camera.position, this.stage.pixel, guide);
    this.renderer.render(this.stage.scene, this.stage.camera);
    return !arrived;
  }

  /** Which part of the paper a finger takes, if any. A grip wins. Otherwise anywhere on the part that moves will do. */
  grab(x: number, y: number, step: number, t: number): Hold | undefined {
    const places = this.places(step, t);
    const { grips } = this.guides[step];
    const [near, ...others] = grips
      .map((g, grip) => ({ grip, ...this.stage.onScreen(place(places[g.piece], g.at)) }))
      .map((g) => ({ grip: g.grip, x: x - g.x, y: y - g.y }))
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    if (!near) return undefined;
    const { outlines, moves, closedAt } = this.motions[step];
    const close = Math.hypot(near.x, near.y) <= REACH;
    if (!close && !outlines.some((o, i) => moves[i] && this.covers(o, places[i], x, y))) return undefined;
    // Start from where the paper is now, so it doesn't jump when it is caught in mid-air.
    // Two that lie together are still one to the finger while the paper only lifts a little to show what moves.
    const lies = (grip: number) => this.way(step, grip).from;
    const beside = (grip: number) => t < closedAt * LIFTED && Math.hypot(lies(grip).x - lies(near.grip).x, lies(grip).y - lies(near.grip).y) < TOGETHER;
    return [near, ...others.filter((g) => Math.hypot(g.x - near.x, g.y - near.y) < TOGETHER || beside(g.grip))].map(({ grip }) => {
      const { from, to } = this.way(step, grip);
      const { share } = grips[grip];
      const done = at(share, (t / closedAt) * (share.length - 1));
      return { grip, x: x - from.x - (to.x - from.x) * done, y: y - from.y - (to.y - from.y) * done };
    });
  }

  /**
   * How far the fold should be, for a finger holding the paper at this point. Only the way along the straight line from
   * the grip to its landing counts, so a wandering finger still folds. Where two grips lie together, like the tips of
   * closed wings, the finger can take either way. `snap` means it is as good as done.
   */
  pull(hold: Hold, x: number, y: number, step: number): { t: number; snap: boolean } {
    const { closedAt } = this.motions[step];
    const ways = hold.map((h) => {
      const { from, to } = this.way(step, h.grip);
      const { share } = this.guides[step].grips[h.grip];
      const dx = to.x - from.x, dy = to.y - from.y;
      const done = Math.min(1, Math.max(0, ((x - h.x - from.x) * dx + (y - h.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
      const next = Math.max(1, share.findIndex((s) => s >= done - 1e-9));
      const i = next - 1 + (done - share[next - 1]) / (share[next] - share[next - 1]);
      return { t: Math.min(1, i / (share.length - 1)) * closedAt, snap: done > 1 - SNAP };
    });
    return ways.reduce((a, b) => (b.t > a.t ? b : a));
  }

  /** The straight way of a grip across the screen. */
  private way(step: number, grip: number): { from: { x: number; y: number }; to: { x: number; y: number } } {
    const { path } = this.guides[step].grips[grip];
    return { from: this.stage.onScreen(path[0]), to: this.stage.onScreen(path.at(-1)!) };
  }

  /** Is this point on the paper? */
  touches(x: number, y: number, step: number, t: number, alive?: number): boolean {
    const places = this.places(step, t, alive);
    return this.motions[step].outlines.some((o, i) => this.covers(o, places[i], x, y));
  }

  /** How long the finished model stays lively, in seconds. */
  get lively(): number {
    return this.life.long;
  }

  private places(step: number, t: number, alive?: number): Matrix4[] {
    const motion = this.motions[step];
    if (alive === undefined) return motion.pose(t);
    const { swing, shape = 1, place: at } = this.life.at(alive, this.home);
    return (motion.flap?.(swing) ?? motion.pose(shape)).map((m) => m.premultiply(at));
  }

  private covers(outline: Point[], at: Matrix4, x: number, y: number): boolean {
    const o = outline.map((p) => this.stage.onScreen(place(at, p)));
    const turns = o.map((a, i) => {
      const b = o[(i + 1) % o.length];
      return Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x));
    });
    return !(turns.includes(1) && turns.includes(-1));
  }

  private frame(scene: number): Frame {
    if (this.framed !== this.stage.version) {
      this.framed = this.stage.version;
      this.frames.clear();
    }
    let frame = this.frames.get(scene);
    if (!frame) this.frames.set(scene, (frame = this.stage.frame(this.reach[scene], this.square[scene], this.low[scene])));
    return frame;
  }
}

const place = (m: Matrix4, [x, y]: Point) => new Vector3(x, y, 0).applyMatrix4(m);
/** Read between the entries of a list. */
const at = (list: number[], i: number) => {
  const low = Math.min(list.length - 1, Math.floor(i));
  return list[low] + ((list[low + 1] ?? list[low]) - list[low]) * (i - low);
};
const everywhere = (m: Motion, places: Matrix4[]) => places.flatMap((p, i) => m.outlines[i].map((q) => place(p, q)));
