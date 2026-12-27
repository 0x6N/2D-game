// Where each picture comes apart. The numbers count stitches and pieces of cloth in the order they were sewn (see cut() in keepsake.ts).
import type { Cut } from './keepsake.ts';

export const CUTS: Record<string, Record<string, Cut>> = {
  bicycle: { gate: [[0, 212]], back: [[212, 341]], fore: [[341, 453]], grass: [[1040, 1074]], bars: [[925, 1040]] },
};
