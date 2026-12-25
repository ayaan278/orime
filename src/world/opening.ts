import { CatmullRomCurve3, Group, Matrix4, Vector3 } from 'three';
import { follow, type Motion } from '../fold/motion.ts';
import type { Line, Model, Step } from '../fold/types.ts';
import { Paper } from '../viewer/paper.ts';
import { smooth } from './dweller.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const part = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));

/** The parts of the way down the page: the sheet folds, wakes up, and flies off while the camera backs away into the world. */
export const FOLDS = [0.035, 0.7], WAKES = [0.7, 0.79], FLIES = [0.79, 0.985], BACKS = [0.81, 0.965];
/** From here on the world can be used. */
export const ARRIVED = 0.97;
/** Where the paper is held still when nothing may move: flat, creased, half way in, nearly folded, folded, and gone. */
export const STILLS = [0, 0.19, 0.325, 0.585, 0.755, 1];

/** How much of the way each kind of step takes. Creases only prepare the sheet, so they go by quickly. */
const LONG: Record<Step['type'], number> = { crease: 0.62, turn: 0.55, fold: 1, collapse: 2.4, form: 1.6, place: 1, pose: 1.1 };
/** How big the sheet is next to the world, and where it lies, on a wide screen and on a tall one. */
const SIZE = 0.72;
const PLACE = [-2.75, -3.6];
/** Wing beats in a second. */
const BEAT = 2.6;

/** How the camera looks at the paper. Shares are of the screen. */
export interface Shot {
  /** 1 is close to the paper, 0 is out in the world. */
  near: number;
  aim: Vector3;
  /** Half the room that the paper needs. */
  room: number;
  turn: number;
  tilt: number;
}

/** The sheet on the home page. It is folded by how far down the page someone is, forwards and backwards. */
export class Opening {
  readonly group = new Group();
  readonly shot: Shot = { near: 1, aim: new Vector3(), room: 1, turn: 0, tilt: 1 };
  private readonly paper: Paper;
  private readonly motions: Motion[];
  private readonly creases: Line[][] = [[]];
  /** Where each step begins and ends, from 0 to 1. */
  private readonly ends: number[] = [0];
  /** The middle of the paper and how far it reaches, before each step and after the last. */
  private readonly spans: { x: number; y: number; r: number }[];
  /** How high the paper swings up on the way through each step. */
  private readonly swings: number[];
  private shown = '';

  constructor(model: Model) {
    this.paper = new Paper(model);
    this.motions = follow(model);
    for (const { creases } of this.motions) this.creases.push([...this.creases.at(-1)!, ...creases]);
    const long = model.steps.reduce((sum, s) => sum + LONG[s.type], 0);
    for (const s of model.steps) this.ends.push(this.ends.at(-1)! + LONG[s.type] / long);
    this.spans = [span(this.motions[0], 0), ...this.motions.map((m) => span(m, 1))];
    this.swings = this.motions.map((m) => Math.max(...[0.35, 0.5, 0.65].map((t) => span(m, t).high)));
    this.group.matrixAutoUpdate = false;
    this.group.add(this.paper.group);
  }

