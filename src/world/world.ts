import {
  DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, RingGeometry, Scene, Vector3,
  type WebGLRenderer,
} from 'three';
import type { Model } from '../fold/types.ts';
import { Dweller } from './dweller.ts';
import { HOMES } from './homes.ts';
import type { Opening, Shot } from './opening.ts';
import { EDGE, RAYS, scenery, type Scenery } from './scenery.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Half of the world that must fit across and down the screen, on a wide screen and on a tall one. */
const ROOM = { across: [2.62, 1.36], down: [1.02, 1.3] };
/** The nearest thing in the world. It shows just above the words at the bottom. */
const FRONT = [-1.36, -2.02];
/** How far someone can turn it by dragging. */
const TURN = 0.42;
/** Where the middle of the paper is on the home page, as a share of the screen, and the share of it that is free for it. */
const CLOSE = { wide: { x: 0.68, y: 0.54, across: 0.56, down: 0.8 }, tall: { x: 0.485, y: 0.66, across: 0.91, down: 0.58 } };
/** How far back the sun is, for every step back to the mountain it stands over: just behind the last ones, or the ground would hide it. */
const SUN = 1.85;
/** The part of the world that light and shadow are worked out for: around the paper, and around everything. */
const LIT = { near: 0.95, far: [3.6, 3.2] };
/** Slower than this, in milliseconds for one drawing, and it draws fewer pixels. A phone saving power draws every 33. */
const SLOW = 38;

