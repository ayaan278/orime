import {
  DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  Vector3, type WebGLRenderer,
} from 'three';

const START = { turn: -0.28, tilt: 0.92 };
/** How much of the canvas the paper may fill, across and down. */
const FILL = { x: 0.86, y: 0.88 };

/** Where the camera looks, and from how far. */
export interface Frame {
  /** Seen squarely from the front, rather than slightly from the side. */
  square: boolean;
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

  constructor(renderer: WebGLRenderer) {
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const sun = new DirectionalLight('#fff8ef', 1.75);
    sun.position.set(-0.5, 1.5, 2.6);
    sun.target.position.set(0.5, 0.5, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 9;
    sun.shadow.normalBias = 0.004;
    sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.3, far: 5.5 });
    const sky = new HemisphereLight('#ffffff', '#cdd3ce', 1.55);
    sky.position.set(0, 0, 1);
    this.scene.add(sun, sun.target, sky);

    const ground = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ color: '#22332b', opacity: 0.24 }));
    ground.position.set(0.5, 0.5, -0.016);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.camera.up.set(0, 0, 1);
  }

  resize(width: number, height: number): void {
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
  frame(points: Vector3[], square: boolean): Frame {
    const { from, across, upward } = this.axes(square ? 1 : 0);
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
      target: new Vector3().addScaledVector(across, h.centre).addScaledVector(upward, v.centre),
      distance: Math.max(h.distance, v.distance),
    };
  }

  look(a: Frame, b: Frame, mix: number): void {
    const target = a.target.clone().lerp(b.target, mix);
    const { from } = this.axes(Number(a.square) + (Number(b.square) - Number(a.square)) * mix);
    this.camera.position.copy(target).addScaledVector(from, a.distance + (b.distance - a.distance) * mix);
    this.camera.lookAt(target);
  }

  private axes(square: number): { from: Vector3; across: Vector3; upward: Vector3 } {
    const turn = this.turn - START.turn * square;
    const from = new Vector3(
      Math.sin(turn) * Math.cos(this.tilt),
      -Math.cos(turn) * Math.cos(this.tilt),
      Math.sin(this.tilt),
    );
    const across = new Vector3(Math.cos(turn), Math.sin(turn), 0);
    return { from, across, upward: from.clone().cross(across) };
  }
}
