import type { Model } from '../fold/types.ts';
import boat from './boat.json' with { type: 'json' };
import butterfly from './butterfly.json' with { type: 'json' };
import crane from './crane.json' with { type: 'json' };
import duck from './duck.json' with { type: 'json' };
import frog from './frog.json' with { type: 'json' };

/** Every model there is, from easy to hard, by the name used in saved places and tests. */
export const models = { boat, duck, frog, butterfly, crane } as unknown as Record<string, Model>;
