import { Matrix4, Vector3 } from 'three';
import type { Model } from '../fold/types.ts';

/** The butterfly wakes, flies a small round, lands, and stretches its wings a few times before it rests. */
const WAKE = 1.1;
const AIR = 4.4;
const LAND = WAKE + AIR;
const FLIGHT = LAND + 6.5;
/** How far it strays from where it stands. */
const ROAM = new Vector3(0.09, 0.05, 0.26);

const BEATS = 3.1;
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

export interface Living {
  /** How far the moving part swings, from -1 to 1. For wings, 1 is down. */
  swing: number;
  /** Where the whole model is, seen from where it stands. */
  place: Matrix4;
  /** How hard it is working, for sound. */
  effort: number;
}

function fly(seconds: number, home: Vector3): Living {
  const s = Math.min(FLIGHT, Math.max(0, seconds));
  const still = { swing: 0, place: new Matrix4(), effort: 0 };
  if (s <= 0 || s >= FLIGHT) return still;
  if (s < WAKE) {
    const eager = smooth(s / WAKE);
    return { ...still, swing: Math.sin((2 * Math.PI * 2 * s) / WAKE) * 0.6 * Math.min(1, (WAKE - s) * 6), effort: eager * 0.4 };
  }
  if (s < LAND) {
    const a = s - WAKE;
    const aloft = smooth(a / 0.9) * smooth((AIR - a) / 1.3);
    const beat = Math.sin(2 * Math.PI * BEATS * a);
    const round = (2 * Math.PI * a) / AIR;
    const place = new Matrix4()
      .makeTranslation(
        home.x + ROAM.x * Math.sin(round) * aloft,
        home.y + ROAM.y * Math.sin(2 * round) * aloft,
        // Each downstroke lifts the body a little.
        ROAM.z * aloft * (0.86 + 0.12 * Math.sin(round * 1.5)) - 0.012 * beat * aloft,
      )
      .multiply(new Matrix4().makeRotationZ(-0.3 * Math.sin(round) * aloft))
      .multiply(new Matrix4().makeRotationY(0.16 * Math.sin(round * 2) * aloft))
      .multiply(new Matrix4().makeTranslation(-home.x, -home.y, 0));
    return { swing: beat * (0.35 + 0.65 * aloft) * smooth((AIR - a) / 0.3) * smooth(a / 0.2), place, effort: aloft };
  }
  const rest = s - LAND;
  const stretch = Math.max(0, Math.sin((2 * Math.PI * (rest - 0.8)) / 1.9));
  return { ...still, swing: -0.45 * stretch * smooth((FLIGHT - s) / 1.2) * smooth((rest - 0.8) * 4) };
}

const VOYAGE = 16;

/** The boat settles on the water, rocks, and slowly comes to rest. */
function float(seconds: number, home: Vector3): Living {
  const s = Math.min(VOYAGE, Math.max(0, seconds));
  // One good push at the start, dying away.
  const sway = smooth(s / 0.5) * Math.exp(-s / 5.5) * smooth((VOYAGE - s) / 3);
  const roll = 0.17 * Math.sin(2.5 * s) * sway;
  const pitch = 0.075 * Math.sin(1.7 * s + 0.6) * sway;
  const turned = 0.12 * Math.sin(0.55 * s) * sway;
  const place = new Matrix4()
    .makeTranslation(home.x + 0.02 * Math.sin(0.9 * s) * sway, home.y, 0.012 * Math.sin(2.1 * s) * sway)
    .multiply(new Matrix4().makeRotationZ(turned))
    .multiply(new Matrix4().makeRotationY(pitch))
    .multiply(new Matrix4().makeRotationX(roll))
    .multiply(new Matrix4().makeTranslation(-home.x, -home.y, 0));
  return { swing: Math.sin(2.5 * s), place, effort: sway * 0.5 };
}

/** How each kind of model comes alive, and for how many seconds. */
export const LIVES: Record<Model['ending'], { long: number; at(seconds: number, home: Vector3): Living }> = {
  fly: { long: FLIGHT, at: fly },
  float: { long: VOYAGE, at: float },
  hop: { long: FLIGHT, at: fly },
  glide: { long: FLIGHT, at: fly },
};
