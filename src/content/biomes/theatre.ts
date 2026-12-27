// The Theatre. (Stub: borrows the garden until it is sewn.)
import type { BiomeDef } from './types.ts';
import { garden } from './garden.ts';

export const theatre: BiomeDef = { ...garden, id: 'theatre', name: 'The Theatre', band: 2, enemies: [], props: [], music: 'theatre' };
