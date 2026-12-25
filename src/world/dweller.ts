import { Group, Matrix4, Mesh, Vector3 } from 'three';
import { follow, type Motion } from '../fold/motion.ts';
import type { Line, Model } from '../fold/types.ts';
import { LIVES } from '../viewer/life.ts';
import { Paper } from '../viewer/paper.ts';
import type { Home } from './homes.ts';
import { stick } from './scenery.ts';

const TAU = 2 * Math.PI;
export const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From one way it looks to another, the short way round. */
const swerve = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Seconds for a sheet to fold itself, for a model to float down, and for one to climb into the air. */
const FOLDING = 6.5;
const ARRIVING = 2.6;
const CLIMB = 3;
/** Seconds between the small things that each one does by itself. */
const REST = 8;
/** Its paper is seen from further away here, so it needs less detail than on the folding table. */
const GRAIN = 512;
/** How big a waiting sheet is. */
const SHEET = 0.34;

type State = { is: 'waiting' } | { is: 'folding' | 'arriving' | 'home'; since: number };

/** One model's place in the world. At first a sheet waits there, and later the finished model lives there. */
export class Dweller {
  readonly id: string;
  readonly model: Model;
  readonly group = new Group();
  private readonly home: Home;
  private readonly paper: Paper;
  /** The first step is all that a waiting sheet needs. The rest is worked out when the model is folded, which takes a moment. */
  private motions: Motion[];
  private readonly creases: Line[][] = [[]];
  /** The middle of the open sheet, and of the finished model, on the folding table and above it. */
  private readonly sheet: Vector3;
  private readonly middle = new Vector3();
  private readonly heart = new Vector3();
  /** Sets everyone's clock apart. */
  private readonly own: number;
  private readonly post?: Mesh;
  private state: State = { is: 'waiting' };
  private woken = -99;
  private shown = '';

  constructor(id: string, model: Model, home: Home, index: number) {
    this.id = id;
    this.model = model;
    this.home = home;
    this.own = index * 1.7;
    this.paper = new Paper(model, GRAIN);
    this.motions = follow({ ...model, steps: model.steps.slice(0, 1) });
    this.sheet = middle(this.motions[0], 0);
    this.group.matrixAutoUpdate = false;
    this.group.add(this.paper.group);
    if (home.way?.is === 'post') this.post = stick(home.way.high);
  }

  /** Work out every step, once. */
  private learn(): void {
    if (this.creases.length > 1) return;
    this.motions = follow(this.model);
    for (const { creases } of this.motions) this.creases.push([...this.creases.at(-1)!, ...creases]);
    this.heart.copy(middle(this.motions.at(-1)!, 1));
    this.middle.copy(this.heart).setZ(0);
    this.shown = '';
  }

  /** Things that stand still while the model moves. */
  get props(): Mesh[] {
    return this.post ? [this.post] : [];
  }

  get waiting(): boolean {
    return this.state.is === 'waiting';
  }

  /** Back to a sheet that waits. */
  leave(): void {
    this.state = { is: 'waiting' };
  }

  /** It lives here already. */
  stay(): void {
    this.learn();
    if (this.state.is !== 'home') this.state = { is: 'home', since: -99 };
  }

  /** Someone has just folded it. It floats down to its place, or up into the air. */
  arrive(now: number): void {
    this.learn();
    this.state = { is: 'arriving', since: now };
  }

  /** The sheet folds itself, all steps in a few seconds. */
  foldItself(at: number): void {
    if (!this.waiting) return;
    this.learn();
    this.state = { is: 'folding', since: at };
  }

  wake(now: number): void {
    this.woken = now;
  }

  /** The middle of what shows here, to put a button over it. */
  get centre(): Vector3 {
    return (this.waiting ? this.sheet : this.heart).clone().applyMatrix4(this.group.matrix);
  }

  /** How far it reaches from its middle. */
  get size(): number {
    return this.waiting ? SHEET * 0.6 : this.home.size * 0.34;
  }

