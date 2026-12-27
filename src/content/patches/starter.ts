// The first patches. These set the pattern for the rest: one clear sentence, one clear matched bonus,
// and always something you can feel in the hands rather than a hidden percentage.
import type { PatchDef } from '../../run/types.ts';
import { grown } from '../../run/say.ts';
import type { Enemy } from '../../sim/ents.ts';

const enemyHp = (e: { etype: string }): Enemy => e as unknown as Enemy;

export const STARTER: PatchDef[] = [
  // ------------------------------------------------------------------ cotton: catching more
  {
    id: 'extra-thread', name: 'Extra Thread', fabric: 'cotton', rarity: 'plain',
    text: 'Your thread holds 1 more stroke.', matched: 'Two more.',
    make: (c) => ({ stats: (s) => void (s.spool += (c.matched ? 2 : 1) * c.lv) }),
  },
  {
    id: 'tacky', name: 'Tacky Fingers', fabric: 'cotton', rarity: 'plain',
    text: 'Things that blunder into your thread count for three quarters instead of half.', matched: 'They count in full.',
    make: (c) => ({ stats: (s) => void (s.snagWeight += (c.matched ? 0.5 : 0.25) * c.lv) }),
  },
  {
    id: 'apron', name: 'Apron Pockets', fabric: 'cotton', rarity: 'plain',
    text: 'The first thing on every thread is worth 4 more.', matched: 'So is the last.',
    make: (c) => ({ tally: (_w, t) => {
      const b = t.thread.beads;
      if (b.length) t.chips += 4 * c.lv;
      if (c.matched && b.length > 1) t.chips += 4 * c.lv;
    } }),
  },
  {
    id: 'quilting-bee', name: 'Quilting Bee', fabric: 'cotton', rarity: 'fine',
    text: 'Pulls gain +0.03 multiplier for every square mended tonight.', matched: '+0.05 instead.',
    sofar: (_m, c) => grown(c.mended * (c.matched ? 0.05 : 0.03) * c.lv),
    make: (c) => ({ tally: (_w, t) => void (t.mult += c.night.mended * (c.matched ? 0.05 : 0.03) * c.lv) }),
  },
  // ------------------------------------------------------------------ denim: anchors and weight
  {
    id: 'double-knee', name: 'Double Knee', fabric: 'denim', rarity: 'plain',
    text: 'The anchor takes the pull three times over instead of twice.', matched: 'Four times.',
    make: (c) => ({ stats: (s) => void (s.anchor += (c.matched ? 2 : 1) * c.lv) }),
  },
  {
    id: 'rivets', name: 'Copper Rivets', fabric: 'denim', rarity: 'plain',
    text: 'Reels and buttons on your thread are worth 8 more each.', matched: 'And +0.4 multiplier each.',
    make: (c) => ({ tally: (_w, t) => {
      for (const b of t.thread.beads) if (b.ent.etype === 'prop') {
        t.chips += 8 * c.lv;
        if (c.matched) t.mult += 0.4 * c.lv;
      }
    } }),
  },
  {
    id: 'knuckles', name: 'Knuckle Down', fabric: 'denim', rarity: 'plain',
    text: 'The burst at the end of a pull is half again as wide.', matched: 'And hits for the full tally.',
    make: (c) => ({ stats: (s) => {
      s.knotRadius *= 1 + 0.5 * c.lv;
      if (c.matched) s.knotDamage = Math.max(s.knotDamage, 1);
    } }),
  },
  // ------------------------------------------------------------------ silk: lunges
  {
    id: 'slip', name: 'Slip Stitch', fabric: 'silk', rarity: 'plain',
    text: 'Lunges carry 20% further.', matched: 'And you gain a pin.',
    make: (c) => ({ stats: (s) => {
      s.lungeDist *= 1 + 0.2 * c.lv;
      if (c.matched) s.pins += 1;
    } }),
  },
  {
    id: 'nimble', name: 'Nimble', fabric: 'silk', rarity: 'plain',
    text: 'Pins come back 40% sooner.', matched: 'And you walk 15% faster.',
    make: (c) => ({ stats: (s) => {
      s.pinRegen /= 1 + 0.4 * c.lv;
      if (c.matched) s.speed *= 1.15;
    } }),
  },
  {
    id: 'featherstitch', name: 'Featherstitch', fabric: 'silk', rarity: 'fine',
    text: 'Every lunge that catches something, without a miss between, adds +0.07 multiplier to your next pull.', matched: '+0.11 each.',
    make: (c) => ({ tally: (w, t) => void (t.mult += Math.min(10, w.player.flow) * (c.matched ? 0.11 : 0.07) * c.lv) }),
  },
  // ------------------------------------------------------------------ velvet: patterns and drama
  {
    id: 'curtain-call', name: 'Curtain Call', fabric: 'velvet', rarity: 'fine',
    text: 'A pull with both a figure and a set in it is worth a quarter as much again.', matched: 'Two fifths.',
    make: (c) => ({ tally: (_w, t) => void (t.shape !== null && t.set !== null && (t.final *= 1 + (c.matched ? 0.4 : 0.25) * c.lv)) }),
  },
  {
    id: 'stage-fright', name: 'Stage Fright', fabric: 'velvet', rarity: 'plain',
    text: 'While you have 2 stuffing or less, pulls gain +1.5 multiplier.', matched: '3 stuffing or less.',
    make: (c) => ({ tally: (w, t) => void (w.player.hp <= (c.matched ? 3 : 2) && (t.mult += 1.5 * c.lv)) }),
  },
  {
    id: 'loud-shirt', name: 'Loud Shirt', fabric: 'velvet', rarity: 'plain',
    text: 'Figures are worth a quarter more.', matched: 'Two fifths more.',
    make: (c) => ({ tally: (_w, t) => void (t.shape !== null && (t.mult += t.shape.mult * (c.matched ? 0.4 : 0.25) * c.lv)) }),
  },
  // ------------------------------------------------------------------ wool: keeping warm, keeping hold
  {
    id: 'lining', name: 'Warm Lining', fabric: 'wool', rarity: 'plain',
    text: 'Enter every square with 1 layer of padding, which soaks up a hit.', matched: 'And that hit does not break your thread.',
    make: (c) => ({
      roomStart: (w) => void (w.player.shield += c.lv),
      hurt: (w, h) => void (c.matched && w.player.shield > 0 && (h.keepThread = true)),
    }),
  },
  {
    id: 'darned-elbow', name: 'Darned Elbow', fabric: 'wool', rarity: 'plain',
    text: 'Shutting a tear in a single pull has a 1 in 4 chance to give back 1 stuffing.', matched: '1 in 2.',
    make: (c) => ({ mend: (w, m) => void (m.clean && w.rng.chance((c.matched ? 0.5 : 0.25) * c.lv) && w.dropStuffing(m.tear.x, m.tear.y)) }),
  },
  {
    id: 'cold-hands', name: 'Cold Hands', fabric: 'wool', rarity: 'plain',
    text: 'Whatever you catch is chilled, and moves and attacks at half speed for 3 seconds.', matched: 'Chilled things take 30% more.',
    make: (c) => ({
      strung: (_w, b) => void (b.ent.etype === 'enemy' && (enemyHp(b.ent).chill = Math.max(enemyHp(b.ent).chill, 3 * c.lv))),
      damage: (_w, d) => void (c.matched && enemyHp(d.ent).chill > 0 && (d.amount *= 1 + 0.3 * c.lv)),
    }),
  },
  // ------------------------------------------------------------------ lace: tears, loops, shots
  {
    id: 'openwork', name: 'Openwork', fabric: 'lace', rarity: 'plain',
    text: 'Shots you string are worth 5 more each.', matched: 'And count as a creature of their own kind.',
    make: (c) => ({ tally: (_w, t) => {
      let n = 0;
      for (const b of t.thread.beads) if (b.ent.etype === 'shot') n++;
      t.chips += n * 5 * c.lv;
      if (c.matched && n > 0) t.mult += 0.3 * c.lv;
    } }),
  },
  {
    id: 'picot', name: 'Picot Edge', fabric: 'lace', rarity: 'plain',
    text: 'Every eyelet your thread is laced through is worth 2.', matched: 'And +0.08 multiplier.',
    make: (c) => ({ tally: (_w, t) => {
      const n = t.thread.laces.length;
      if (t.thread.beads.length) t.chips += n * 2 * c.lv;
      if (c.matched) t.mult += n * 0.08 * c.lv;
    } }),
  },
  {
    id: 'drawstring', name: 'Drawstring', fabric: 'lace', rarity: 'fine',
    text: 'Things caught by closing a loop round them count in full, and each adds +0.2 multiplier.', matched: '+0.35.',
    make: (c) => ({ tally: (_w, t) => void (t.ringed > 0 && ((t.mult += t.ringed * (c.matched ? 0.35 : 0.2) * c.lv), (t.chips += t.ringed * 2 * c.lv))) }),
  },
];
