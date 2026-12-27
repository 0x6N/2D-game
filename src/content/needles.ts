// Needles do not hit harder. They change the geometry of the line you draw.
import type { Hooks } from '../sim/hooks.ts';

export interface NeedleDef {
  id: string;
  name: string;
  text: string;
  how: string;
  /** Buttons to unlock in the hub (0 = owned from the start). */
  cost: number;
  hooks: Hooks;
}

export const NEEDLES: NeedleDef[] = [
  { id: 'sharp', name: 'The Sharp', cost: 0, text: 'A good plain needle. Goes where you point it.', how: 'Straight lunges. Nothing up its sleeve.', hooks: {} },
  {
    id: 'twin', name: 'Twin Needle', cost: 60, text: 'Two needles on one shank, for hems.', how: 'Every lunge sews a second line beside the first. The second line catches; only the first one draws.',
    hooks: { stats: (s) => { s.twin = 62; s.lungeDist *= 0.88; } },
  },
  {
    id: 'hook', name: 'Crochet Hook', cost: 140, text: 'Not a needle, and touchy about it.', how: 'The first thing each lunge goes through comes with you to where you stop.',
    hooks: { stats: (s) => { s.hook = true; s.lungeDist *= 0.94; s.beadWeight *= 1.1; } },
  },
  {
    id: 'curved', name: 'Upholstery Needle', cost: 240, text: 'Curved, for getting round the back of things.', how: 'Lunges bend toward your aim while you fly, and carry further. Two can close a loop.',
    hooks: { stats: (s) => { s.curve = 15; s.lungeDist *= 1.42; s.lungeTime *= 1.42; s.pins = 3; } },
  },
  {
    id: 'machine', name: 'Machine Needle', cost: 350, text: 'Fell out of the Singer. Has never slowed down.', how: 'Each lunge is three quick stitches, and you may turn between them.',
    hooks: { stats: (s) => { s.steps = 3; s.lungeDist *= 1.24; s.lungeTime *= 1.3; s.spool -= 1; } },
  },
  {
    id: 'bodkin', name: 'The Bodkin', cost: 480, text: 'Blunt, heavy, for threading elastic through a waistband.', how: 'Wide, slow lunges that shove what they catch. Everything pierced weighs a fifth more. Its thread holds 6 lunges.',
    hooks: { stats: (s) => { s.pierceRadius = 20; s.shove = 430; s.beadWeight *= 1.2; s.lungeTime *= 1.2; s.lungeDist *= 0.9; s.spool -= 1; } },
  },
  {
    id: 'darner', name: 'Darning Needle', cost: 620, text: 'Long-eyed and patient. Has done a lot of socks.', how: 'Wherever you stop, a little darn catches everything close by.',
    hooks: { stats: (s) => { s.darn = 66; s.snagWeight += 0.25; s.lungeDist *= 0.92; } },
  },
];
