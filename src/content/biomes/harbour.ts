// The Harbour. (Stub: borrows the garden until it is sewn.)
import type { BiomeDef } from './types.ts';
import { garden } from './garden.ts';

export const harbour: BiomeDef = { ...garden, id: 'harbour', name: 'The Harbour', band: 1, enemies: [], props: [], music: 'harbour' };
