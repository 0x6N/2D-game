// Registers written content. Import once, first.
import { addWords } from './words.ts';
import { HUB_A } from './text/hub_a.ts';
import { HUB_B } from './text/hub_b.ts';
import { HUB_C } from './text/hub_c.ts';
import { MEMORIES } from './text/memories.ts';
import { BUTTONS } from './text/buttons.ts';
import { KEEPSAKES } from './text/keepsakes.ts';
import { MEANT_TALK } from './meant.ts';
import { COAT_TALK } from './coats.ts';
import { LEAN_TALK } from './leans.ts';

addWords({ convos: [...HUB_A, ...HUB_B, ...HUB_C, ...MEANT_TALK, ...COAT_TALK, ...LEAN_TALK], memories: MEMORIES, buttons: BUTTONS, keepsakes: KEEPSAKES });
