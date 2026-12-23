import {
  BackSide, BufferGeometry, DoubleSide, Float32BufferAttribute, FrontSide, Group, Mesh, MeshStandardMaterial,
  type DataTexture,
} from 'three';
import type { Motion } from '../fold/motion.ts';
import type { Line, Model, Part } from '../fold/types.ts';
import { paperTexture } from './texture.ts';

/** Draws one step's parts. It knows nothing about which model or step it is showing. */
export class Paper {
  readonly group = new Group();
  private readonly up = new MeshStandardMaterial({ side: FrontSide, shadowSide: DoubleSide, roughness: 0.95 });
  private readonly down = new MeshStandardMaterial({ side: BackSide, roughness: 0.95 });
  private readonly textures = new Map<string, [DataTexture, DataTexture]>();
  private readonly colours: Model['paper'];
  private motion?: Motion;

  constructor(colours: Model['paper']) {
    this.colours = colours;
    this.group.matrixAutoUpdate = false;
  }

  /** Swap in the parts and crease marks of a step. */
  show(motion: Motion, creases: Line[]): void {
    [this.up.map, this.down.map] = this.faces(creases);
    if (this.motion === motion) return;
    this.motion = motion;
    this.group.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.group.clear();
    for (const part of motion.parts) this.group.add(this.build(part));
  }

  pose(t: number): void {
    this.motion?.pose(t).forEach((m, i) => {
      const piece = this.group.children[i];
      piece.matrix.copy(m);
      piece.matrixWorldNeedsUpdate = true;
    });
  }

  /** Both faces with these creases. Made once and kept. */
  faces(creases: Line[]): [DataTexture, DataTexture] {
    const key = JSON.stringify(creases);
    let pair = this.textures.get(key);
    if (!pair) {
      pair = [paperTexture(this.colours.up, creases), paperTexture(this.colours.down, creases)];
      this.textures.set(key, pair);
    }
    return pair;
  }

  private build(part: Part): Group {
    const geometry = new BufferGeometry();
    const corners = part.outline.flatMap(([x, y]) => [x, y, 0]);
    geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(part.outline.flat(), 2));
    geometry.setAttribute('normal', new Float32BufferAttribute(part.outline.flatMap(() => [0, 0, 1]), 3));
    geometry.setIndex(part.outline.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));

    const piece = new Group();
    piece.matrixAutoUpdate = false;
    for (const material of [this.up, this.down]) {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = material === this.up;
      mesh.receiveShadow = true;
      piece.add(mesh);
    }
    return piece;
  }
}
