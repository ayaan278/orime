import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, Group, LinearFilter, Mesh, MeshBasicMaterial,
  RGBAFormat, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
} from 'three';
import type { Grip, Guide } from '../fold/guide.ts';

/** Sizes on screen, in CSS pixels. They hold at every zoom and angle. */
const INK = 3.2;
const EDGE = 2;
const HEAD = { length: 15, width: 15 };
const DASH = { on: 8, off: 6 };
const GLOW = 54;
/** Nudges the drawing towards the eye, clear of the paper it lies on. */
const CLEAR = 0.006;

/**
 * Arrows, dashed fold lines and glowing grips. They live in the same space as the paper, so they turn with it, but
 * they always face the eye and keep their size.
 */
export class Guides {
  readonly group = new Group();
  private readonly edge = new Strokes('#fffaf0', 10);
  private readonly ink = new Strokes('#21302a', 11);
  private readonly glows: Sprite[] = [];
  private readonly glow = new SpriteMaterial({ map: glowTexture(), transparent: true, depthTest: false, depthWrite: false });

  constructor() {
    this.group.add(this.edge.mesh, this.ink.mesh);
  }

  /**
   * @param grips where each grip is right now
   * @param pixel the size of one CSS pixel at the paper
   * @param shown from 0 (hidden) to 1
   */
  draw(guide: Guide, grips: Vector3[], eye: Vector3, pixel: number, shown: number): void {
    this.group.visible = shown > 0.01;
    if (!this.group.visible) return;
    this.edge.start();
    this.ink.start();
    for (const line of guide.lines) this.dashes(line, eye, pixel);
    for (const path of arrowPaths(guide, eye, pixel)) this.arrow(path, guide.arrow === 'open-again', eye, pixel);
    this.edge.finish(shown * 0.92);
    this.ink.finish(shown);

    this.glow.opacity = shown;
    while (this.glows.length < grips.length) {
      const sprite = new Sprite(this.glow);
      sprite.renderOrder = 12;
      this.glows.push(sprite);
      this.group.add(sprite);
    }
    this.glows.forEach((sprite, i) => {
      sprite.visible = i < grips.length;
      if (sprite.visible) sprite.position.copy(grips[i]);
      sprite.scale.setScalar(GLOW * pixel);
    });
  }

  private dashes([a, b]: [Vector3, Vector3], eye: Vector3, pixel: number): void {
    const length = a.distanceTo(b);
    const beat = (DASH.on + DASH.off) * pixel;
    const count = Math.max(1, Math.round((length + DASH.off * pixel) / beat));
    const step = (length + DASH.off * pixel) / count;
    const at = (d: number) => a.clone().lerp(b, Math.min(1, d / length));
    for (let i = 0; i < count; i++) {
      this.stroke([at(i * step), at(i * step + step - DASH.off * pixel)], eye, pixel, 2.6, 1.4);
    }
  }

  private arrow(path: Vector3[], both: boolean, eye: Vector3, pixel: number): void {
    const length = HEAD.length * pixel;
    const end = back(path, length * 0.9);
    const body = both ? back(end.body.slice().reverse(), length * 0.8) : undefined;
    this.stroke(body ? body.body : end.body, eye, pixel, INK, EDGE);
    this.head(end.tip, end.from, eye, pixel);
    if (body) this.head(body.tip, body.from, eye, pixel);
  }

  /** Drawn square to the eye, so a head never thins out, whichever way its arrow runs. */
  private head(tip: Vector3, from: Vector3, eye: Vector3, pixel: number): void {
    const view = eye.clone().sub(tip).normalize();
    const along = tip.clone().sub(from);
    along.addScaledVector(view, -along.dot(view)).normalize();
    const base = tip.clone().addScaledVector(along, -HEAD.length * pixel);
    const across = along.clone().cross(view).multiplyScalar((HEAD.width / 2) * pixel);
    this.ink.triangle(tip, base.clone().add(across), base.clone().sub(across), eye);
    const grow = EDGE * pixel;
    const wide = across.clone().setLength(across.length() + grow * 1.6);
    const low = base.clone().addScaledVector(along, -grow);
    this.edge.triangle(tip.clone().addScaledVector(along, grow * 2), low.clone().add(wide), low.clone().sub(wide), eye);
  }

