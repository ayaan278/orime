import {
  DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  Vector3, type WebGLRenderer,
} from 'three';

const CENTRE = new Vector3(0.5, 0.5, 0.06);
/** Points the camera must always keep in view: the sheet's corners, and the top of a flap standing upright. */
const KEEP_IN_VIEW = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0.5, 0.5], [1, 0.5, 0.5]].map((p) => new Vector3(...p));
const START = { turn: -0.28, tilt: 0.92 };

/** Light, ground and camera. The ground is only a shadow, so the page's own colour shows through. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(26, 1, 0.5, 20);
  private turn = START.turn;
  private tilt = START.tilt;

  constructor(renderer: WebGLRenderer) {
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const sun = new DirectionalLight('#fff8ef', 1.75);
    sun.position.set(-0.5, 1.5, 2.6);
    sun.target.position.copy(CENTRE);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 9;
    sun.shadow.normalBias = 0.004;
    sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 5 });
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
    this.place();
  }

  /** Look around the paper. Amounts are in radians. */
  orbit(turn: number, tilt: number): void {
    this.turn += turn;
    this.tilt = Math.min(1.5, Math.max(0.15, this.tilt + tilt));
    this.place();
  }

  resetView(): void {
    Object.assign(this, START);
    this.place();
  }

  /** Back the camera off until everything fits, whatever the screen's shape. */
  private place(): void {
    const from = new Vector3(
      Math.sin(this.turn) * Math.cos(this.tilt),
      -Math.cos(this.turn) * Math.cos(this.tilt),
      Math.sin(this.tilt),
    );
    const fits = (distance: number) => {
      this.camera.position.copy(CENTRE).addScaledVector(from, distance);
      this.camera.lookAt(CENTRE);
      this.camera.updateMatrixWorld();
      return KEEP_IN_VIEW.every((p) => {
        const q = p.clone().project(this.camera);
        return Math.abs(q.x) < 0.88 && Math.abs(q.y) < 0.9;
      });
    };
    let near = 1, far = 14;
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2;
      if (fits(mid)) far = mid;
      else near = mid;
    }
    fits(far);
  }
}
