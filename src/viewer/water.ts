import { CircleGeometry, DataTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, RGBAFormat, RingGeometry, type Vector3 } from 'three';

const RINGS = 3;
/** Seconds for one ring to spread and fade. */
const SPREAD = 4.5;

/** A quiet pool with a few soft rings. */
export class Water {
  readonly group = new Group();
  private readonly pool: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly rings: Mesh<RingGeometry, MeshBasicMaterial>[];

  constructor() {
    this.pool = new Mesh(new CircleGeometry(1, 64), new MeshBasicMaterial({ color: '#8fb4bd', alphaMap: soft(), transparent: true, depthWrite: false }));
    this.rings = Array.from({ length: RINGS }, () =>
      new Mesh(new RingGeometry(0.985, 1, 96), new MeshBasicMaterial({ color: '#f3f8f6', transparent: true, depthWrite: false })));
    this.group.add(this.pool, ...this.rings);
    this.group.visible = false;
  }

  /** @param seconds since the boat was set down. Leave it out to hide the water.
   * @param boat where the model is now. The rings spread from there. */
  draw(home: Vector3, size: number, seconds?: number, boat = home): void {
    this.group.visible = seconds !== undefined;
    if (seconds === undefined) return;
    const shown = Math.min(1, seconds === 0 ? 1 : seconds / 0.8);
    this.group.position.set(home.x, home.y, size * 0.07);
    this.pool.scale.set(size * 1.15, size * 0.95, 1);
    this.pool.material.opacity = 0.62 * shown;
    this.rings.forEach((ring, i) => {
      const age = ((seconds / SPREAD + i / RINGS) % 1);
      const calm = Math.max(0, 1 - seconds / 15);
      ring.position.set(boat.x - home.x, boat.y - home.y, 0.001);
      ring.scale.set(size * (0.55 + 0.5 * age), size * (0.28 + 0.5 * age), 1);
      ring.material.opacity = 0.55 * shown * calm * Math.sin(Math.PI * age) ** 1.5;
    });
  }
}

/** Fades towards the rim, so the pool has no hard edge. */
function soft(): DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    const t = Math.min(1, Math.max(0, (1 - r) / 0.45));
    data.fill(255 * t * t * (3 - 2 * t), (y * size + x) * 4, (y * size + x) * 4 + 4);
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