  /**
   * @param p how far down the page, from 0 to 1.
   * @param tall 0 on a wide screen, 1 on a tall one.
   */
  update(p: number, now: number, tall: number, still: boolean): void {
    const last = this.motions.length - 1;
    const folded = part(p, FOLDS[0], FOLDS[1]);
    const step = folded >= 1 ? last : Math.max(0, this.ends.findIndex((end) => end > folded) - 1);
    let t = folded >= 1 ? 1 : smooth(part(folded, this.ends[step], this.ends[step + 1]));
    // Before anyone scrolls, the edge that goes first lifts a little, to show that this is paper.
    if (p < FOLDS[0] && !still) {
      const s = ((now + 5.6) % 6.5) / 1.7;
      if (s < 1) t = this.motions[0].closedAt * 0.22 * Math.sin(Math.PI * s) ** 2 * (1 - part(p, 0, FOLDS[0]));
    }

    const awake = part(p, WAKES[0], WAKES[1]), gone = part(p, FLIES[0], FLIES[1]);
    this.group.visible = gone < 1;
    // At first the wings only try, in short bursts. In the air they beat all the time.
    const bursts = smooth(Math.sin(now * 1.9) * 2);
    const swing = still || folded < 1 ? 0 : Math.sin(2 * Math.PI * BEAT * now) * mix(0.32 * smooth(awake * 3) * bursts, 0.9, smooth(gone * 14));
    this.show(step, t, swing);

    const before = this.spans[step], after = this.spans[step + 1];
    const x = mix(before.x, after.x, t), y = mix(before.y, after.y, t), r = mix(before.r, after.r, t);
    const swung = this.swings[step] * Math.sin(Math.PI * t) ** 2;
    const spot = new Vector3(0, mix(PLACE[0], PLACE[1], tall), 0.005);
    const at = spot.clone();
    let turn = 0, nose = 0, bank = 0;
    if (gone > 0) {
      // Off the grass, once across the pond, and away over the mountains.
      const way = new CatmullRomCurve3([
        spot, new Vector3(0.12, spot.y + 0.35, 0.42), new Vector3(-0.42 + 0.12 * tall, spot.y + 1.35, 0.78),
        new Vector3(0.62 - 0.2 * tall, 0.3, 1.05 + 0.25 * tall), new Vector3(-0.5, 3.4, 1.35 + 0.7 * tall), new Vector3(-0.2, 9, 2.3 + 1.3 * tall), new Vector3(0.6, 19, 3.6 + 2.6 * tall),
      ]);
      const u = gone ** 1.25;
      at.copy(way.getPoint(u));
      const ahead = way.getTangent(Math.max(0.02, u));
      const up = smooth(gone * 8);
      turn = Math.atan2(-ahead.x, ahead.y) * up;
      nose = 0.55 * Math.atan2(ahead.z, Math.hypot(ahead.x, ahead.y)) * up;
      bank = -0.35 * Math.sin(turn);
      if (!still) at.z += 0.025 * Math.sin(now * 3.3) * up - 0.012 * swing * up;
    }
    this.group.matrix.makeTranslation(at)
      .multiply(new Matrix4().makeRotationZ(turn))
      .multiply(new Matrix4().makeRotationX(nose))
      .multiply(new Matrix4().makeRotationY(bank))
      .multiply(new Matrix4().makeScale(SIZE, SIZE, SIZE))
      .multiply(new Matrix4().makeTranslation(-x, -y, 0));
    this.group.matrixWorldNeedsUpdate = true;

    // The camera comes a little closer as the paper gets smaller, and lower to meet the butterfly.
    const { shot } = this;
    shot.near = 1 - smooth(part(p, BACKS[0], BACKS[1]));
    // It watches the butterfly take off, and then lets it go.
    shot.aim.copy(spot).lerp(at, 0.92 * (1 - smooth((gone - 0.3) * 2.4)));
    shot.aim.z = Math.max(shot.aim.z, 0.09 * smooth(awake)) + SIZE * 0.3 * swung;
    shot.room = SIZE * 0.12 * swung + SIZE * mix(this.spans[0].r, r, 0.86) * mix(1, 0.95, awake);
    shot.turn = mix(-0.3, 0.12, smooth(folded)) + mix(0, 0.38, smooth(awake));
    shot.tilt = mix(0.98, 0.86, smooth(folded)) - 0.42 * smooth(awake);
  }

  private show(step: number, t: number, swing: number): void {
    const now = `${step} ${t.toFixed(4)} ${swing.toFixed(2)}`;
    if (now === this.shown) return;
    this.shown = now;
    const motion = this.motions[step];
    const places = swing ? (motion.flap?.(swing) ?? motion.pose(t)) : motion.pose(t);
    this.paper.draw(motion.outlines, places, this.creases[t >= motion.closedAt ? step + 1 : step], motion.curled);
  }
}

/** The middle of the paper on the table at one moment, half its size, and how high it stands. */
function span(motion: Motion, t: number): { x: number; y: number; r: number; high: number } {
  const all = motion.pose(t).flatMap((place, i) => motion.outlines[i].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(place)));
  const ends = (k: 'x' | 'y' | 'z') => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))];
  const [left, right] = ends('x'), [front, back] = ends('y');
  return { x: (left + right) / 2, y: (front + back) / 2, r: Math.max(right - left, back - front) / 2, high: ends('z')[1] };
}
