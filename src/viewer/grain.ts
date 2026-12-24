import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace } from 'three';
import { sheets } from '../fold/geometry.ts';
import type { Line, Model } from '../fold/types.ts';

/** Enough to look sharp up close. Paper seen from further away can have less. */
export const FINE = 1024;

/**
 * The sheet's surface: a subtle grain, with a soft mark along every crease. It is plain grey, and both faces share it,
 * so each face only adds its colour. Marks live in the paper itself, because lines drawn on top would show through
 * from hidden layers.
 */
export class Grain {
  readonly texture: DataTexture;
  private readonly plain: Uint8Array;
  private readonly data: Uint8Array<ArrayBuffer>;
  private readonly size: number;
  private marked: Line[] = [];

  constructor(model: Pick<Model, 'width' | 'second'>, size = FINE) {
    this.size = size;
    this.plain = new Uint8Array(plainPaper(size));
    for (const corners of sheets(model)) corners.forEach((corner, i) => mark(this.plain, size, [corner, corners[(i + 1) % 4]], 0.24, 2.2));
    this.data = new Uint8Array(this.plain);
    this.texture = new DataTexture(this.data, size, size, RGBAFormat);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = 8;
    this.texture.needsUpdate = true;
  }

  /** Show exactly these creases. Costs nothing when they are already there. */
  show(creases: Line[]): void {
    const kept = this.marked.every((line, i) => line === creases[i]);
    if (kept && this.marked.length === creases.length) return;
    if (!kept) this.data.set(this.plain);
    for (const line of kept ? creases.slice(this.marked.length) : creases) mark(this.data, this.size, line, 0.17, 1.7);
    this.marked = creases;
    this.texture.needsUpdate = true;
  }
}

const made = new Map<number, Uint8Array>();

/** Repeatable noise, so the grain is the same every time. Every sheet of one size starts from the same one. */
function plainPaper(size: number): Uint8Array {
  const before = made.get(size);
  if (before) return before;
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cells = 128;
  const coarse = Float32Array.from({ length: (cells + 1) ** 2 }, () => random() - 0.5);
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * cells, row = Math.floor(v), fy = v - row;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, col = Math.floor(u), fx = u - col;
      const i = row * (cells + 1) + col, j = i + cells + 1;
      const soft = (coarse[i] * (1 - fx) + coarse[i + 1] * fx) * (1 - fy) + (coarse[j] * (1 - fx) + coarse[j + 1] * fx) * fy;
      const light = 246 + ((random() - 0.5) * 0.45 + soft * 0.55) * 18;
      data.fill(light, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  made.set(size, data);
  return data;
}

/** Darken a soft line. It walks along the longer axis, so a diagonal costs no more than an edge. */
function mark(data: Uint8Array, size: number, [a, b]: Line, depth: number, wide: number): void {
  const width = (wide * size) / FINE;
  const steep = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
  const [u, v] = steep ? [1, 0] : [0, 1];
  const [p, q] = a[u] < b[u] ? [a, b] : [b, a];
  const slope = (q[v] - p[v]) / (q[u] - p[u]);
  const lean = Math.hypot(1, slope);
  const reach = Math.ceil(width * 3 * lean);
  const from = Math.max(0, Math.round(p[u] * size)), to = Math.min(size, Math.round(q[u] * size));
  for (let s = from; s < to; s++) {
    const centre = p[v] * size + (s + 0.5 - p[u] * size) * slope;
    for (let w = Math.max(0, Math.floor(centre - reach)); w <= Math.min(size - 1, centre + reach); w++) {
      const off = (w + 0.5 - centre) / lean;
      const keep = 1 - depth * Math.exp(-((off / width) ** 2));
      const i = (steep ? s * size + w : w * size + s) * 4;
      for (let k = i; k < i + 3; k++) data[k] *= keep;
    }
  }
}