  /**
   * @param tall 0 on a wide screen, 1 on a tall one.
   * @param there how far a waiting sheet has come down to its place, from 0 to 1.
   */
  update(now: number, tall: number, still: boolean, there = 1): void {
    const { wide, tall: high, size, turn = 0, way } = this.home;
    const ground = new Vector3(mix(wide[0], high[0], tall), mix(wide[1], high[1], tall), 0.006);
    this.post?.position.set(ground.x, ground.y, 0);
    if (this.post) this.post.visible = this.state.is === 'home';
    const last = this.motions.length - 1;

    if (this.state.is === 'waiting') {
      // A corner lifts now and then, as it does on the folding table, and shows the colour underneath.
      const s = still ? 1 : ((now + this.own) % 7) / 1.6;
      const t = s < 1 ? this.motions[0].closedAt * 0.24 * Math.sin(Math.PI * s) ** 2 : 0;
      this.show(0, t, 0);
      const up = 1 - smooth(there);
      this.group.visible = there > 0;
      ground.z += 0.9 * up;
      this.put(ground, turn + 0.3 * Math.sin(this.own * 2) + 1.2 * up, SHEET * smooth(there * 2), this.sheet, 0.35 * up);
      return;
    }
    this.group.visible = true;
    if (this.state.is === 'folding') {
      const gone = still ? 1 : Math.max(0, (now - this.state.since) / FOLDING);
      if (gone < 1) {
        const step = Math.min(last, Math.floor(gone * (last + 1)));
        const big = smooth(gone);
        this.show(step, smooth(gone * (last + 1) - step), step);
        this.put(ground, mix(turn + 0.3 * Math.sin(this.own * 2), turn, big), mix(SHEET, size, big), this.sheet.clone().lerp(this.middle, big));
        return;
      }
      this.state = { is: 'home', since: now };
      this.woken = now;
    }
    let age = still ? 99 : now - this.state.since;
    if (this.state.is === 'arriving' && way?.is !== 'air') {
      const down = smooth(age / ARRIVING);
      if (down < 1) {
        // Like a leaf: side to side, less and less.
        const left = 1 - down;
        this.show(last, 1, last + 1);
        this.put(ground.clone().add(new Vector3(0.22 * Math.sin(age * 3.1) * left, 0, 1.5 * left)), turn + 1.6 * left, size, this.middle, 0.3 * Math.sin(age * 3.1 + 1) * left);
        return;
      }
      this.state = { is: 'home', since: now };
      this.woken = now;
      age = 0;
    }

    const awake = Math.max(0, 1 - (now - this.woken) / 2.4);
    const clock = still ? 0 : now;
    /** How far it has gone from where it was set down to what it does here. */
    const off = smooth(age / CLIMB);
    if (way?.is === 'post') {
      this.show(last, 1, last + 1);
      this.post!.scale.z = Math.max(0.01, off);
      this.group.matrix.makeTranslation(ground.x, ground.y - 0.03 * off, mix(ground.z, way.high, off))
        .multiply(new Matrix4().makeRotationX((Math.PI / 2 - 0.12) * off))
        .multiply(new Matrix4().makeRotationZ(turn - (0.55 * clock + 9 * smooth((now - this.woken) / 2.4)) * off))
        .multiply(new Matrix4().makeScale(size, size, size))
        .multiply(new Matrix4().makeTranslation(-this.middle.x, -this.middle.y, 0));
      this.group.matrixWorldNeedsUpdate = true;
      return;
    }
    if (way?.is === 'air') {
      const a = -TAU * (clock / way.long) - way.from;
      const at = new Vector3(mix(way.wide[0], way.tall[0], tall), mix(way.wide[1], way.tall[1], tall), way.high + 0.35 * tall * way.high);
      const across = way.across * (1 - 0.5 * tall);
      at.x += across * Math.cos(a);
      at.y += way.deep * Math.sin(a);
      at.z += 0.07 * Math.sin(clock * 0.9 + this.own) + 0.3 * Math.sin(Math.PI * awake);
      // Each beats its wings at its own pace. The big ones rest them now and then.
      const pace = BEATS[this.model.ending] ?? 0;
      const rest = this.model.ending === 'fly' ? 1 : 0.3 + 0.7 * smooth(1.4 * Math.sin(clock * 0.8 + this.own) + 0.5);
      this.show(last, 1, last + 1, still ? 0 : 0.9 * Math.sin(TAU * pace * clock + this.own) * Math.max(rest, awake, 1 - off) * smooth(age / 0.4));
      const heading = Math.atan2(-way.deep * Math.cos(a), across * Math.sin(a)) - way.nose;
      // Nose a little up. Which way that turns it depends on where its nose is.
      const nose = 0.14 * off;
      this.put(ground.lerp(at, off), swerve(turn, heading, off), size, this.middle, way.nose === Math.PI ? nose : 0, way.nose === Math.PI ? 0 : nose);
      return;
    }
    if (way?.is === 'pond') {
      const a = -TAU * (clock / way.long) - way.from;
      this.show(last, 1, last + 1);
      const at = ground.clone().add(new Vector3(way.across * (1 - 0.35 * tall) * Math.cos(a), way.deep * Math.sin(a), -way.sink * size - 0.004 + 0.003 * Math.sin(clock * 1.7)).multiplyScalar(off));
      const heading = way.nose ? Math.atan2(-way.deep * Math.cos(a), way.across * Math.sin(a)) - way.nose : turn + 0.12 * Math.sin(clock * 0.4);
      const since = now - this.woken;
      const rock = since < 5 ? 0.17 * Math.sin(since * 3.4) * smooth(since * 2) * (1 - smooth(since / 5)) : 0;
      this.put(at, swerve(turn, heading, off), size, this.middle, 0, 0.02 * off * Math.sin(clock * 1.3 + this.own) + rock);
      return;
    }

    // On land they mostly rest. Now and then each does the small thing it does on the folding table.
    const life = LIVES[this.model.ending];
    const every = life.long + REST;
    const since = now - this.woken, byItself = since - every - ((this.own * 3.1) % REST);
    const s = still ? 0 : since < life.long ? since : byItself > 0 ? byItself % every : 0;
    const { swing, shape = 1, place } = life.at(s, this.middle);
    this.show(last, shape, last + 1, this.motions[last].flap ? swing : undefined);
    this.put(ground, turn, size, this.middle);
    this.group.matrix.multiply(place);
  }

