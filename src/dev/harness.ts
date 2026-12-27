// The one harness for looking at the game from outside: rooms, bosses, single creatures. Driven by tools/film.mjs.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import { Bot, BOTS } from '../sim/bot.ts';
import { DT, noInput } from '../sim/types.ts';
import { Renderer } from '../gfx/renderer.ts';
import { registerArt } from '../art/registry.ts';
import { WorldView } from '../view/worldview.ts';
import { BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../content/index.ts';
import { buildBoss, buildWorld, makeRoom } from '../run/rooms.ts';
import type { BiomeId } from '../content/biomes/types.ts';
import { NEEDLES } from '../content/needles.ts';
import { threadById } from '../content/threads.ts';
import type { Hooks } from '../sim/hooks.ts';
import { boxWorld } from '../content/box.ts';
import { BOX_FLOOR } from '../art/box.ts';
import { BOX_MOOD } from '../app/scenes/box.ts';
import { STAGES, defineMotif } from '../art/motifs/index.ts';
import { DRESS, inDress } from '../art/coats.ts';
import { dollArm, dollBody, dollHead, dollKnot, dollLeg, dollNeedle } from '../art/doll.ts';
import { Rig, drawDoll } from '../view/rigs.ts';
import { Emb } from '../art/emb.ts';
import { bindingIcon } from '../art/bindings.ts';
import { place } from '../art/box.ts';
import { patchIcon } from '../art/icons.ts';
import { FABRIC } from '../art/fabrics.ts';
import { Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { shade } from '../core/color.ts';
import { TITLE_FLOOR } from '../art/floors.ts';

export interface FilmOpts {
  /** room | boss | zoo */
  kind: string;
  id: string;
  seed: number;
  skill: string;
  d: number;
  needle: string;
  thread: string;
  patches: string;
  zoom: number;
  /** 0..1 how mended the floor already looks */
  mended: number;
  hp: number;
}

export const demoInput = noInput();
/** Staged moments: id=star|basket|snowflake|fallen|loop|breath. A few creatures and a fixed list of lunges. */
const demo = (o: FilmOpts): World => {
  const w = new World(new Arena(['########', '########', '########', '########', '########'], 160), o.seed, ENEMIES);
  w.autoClear = false;
  const R = 124, star = Array.from({ length: 6 }, (_, i) => [Math.cos(-Math.PI / 2 + (i * 4 * Math.PI) / 5) * R, Math.sin(-Math.PI / 2 + (i * 4 * Math.PI) / 5) * R] as [number, number]);
  const paths: Record<string, [number, number][]> = {
    star, fallen: star.slice(0, 4),
    snowflake: [[-118, 10], [118, -10], [70, 96], [-60, -104], [-70, 100], [60, -100]],
    basket: [[-50, -118], [-50, 118], [50, 118], [50, -118], [118, -50], [-118, -50], [-118, 50], [118, 50]],
    loop: [[-130, 60], [90, 80], [110, -120], [-60, -110], [-40, 110]],
  };
  const p = paths[o.id] ?? star;
  w.player.x = w.player.px = p[0]![0];
  w.player.y = w.player.py = p[0]![1];
  if (o.id === 'breath') {
    // A tear drawing breath with company all round it: film from about a second in.
    w.player.x = w.player.px = -190;
    w.player.y = w.player.py = 120;
    w.breath = 96;
    for (let i = 0; i < 9; i++) w.spawn(i % 4 === 3 ? 'moth' : 'lint', Math.cos(i * 0.7) * 170, Math.sin(i * 0.7) * 170);
    w.addTear({ x: 0, y: 0, ang: 0.5, eyelets: 4, strain: 300, opensAt: 0, brood: ['lint', 'lint', 'snippet', 'moth'], every: 2.4, cap: 20, gust: 5, first: 0.8 });
    return w;
  }
  const ids = ['lint', 'lint', 'moth', 'lint', 'snippet', 'lint', 'lint'];
  for (let i = 0; i + 1 < p.length; i++) {
    const e = w.spawn(ids[i % ids.length]!, (p[i]![0] + p[i + 1]![0]) / 2, (p[i]![1] + p[i + 1]![1]) / 2);
    e.stun = 99;
  }
  if (o.id === 'loop') for (const [x, y] of [[0, -20], [30, 20], [-10, 40]] as const) w.spawn('lint', x, y).stun = 99;
  w.addTear({ x: 250, y: 60, ang: 1.3, eyelets: 4, strain: 300, swatch: o.id === 'fallen' || o.id === 'loop' ? 'cross' : (o.id as 'star') });
  let k = 1, t = 0.4;
  w.script = (function* (): Generator<void, void, void> {
    while (k < p.length) {
      if (w.t > t && w.player.state === 'free' && w.player.landT <= 0) {
        const [x, y] = p[k]!, d = Math.hypot(x - w.player.x, y - w.player.y);
        w.player.charges = 3;
        w.player.aim = Math.atan2(y - w.player.y, x - w.player.x);
        Object.assign(demoInput, { ax: x - w.player.x, ay: y - w.player.y, lunge: d > 50, reach: d, assist: 0 });
        if (d <= 50) {
          w.player.x = x;
          w.player.y = y;
        }
        k++;
        t = w.t + 0.22;
      }
      yield;
    }
    if (o.id === 'fallen') {
      const end = w.t + 0.3;
      while (w.t < end) yield;
      w.hurt(1, w.player.x + 20, w.player.y);
    }
    while (true) yield;
  })();
  return w;
};

export const makeWorld = (o: FilmOpts): World => {
  let w: World;
  if (o.kind === 'motifs' || o.kind === 'icons' || o.kind === 'coats') {
    const b = new World(new Arena(['########', '########', '########', '########', '########'], 160), 1, ENEMIES);
    b.autoClear = false;
    b.player.x = b.player.px = 9000;
    return b;
  }
  if (o.kind === 'demo') return demo(o);
  if (o.kind === 'box') return boxWorld(['pomfret', 'agnes', 'reel', 'inch', 'tin', 'cat', 'unwin', 'wick']);
  if (o.kind === 'boss') w = buildBoss(BOSSES.get(o.id)!, o.d, o.seed, ENEMIES, Number((o as { lean?: number }).lean ?? 0));
  else if (o.kind === 'zoo') {
    w = new World(new Arena(['#######', '#######', '#######', '#######'], 160), o.seed, ENEMIES);
    w.autoClear = false;
    const ids = o.id.split(',');
    ids.forEach((id, i) => w.spawn(id, (i - (ids.length - 1) / 2) * 170, -60));
    w.player.y = w.player.py = 210;
  } else {
    const b = BIOMES[(o.id as BiomeId) || 'garden'];
    const spec = makeRoom(o.seed, 'patch', o.d, roomSource(b));
    w = buildWorld(spec, ENEMIES, PROP_DEFS, b.furnish);
  }
  const hooks: Hooks[] = [NEEDLES.find((n) => n.id === o.needle)?.hooks ?? {}, threadById(o.thread).hooks()];
  for (const p of o.patches.split(',').filter(Boolean)) {
    const [id, m] = p.split('+');
    const def = PATCHES.get(id!);
    if (def) hooks.push(def.make({ matched: m !== undefined, lv: 1, mem: {}, night: { buttons: 50, mended: o.d, clock: 200, count: () => 3, hp: 6 } }));
  }
  w.hooks = [...w.hooks, ...hooks];
  w.applyStats();
  w.player.charges = w.stats.pins;
  if (o.hp > 0) w.player.hp = o.hp;
  for (const h of w.hooks) h.roomStart?.(w);
  return w;
};

export const start = (canvas: HTMLCanvasElement, o: FilmOpts): void => {
  const r = new Renderer(canvas, 2.25);
  r.resize(canvas.width, canvas.height);
  if (o.zoom) r.viewH = 610 / o.zoom;
  registerArt(r.atlas);
  const w = makeWorld(o);
  const biome = o.kind === 'room' ? BIOMES[(o.id as BiomeId) || 'garden'] : o.kind === 'boss' ? BIOMES[(['garden', 'harbour', 'theatre', 'kitchen', 'kitchen'] as BiomeId[])[BOSSES.get(o.id)!.band]!] : BIOMES.garden;
  const boss = o.kind === 'boss' ? BOSSES.get(o.id)! : null;
  r.mood = { ...(o.kind === 'box' ? BOX_MOOD : boss?.mood ?? biome.mood) };
  const v = new WorldView(r, w, o.kind === 'box' ? BOX_FLOOR : o.kind === 'motifs' || o.kind === 'icons' || o.kind === 'coats' ? { ...TITLE_FLOOR, scatterCount: 0 } : boss?.floor ?? biome.floor, o.seed & 0xffff);
  v.faded = o.kind === 'box' ? 0 : 1 - o.mended;
  if (o.kind === 'box') v.fixedCam = { x: 0, y: -30, zoom: 0.92 };
  // Contact sheets: id=<comma list>. Pictures on mended cloth, icons on their felt disc and map square.
  if (o.kind === 'motifs' || o.kind === 'icons') {
    v.faded = 0;
    const ids = o.id.split(',').filter(Boolean), motif = o.kind === 'motifs', gx = motif ? 210 : 158, cols = Math.min(ids.length, motif ? 5 : 7), rows = Math.ceil(ids.length / cols);
    for (const id of ids) {
      if (motif) defineMotif(r.atlas, id);
      else if (id.startsWith('binding.')) r.atlas.define(`sheet/${id}`, (e) => {
        e.fabric(S.rect(-60, -60, 120, 120, 5), { color: 0xf0e2c6, weave: Weave.Linen, puff: 6, lift: 0.5, shadow: 0.3 });
        const one = new Emb(7);
        bindingIcon(id.slice(8))(one);
        place(e, one, 0, 0, 0, 1.9);
      });
      else r.atlas.define(`sheet/${id}`, (e) => {
        const f = PATCHES.get(id)?.fabric ?? 'cotton', look = FABRIC[f];
        e.fabric(S.rect(-74, -74, 148, 148, 5), { ...look.cloth, puff: 24, lift: 0.62, shadow: 0.35 });
        e.fabric(S.ellipse(0, -4, 38, 38), { color: shade(look.dark, 0.02), weave: Weave.Felt, puff: 9, lift: 0.8, shadow: 0.55 });
        e.stem(S.ellipse(0, -4, 35, 35), look.thread, { w: 1.6, closed: true });
        patchIcon(id)?.(e, 0, -4, 1);
      });
    }
    v.fixedCam = { x: 0, y: 0, zoom: Math.min(610 / (rows * gx + 10), 1084 / (cols * gx + 10)) };
    v.ground = (b) => ids.forEach((id, i) => {
      const x = ((i % cols) - (cols - 1) / 2) * gx, y = (Math.floor(i / cols) - (rows - 1) / 2) * gx, n = motif ? `motif/${id}/${STAGES}` : `sheet/${id}`;
      if (r.atlas.has(n)) b.draw(n, x, y);
    });
  }
  // Pocket in everything she owns, from the front and from behind.
  if (o.kind === 'coats') {
    v.faded = 0;
    const ids = o.id ? o.id.split(',') : ['', ...Object.keys(DRESS)], g = new Rig(), parts = { head: dollHead, headB: (e: Emb) => dollHead(e, true), knot: dollKnot, body: dollBody, bodyB: (e: Emb) => dollBody(e, true), arm: dollArm, leg: dollLeg, needle: dollNeedle };
    for (const id of ids) for (const [n, f] of Object.entries(parts)) r.atlas.define(`c_${id}/${n}`, (e) => inDress(id, () => f(e)), 3);
    const cols = Math.min(3, ids.length), rows = Math.ceil(ids.length / cols), gx = 104, gy = 76;
    v.fixedCam = { x: 0, y: 0, zoom: Math.min(610 / (rows * gy + 6), 1084 / (cols * gx)) };
    v.ground = (b) => ids.forEach((id, i) => {
      const x = ((i % cols) - (cols - 1) / 2) * gx, y = (Math.floor(i / cols) - (rows - 1) / 2) * gy;
      for (const back of [false, true]) drawDoll(g, b, { x: x + (back ? 22 : -22), y: y + 6, aim: back ? -1.3 : 0.5, face: 1, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1, set: `c_${id}`, bare: true }, {});
    });
  }
  const th = threadById(o.thread);
  v.threadColor = th.color;
  v.threadGlow = th.glow;
  const bot = o.skill === 'none' ? null : new Bot(BOTS[o.skill]!, o.seed), still = noInput();
  let owed = 0;
  const step = (dt: number, draw: boolean): string => {
    const n = Math.round(dt / DT);
    for (let i = 0; i < n; i++) {
      const asked = demoInput.lunge;
      w.step(bot ? bot.update(w) : o.kind === 'demo' ? demoInput : still);
      if (asked) demoInput.lunge = false;
      v.consume(w.events);
      w.events.length = 0;
    }
    owed += dt;
    if (draw) {
      // Catch the cosmetics up in coarse steps after a stretch without drawing.
      while (owed > 0.05) {
        v.advance(0.05);
        owed -= 0.05;
      }
      v.frame(1, owed);
      owed = 0;
    }
    return `t${w.t.toFixed(2)} hp${w.player.hp} beads${w.thread.beads.length} foes${w.enemies.length} boss${w.boss ? `${w.boss.hp}/${w.boss.max}` : '-'} ${w.cleared ? 'CLEARED' : ''} atlas[${r.atlas.usage}]`;
  };
  const g = globalThis as unknown as Record<string, unknown>;
  g['stepGame'] = step;
  g['world'] = w;
};
(globalThis as unknown as { startFilm: typeof start }).startFilm = start;
