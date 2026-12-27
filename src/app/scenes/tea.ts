// A cup of tea the size of a bath.
import type { App } from '../app.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import type { Beat } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { PlaceScene } from './place.ts';
import { Emb } from '../../art/emb.ts';
import { FULL, INNER, SEAT, TIN, type TeaPlace, WARE, type Ware, on } from '../../art/places/tea.ts';
import { FOOT, SHEET, TABLES } from '../../art/places/tea_tables.ts';
import { patchFace } from '../tonight.ts';
import { clamp01, lerp } from '../../core/math.ts';

/** How big she is, beside the sizes she is sewn at. */
const K = 2.95;

interface Setting {
  mood: Mood;
  /** Where the cup is, across. */
  cup: number;
  tin: readonly [x: number, y: number];
  lid: readonly [x: number, y: number, rot: number];
  /** How much the tin has been through. */
  age: 0 | 1 | 2 | 3;
  /** Where the coat hangs, from the middle of the cup's mouth. */
  coat: readonly [x: number, y: number];
  boots: readonly [x: number, y: number];
  /** Ten buttons, wherever there was room. */
  dish: readonly number[];
}
const M = (o: Partial<Mood>): Mood => ({ ...DEFAULT_MOOD, ...o });
const SETTINGS: Record<TeaPlace, Setting> = {
  garden: {
    mood: M({ ambient: 0x8a80be, ambientK: 0.5, key: 0xffb87e, keyK: 0.86, keyDir: [-0.82, -0.3, 0.52], void0: 0x2c2c38, void1: 0x3f3d48, lift: [0.004, 0, 0.012], gain: [1.05, 1, 0.95], sat: 1.08, contrast: 1.06, vignette: 0.42, bloom: 0.36 }),
    cup: 12, tin: [-226, 62], lid: [-262, 22, -0.09], age: 0, coat: [184, 14], boots: [-128, 146],
    dish: [18, 187, 41, 192, 63, 184, 84, 188, 104, 178, 30, 177, 52, 176, 74, 174, 122, 170, 95, 166],
  },
  harbour: {
    mood: M({ ambient: 0xa3bcb8, ambientK: 0.56, key: 0xffe4b4, keyK: 0.98, keyDir: [0.5, -0.6, 0.6], void0: 0x33413f, void1: 0x4a5a56, vignette: 0.34 }),
    cup: 4, tin: [-226, 62], lid: [-262, 22, -0.09], age: 1, coat: [166, 40], boots: [-150, 176], dish: [120, 187, 141, 192, 163, 184, 184, 188, 204, 178, 130, 177, 152, 176, 174, 174, 202, 170, 185, 166],
  },
  theatre: {
    mood: M({ ambient: 0x7d6cac, ambientK: 0.4, key: 0xffc684, keyK: 0.6, keyDir: [-0.2, -0.75, 0.6], void0: 0x1a1020, void1: 0x2c1a30, vignette: 0.5, bloom: 0.42 }),
    cup: 6, tin: [-226, 62], lid: [-262, 22, -0.09], age: 2, coat: [168, 40], boots: [-120, 158], dish: [18, 187, 41, 192, 63, 184, 84, 188, 104, 178, 30, 177, 52, 176, 74, 174, 122, 170, 95, 166],
  },
  kitchen: {
    mood: M({ ambient: 0x6d6a98, ambientK: 0.32, key: 0xffb866, keyK: 0.66, keyDir: [-0.7, -0.42, 0.56], void0: 0x140f16, void1: 0x241a20, vignette: 0.56, bloom: 0.4 }),
    cup: 8, tin: [-226, 62], lid: [-262, 22, -0.09], age: 3, coat: [184, 24], boots: [-128, 146], dish: [18, 187, 41, 192, 63, 184, 84, 188, 104, 178, 30, 177, 52, 176, 74, 174, 122, 170, 95, 166],
  },
};
const known = (p: BiomeId): TeaPlace => (p in SETTINGS ? (p as TeaPlace) : 'garden');

export class TeaScene extends PlaceScene {
  private readonly set: Setting;
  private readonly w: Ware;
  private readonly here: TeaPlace;
  /** The middle of the cup's mouth. */
  private readonly cx: number;
  private readonly cy: number;
  /** How much tea there is, 1 to 0. */
  private level = 1;
  /** How far down in it she is: 0 to the chest, 1 to the eyes, 2 out of sight. */
  private dip = 0;
  private lean = 0;
  private plump = 1;

  /** `place`: whose part of the quilt it is in. `seed`: there may be four of these in a quilt, and they need not all be the same cup. */
  constructor(app: App, readonly place: BiomeId, readonly seed: number) {
    const p = known(place);
    super(app, SETTINGS[p].mood, (e: Emb) => TABLES[p](e, seed), SHEET, [620, 560], 11, 1.5);
    this.here = p;
    this.set = SETTINGS[p];
    this.w = WARE[p];
    this.cx = this.set.cup;
    this.cy = FOOT - this.w.h;
    const a = app.r.atlas, q = app.run?.squares.find((s) => s.state === 'mended' && s.patch && s.level < 2);
    a.define('tea/patch', (e) => patchFace(e, q?.patch ?? '', q?.fabric ?? 'cotton'), 2);
    a.forget('tea/patch');
    a.forget('tea/coat');
    for (const n of ['toeA', 'toeB', 'bootA', 'bootB']) a.forget(`tea/${n}`);
  }

