import { Matrix4, Vector3 } from 'three';

/** The butterfly wakes, flies a small round, lands, and stretches its wings a few times before it rests. */
const WAKE = 1.1;
const AIR = 4.4;
const LAND = WAKE + AIR;
export const FLIGHT = LAND + 6.5;
/** How far it strays from where it stands. */
const ROAM = new Vector3(0.09, 0.05, 0.26);

const BEATS = 3.1;
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

export interface Flying {
  /** How far the wings swing, from -1 (up) to 1 (down). */
  swing: number;
  /** Where the whole butterfly is, seen from where it stands. */
  place: Matrix4;
  /** How hard the wings are working, for sound. */
  effort: number;
}

/** @param seconds since the butterfly was finished, or tapped */
export function fly(seconds: number, home: Vector3): Flying {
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
