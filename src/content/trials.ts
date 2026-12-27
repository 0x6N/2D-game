// One Pull puzzles: everything in a single thread.
export interface PullPuzzle {
  id: string;
  name: string;
  /** Rows of cells, 160 units each: '.' void, '#' floor. */
  mask: string[];
  start: { x: number; y: number };
  /** Dummies and props to be caught. `hp` is what the single pull must be worth. */
  things: { kind: string; x: number; y: number; hp?: number }[];
  strokes: number;
  /** 0 first steps .. 4 fiendish */
  tier: number;
  hint?: string;
}

export const PUZZLES: PullPuzzle[] = [];
