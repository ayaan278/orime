import type { Model } from '../fold/types.ts';
import boat from './boat.json' with { type: 'json' };
import butterfly from './butterfly.json' with { type: 'json' };
import crane from './crane.json' with { type: 'json' };
import dove from './dove.json' with { type: 'json' };
import duck from './duck.json' with { type: 'json' };
import fox from './fox.json' with { type: 'json' };
import frog from './frog.json' with { type: 'json' };
import star from './star.json' with { type: 'json' };
import swan from './swan.json' with { type: 'json' };

/** Every model there is, from easy to hard, by the name used in saved places and tests. */
export const models = { fox, swan, boat, star, dove, duck, frog, butterfly, crane } as unknown as Record<string, Model>;
