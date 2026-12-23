import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, Color } from 'three';
import { SHEET } from '../fold/geometry.ts';
import type { Line } from '../fold/types.ts';

const SIZE = 1024;

/** Repeatable noise, so the grain never shifts between steps. */
function grain(): Float32Array {
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const fine = Float32Array.from({ length: SIZE * SIZE }, () => random() - 0.5);
  const cells = 128;
  const coarse = Float32Array.from({ length: cells * cells }, () => random() - 0.5);
  const step = SIZE / cells;
  return fine.map((v, i) => {
    const x = (i % SIZE) / step;
    const y = Math.floor(i / SIZE) / step;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const c = (a: number, b: number) => coarse[((y0 + b) % cells) * cells + ((x0 + a) % cells)];
    const soft = (c(0, 0) * (1 - fx) + c(1, 0) * fx) * (1 - fy) + (c(0, 1) * (1 - fx) + c(1, 1) * fx) * fy;
    return v * 0.45 + soft * 0.55;
  });
}

let sharedGrain: Float32Array | undefined;

/** One face of the sheet: its colour, a subtle grain, and a soft mark along every crease. */
export function paperTexture(colour: string, creases: Line[]): DataTexture {
  sharedGrain ??= grain();
  const base = new Color(colour).convertLinearToSRGB();
  const shade = new Float32Array(SIZE * SIZE);
  // Marks live in the paper itself. Lines drawn on top would show through from hidden layers.
  for (const line of creases) mark(shade, line, 0.17, 1.7);
  SHEET.forEach((corner, i) => mark(shade, [corner, SHEET[(i + 1) % 4]], 0.24, 2.2));

  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const light = 1 + sharedGrain[i] * 0.07 - shade[i];
    data[i * 4] = Math.min(255, base.r * 255 * light);
    data[i * 4 + 1] = Math.min(255, base.g * 255 * light);
    data[i * 4 + 2] = Math.min(255, base.b * 255 * light);
    data[i * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function mark(shade: Float32Array, [a, b]: Line, depth: number, width: number): void {
  const reach = width * 3;
  const ax = a[0] * SIZE, ay = a[1] * SIZE, dx = b[0] * SIZE - ax, dy = b[1] * SIZE - ay;
  const length = Math.hypot(dx, dy);
  const from = (v: number) => Math.max(0, Math.floor(v - reach));
  const to = (v: number) => Math.min(SIZE - 1, Math.ceil(v + reach));
  for (let y = from(Math.min(ay, ay + dy)); y <= to(Math.max(ay, ay + dy)); y++) {
    for (let x = from(Math.min(ax, ax + dx)); x <= to(Math.max(ax, ax + dx)); x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay;
      const along = (px * dx + py * dy) / length;
      if (along < -1 || along > length + 1) continue;
      const off = Math.abs(px * dy - py * dx) / length;
      if (off > reach) continue;
      const i = y * SIZE + x;
      shade[i] = Math.max(shade[i], depth * Math.exp(-((off / width) ** 2)));
    }
  }
}
