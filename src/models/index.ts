import type { Model } from '../fold/types.ts';
import boat from './boat.json' with { type: 'json' };
import bomb from './bomb.json' with { type: 'json' };
import butterfly from './butterfly.json' with { type: 'json' };
import crane from './crane.json' with { type: 'json' };
import dove from './dove.json' with { type: 'json' };
import dragon from './dragon.json' with { type: 'json' };
import duck from './duck.json' with { type: 'json' };
import fortune from './fortune.json' with { type: 'json' };
import fox from './fox.json' with { type: 'json' };
import frog from './frog.json' with { type: 'json' };
import lily from './lily.json' with { type: 'json' };
import plane from './plane.json' with { type: 'json' };
import rabbit from './rabbit.json' with { type: 'json' };
import star from './star.json' with { type: 'json' };
import swan from './swan.json' with { type: 'json' };
import turtle from './turtle.json' with { type: 'json' };

/** Every model in the app, from easy to hard, by the name used in saved places and tests. */
export const models = { plane, fortune, fox, swan, boat, star, dove, duck, frog, turtle, rabbit, butterfly, crane, lily, dragon } as unknown as Record<string, Model>;

/**
 * Models that are finished but not shown. The app never loads them, and the tests still check them. To bring the water
 * bomb back, move it to the list above, between the star and the dove.
 */
export const hidden = { bomb } as unknown as Record<string, Model>;
