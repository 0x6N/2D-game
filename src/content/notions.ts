// Notions: small useful things kept in a pocket. One use each.
import type { World } from '../sim/world.ts';
import type { Emb } from '../art/emb.ts';
import { Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { dist } from '../core/math.ts';

export interface NotionDef {
  id: string;
  name: string;
  text: string;
  price: number;
  icon: (e: Emb) => void;
  use: (w: World) => void;
}

export const NOTIONS: NotionDef[] = [
  {
    id: 'salts', name: 'Smelling Salts', price: 14, text: 'All pins back at once, and two seconds when nothing can touch you.',
    icon: (e) => { e.fabric(S.rect(-7, -6, 14, 20, 4), { color: 0x7fb0b8, weave: Weave.Silk, puff: 6, gloss: 1 }); e.fabric(S.rect(-4, -13, 8, 8, 2), { color: 0x9a6b3c, weave: Weave.Corduroy, puff: 3 }); e.satin(S.rect(-5, 0, 10, 8, 1), 0xf6ead2, 0, { w: 1.3 }); },
    use: (w) => { w.player.charges = w.stats.pins; w.player.iframes = Math.max(w.player.iframes, 2); w.emit({ e: 'charge', n: w.stats.pins }); },
  },
  {
    id: 'spare-spool', name: 'Spare Bobbin', price: 16, text: 'Your thread holds 6 more lunges for the rest of this square.',
    icon: (e) => { e.fabric(S.ellipse(0, 0, 14, 14), { color: 0xc6ced9, weave: Weave.Silk, puff: 5, gloss: 1 }); e.satinPath(S.ellipse(0, 0, 8, 8), 6, 0xd2332e, { w: 1.5, closed: true }); e.knot(0, 0, 3, 0x3a3148); },
    use: (w) => void (w.stats.spool += 6),
  },
  {
    id: 'lint-roller', name: 'Lint Roller', price: 18, text: 'Picks up every shot in the air, and the six nearest creatures, onto your thread.',
    icon: (e) => { e.fabric(S.rect(-14, -9, 28, 13, 5), { color: 0xe9e2d2, weave: Weave.Felt, puff: 7 }); e.satinPath(S.pts(0, 4, 0, 17), 5, 0xc23a35, { w: 1.5 }); for (let i = 0; i < 7; i++) e.line(-10 + i * 3.4, -5 + (i % 3) * 2, -8 + i * 3.4, -2 + (i % 2) * 2, 0x8d879b, { w: 1.3 }); },
    use: (w) => {
      const p = w.player, th = w.thread;
      if (th.empty) { th.begin(p.x, p.y, w.t); th.extend(p.x, p.y, p.x + 1, p.y); th.drawing = false; }
      const k = th.strokes.length - 1;
      for (const s of w.shots) if (!s.dead && !s.strung && !s.solid) { s.vx = s.vy = 0; w.catch({ ent: s, how: 'pierced', k, u: th.drawn, hx: s.x, hy: s.y, t: w.t }); }
      for (const e of w.enemies.filter((q) => !q.dead && !q.strung && !q.hidden && !q.boss && !q.yank).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y)).slice(0, 6)) {
        w.catch({ ent: e, how: 'snagged', k, u: th.drawn, hx: e.x, hy: e.y, t: w.t });
        e.stun = Math.max(e.stun, 0.5);
        w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
      }
    },
  },
  {
    id: 'mothball', name: 'Mothball', price: 14, text: 'Everything nearby is knocked back, and too disgusted to move for three seconds.',
    icon: (e) => { e.fabric(S.ellipse(0, 1, 12, 12), { color: 0xf3f0ea, weave: Weave.Felt, puff: 12, lift: 1 }); for (const k of [-6, 0, 6]) e.stem(S.curve(S.pts(k, -13, k + 2, -17, k - 1, -21)), 0xb9d2c0, { w: 1.3 }); },
    use: (w) => { for (const e of w.enemies) if (!e.boss && dist(e.x, e.y, w.player.x, w.player.y) < 270) { const t = w.toPlayer(e); e.kx -= t.x * 520; e.ky -= t.y * 520; e.stun = Math.max(e.stun, 3); } w.emit({ e: 'strike', x: w.player.x, y: w.player.y, kind: 'puff', r: 230 }); },
  },
  {
    id: 'iron-on', name: 'Iron-On Patch', price: 20, text: 'Takes half the strain off the nearest tear.',
    icon: (e) => { e.fabric(S.rect(-13, -13, 26, 26, 4), { color: 0x41608f, weave: Weave.Denim, puff: 6 }); e.blanket(S.rect(-13, -13, 26, 26, 4), 0xe9b44c, { w: 1.4 }); e.satin(S.star(0, 0, 8, 3.4, 5), 0xe9b44c, 0.3, { w: 1.4 }); },
    use: (w) => {
      const p = w.player, t = w.tears.filter((q) => q.open && !q.dead && !q.mending).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
      if (!t) return;
      const d = Math.ceil(t.strain / 2);
      t.strain -= d;
      t.flash = 1;
      w.emit({ e: 'tearHit', ent: t, amount: d, left: t.strain });
    },
  },
  {
    id: 'toffee', name: 'Treacle Toffee', price: 20, text: 'One stuffing back. Do not ask how long it has been in there.',
    icon: (e) => { e.fabric(S.rect(-9, -7, 18, 14, 4), { color: 0x9a5b2a, weave: Weave.Silk, puff: 6, gloss: 1 }); for (const s of [-1, 1]) e.satin(S.pts(s * 9, 0, s * 17, -7, s * 15, 0, s * 17, 7), 0xe9b44c, 1.57, { w: 1.4 }); },
    use: (w) => w.heal(1),
  },
  {
    id: 'tape', name: 'Sticking Plaster', price: 16, text: 'For the rest of this square, being hurt does not break your thread.',
    icon: (e) => { e.fabric(S.xf(S.rect(-16, -6, 32, 12, 6), { rot: -0.5 }), { color: 0xe3b48f, weave: Weave.Linen, puff: 5 }); e.fabric(S.xf(S.rect(-5, -4.5, 10, 9, 1), { rot: -0.5 }), { color: 0xf6ead2, weave: Weave.Linen, puff: 2 }); },
    // (First of all, so that nobody who is only good for one go a night thinks it is needed.)
    use: (w) => void w.hooks.unshift({ hurt: (_w, h) => void (h.keepThread = true) }),
  },
  {
    id: 'chalk', name: 'Tailor\'s Chalk', price: 22, text: 'Draws a line under things. The world stands nearly still for two and a half seconds.',
    icon: (e) => { e.fabric(S.pts(-13, 9, 13, 9, 9, -9, -9, -9), { color: 0xdff0fb, weave: Weave.Felt, puff: 6 }); e.run(S.pts(-15, 15, 15, 15), 0xdff0fb, { w: 1.6 }); },
    use: (w) => { for (const e of w.enemies) { e.stun = Math.max(e.stun, e.boss ? 1.2 : 2.5); } for (const s of w.shots) if (!s.strung) { s.vx *= 0.12; s.vy *= 0.12; } w.emit({ e: 'strike', x: w.player.x, y: w.player.y, kind: 'chalk', r: 420 }); },
  },
  {
    id: 'press-stud', name: 'Press Stud', price: 18, text: 'Snap. The next pull is worth double.',
    icon: (e) => { e.button(0, 0, 13, 0xc6ced9, 2, 0.3, null); e.bead(0, 0, 5, 0xe3e9f0); },
    use: (w) => { let on = true; w.hooks.push({ by: 'notion.press-stud', tally: (_w, t) => void (on && (t.final *= 2)), pull: () => void (on = false) }); },
  },
  {
    id: 'pin-paper', name: 'Paper of Pins', price: 20, text: 'Three more pins for the rest of this square.',
    icon: (e) => { e.fabric(S.rect(-14, -11, 28, 22, 2), { color: 0xc7637a, weave: Weave.Felt, puff: 3 }); for (let i = 0; i < 5; i++) { e.line(-10 + i * 5, -4, -10 + i * 5, 7, 0xe3e9f0, { w: 1.3 }); e.bead(-10 + i * 5, -5, 2, 0xe9b44c); } },
    use: (w) => { w.stats.pins += 3; w.player.charges += 3; w.emit({ e: 'charge', n: w.player.charges }); },
  },
];
export const notionById = (id: string): NotionDef | undefined => NOTIONS.find((n) => n.id === id);
