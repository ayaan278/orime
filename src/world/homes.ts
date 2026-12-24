/** Where a model lives. Across is x, away from you is y, and the pond is near the middle. */
export interface Home {
  /** Where it stands on a wide screen, and on a tall one. This is also where its sheet waits. */
  wide: [number, number];
  tall: [number, number];
  /** How big it is, as a share of the sheet it was folded from. */
  size: number;
  /** Which way it looks, in radians. */
  turn?: number;
  way?: Air | Pond | Post;
}

interface Round {
  /** Half the width and depth of its round. */
  across: number;
  deep: number;
  /** Seconds for one round, and how far along it starts. */
  long: number;
  from: number;
  /** The way its nose points when it lies on the table. */
  nose: number;
}
/** It flies rounds. */
export interface Air extends Round { is: 'air'; wide: [number, number]; tall: [number, number]; high: number }
/** It swims rounds, this deep in the water. */
export interface Pond extends Round { is: 'pond'; sink: number }
/** It turns in the wind on a stick this high. */
export interface Post { is: 'post'; high: number }

const LEFT = Math.PI, AHEAD = Math.PI / 2;

/** One home for each model that is shown. */
export const HOMES: Record<string, Home> = {
  // In the air
  plane: { wide: [1.75, -1.02], tall: [0.82, -1.5], size: 0.6, way: { is: 'air', wide: [0.2, 1.5], tall: [0.1, 2.2], across: 2.1, deep: 0.7, high: 1.1, long: 19, from: 1.1, nose: AHEAD } },
  butterfly: { wide: [-1.62, -1.0], tall: [-0.86, -1.4], size: 0.5, way: { is: 'air', wide: [-1.3, -0.62], tall: [-0.62, -1.05], across: 0.34, deep: 0.2, high: 0.5, long: 12, from: 0.4, nose: AHEAD } },
  dove: { wide: [-2.5, 0.62], tall: [-1.25, 1.45], size: 0.74, way: { is: 'air', wide: [-1.35, 1.2], tall: [-0.55, 1.9], across: 0.8, deep: 0.4, high: 0.82, long: 21, from: 2.2, nose: LEFT } },
  crane: { wide: [2.45, 0.85], tall: [1.3, 1.55], size: 0.72, way: { is: 'air', wide: [1.35, 1.25], tall: [0.55, 1.75], across: 0.8, deep: 0.4, high: 0.8, long: 25, from: 4.2, nose: LEFT } },
  dragon: { wide: [0.1, 1.5], tall: [0.05, 1.9], size: 0.95, way: { is: 'air', wide: [0, 2.0], tall: [0, 2.5], across: 1.25, deep: 0.5, high: 1.02, long: 31, from: 5.6, nose: LEFT } },
  // On the pond
  swan: { wide: [-0.42, 0.02], tall: [-0.24, 0.0], size: 0.66, way: { is: 'pond', across: 0.34, deep: 0.16, long: 38, from: 1.6, nose: LEFT, sink: 0.012 } },
  boat: { wide: [0.52, 0.4], tall: [0.28, 0.72], size: 0.66, turn: 0.18, way: { is: 'pond', across: 0.07, deep: 0.03, long: 23, from: 0, nose: 0, sink: 0.03 } },
  // On land
  fox: { wide: [1.95, 0.12], tall: [1.12, 0.2], size: 0.74, turn: -0.1 },
  rabbit: { wide: [-2.0, 0.12], tall: [-1.1, 0.32], size: 0.68, turn: 0.15 },
  duck: { wide: [-0.98, -0.72], tall: [1.04, -0.46], size: 0.52, turn: 0.35 },
  frog: { wide: [1.5, -0.5], tall: [0.54, -0.98], size: 0.6, turn: -1.1 },
  turtle: { wide: [-1.88, -0.66], tall: [-0.92, -0.92], size: 0.56, turn: -0.3 },
  lily: { wide: [-0.18, -0.86], tall: [0.0, -1.28], size: 0.5 },
  // Not animals: a fortune teller that chatters by the water, and a star that turns like a pinwheel.
  fortune: { wide: [0.66, -1.0], tall: [0.36, -1.78], size: 0.56, turn: 0.2 },
  star: { wide: [1.4, 1.12], tall: [0.82, 1.2], size: 0.62, way: { is: 'post', high: 0.62 } },
};
