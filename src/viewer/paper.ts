import {
  BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, FrontSide, Group, type Matrix4, Mesh,
  MeshStandardMaterial, Vector3,
} from 'three';
import { pair, seams, type Seam } from '../fold/geometry.ts';
import type { Line, Model, Point } from '../fold/types.ts';
import { Grain } from './grain.ts';

/**
 * Draws flat pieces of paper, all in one mesh, so a phone has as little to do as possible.
 * It knows nothing about which model or step it is showing.
 */
export class Paper {
  readonly group = new Group();
  readonly grain: Grain;
  private readonly faces: Mesh<BufferGeometry, MeshStandardMaterial[]>[];
  private outlines: Point[][] = [];
  private seams: Seam[] = [];

  constructor(model: Pick<Model, 'paper' | 'second' | 'width'>, grain?: number) {
    this.grain = new Grain(model, grain);
    const colours = [model.paper, ...(model.second ? [model.second] : [])];
    const look = { map: this.grain.texture, roughness: 0.95 };
    this.faces = [
      // One face casts for both. It must cast from either side, whichever way the paper is turned.
      new Mesh(new BufferGeometry(), colours.map(({ up }) => new MeshStandardMaterial({ ...look, color: new Color(up), side: FrontSide, shadowSide: DoubleSide }))),
      new Mesh(new BufferGeometry(), colours.map(({ down }) => new MeshStandardMaterial({ ...look, color: new Color(down), side: BackSide }))),
    ];
    this.faces[0].castShadow = true;
    for (const face of this.faces) {
      face.receiveShadow = true;
      face.frustumCulled = false;
      this.group.add(face);
    }
  }

  /** `curled` shades across the joins, so that strips of one curling sheet look smooth. */
  draw(outlines: Point[][], places: Matrix4[], creases: Line[], curled = false): void {
    this.grain.show(creases);
    if (outlines !== this.outlines) this.cut(outlines);
    const { position, normal } = this.faces[0].geometry.attributes as Record<string, BufferAttribute>;
    const facing = places.map((place) => new Vector3(0, 0, 1).transformDirection(place));
    let n = 0;
    const put = (v: Vector3, face: Vector3) => {
      position.setXYZ(n, v.x, v.y, v.z);
      normal.setXYZ(n, face.x, face.y, face.z);
      n += 1;
    };
    const at = ([x, y]: Point, i: number) => new Vector3(x, y, 0).applyMatrix4(places[i]);
    const soft = new Map<string, Vector3>();
    if (curled) {
      for (const { a, b, edge } of this.seams) {
        const between = facing[a].clone().add(facing[b]).normalize();
        for (const p of edge) for (const i of [a, b]) soft.set(`${i}:${p}`, between);
      }
    }
    outlines.forEach((outline, i) => outline.forEach((p) => put(at(p, i), soft.get(`${i}:${p}`) ?? facing[i])));

    // Stacked layers sit slightly apart. Bridge each fold with a small round bend, as real paper does. A fold around
    // more layers bends wider, so it hides the ones inside it. Where layers
    // step down together over the edge of a pile, only the top one shows.
    const ribbons = this.seams.map(({ a, b, edge: [p, q] }) => [at(p, a), at(q, a), at(p, b), at(q, b)]);
    const under = covered(ribbons, this.seams.map(({ a, b }) => facing[a].dot(facing[b])));
    for (const [i, { a, b, edge: [p, q] }] of this.seams.entries()) {
      const [pa, qa, pb, qb] = ribbons[i];
      if (under[i]) {
        for (let k = 0; k < 8; k++) put(pa, facing[a]);
        continue;
      }
      const inward = new Vector3(p[1] - q[1], q[0] - p[0], 0);
      const out = inward.clone().transformDirection(places[b]).sub(inward.transformDirection(places[a])).multiplyScalar(0.5);
      const apart = pb.clone().sub(pa);
      const bend = facing[a].clone().add(facing[b]).addScaledVector(out, apart.dot(facing[a]) > 0 ? -1 : 1).normalize();
      const bulge = out.multiplyScalar(apart.length() / 2);
      const pm = pa.clone().add(pb).multiplyScalar(0.5).add(bulge);
      const qm = qa.clone().add(qb).multiplyScalar(0.5).add(bulge);
      put(qa, facing[a]);
      put(pa, facing[a]);
      put(pm, bend);
      put(qm, bend);
      put(qm, bend);
      put(pm, bend);
      put(pb, facing[b]);
      put(qb, facing[b]);
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  private cut(outlines: Point[][]): void {
    this.outlines = outlines;
    this.seams = seams(outlines);
    const corners = [...outlines, ...this.seams.flatMap(({ edge: [p, q] }) => [[q, p, p, q], [q, p, p, q]])];
    const count = corners.reduce((n, o) => n + o.length, 0);
    const moving = () => new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', moving());
    geometry.setAttribute('normal', moving());
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(corners.flat(2)), 2));
    // Each sheet is drawn in its own colours.
    const edge = pair()[1][0][0];
    const second = this.faces[0].material.length > 1;
    const triangles: number[][] = [[], []];
    let first = 0;
    for (const outline of corners) {
      const mine = triangles[second && outline[0][0] > edge - 1e-6 ? 1 : 0];
      for (let i = 1; i < outline.length - 1; i++) mine.push(first, first + i, first + i + 1);
      first += outline.length;
    }
    geometry.setIndex(triangles.flat());
    geometry.addGroup(0, triangles[0].length, 0);
    if (second) geometry.addGroup(triangles[0].length, triangles[1].length, 1);
    this.faces[0].geometry.dispose();
    for (const face of this.faces) face.geometry = geometry;
  }
}

