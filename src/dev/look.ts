// Looks at pictures on the cloth of their own district: whole, small, in five stages, or from very near.
import { Renderer, DEFAULT_MOOD, type Mood } from '../gfx/renderer.ts';
import { Cloth } from '../gfx/cloth.ts';
import { Emb, Print, Weave, unfinished } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { MOTIFS, STAGES } from '../art/motifs/index.ts';
import { GARDEN_FLOOR, type Cloth as Q, type FloorPalette } from '../art/floors.ts';
import { HARBOUR_FLOOR, HARBOUR_MOOD } from '../art/floors_harbour.ts';
import { THEATRE_FLOOR, THEATRE_MOOD } from '../art/floors_theatre.ts';
import { KITCHEN_FLOOR, KITCHEN_MOOD } from '../art/floors_kitchen.ts';
import { shade } from '../core/color.ts';
import { embBounds } from '../gfx/atlas.ts';
import { Snapshots } from '../gfx/snapshot.ts';

const PLACE: Record<string, [FloorPalette, Mood]> = { garden: [GARDEN_FLOOR, DEFAULT_MOOD], harbour: [HARBOUR_FLOOR, HARBOUR_MOOD], theatre: [THEATRE_FLOOR, THEATRE_MOOD], kitchen: [KITCHEN_FLOOR, KITCHEN_MOOD] };
const homeOf = (id: string): string => (PLACE[id.split('.')[0]!] ? id.split('.')[0]! : 'kitchen');
interface Item { id: string; stage: number; x: number; y: number; s: number; home: string; g: number }

let R: Renderer | null = null;
/** mode: rows | sheet | cloths | big | near:x,y,k */
export const look = (canvas: HTMLCanvasElement, ids: string[], mode: string): string => {
  const items: Item[] = [], info: string[] = [];
  let cell = 190, cols = 1, rows = 1, ppu = 1;
  const counts = (id: string): void => { const r = MOTIFS[id]; if (!r) { info.push(`${id}: NOT DRAWN`); return; } const e = new Emb(5); r(e); const b = embBounds(e); info.push(`${id}: ${e.n} stitches, ${e.ops.filter((o) => o.t === 'f').length} pieces, box ${b.x0.toFixed(0)},${b.y0.toFixed(0)} to ${b.x1.toFixed(0)},${b.y1.toFixed(0)}`); };
  ids.forEach(counts);
  if (mode === 'rows') {
    cols = 7; rows = ids.length;
    ids.forEach((id, j) => { for (let i = 1; i <= STAGES; i++) items.push({ id, stage: i, x: i - 1, y: j, s: 1, home: homeOf(id), g: j }); items.push({ id, stage: STAGES, x: 5, y: j, s: 1, home: homeOf(id), g: j + 2 }); items.push({ id, stage: STAGES, x: 6, y: j, s: 0.42, home: homeOf(id), g: j + 1 }); });
  } else if (mode === 'cloths') {
    cols = 6; rows = ids.length * 2;
    ids.forEach((id, j) => { for (let i = 0; i < 12; i++) items.push({ id, stage: STAGES, x: i % 6, y: j * 2 + Math.floor(i / 6), s: 1, home: homeOf(id), g: i }); });
  } else {
    cols = Math.min(ids.length, 5); rows = Math.ceil(ids.length / cols);
    if (ids.length <= 4) { cols = ids.length; rows = 1; }
    ids.forEach((id, i) => items.push({ id, stage: STAGES, x: i % cols, y: Math.floor(i / cols), s: 1, home: homeOf(id), g: i }));
  }
  const W = cols * cell, H = rows * cell;
  const near = mode.startsWith('near:') ? mode.slice(5).split(',').map(Number) : null;
  R ??= new Renderer(canvas, 2.25);
  const r = R;
  r.resize(canvas.width, canvas.height);
  r.viewH = Math.max(H, (W * canvas.height) / canvas.width);
  r.cam.x = 0; r.cam.y = 0; r.cam.zoom = 1;
  if (near) { r.cam.x = near[0]!; r.cam.y = near[1]!; r.cam.zoom = near[2]!; }
  ppu = (canvas.height / r.viewH) * r.cam.zoom;
  const place = PLACE[homeOf(ids[0]!)]!;
  r.mood = { ...place[1], vignette: 0 };
  // One square of cloth for each picture, from the calm ones of its own floor.
  const fl = new Emb(3, 4000);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const it = items.find((q) => q.x === i && q.y === j) ?? items[0]!, pal = PLACE[it.home]![0], q: Q = pal.ground[it.g % pal.ground.length]!, x0 = i * cell - W / 2, y0 = j * cell - H / 2;
    fl.fabric(S.rect(x0, y0, cell, cell), { color: q.color, weave: q.weave ?? Weave.Linen, print: q.print ?? Print.None, color2: q.color2 ?? q.color, color3: q.color3 ?? q.color2 ?? q.color, scale: q.scale ?? 20, puff: 30, lift: 0.42, shadow: 0, pitch: 1.9, worn: 0.12, gloss: q.weave === Weave.Silk ? 0.7 : 0.12, angle: 0 });
    fl.run(S.rect(x0 + 1, y0 + 1, cell - 2, cell - 2), pal.quilting, { w: 1.9, len: 6.5, gap: 4.2, gloss: 0.3, closed: true });
  }
  void shade;
  const floor = r.bakeFloor(fl, -W / 2, -H / 2, W, H, Math.min(2.4, ppu));
  const cloth = new Cloth(r.gl, -W / 2 - 40, -H / 2 - 40, W + 80, H + 80);
  const k = Math.max(1, ppu / 2.25);
  r.atlas.reset();
  for (const it of items) if (MOTIFS[it.id]) r.atlas.define(`m/${it.id}/${it.stage}`, unfinished(MOTIFS[it.id]!, it.stage / STAGES), k);
  r.beginMaterials();
  r.drawFloor(floor, cloth, 0, new Float32Array(64), 0);
  for (const it of items) if (MOTIFS[it.id]) r.batch.draw(`m/${it.id}/${it.stage}`, (it.x + 0.5) * cell - W / 2, (it.y + 0.5) * cell - H / 2, { sx: it.s, glow: 0.06 });
  r.batch.flush(r.camVec());
  r.finish();
  floor.target.dispose();
  cloth.dispose();
  return info.join('\n');
};
/** On the cream card of a keepsake, or in the record book, as the page shows it. */
export const card = (ids: string[], ppu: number): string => {
  const c = document.createElement('canvas'), r = R ?? (R = new Renderer(document.getElementById('c') as HTMLCanvasElement, 2.25)), sn = new Snapshots(r.gl, r.stitch);
  const pics = ids.filter((i) => MOTIFS[i]).map((id) => sn.bake(`c.${id}`, MOTIFS[id]!, ppu, [-94, -94, 94, 94]));
  c.width = pics.length * Math.round(188 * ppu); c.height = Math.round(188 * ppu);
  const g = c.getContext('2d')!;
  g.fillStyle = '#f3e6cf'; g.fillRect(0, 0, c.width, c.height);
  pics.forEach((p, i) => g.drawImage(p, i * Math.round(188 * ppu), 0));
  return c.toDataURL('image/png');
};
Object.assign(globalThis, { look, card });
