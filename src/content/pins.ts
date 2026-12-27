// Pins: small permanent comforts lent by Mr. Pomfret. Buy them once; wear up to three.
import type { Hooks } from '../sim/hooks.ts';
import type { Rgb } from '../core/color.ts';

export interface PinDef {
  id: string;
  name: string;
  text: string;
  cost: number;
  /** Not for hire: whoever has it came by it in this conversation. */
  gift?: string;
  head: Rgb;
  hooks?: () => Hooks;
  /** Changes how the night starts. */
  start?: { hp?: number; buttons?: number; notions?: number; slip?: boolean };
}

/** How many go through her coat. */
export const COAT = 3;
/** And what it costs to have one more of them held on by hand, for one night: the first, the second, the third. (By the time there is nothing left in the box worth a button, there is still tonight.) */
export const HELD: { price: number; by: string }[] = [
  { price: 400, by: 'He will hold it there himself, until morning.' },
  { price: 1200, by: 'He knows a reel who would hold another. She does not come cheap.' },
  { price: 3000, by: 'The cat would have to be asked.' },
];

export const PIN_DEFS: PinDef[] = [
  { id: 'pearl', name: 'Pearl-headed', cost: 30, head: 0xf3ead8, text: 'Set out with 25 buttons.', start: { buttons: 25 } },
  { id: 'glass', name: 'Glass-headed', cost: 60, head: 0x7fb0b8, text: 'Room for 1 more stuffing.', start: { hp: 1 } },
  { id: 'brass', name: 'Brass', cost: 90, head: 0xc9a04a, text: 'Buttons come to you from twice as far.', hooks: () => ({ stats: (s) => void (s.reach *= 2.2) }) },
  { id: 'safety', name: 'Safety', cost: 130, head: 0xb9c3cf, text: 'Once a night, coming apart leaves you with 2 stuffing instead.', hooks: () => ({}) },
  { id: 'hat', name: 'Hat Pin', cost: 130, head: 0x4a4258, text: 'The needle itself hurts: 8 to everything you go through.', hooks: () => ({ stats: (s) => void (s.prick += 6) }) },
  { id: 'drawing', name: 'Drawing Pin', cost: 170, head: 0xe9b44c, text: 'Set out with a notion in your pocket.', start: { notions: 1 } },
  { id: 'kilt', name: 'Kilt Pin', cost: 190, head: 0x8a6bb0, text: 'Things you string stay stunned twice as long.', hooks: () => ({ strung: (_w, b) => { if (b.ent.etype === 'enemy') { const e = b.ent as unknown as { stun: number }; e.stun = Math.max(e.stun, 0.8); } } }) },
  { id: 'tie', name: 'Tie Pin', cost: 220, head: 0x35598c, text: 'Set out with a Pattern Slip: one of the figures is worth half as much again, all night.', start: { slip: true } },
  { id: 'hair', name: 'Hairpin', cost: 300, head: 0x3a2a26, text: 'One more pin to lunge with.', hooks: () => ({ stats: (s) => void (s.pins += 1) }) },
  { id: 'wig', name: 'Wig Pin', cost: 240, head: 0xb98a6a, text: 'A thread knocked out of your hand lies there twice as long.', hooks: () => ({ stats: (s) => void (s.dropTime *= 2) }) },
  { id: 'quilting', name: 'Quilting Pin', cost: 340, head: 0x7f9a5c, text: 'The first tear in every square has a third less strain.', hooks: () => ({ tick: (w) => {
    const t = w.tears[0];
    if (!t || w.n['quilted']) return;
    w.n['quilted'] = 1;
    t.maxStrain = Math.ceil(t.maxStrain * 0.67);
    t.strain = Math.min(t.strain, t.maxStrain);
  } }) },
  { id: 'cloak', name: 'Cloak Pin', cost: 400, head: 0x4a6b53, text: 'After being hurt, nothing can touch you for twice as long.', hooks: () => ({ stats: (s) => void (s.hurtIframes += 1.1) }) },
  // (What he does is in src/app/night.ts, beside the Safety Pin: it is once a night, and not once a square.)
  { id: 'duck', name: 'Him with the Duck', cost: 0, gift: 'pomfret.poppedout', head: 0xf2c14e, text: 'He likes to have hold of something. Once a night, when you are hurt, he has hold of your thread.' },
];