  private stroke(path: Vector3[], eye: Vector3, pixel: number, width: number, edge: number): void {
    this.ink.ribbon(path, eye, (width / 2) * pixel, 0);
    this.edge.ribbon(path, eye, (width / 2 + edge) * pixel, edge * pixel);
  }
}

/** Where the arrows go. Each follows the path the paper itself will take, kept a little lower. */
function arrowPaths(guide: Guide, eye: Vector3, pixel: number): Vector3[][] {
  const { arrow, grips } = guide;
  switch (arrow) {
    case 'over': {
      // When everything heads for one point, stop short, so the arrows don't pile up there.
      const meeting = grips.length > 1 && grips[0].path.at(-1)!.distanceTo(grips[1].path.at(-1)!) < 0.05;
      // Where four arrows meet, each stops well short, so their heads stay apart.
      return grips.map((g) => trim(flatter(g, eye), 24 * pixel, meeting && guide.lines.length > 2 ? 0.3 * g.path[0].distanceTo(g.path.at(-1)!) : 10 * pixel));
    }
    case 'inside': return grips.map((g) => trim(arc(g), 24 * pixel, 8 * pixel));
    case 'open-again': return grips.map((g) => trim(flatter(g, eye), 24 * pixel, (grips.length > 2 ? 24 : grips.length > 1 ? 14 : 8) * pixel));
    case 'open': return grips.map((g) => trim(g.path, 24 * pixel, 4 * pixel));
    case 'behind': return hooks(guide);
    case 'turn': return grips.map((g) => loop(g, guide));
  }
}

/** The paper's own path, kept lower and bowed a little to one side, so it reads as a curve from every angle. */
function flatter({ path }: Grip, eye: Vector3): Vector3[] {
  const from = path[0], to = path.at(-1)!;
  const floor = Math.min(from.z, to.z);
  const aside = new Vector3(from.y - to.y, to.x - from.x, 0);
  // Bow away from the eye, the way its height already bends it on screen.
  if (aside.dot(from.clone().sub(eye).setZ(0)) < 0) aside.negate();
  return path.map((p, i) => p.clone()
    .setZ(floor + (p.z - floor) * 0.5)
    .addScaledVector(aside, 0.13 * Math.sin((Math.PI * i) / (path.length - 1))));
}

/** A low bow from where a point is to where it will be. */
function arc({ path }: Grip): Vector3[] {
  const from = path[0], to = path.at(-1)!;
  const high = 0.35 * from.distanceTo(to);
  return path.map((_, i) => {
    const u = i / (path.length - 1);
    return from.clone().lerp(to, u).add(new Vector3(0, 0, high * Math.sin(Math.PI * u)));
  });
}

/** Arrows that go round behind the model. They reach past the paper, so the view has to leave room for them. */
export function hooks({ arrow, grips, lines, centre }: Guide): Vector3[][] {
  return arrow === 'behind' ? grips.map((g, i) => hook(g, lines[i] ?? lines[0], centre)) : [];
}

/** Round the outer edge and away behind. It stops where the paper would hide it. */
function hook({ path }: Grip, [a, b]: [Vector3, Vector3], centre: Vector3): Vector3[] {
  const edge = path[0];
  const line = b.clone().sub(a).normalize();
  const out = edge.clone().sub(a);
  out.addScaledVector(line, -out.dot(line)).setZ(0);
  // A small flap gets a small arrow, and it always runs along the model, not off it.
  let size = Math.min(1, Math.max(0.35, out.length() / 0.25));
  out.normalize();
  // One that comes towards the viewer looks longer than it is.
  if (out.y < -0.5) size *= 0.6;
  if (centre.clone().sub(edge).dot(line) < -0.01) line.negate();
  return Array.from({ length: 33 }, (_, i) => {
    const u = i / 32;
    const angle = Math.PI * (0.95 - 1.08 * u);
    return edge.clone()
      .addScaledVector(out, size * (0.03 + 0.13 * Math.cos(angle)))
      .addScaledVector(line, size * (0.07 + 0.24 * u))
      .setZ(edge.z + size * (0.02 + 0.13 * Math.sin(angle)));
  });
}

