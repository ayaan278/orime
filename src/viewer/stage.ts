import {
  DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Texture,
  Vector3, type WebGLRenderer,
} from 'three';

const START = { turn: -0.28, tilt: 0.92 };
/** How much lower it looks at a model that stands. */
const LOWER = 0.4;
/** How quickly the camera follows, in milliseconds. */
const GLIDE = 170;
/** How much of the canvas the paper may fill, across and down. */
const FILL = { x: 0.86, y: 0.88 };

/** Where the camera looks, and from how far. */
export interface Frame {
  /** 1 is seen squarely from the front, 0 slightly from the side. */
  square: number;
  /** 1 is seen from lower down, for a model that stands. */
  low: number;
  target: Vector3;
  distance: number;
}

/** Light, ground and camera. The ground is only a shadow, so the page's own colour shows through. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(26, 1, 0.3, 24);
  /** Goes up whenever the view changes, so that saved frames can be thrown away. */
  version = 0;
  private turn = START.turn;
  private tilt = START.tilt;
  private now?: Frame;
  private readonly sun: DirectionalLight;
  private width = 1;
  private height = 1;

  constructor(renderer: WebGLRenderer) {
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const sun = new DirectionalLight('#fff8ef', 1.75);
    this.sun = sun;
    sun.position.set(-0.5, 1.5, 2.6);
    sun.target.position.set(0.5, 0.5, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 9;
    sun.shadow.normalBias = 0.016;
    sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.3, far: 5.5 });
    const sky = new HemisphereLight('#ffffff', '#cdd3ce', 1.55);
    sky.position.set(0, 0, 1);
    this.scene.add(sun, sun.target, sky);

    const ground = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ color: '#22332b', opacity: 0.24, depthWrite: false }));
    ground.position.set(0.5, 0.5, -0.016);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.camera.up.set(0, 0, 1);
  }

  dispose(): void {
    this.sun.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        for (const v of Object.values(m)) if (v instanceof Texture) v.dispose();
        m.dispose();
      }
    });
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.version += 1;
  }

  /** Look around the paper. Amounts are in radians. */
  orbit(turn: number, tilt: number): void {
    this.turn += turn;
    this.tilt = Math.min(1.5, Math.max(0.15, this.tilt + tilt));
    this.version += 1;
  }

  resetView(): void {
    Object.assign(this, START);
    this.version += 1;
  }

  /** The closest view that keeps every point on screen, with equal room on opposite sides. */
  frame(points: Vector3[], square: number, low = 0): Frame {
    const { from, across, upward } = this.axes({ square, low });
    const y = Math.tan((this.camera.fov * Math.PI) / 360);
    const reach = (axis: Vector3, room: number) => {
      let ahead = -Infinity, behind = -Infinity;
      for (const p of points) {
        const near = p.dot(from), off = p.dot(axis) / room;
        ahead = Math.max(ahead, off + near);
        behind = Math.max(behind, near - off);
      }
      return { distance: (ahead + behind) / 2, centre: (room * (ahead - behind)) / 2 };
    };
    const h = reach(across, y * this.camera.aspect * FILL.x);
    const v = reach(upward, y * FILL.y);
    // Distances are measured from the origin along the view, so the target is where the view meets that plane.
    return {
      square,
      low,
      target: new Vector3().addScaledVector(across, h.centre).addScaledVector(upward, v.centre),
      distance: Math.max(h.distance, v.distance),
    };
  }

  /** Move towards a frame, or jump there with `passed` left out. Returns true once it has arrived. */
  look(goal: Frame, passed = Infinity): boolean {
    const now = this.now;
    const mix = now && passed !== Infinity ? 1 - Math.exp(-passed / GLIDE) : 1;
    const next = now && mix < 1
      ? {
          target: now.target.clone().lerp(goal.target, mix),
          distance: now.distance + (goal.distance - now.distance) * mix,
          square: now.square + (goal.square - now.square) * mix,
          low: now.low + (goal.low - now.low) * mix,
        }
      : { ...goal, target: goal.target.clone() };
    const close = next.target.distanceTo(goal.target) + Math.abs(next.distance - goal.distance) + Math.abs(next.square - goal.square) + Math.abs(next.low - goal.low);
    this.now = close < 0.0015 ? goal : next;
    const { target, distance, low } = this.now;
    // Light the side that a standing model shows us.
    this.sun.position.y = 1.5 - 2.3 * low;
    this.sun.position.z = 2.6 - 0.7 * low;
    this.camera.position.copy(target).addScaledVector(this.axes(this.now).from, distance);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    return this.now === goal;
  }

  /** The size of one CSS pixel at the paper. */
  get pixel(): number {
    return (2 * Math.tan((this.camera.fov * Math.PI) / 360) * (this.now?.distance ?? 1)) / this.height;
  }

  /** Where a point shows on the canvas, in CSS pixels from its top left corner. */
  onScreen(p: Vector3): { x: number; y: number } {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * this.width, y: ((1 - q.y) / 2) * this.height };
  }

  private axes({ square, low }: Pick<Frame, 'square' | 'low'>): { from: Vector3; across: Vector3; upward: Vector3 } {
    const turn = this.turn - START.turn * square;
    const tilt = Math.max(0.1, this.tilt - LOWER * low);
    const from = new Vector3(
      Math.sin(turn) * Math.cos(tilt),
      -Math.cos(turn) * Math.cos(tilt),
      Math.sin(tilt),
    );
    const across = new Vector3(Math.cos(turn), Math.sin(turn), 0);
    return { from, across, upward: from.clone().cross(across) };
  }
}