/** How far apart two joins may be, side by side, and still count as one on top of the other. */
const BESIDE = 0.0012;
/** A closed fold thinner than this doesn't stick out from under one that is half open. */
const TALL = 0.003;

/**
 * Which joins are hidden by another one in the same place, and would only fight with it over which is in front: a step
 * down under a higher step, and a closed fold inside one that is half open. Each join is given as its two ends on one
 * layer, and then on the other, with `turn` 1 where the paper runs straight on and -1 where it is folded shut.
 */
function covered(ribbons: Vector3[][], turn: number[]): boolean[] {
  const line = new Vector3(), off = new Vector3();
  const near = (v: Vector3, [p, q, r]: Vector3[], far: number) => {
    // How far from the plane of the other join is it, and is it beside that join?
    line.subVectors(q, p);
    const length = line.length();
    off.subVectors(v, p);
    const x = off.dot(line.divideScalar(length));
    if (x < -far || x > length + far) return false;
    off.addScaledVector(line, -x);
    const up = line.subVectors(r, p).normalize();
    return off.addScaledVector(up, -off.dot(up)).lengthSq() < far * far;
  };
  const reach = ribbons.map(([p, , r]) => [Math.min(p.z, r.z), Math.max(p.z, r.z)]);
  const tall = ribbons.map((_, i) => i).filter((i) => reach[i][1] - reach[i][0] > 1e-6);
  const steps = tall.filter((i) => turn[i] > 0.5), open = tall.filter((i) => Math.abs(turn[i]) < 0.5);
  const under = ribbons.map(() => false);
  for (const i of steps) {
    under[i] = steps.some((j) => reach[j][0] > reach[i][0] + 1e-6 && reach[j][1] > reach[i][1] + 1e-6 && reach[j][0] < reach[i][1]
      && ribbons[i].every((v) => near(v, ribbons[j], 1e-6)));
  }
  if (open.length) for (const i of tall) {
    if (turn[i] > -0.9 || reach[i][1] - reach[i][0] < TALL) continue;
    const over = open.filter((j) => reach[j][1] - reach[j][0] > reach[i][1] - reach[i][0] && reach[j][0] < reach[i][0] + BESIDE && reach[j][1] > reach[i][1] - BESIDE);
    // The outer join may be in several parts.
    under[i] = over.length > 0 && ribbons[i].every((v) => over.some((j) => near(v, ribbons[j], BESIDE)));
  }
  return under;
}