/** The paper world: scenery, and a home for every model. */
export class World {
  readonly dwellers: Dweller[] = [];
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 1, 0.5, 60);
  private readonly rings: Mesh<RingGeometry, MeshBasicMaterial>[];
  private readonly haze = new Fog('#f1ead9');
  private readonly light = new DirectionalLight('#fff4e2', 1.9);
  private land?: Scenery;
  private opening?: Opening;
  private width = 1;
  private height = 1;
  private ratio = 1;
  private far = 9;
  /** How far the picture is slid up, in CSS pixels. */
  private lift = 0;
  /** 0 on a wide screen, 1 on a tall one. */
  tall = 0;
  /** How far down the screen the sky ends, in CSS pixels. */
  horizon = 0;
  /** Where it has been turned to, and where the camera is on the way there. */
  private turn = 0;
  private seen = 0;
  /** How long the last drawings took. */
  private pace = 16;
  private count = 0;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.camera.up.set(0, 0, 1);
    this.scene.fog = this.haze;
    const { light } = this;
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 4;
    light.shadow.normalBias = 0.012;
    light.shadow.bias = -0.0005;
    this.shine();
    const sky = new HemisphereLight('#ffffff', '#d5d9cb', 1.75);
    sky.position.set(0, 0, 1);
    this.rings = Array.from({ length: 3 }, () => new Mesh(new RingGeometry(0.985, 1, 72), new MeshBasicMaterial({ color: '#f6faf9', transparent: true, depthWrite: false })));
    this.scene.add(light, light.target, sky, ...this.rings);
  }

  /** Give one more model its home. They come one by one, so that the page answers while they do. */
  add(id: string, model: Model): Dweller {
    const dweller = new Dweller(id, model, HOMES[id], this.dwellers.length);
    this.dwellers.push(dweller);
    this.scene.add(dweller.group, ...dweller.props);
    return dweller;
  }

  /** @param under how much of the bottom is taken by words, in CSS pixels. */
  resize(width: number, height: number, ratio: number, under: number): void {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.count = 0;
    this.pace = 16;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const open = Math.max(0.4, (height - under) / height);
    // A tall screen gets a narrow, deep world. The models keep their size.
    const tall = Math.round(20 * Math.min(1, Math.max(0, (1.75 - width / (height * open)) / 1.15))) / 20;
    if (tall !== this.tall || !this.land) {
      this.tall = tall;
      if (this.land) {
        this.scene.remove(this.land.group);
        this.land.group.traverse((o) => {
          if (!(o instanceof Mesh)) return;
          o.geometry.dispose();
          o.material.dispose();
        });
      }
      this.land = scenery(tall);
      this.scene.add(this.land.group);
    }
    this.camera.aspect = width / height;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    this.far = Math.max(mix(ROOM.across[0], ROOM.across[1], tall) / (half * this.camera.aspect), mix(ROOM.down[0], ROOM.down[1], tall) / (half * open));
    // Slide the picture up or down until the front of the world meets the words.
    this.camera.clearViewOffset();
    this.stand(0);
    const front = new Vector3(0, mix(FRONT[0], FRONT[1], tall), 0).project(this.camera);
    this.lift = ((1 - front.y) / 2) * height - (height - under);
    this.frame();
    this.rise(half);
  }

  /** Put the sun in the clear sky between two mountains: never cut by the top of the screen. A phone on its side has hardly any sky, so there it hides. */
  private rise(half: number): void {
    const { sun, peak } = this.land!, { camera, width, height } = this;
    const tip = peak.clone().project(camera);
    const sky = ((1 - tip.y) / 2) * height, big = 4 + 0.043 * Math.min(width, height);
    const r = Math.min(big, Math.max(big * 0.55, (sky - 20) / 2 / RAYS));
    const y = Math.max(r * RAYS + 10, sky * 0.48);
    // Behind the mountains, along the line of sight.
    const { position } = camera;
    sun.position.set(tip.x, 1 - (2 * y) / height, 0.5).unproject(camera).sub(position);
    sun.position.multiplyScalar((SUN * peak.y - position.y) / sun.position.y);
    const deep = sun.position.dot(camera.getWorldDirection(new Vector3()));
    sun.position.add(position);
    sun.scale.setScalar((r * 2 * half * deep) / height);
  }

  /** Bring in the home page's sheet, or put it away. */
  host(opening?: Opening): void {
    if (this.opening) this.scene.remove(this.opening.group);
    this.opening = opening;
    if (opening) this.scene.add(opening.group);
  }

  /** Turn the world a little, by a share of the screen's width. */
  look(by: number): void {
    this.turn = Math.min(TURN, Math.max(-TURN, this.turn - by * 0.9));
  }

  /**
   * @param passed milliseconds since the last drawing.
   * @param p how far down the home page, from 0 to 1.
   */
  draw(now: number, passed: number, still: boolean, p = 1): void {
    if (!this.land) return;
    if (!still) this.ease(passed);
    this.seen += (this.turn - this.seen) * (still ? 1 : 1 - Math.exp(-passed / 140));
    this.opening?.update(p, now, this.tall, still);
    const shot = this.opening?.shot;
    // As the camera backs away, the waiting sheets come down one after the other, and whoever lives here comes out.
    const there = ({ id }: Dweller) => (shot ? Math.min(1, Math.max(0, (0.72 - shot.near) * 2.6 - 0.09 * (Object.keys(HOMES).indexOf(id) % 9))) : 1);
    for (const dweller of this.dwellers) {
      const t = there(dweller);
      dweller.update(now, this.tall, still, t);
      if (t < 1 && !dweller.waiting) dweller.grow(t);
    }
    const { clouds, pond, sun } = this.land;
    if (!still) sun.children[0].rotation.y = now * 0.03;
    clouds.forEach((cloud, i) => (cloud.position.x += still ? 0 : 0.00002 * passed * Math.cos(now * 0.05 + i * 2)));
    this.rings.forEach((ring, i) => {
      const age = (now / 8 + i / 3) % 1;
      ring.position.set(pond.x, pond.y, 0.0044);
      ring.scale.set(pond.wide * (0.15 + 0.6 * age), pond.deep * (0.15 + 0.6 * age), 1);
      ring.material.opacity = still ? 0 : 0.5 * Math.sin(Math.PI * age) ** 1.5;
    });
    this.stand(this.seen, shot);
    this.frame(shot);
    this.shine(shot);
    this.renderer.render(this.scene, this.camera);
  }

  /** Put the camera in its place. */
  private stand(turn: number, shot?: Shot): void {
    const near = shot?.near ?? 0;
    const aim = new Vector3(0, mix(-0.1, 0, this.tall), 0.62);
    let far = this.far, tilt = mix(0.23, 0.29, this.tall);
    if (shot && near) {
      const half = Math.tan((this.camera.fov * Math.PI) / 360);
      const { across, down } = this.close;
      const close = (shot.room * 1.27) / (half * Math.min(this.camera.aspect * across, down * 1.12));
      // By shares and not by lengths, so that it backs away evenly.
      far = Math.exp(mix(Math.log(far), Math.log(close), near));
      aim.lerp(shot.aim, near ** 0.5);
      tilt = mix(tilt, shot.tilt, near);
      turn = mix(turn, shot.turn, near);
    }
    this.haze.near = far + 1.5;
    this.haze.far = far + 17;
    this.camera.position.set(
      aim.x + far * Math.sin(turn) * Math.cos(tilt),
      aim.y - far * Math.cos(turn) * Math.cos(tilt),
      aim.z + far * Math.sin(tilt),
    );
    this.camera.lookAt(aim);
    this.camera.updateMatrixWorld();
  }

  private get close(): (typeof CLOSE)['wide'] {
    return CLOSE[this.camera.aspect > 1.1 ? 'wide' : 'tall'];
  }

  /** Slide the picture to leave room for the words. */
  private frame(shot?: Shot): void {
    const near = shot?.near ?? 0, { x, y } = this.close;
    this.camera.setViewOffset(this.width, this.height, (0.5 - x) * this.width * near, mix(this.lift, (0.5 - y) * this.height, near), this.width, this.height);
    this.horizon = Math.max(1, ((1 - new Vector3(0, EDGE, 0).project(this.camera).y) / 2) * this.height);
  }

  /** Light a small part finely, or all of it. */
  private shine(shot?: Shot): void {
    const near = shot?.near ?? 0, { light } = this, { camera } = light.shadow;
    const wide = Math.exp(mix(Math.log(LIT.far[0]), Math.log(LIT.near), near)), low = Math.exp(mix(Math.log(LIT.far[1]), Math.log(LIT.near), near));
    light.target.position.copy(shot?.aim ?? new Vector3()).multiplyScalar(near);
    light.position.copy(light.target.position).add(new Vector3(-2.2, -3.6, 4.6));
    if (camera.right === wide) return;
    Object.assign(camera, { left: -wide, right: wide, top: wide, bottom: -low, near: 0.5, far: 13 });
    camera.updateProjectionMatrix();
  }

  /** Where a home shows, in CSS pixels, and how far it reaches. */
  spot(dweller: Dweller): { x: number; y: number; r: number } {
    const centre = dweller.centre;
    const away = centre.distanceTo(this.camera.position);
    const p = centre.project(this.camera);
    return {
      x: ((p.x + 1) / 2) * this.width,
      y: ((1 - p.y) / 2) * this.height,
      r: (dweller.size * this.height) / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * away),
    };
  }

  /** A phone that can't keep up gets fewer pixels, not fewer models. */
  private ease(passed: number): void {
    this.pace += (passed - this.pace) * 0.04;
    this.count += 1;
    if (this.count < 90 || this.pace < SLOW || this.ratio <= 1) return;
    this.ratio = Math.max(1, this.ratio - 0.5);
    this.count = 0;
    this.pace = 16;
    this.renderer.setPixelRatio(this.ratio);
  }
}

/** The folding table may not have been opened yet, so tell the shared renderer how to draw. */
export function prepare(renderer: WebGLRenderer): void {
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
}