  /** Grow where it stands, from nothing to its own size. */
  grow(there: number): void {
    this.group.visible = there > 0;
    if (this.post) this.post.visible &&= there > 0;
    const { x, y, z } = this.centre, s = Math.max(0.001, smooth(there * 1.6));
    this.group.matrix
      .premultiply(new Matrix4().makeTranslation(-x, -y, -z))
      .premultiply(new Matrix4().makeScale(s, s, s))
      .premultiply(new Matrix4().makeTranslation(x, y, this.home.way?.is === 'air' ? z : z * s));
    this.group.matrixWorldNeedsUpdate = true;
  }

  /** Work out the paper again only when it has changed. Most of the time the whole model just moves. */
  private show(step: number, t: number, creases: number, swing?: number): void {
    const motion = this.motions[step];
    const now = `${step} ${t.toFixed(3)} ${swing?.toFixed(2)}`;
    if (now === this.shown) return;
    this.shown = now;
    const places = swing === undefined ? motion.pose(t) : (motion.flap?.(swing) ?? motion.pose(t));
    this.paper.draw(motion.outlines, places, this.creases[creases], motion.curled);
  }

  private put(at: Vector3, turn: number, size: number, about: Vector3, sway = 0, roll = 0): void {
    this.group.matrix.makeTranslation(at)
      .multiply(new Matrix4().makeRotationZ(turn))
      .multiply(new Matrix4().makeRotationY(sway))
      .multiply(new Matrix4().makeRotationX(roll))
      .multiply(new Matrix4().makeScale(size, size, size))
      .multiply(new Matrix4().makeTranslation(-about.x, -about.y, 0));
    this.group.matrixWorldNeedsUpdate = true;
  }
}

/** Wing beats in a second. */
const BEATS: Partial<Record<Model['ending'], number>> = { fly: 2.4, soar: 1.6, flap: 1.05, swoop: 0.9 };

/** The middle of the space that the paper takes at one moment. */
function middle(motion: Motion, t: number): Vector3 {
  const all = motion.pose(t).flatMap((place, i) => motion.outlines[i].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(place)));
  const mid = (k: 'x' | 'y' | 'z') => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2;
  return new Vector3(mid('x'), mid('y'), mid('z'));
}
