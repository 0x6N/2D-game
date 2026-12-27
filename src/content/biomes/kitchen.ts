// The Kitchen. (Stub: borrows the garden until it is sewn.)
import type { BiomeDef } from './types.ts';
import { garden } from './garden.ts';

export const kitchen: BiomeDef = { ...garden, id: 'kitchen', name: 'The Kitchen', band: 3, enemies: [], props: [], music: 'kitchen' };
