// The Garden: Linnet, nought to eight. Beans on canes, sunflowers, a watering can. Nothing here is trying very hard to hurt you.
import type { BiomeDef } from './types.ts';
import { GARDEN } from '../enemies/garden.ts';
import { GARDEN_MORE } from '../enemies/garden_more.ts';
import { PROPS } from '../props.ts';
import { GARDEN_FLOOR } from '../../art/floors.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';

export const garden: BiomeDef = {
  id: 'garden', name: 'The Garden', band: 0,
  floor: GARDEN_FLOOR, mood: DEFAULT_MOOD,
  enemies: [...GARDEN, ...GARDEN_MORE], props: Object.values(PROPS),
  roster: [
    { id: 'lint', weight: 5, from: 0 },
    { id: 'moth', weight: 2.4, from: 0 },
    { id: 'snippet', weight: 2, from: 1, max: 2 },
    { id: 'pincushion', weight: 1.6, from: 1, max: 2 },
    { id: 'thimble', weight: 1.2, from: 2, max: 1 },
  ],
  elites: ['snippet', 'pincushion', 'thimble'],
  furnish: () => undefined,
  music: 'garden',
};
