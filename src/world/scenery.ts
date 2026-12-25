import {
  BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, ShapeGeometry,
  Vector3,
} from 'three';

const TAU = 2 * Math.PI;
type Spot = [number, number, number];

const paper = (color: string) => new MeshStandardMaterial({ color, roughness: 0.95, side: DoubleSide, flatShading: true });

/** Flat triangles of one colour, three corners each. */
function folded(corners: Spot[], color: string): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flat(), 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, paper(color));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function lying(shape: Shape, color: string, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new ShapeGeometry(shape), paper(color));
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

/** A mountain with one crease down the front, and a pale top. */
function mountain(x: number, y: number, wide: number, high: number, color: string, lean: number): Mesh[] {
  const top: Spot = [x + lean * wide, y, high], front: Spot = [x - lean * wide * 0.5, y - wide * 0.3, 0];
  const left: Spot = [x - wide / 2, y, 0], right: Spot = [x + wide / 2, y, 0];
  // The pale paper lies just in front of the rest.
  const cut = (to: Spot, t: number): Spot => [top[0] + (to[0] - top[0]) * t, top[1] + (to[1] - top[1]) * t - 0.02, top[2] + (to[2] - top[2]) * t + 0.01];
  const tip = cut(top, 0), middle = cut(front, 0.2);
  return [
    folded([left, front, top, front, right, top], color),
    folded([cut(left, 0.3), middle, tip, middle, cut(right, 0.26), tip], '#fdf6ea'),
  ];
}

/** Three folded cones, one on the other. */
function pine(x: number, y: number, high: number, color: string): Mesh[] {
  const cones: Spot[] = [];
  for (const [from, to, wide] of [[0.06, 0.55, 0.2], [0.33, 0.8, 0.155], [0.58, 1, 0.11]]) {
    const rim = (i: number): Spot => {
      const a = (i / 8) * TAU + to * 2 + x, r = wide * high * (i % 2 ? 0.66 : 1);
      return [x + r * Math.cos(a), y + r * Math.sin(a), from * high];
    };
    for (let i = 0; i < 8; i++) cones.push(rim(i), rim(i + 1), [x, y, to * high]);
  }
  return [folded(cones, color), folded([[x - 0.014, y, 0], [x + 0.014, y, 0], [x, y, high * 0.3]], '#a9835f')];
}

/** Flat triangles that glow by themselves: neither light nor haze changes them. Each comes with its own colour. */
function bright(sides: [Spot, Spot, Spot, string][]): Mesh {
  const geometry = new BufferGeometry(), color = new Color();
  geometry.setAttribute('position', new Float32BufferAttribute(sides.flatMap(([a, b, c]) => [a, b, c].flat()), 3));
  geometry.setAttribute('color', new Float32BufferAttribute(sides.flatMap(([, , , side]) => Array(3).fill(color.set(side).toArray()).flat()), 3));
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }));
}

/** How far the sun's rays reach. Its round part has a radius of 1. */
export const RAYS = 1.42;

/** A pleated rosette with a small button, and a ring of folded rays behind it. It faces the front. */
function sun(): Group {
  const at = (r: number, a: number, y: number): Spot => [r * Math.cos(a * TAU), y, r * Math.sin(a * TAU)];
  const rays: [Spot, Spot, Spot, string][] = [], pleats: typeof rays = [], button: typeof rays = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16, tip = at(i % 2 ? 1.27 : RAYS, a, 0.1), foot = at(0.9, a, 0.1);
    rays.push([at(0.97, a - 0.027, 0.1), foot, tip, '#fac062'], [foot, at(0.97, a + 0.027, 0.1), tip, '#f3a94c']);
  }
  for (let i = 0; i < 40; i++) pleats.push([[0, 0.05, 0], at(1, i / 40, 0.05), at(1, (i + 1) / 40, 0.05), i % 2 ? '#ffd98a' : '#fbca6e']);
  for (let i = 0; i < 24; i++) button.push([[0, 0, 0], at(0.27, i / 24, 0), at(0.27, (i + 1) / 24, 0), '#ffe3a3']);
  return new Group().add(bright(rays), bright(pleats), bright(button));
}