  /** One set of options, written over and over, so that a frame costs nothing. */
  private readonly o: DrawOpts = {};
  private put(b: Batch, name: string, x: number, y: number, s = 1, rot = 0, sy = s, a = 1): void {
    const o = this.o;
    o.sx = s;
    o.sy = sy;
    o.rot = rot;
    o.a = a;
    b.draw(name, x, y, o);
  }

  /** How far down the tea is, and how wide it is there. */
  private get drop(): number {
    return (1 - this.level) * this.w.h * 0.72;
  }

  protected paint(b: Batch, _rb: Ribbons, _cv: CamVec): void {
    const s = this.set, w = this.w, p = this.here, cx = this.cx, cy = this.cy;
    // the tin
    b.shadow(`tea/tinF${s.age}`, s.tin[0] + 20, s.tin[1] + 12, { sx: 1.04, sy: 0.7 }, 0.5, 4);
    this.put(b, `tea/lid${s.age}`, s.lid[0], s.lid[1], 1, s.lid[2]);
    this.put(b, `tea/tinB${s.age}`, s.tin[0], s.tin[1]);
    this.put(b, 'tea/bis/nice', s.tin[0] + 14, s.tin[1] - 100, 0.92, 0.08);
    this.put(b, `tea/tinF${s.age}`, s.tin[0], s.tin[1]);
    // the saucer, and what it stands on
    if (p !== 'harbour') {
      b.shadow(`tea/${p}/saucer`, cx + 14, FOOT + 18, { sx: 1.02 }, 0.55, 4);
      this.put(b, `tea/${p}/saucer`, cx, FOOT);
    }
    b.shadow(`tea/${p}/out`, cx + 10, cy + 26, { sx: 0.8, sy: 0.96 }, 0.5, 4);
    this.put(b, `tea/${p}/ear`, cx + w.rx * 0.98, cy);
    this.put(b, `tea/${p}/in`, cx, cy);
    const d = this.drop, k = (w.half(d / w.h) / w.rx), ty = cy + FULL + d;
    this.put(b, `tea/${p}/tea`, cx, ty, k);
    this.bather(b, ty + SEAT * k);
    this.put(b, `tea/${p}/near`, cx, ty, k, 0, k, 0.94);
    this.put(b, 'tea/toeA', cx - 24, ty + 14, K, -0.12);
    this.put(b, 'tea/toeB', cx + 12, ty + 12, K, 0.1);
    this.put(b, `tea/${p}/out`, cx, cy);
    const [hx, hy] = on(w, 0.5, 0);
    b.shadow('tea/patch', cx + hx + 5, cy + hy + 34, { sx: 1.24, rot: -0.12 }, 0.4, 2);
    this.put(b, 'tea/patch', cx + hx, cy + hy + 28, 1.24, -0.12);
    this.put(b, 'tea/coat', cx + s.coat[0], cy + s.coat[1], K * 0.94, 0.05);
    this.put(b, 'tea/bootA', cx + s.boots[0], s.boots[1], K, -0.05);
    this.put(b, 'tea/bootB', cx + s.boots[0] + 25, s.boots[1] + 7, K, 0.04);
    for (let i = 0; i < 20; i += 2) this.put(b, 'pick/button1', cx + s.dish[i]!, s.dish[i + 1]!, 1.3, i);
  }

  /** Her, from wherever the water comes to on her upwards. */
  private bather(b: Batch, water: number): void {
    const breathe = Math.sin(this.t * 1.7), x = this.cx - 4 + this.lean * 9, neck = water - 27 + 61 * this.dip + breathe * 1.2, wd = K * this.plump;
    const w = this.w, reach = Math.min(76, w.rx * 0.64), rim = this.cy - w.ry * Math.sqrt(1 - (reach / w.rx) ** 2);
    this.put(b, 'tea/torso', x, neck + 9 * K, wd, 0, K);
    for (const s of [-1, 1]) {
      const sx = x + s * 7.6 * wd, sy = neck + 3.4 * K, hx = this.cx + s * reach, dx = hx - sx, dy = rim + 1 - sy, l = Math.hypot(dx, dy) / 18.6;
      // (mirrored by turning it over, so that the seam stays underneath)
      const o = this.o;
      o.sx = l;
      o.sy = s * K;
      o.rot = Math.atan2(dy, dx);
      o.a = 1;
      b.draw('tea/arm', sx, sy, o);
    }
    const tilt = this.lean * 0.15 + 0.03 * Math.sin(this.t * 0.9), hy = neck - 12 * K;
    this.put(b, 'dollL/knot', x + Math.sin(tilt) * 15 * K, hy - Math.cos(tilt) * 15 * K, wd, tilt * 1.6, K);
    this.put(b, 'dollL/head', x, hy, wd, tilt, K);
  }

  protected lamps(): void {
    this.app.r.light(-420, -160, 200, 1000, 0xffb070, 0.55);
    void lerp; void clamp01; void INNER; void TIN;
  }

  protected *react(_i: number): Beat {
    yield* this.wait(0.7);
  }
}