/** The folder's sign for turning over: across the model, with a loop in the middle. */
function loop({ path }: Grip, { centre, width }: Guide): Vector3[] {
  const along = path.at(-1)!.clone().sub(path[0]).setZ(0).normalize();
  const wide = Math.min(0.66, width * 0.7);
  return Array.from({ length: 61 }, (_, i) => {
    const u = i / 60;
    const x = wide * (u - 0.5) + wide * 0.27 * Math.sin(2 * Math.PI * u);
    return centre.clone().addScaledVector(along, x).setZ(centre.z + 0.03 + wide * 0.27 * (1 - Math.cos(2 * Math.PI * u)));
  });
}

/** Cut a length off each end of a path. */
function trim(path: Vector3[], start: number, end: number): Vector3[] {
  const total = path.reduce((sum, p, i) => sum + (i ? p.distanceTo(path[i - 1]) : 0), 0);
  const fit = Math.min(1, (total * 0.5) / (start + end));
  return back(back(path, end * fit).body.reverse(), start * fit).body.reverse();
}

/** Step back from the end of a path. */
function back(path: Vector3[], length: number): { body: Vector3[]; from: Vector3; tip: Vector3 } {
  const tip = path.at(-1)!;
  const body = path.slice();
  let left = length;
  while (body.length > 1) {
    const last = body.pop()!;
    const d = last.distanceTo(body.at(-1)!);
    if (d >= left) {
      body.push(last.clone().lerp(body.at(-1)!, d ? left / d : 0));
      break;
    }
    left -= d;
  }
  return { body, from: body.at(-1)!, tip };
}

function acrossFrom(along: Vector3, at: Vector3, eye: Vector3): Vector3 {
  const across = along.clone().cross(eye.clone().sub(at));
  return across.lengthSq() > 1e-12 ? across.normalize() : new Vector3(1, 0, 0);
}

/** Flat strokes in one colour, rebuilt whenever they are drawn. */
class Strokes {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly points = new Float32Array(9 * 4000);
  private used = 0;

  constructor(colour: string, order: number) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.points, 3).setUsage(DynamicDrawUsage));
    this.mesh = new Mesh(geometry, new MeshBasicMaterial({ color: colour, side: DoubleSide, transparent: true, depthWrite: false }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }

  start(): void {
    this.used = 0;
  }

  finish(opacity: number): void {
    this.mesh.geometry.setDrawRange(0, this.used / 3);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.material.opacity = opacity;
  }

  triangle(a: Vector3, b: Vector3, c: Vector3, eye: Vector3): void {
    if (this.used + 9 > this.points.length) return;
    for (const p of [a, b, c]) {
      const near = eye.clone().sub(p).setLength(CLEAR).add(p);
      this.points.set([near.x, near.y, near.z], this.used);
      this.used += 3;
    }
  }

  ribbon(path: Vector3[], eye: Vector3, half: number, longer: number): void {
    const line = path.filter((p, i) => i === 0 || p.distanceToSquared(path[i - 1]) > 1e-12);
    if (line.length < 2) return;
    const last = line.length - 1;
    const sides = line.map((p, i) => {
      const along = line[Math.min(last, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize();
      const across = acrossFrom(along, p, eye).multiplyScalar(half);
      const centre = p.clone().addScaledVector(along, i === 0 ? -longer : i === last ? longer : 0);
      return [centre.clone().add(across), centre.clone().sub(across)];
    });
    for (let i = 0; i < last; i++) {
      this.triangle(sides[i][0], sides[i][1], sides[i + 1][0], eye);
      this.triangle(sides[i + 1][0], sides[i][1], sides[i + 1][1], eye);
    }
  }
}

/** A warm light with a small bright ring, for a corner that wants to be picked up. */
function glowTexture(): DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const band = (centre: number, width: number) => Math.min(1, Math.max(0, (width - Math.abs(d - centre)) * 28));
      const halo = Math.max(0, 1 - d) ** 1.6 * 0.85;
      const disc = Math.min(1, Math.max(0, (0.25 - d) * 28));
      const ring = band(0.27, 0.045);
      const mix = (glow: number, white: number, ink: number) => glow + (white - glow) * disc + (ink - glow) * ring * (1 - disc * 0.6);
      const i = (y * size + x) * 4;
      data[i] = mix(255, 255, 33);
      data[i + 1] = mix(196, 250, 48);
      data[i + 2] = mix(64, 236, 42);
      data[i + 3] = 255 * Math.max(halo, disc, ring);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
