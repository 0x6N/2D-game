// A patch's words, with the right numbers in them.
// In a patch's `text` and `matched`, whatever doubles when the patch is reinforced is written {like this}: {+0.2}, {3 paces}, {a third|two thirds}
// where the doubled form has to be spelt out. Shown at level 1 it is just the words; reinforced, the new numbers stand out in bold.

const times = (a: string, lv: number): string => a.replace(/\d+(?:\.\d+)?/g, (n) => String(Math.round(Number(n) * lv * 100) / 100));

export const say = (s: string, lv = 1): string => s.replace(/\{([^{}|]*)(?:\|([^{}]*))?\}/g, (_, a: string, b?: string) => (lv < 2 ? a : `**${b ?? times(a, lv)}**`));

/** What a patch that grows has come to so far, for PatchDef.sofar: 0.7 is `**+0.7** multiplier`, nothing is nothing. */
export const grown = (mult: number): string => (mult > 0 ? `**+${mult.toFixed(2).replace(/\.?0+$/, '')}** multiplier` : '');
