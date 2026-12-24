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
  /** How far the last step is done. A frog presses its spring together again before it jumps. */
  shape?: number;
  /** It is on its way out of sight, or back. The camera doesn't follow. */
  away?: true;
}

function fly(seconds: number, home: Vector3): Living {
  const s = Math.min(FLIGHT, Math.max(0, seconds));
  const still = { swing: 0, place: new Matrix4() };
  if (s <= 0 || s >= FLIGHT) return still;
  if (s < WAKE) {
    return { ...still, swing: Math.sin((2 * Math.PI * 2 * s) / WAKE) * 0.6 * Math.min(1, (WAKE - s) * 6) };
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
    return { swing: beat * (0.35 + 0.65 * aloft) * smooth((AIR - a) / 0.3) * smooth(a / 0.2), place };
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
  return { swing: Math.sin(2.5 * s), place };
}

/** One jump, in seconds: press down, fly, land and settle. */
const PRESS = 0.55;
const LEAP = 0.62;
const JUMP = 1.75;
/** Away, round, back home, and round again. How far each jump goes, how high, and how far it turns. */
const JUMPS = [
  { to: 1, high: 0.3, turn: 0 },
  { to: 1, high: 0.2, turn: Math.PI },
  { to: 0, high: 0.3, turn: Math.PI },
  { to: 0, high: 0.2, turn: 2 * Math.PI },
];
const FAR = 0.34;

/** The frog presses down, jumps away, turns round in the air, and comes home. */
function hop(seconds: number, home: Vector3): Living {
  const s = Math.min(JUMP * JUMPS.length, Math.max(0, seconds));
  if (s <= 0 || s >= JUMP * JUMPS.length) return { swing: 0, place: new Matrix4() };
  const n = Math.floor(s / JUMP);
  const now = s - n * JUMP;
  const to = JUMPS[n], from = JUMPS[n - 1] ?? { to: 0, turn: 0 };
  const air = Math.min(1, Math.max(0, (now - PRESS) / LEAP));
  const landed = now - PRESS - LEAP;
  const high = to.high * 4 * air * (1 - air);
  const gone = from.to + (to.to - from.to) * air;
  // Nose up on the way up, and level again just before it lands.
  const nose = 0.5 * Math.sin(2 * Math.PI * Math.min(1, air)) * (1 - air);
  const place = new Matrix4()
    .makeTranslation(home.x, home.y + FAR * gone, high)
    .multiply(new Matrix4().makeRotationZ(from.turn + (to.turn - from.turn) * smooth(air)))
    .multiply(new Matrix4().makeRotationX(nose))
    .multiply(new Matrix4().makeTranslation(-home.x, -home.y, 0));
  const shape = landed > 0 ? 1 - 0.45 * Math.exp(-landed * 9) * Math.sin(Math.min(Math.PI, landed * 16))
    : air > 0 ? 1 : 1 - 0.75 * smooth(now / 0.4) * (1 - smooth((now - PRESS + 0.06) / 0.06));
  return { swing: air > 0 && landed < 0 ? -1 : 1, place, shape };
}

const BEATING = 7.5;

/** The crane beats its wings slowly, and rises a little with each stroke, as when someone pulls its tail. */
function flap(seconds: number, home: Vector3): Living {
  const s = Math.min(BEATING, Math.max(0, seconds));
  const busy = smooth(s / 1) * smooth((BEATING - s) / 1.8);
  const swing = Math.sin(2 * Math.PI * 1.15 * s) * busy;
  const place = new Matrix4()
    .makeTranslation(home.x, home.y, 0.035 * busy * (1 - Math.cos(2 * Math.PI * 1.15 * s - 0.6)))
    .multiply(new Matrix4().makeRotationY(-0.09 * busy * Math.sin(2 * Math.PI * 1.15 * s - 0.9)))
    .multiply(new Matrix4().makeTranslation(-home.x, -home.y, 0));
  return { swing, place };
}

const WALK = 7;
const STEPS = 14;
const ROUND = 0.2;

/** The duck waddles once around and comes back to where it stood. */
function waddle(seconds: number, home: Vector3): Living {
  const s = Math.min(WALK, Math.max(0, seconds));
  if (s <= 0 || s >= WALK) return { swing: 0, place: new Matrix4() };
  // It sets off gently and slows down before it stops.
  const gone = s / WALK - Math.sin((2 * Math.PI * s) / WALK) / (2 * Math.PI);
  const busy = smooth(s / 0.8) * smooth((WALK - s) / 0.8);
  const turned = -2 * Math.PI * gone;
  const step = Math.sin(Math.PI * STEPS * gone);
  const place = new Matrix4()
    // It faces left and turns to its right, so the middle of the round lies behind it.
    .makeTranslation(home.x - ROUND * Math.sin(-turned), home.y + ROUND * (1 - Math.cos(turned)), 0.012 * Math.abs(step) * busy)
    .multiply(new Matrix4().makeRotationZ(turned))
    .multiply(new Matrix4().makeRotationX(0.13 * step * busy))
    .multiply(new Matrix4().makeTranslation(-home.x, -home.y, 0));
  return { swing: step, place };
}

const SWIM = 11;
const LOOP = 0.17;

/** Once around in `long` seconds, setting off gently and slowing down before the end. Facing left, it turns to its right. */
function round(seconds: number, long: number, radius: number, home: Vector3): { gone: number; busy: number; at: Matrix4 } {
  const s = Math.min(long, Math.max(0, seconds));
  const gone = s / long - Math.sin((2 * Math.PI * s) / long) / (2 * Math.PI);
  const turned = -2 * Math.PI * gone;
  const at = new Matrix4()
    .makeTranslation(home.x - radius * Math.sin(-turned), home.y + radius * (1 - Math.cos(turned)), 0)
    .multiply(new Matrix4().makeRotationZ(turned));
  return { gone, busy: smooth(s / 1.2) * smooth((long - s) / 1.6), at };
}
const back = (home: Vector3) => new Matrix4().makeTranslation(-home.x, -home.y, 0);

/** The swan swims once around the pool, rocking a little. */
function glide(seconds: number, home: Vector3): Living {
  const { busy, at } = round(seconds, SWIM, LOOP, home);
  const place = at
    .multiply(new Matrix4().makeTranslation(0, 0, 0.006 * Math.sin(2.6 * seconds) * busy))
    .multiply(new Matrix4().makeRotationY(0.035 * Math.sin(2.1 * seconds) * busy))
    .multiply(new Matrix4().makeRotationX(0.03 * Math.sin(1.6 * seconds) * busy))
    .multiply(back(home));
  return { swing: 0, place };
}

const SOAR = 8;

/** The dove takes off, flies once around with a few beats at a time, and lands where it stood. */
function soar(seconds: number, home: Vector3): Living {
  const s = Math.min(SOAR, Math.max(0, seconds));
  const { busy, at } = round(s, SOAR, 0.24, home);
  const high = 0.3 * smooth(s / 2.4) * smooth((SOAR - s) / 2.6);
  // Beats hard to climb and to land, and rests its wings in between.
  const beat = busy * (0.55 + 0.45 * Math.cos((4 * Math.PI * s) / SOAR));
  const swing = -Math.sin(2 * Math.PI * 1.9 * s) * beat;
  const place = at
    .multiply(new Matrix4().makeTranslation(0, 0, high + 0.02 * high * swing))
    .multiply(new Matrix4().makeRotationX(-0.28 * smooth(high / 0.3)))
    .multiply(new Matrix4().makeRotationY(0.16 * Math.sin((2 * Math.PI * s) / SOAR) * smooth(high / 0.1)))
    .multiply(back(home));
  return { swing, place };
}

const PLAY = 5.2;

/** The fox wags its tail, looks one way and the other, and gives a small hop. */
function wag(seconds: number, home: Vector3): Living {
  const s = Math.min(PLAY, Math.max(0, seconds));
  const busy = smooth(s / 0.4) * smooth((PLAY - s) / 0.9);
  const swing = Math.sin(2 * Math.PI * 1.7 * s) * busy;
  const look = 0.3 * Math.sin((2 * Math.PI * s) / PLAY) * busy;
  const air = (s - 2.35) / 0.42;
  const hop = air > 0 && air < 1 ? 0.07 * 4 * air * (1 - air) : 0;
  const place = new Matrix4()
    .makeTranslation(home.x, home.y, hop)
    .multiply(new Matrix4().makeRotationZ(look))
    .multiply(back(home));
  return { swing, place };
}

const THROW = 5.5;

/** The star spins up from the table, sails out and comes back like a boomerang. */
function spin(seconds: number, home: Vector3): Living {
  const s = Math.min(THROW, Math.max(0, seconds));
  const gone = s / THROW - Math.sin((2 * Math.PI * s) / THROW) / (2 * Math.PI);
  const high = smooth(s / 1.1) * smooth((THROW - s) / 1.3);
  const out = Math.sin(Math.PI * gone) ** 2;
  const place = new Matrix4()
    .makeTranslation(home.x + 0.07 * Math.sin(2 * Math.PI * gone) * high, home.y + 0.17 * out, 0.12 * high)
    .multiply(new Matrix4().makeRotationX(0.32 * high * Math.cos(2 * Math.PI * gone)))
    .multiply(new Matrix4().makeRotationZ(-2 * Math.PI * 7 * gone))
    .multiply(back(home));
  return { swing: 0, place };
}

/** The plane leaves the table, flies off over the far edge, and comes back in from behind you. */
const OFF = 2.1;
const BACK = 2.9;
const FAR_OFF = 4.4;
function sail(seconds: number, home: Vector3): Living {
  const s = Math.min(OFF + BACK, Math.max(0, seconds));
  const out = s < OFF;
  // Away, it speeds up. Coming back, it slows down until it stands still. `left` runs from 0 at home to 1 out of sight.
  const left = out ? (s / OFF) ** 2 : ((OFF + BACK - s) / BACK) ** 2;
  const y = (out ? 1 : -1) * FAR_OFF * left;
  const air = smooth(left * 9);
  const sway = air * Math.sin(out ? 2.2 * s : 1.9 * (OFF + BACK - s));
  // The nose comes up as it leaves, and again just before it lands.
  const nose = out ? 0.34 * air : 0.2 * air + 0.16 * smooth(left * 40) * (1 - smooth(left * 5));
  const place = new Matrix4()
    .makeTranslation(home.x + 0.1 * sway, home.y + y, (out ? 0.1 * air + 1.5 * left ** 1.2 : 0.06 * air + 0.5 * left))
    .multiply(new Matrix4().makeRotationZ(-0.06 * sway))
    .multiply(new Matrix4().makeRotationX(nose))
    .multiply(new Matrix4().makeRotationY(0.22 * sway))
    .multiply(back(home));
  return { swing: 0.6 * air * Math.sin(17 * s), place, ...(Math.abs(y) > 0.3 ? { away: true } : {}) };
}

const SNAPS = 6;
const SNAP = 0.62;

/** The fortune teller opens one way and then the other, as when someone counts to your number. */
function snap(seconds: number, home: Vector3): Living {
  const long = SNAPS * SNAP;
  const s = Math.min(long, Math.max(0, seconds));
  const n = Math.min(SNAPS - 1, Math.floor(s / SNAP));
  // Quick to open, a short wait, and quick to close.
  const open = smooth(((s - n * SNAP) / SNAP) * 2.6) * smooth((1 - (s - n * SNAP) / SNAP) * 2.6);
  const busy = smooth(s / 0.3) * smooth((long - s) / 0.3);
  const place = new Matrix4()
    .makeTranslation(home.x, home.y, 0.05 * busy + 0.015 * open)
    .multiply(new Matrix4().makeRotationX(0.12 * busy))
    .multiply(back(home));
  return { swing: open * (n % 2 ? -1 : 1), place };
}

/** How high the water bomb is thrown each time, and how many quarter turns it makes on the way. */
const THROWS = [{ high: 0.44, turns: 4 }, { high: 0.22, turns: 2 }, { high: 0.1, turns: 2 }, { high: 0.03, turns: 0 }];
const FALL = 2.6;
/** The middle of the cube, above the table. */
const HALF = 0.125;
const flights = THROWS.map(({ high }) => 2 * Math.sqrt((2 * high) / FALL));

/** The water bomb is tossed up, tumbles, and bounces until it lies still. */
function bounce(seconds: number, home: Vector3): Living {
  const long = flights.reduce((a, b) => a + b, 0);
  let s = Math.min(long, Math.max(0, seconds));
  if (s >= long || s <= 0) return { swing: 0, place: new Matrix4() };
  const n = flights.findIndex((_, i) => s < flights.slice(0, i + 1).reduce((a, b) => a + b, 0));
  s -= flights.slice(0, n).reduce((a, b) => a + b, 0);
  const p = s / flights[n];
  const before = THROWS.slice(0, n).reduce((a, t) => a + t.turns, 0);
  const turned = ((before + THROWS[n].turns * p) * Math.PI) / 2;
  // On its edge it is taller, so it is never let down into the table.
  const high = Math.max(HALF + THROWS[n].high * 4 * p * (1 - p), HALF * (Math.abs(Math.cos(turned)) + Math.abs(Math.sin(turned))));
  const place = new Matrix4()
    .makeTranslation(home.x, home.y, high)
    .multiply(new Matrix4().makeRotationX(-turned))
    .multiply(new Matrix4().makeTranslation(-home.x, -home.y, -HALF));
  return { swing: 0, place };
}

/** Once around takes this many pairs of steps, and each step this many seconds. */
const PAIRS = 16;
const PACE = 0.42;
/** How far it swings round on the inner foot, and back on the outer one. Once around, that makes one full turn. */
const OUTER = -0.08;
const INNER = (2 * Math.PI) / PAIRS - OUTER;
/** Where a front foot stands, seen from the middle of the turtle, and how far the others come off the table. */
const FOOT = { aside: 0.251, ahead: 0.223 };
const LEAN = 0.085;
/** Left, right, left, right. It starts and ends in the middle of a stride, so it comes back to where it stood. */
const TREADS = Array.from({ length: 2 * PAIRS + 1 }, (_, i) => ({ side: i % 2 ? -1 : 1, turn: i % 2 ? OUTER : i === 0 || i === 2 * PAIRS ? INNER / 2 : INNER }));

/**
 * The turtle walks a slow round. With stiff paper legs it goes the way you would walk it by hand: it leans on one front
 * foot, swings round on it, sets the others down, and leans on the next. The foot it leans on never slides.
 */
function crawl(seconds: number, home: Vector3): Living {
  const long = TREADS.length * PACE;
  const s = Math.min(long, Math.max(0, seconds));
  if (s <= 0 || s >= long) return { swing: 0, place: new Matrix4() };
  const n = Math.min(TREADS.length - 1, Math.floor(s / PACE)), now = s / PACE - n;
  const place = new Matrix4().makeTranslation(home.x, home.y, 0);
  const lift = Math.sin(Math.PI * now) ** 2;
  TREADS.slice(0, n + 1).forEach(({ side, turn }, i) => {
    // It looks towards you, so its left is on your right.
    const foot = new Vector3(side * FOOT.aside, -FOOT.ahead, 0);
    place.multiply(new Matrix4().makeTranslation(foot)).multiply(new Matrix4().makeRotationZ(i < n ? turn : turn * smooth(now)));
    // It leans over the foot, so that the far hind foot comes up the most.
    if (i === n) place.multiply(new Matrix4().makeRotationAxis(new Vector3(0.79, side * 0.61, 0), LEAN * lift));
    place.multiply(new Matrix4().makeTranslation(foot.negate()));
  });
  return { swing: -TREADS[n].side * lift, place: place.multiply(back(home)) };
}

const SWOOP = 9;

/** The dragon beats its wings slowly, climbs, sweeps once around with its wings held wide, and settles down again. */
function swoop(seconds: number, home: Vector3): Living {
  const s = Math.min(SWOOP, Math.max(0, seconds));
  const { gone, busy, at } = round(s, SWOOP, 0.2, home);
  const high = 0.34 * smooth(s / 2.8) * smooth((SWOOP - s) / 2.8);
  // Heavy beats to climb and to land. In between it glides, wings a little raised.
  const glide = smooth((gone - 0.3) * 7) * smooth((0.7 - gone) * 7);
  const beat = Math.sin(2 * Math.PI * 1.25 * s);
  const swing = busy * (beat * (1 - 0.85 * glide) - 0.25 * glide);
  const place = at
    .multiply(new Matrix4().makeTranslation(0, 0, high - 0.03 * beat * smooth(high / 0.1) * (1 - glide)))
    .multiply(new Matrix4().makeRotationX(-0.34 * glide - 0.1 * smooth(high / 0.3)))
    .multiply(new Matrix4().makeRotationY(0.14 * Math.sin(2 * Math.PI * gone) * smooth(high / 0.1)))
    .multiply(back(home));
  return { swing, place };
}

const BLOOM = 6.5;

/** The flower closes to a bud, waits a moment, and opens again. */
function bloom(seconds: number): Living {
  const s = Math.min(BLOOM, Math.max(0, seconds));
  const shut = smooth(s / 1.9) * (1 - smooth((s - 2.3) / 2.4));
  // It opens a little too wide at first, and settles.
  const wide = smooth((s - 4) / 0.8) * (1 - smooth((s - 4.8) / 1.7));
  return { swing: 0.75 * wide * (1 - shut) - shut, place: new Matrix4() };
}

/** How each kind of model comes alive, and for how many seconds. */
export const LIVES: Record<Model['ending'], { long: number; at(seconds: number, home: Vector3): Living }> = {
  fly: { long: FLIGHT, at: fly },
  float: { long: VOYAGE, at: float },
  waddle: { long: WALK, at: waddle },
  hop: { long: JUMP * JUMPS.length, at: hop },
  flap: { long: BEATING, at: flap },
  glide: { long: SWIM, at: glide },
  soar: { long: SOAR, at: soar },
  wag: { long: PLAY, at: wag },
  spin: { long: THROW, at: spin },
  sail: { long: OFF + BACK, at: sail },
  snap: { long: SNAPS * SNAP, at: snap },
  bounce: { long: flights.reduce((a, b) => a + b, 0), at: bounce },
  crawl: { long: TREADS.length * PACE, at: crawl },
  bloom: { long: BLOOM, at: bloom },
  swoop: { long: SWOOP, at: swoop },
};