export function stick(high: number): Mesh {
  const w = 0.011;
  return folded([[-w, 0, 0], [w, 0, 0], [w, 0, high], [-w, 0, 0], [w, 0, high], [-w, 0, high]], '#a9835f');
}

const CLOUD: [number, number][] = [
  [-1, 0], [1.05, 0], [1.2, 0.14], [1.02, 0.34], [0.72, 0.36], [0.55, 0.62], [0.18, 0.72], [-0.14, 0.5], [-0.42, 0.56], [-0.68, 0.32], [-0.98, 0.28], [-1.14, 0.12],
];

/** Where the ground ends, far away in the haze. */
export const EDGE = 34;

/** Mountains are lower on a wide screen, where there is less sky. */
const LOW = 0.8;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Scenery {
  group: Group;
  clouds: Mesh[];
  /** The sun. The world puts it where the sky is clear. */
  sun: Group;
  /** The tip of the mountain that it stands over. */
  peak: Vector3;
  /** The pond: its middle, and half its width and depth. */
  pond: { x: number; y: number; wide: number; deep: number };
}

/** Everything that was here before the first fold, cut and folded from paper. */
export function scenery(tall: number): Scenery {
  const group = new Group();
  const pond = { x: 0, y: mix(0.16, 0.2, tall), wide: mix(1.18, 0.74, tall), deep: mix(0.62, 0.86, tall) };

  const ground = new Mesh(new PlaneGeometry(60, 40), paper('#c3d3bb'));
  ground.position.y = EDGE - 20;
  ground.receiveShadow = true;
  group.add(ground);

  /** The outline of the pond, as if cut freehand, and wider sheets under it. */
  const cut = (more: number, wobble: number) => {
    const shape = new Shape();
    for (let i = 0; i < 80; i++) {
      const a = (i / 80) * TAU, w = 1 + 0.06 * Math.sin(3 * a + wobble) + 0.035 * Math.sin(5 * a + 2 * wobble);
      const x = (pond.wide * w + more) * Math.cos(a), y = (pond.deep * w + more) * Math.sin(a);
      if (i) shape.lineTo(x, y);
      else shape.moveTo(x, y);
    }
    return shape;
  };
  const { x, y } = pond;
  group.add(
    lying(cut(0.5, 2.2), '#cfdcc3', x, y, 0.0008), lying(cut(0.085, 0.6), '#f5e9cf', x, y, 0.0016),
    lying(cut(0, 0.6), '#9cc7ce', x, y, 0.0024), lying(cut(-0.15, 0.9), '#8bbac5', x, y, 0.0032),
  );
  for (const [px, py, r, open] of [[-0.72, 0.5, 0.075, 0.4], [-0.58, 0.68, 0.055, 2.4], [0.7, -0.36, 0.075, 4], [0.56, -0.52, 0.05, 1.2]]) {
    const pad = new Mesh(new CircleGeometry(r, 28, open, TAU * 0.9), paper('#86ae74'));
    pad.position.set(x + px * pond.wide, y + py * pond.deep, 0.005);
    pad.receiveShadow = true;
    group.add(pad);
  }

  const far = mix(1, 1.35, tall), near = mix(1, 0.6, tall);
  const mountains: [number, number, number, number, string, number][] = [
    [-3.6, 8.2, 4.6, 1.5, '#cddad3', 0.06], [0.3, 9, 5.4, 1.85, '#d3dfd9', -0.08], [4.2, 8.4, 4.8, 1.55, '#cad8d0', 0.1],
    [-1.9, 6, 3.2, 0.95, '#b3cab9', 0.12], [2.4, 5.8, 3.6, 1.05, '#bacfbf', -0.1], [5.9, 6.1, 3.2, 0.95, '#b0c8b6', 0.05], [-5.6, 6.2, 3.6, 1.05, '#b7ccbb', -0.06],
  ];
  for (const [mx, my, wide, high, color, lean] of mountains) group.add(...mountain(mx * mix(1, 0.72, tall), my * far, wide, high * mix(LOW, 1.2, tall), color, lean));
  const pines: [number, number, number, string][] = [
    [-2.85, 1.7, 0.86, '#77a27f'], [-2.3, 2.25, 0.66, '#8ab18c'], [-3.35, 1.15, 0.62, '#83aa88'], [-1.6, 2.75, 0.54, '#96ba96'],
    [2.9, 1.9, 0.9, '#77a27f'], [3.4, 1.3, 0.68, '#8ab18c'], [2.25, 2.5, 0.6, '#96ba96'], [1.5, 2.95, 0.46, '#a0c19e'],
    [-3.3, -0.35, 0.56, '#8ab18c'], [3.2, -0.1, 0.54, '#83aa88'],
  ];
  for (const [px, py, high, color] of pines) group.add(...pine(px * near, py * mix(1, 1.25, tall), high * mix(1, 0.85, tall), color));
  const [mx, my, wide, high, , lean] = mountains[4];
  const light = sun(), peak = new Vector3(mx * mix(1, 0.72, tall) + lean * wide, my * far, high * mix(LOW, 1.2, tall));
  group.add(light);

  // Grass and reeds stand in small bunches of folded blades.
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blades: Spot[][] = [[], []];
  const bunches: [number, number, number, number][] = [
    [x - pond.wide * 0.97, y + pond.deep * 0.35, 7, 0.27], [x - pond.wide * 0.82, y + pond.deep * 0.68, 5, 0.22], [x + pond.wide * 0.96, y + pond.deep * 0.45, 7, 0.26], [x + pond.wide * 1.06, y - pond.deep * 0.1, 5, 0.18],
    [-2.65 * near, -1.05, 5, 0.12], [2.7 * near, -1.15, 5, 0.12], [-0.4 * near, 1.4, 4, 0.11], [1.6 * near, 1.05, 4, 0.12], [-1.62 * near, 0.2, 4, 0.11], [1.35 * near, -1.4, 4, 0.1],
  ];
  for (const [bx, by, count, high] of bunches) for (let i = 0; i < count; i++) {
    const gx = bx + (random() - 0.5) * 0.19, gy = by + (random() - 0.5) * 0.1, tip: Spot = [gx + (random() - 0.5) * 0.35 * high, gy, high * (0.7 + random() * 0.6)];
    blades[i % 2].push([gx - 0.013, gy, 0], [gx, gy - 0.012, 0], tip, [gx, gy - 0.012, 0], [gx + 0.013, gy, 0], tip);
  }
  group.add(folded(blades[0], '#86ac83'), folded(blades[1], '#a0bf94'));

  const outline = new Shape();
  CLOUD.forEach(([cx, cy], i) => (i ? outline.lineTo(cx, cy) : outline.moveTo(cx, cy)));
  const clouds = ([[-3.7, 0.1, 7.2, 1.62, 2.28, 0.4], [-1.35, -1.55, 7.6, 1.5, 2.5, 0.46], [3.6, 0.6, 7, 1.5, 1.5, 0.36]] as const).map(([cx, narrow, cy, cz, high, size]) => {
    const cloud = new Mesh(new ShapeGeometry(outline), paper('#fffdf8'));
    const white = cloud.material as MeshStandardMaterial;
    white.emissive.set('#5a574e');
    white.fog = false;
    cloud.rotation.x = Math.PI / 2;
    cloud.scale.setScalar(size);
    cloud.position.set(mix(cx, narrow, tall), cy * far, mix(cz, high, tall));
    return cloud;
  });
  group.add(...clouds);
  return { group, clouds, sun: light, peak, pond };
}
