// Shapes for everything that is written rather than programmed.

export type NpcId = 'pomfret' | 'agnes' | 'reel' | 'inch' | 'tin' | 'cat' | 'unwin' | 'wick';
/** 'narr' is unspoken narration, shown in italics. */
export type Speaker = NpcId | 'pocket' | 'narr';

export type Range = readonly [min: number, max?: number];

/** All conditions must hold. Omit what does not matter. */
export interface Cond {
  /** Nights already played (0 on the very first evening). */
  nights?: Range;
  /** Full nights: how often the last square has been reached. */
  full?: Range;
  /** Words sewn into the last square (0-5). */
  words?: Range;
  /** Furthest seam ever crossed (0-4). */
  best?: Range;
  /** Seams crossed last night. */
  last?: Range;
  /** Something that was holding a seam last night, and was talked out of it: a boss id. */
  beat?: string;
  /** How last night ended. */
  end?: 'fell' | 'dawn' | 'finished';
  /** What finished you off last night: creature or boss id. */
  by?: string | readonly string[];
  /** Best single pull last night. */
  pull?: Range;
  /** Conversations that must have been heard already. */
  after?: string | readonly string[];
  /** Like `after`, but not on the same evening: for things that somebody else has just remarked on. */
  later?: string;
  /** ...or must not have been. */
  before?: string | readonly string[];
  needle?: string;
  thread?: string;
  /** What she is wearing over the coat now (content/coats.ts). */
  coat?: string;
  /** Hits taken last night. */
  hurt?: Range;
  /** Story finished. */
  done?: boolean;
  /** Nights played since it was: 0 on the morning after. */
  since?: Range;
  /** Something at a seam has said it leaning on another word (content/leans.ts). */
  leant?: boolean;
  /** Whether the first thing she met last night was somebody other than the scarecrow. */
  moved?: boolean;
}

/** A plain string is spoken by the conversation's owner. */
export type Line = string | readonly [who: Speaker, text: string];

export interface Convo {
  id: string;
  who: NpcId;
  when?: Cond;
  /** Default 1. Story beats use 5+, reactions to last night 3, idle chat 1. */
  weight?: number;
  /** May be heard more than once (short barks only). */
  again?: boolean;
  lines: readonly Line[];
}

export interface Memory {
  id: string;
  /** 0 garden, 1 harbour, 2 theatre, 3 kitchen */
  band: 0 | 1 | 2 | 3;
  /** What is embroidered on the square: a small, drawable thing. */
  motif: string;
  /** One line. */
  line: string;
}

export interface ButtonStory {
  id: string;
  /** Look. */
  color: number;
  holes: 2 | 4;
  /** 7 shirt .. 16 overcoat */
  size: number;
  /** What it came off. */
  off: string;
  /** Two or three sentences, told by the button. */
  story: string;
  /** Not to be found until the story is over. */
  late?: boolean;
}

export interface KeepsakeChoice {
  label: string;
  /** Shown after choosing. */
  result: string;
  /**
   * Effects, applied in order. Vocabulary: hp+N hp-N buttons+N buttons-N notion:random slip:random slip:<pattern>
   * patch:reinforce patch:random patch:lose clock+N clock-N maxhp+N maxhp-N thread:random needle:random curse:<rule> nothing
   */
  effects: readonly string[];
  /** Needs at least this many buttons. */
  cost?: number;
}
export interface Keepsake {
  id: string;
  band?: 0 | 1 | 2 | 3;
  title: string;
  /** Embroidered picture for the card. */
  motif: string;
  text: string;
  choices: readonly KeepsakeChoice[];
}
