// Art laboratory: renders embroidery recipes to a lit canvas for visual review.
import { Emb, Weave, Print } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { mix, shade, ramp } from '../core/color.ts';
import { StitchRenderer } from '../gfx/stitchgl.ts';
import * as D from '../art/doll.ts';
import { letter, type GlyphFont } from '../art/lettering.ts';
import { ART_RECIPES as frayRecipes } from '../art/creatures/index.ts';
import capr from '../../.cache/fonts/caprasimo.json';
import chan from '../../.cache/fonts/chango.json';
import corb from '../../.cache/fonts/corben.json';
import youn from '../../.cache/fonts/young-serif.json';
import gloo from '../../.cache/fonts/gloock.json';
import { FULLSCREEN_VS, Program, Target } from '../gfx/gl.ts';

const LIGHT_FS = `
precision highp float;
in vec2 v_uv; out vec4 o;
uniform sampler2D u_a, u_n; uniform vec2 u_res; uniform float u_time;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec4 a = texture(u_a, v_uv), nn = texture(u_n, v_uv);
  vec3 alb = lin(a.rgb/max(a.a,1e-3)); vec3 nt = nn.rgb/max(nn.a,1e-3);
  vec2 nxy = nt.rg*2.-1.; vec3 N = vec3(nxy, sqrt(max(.02,1.-dot(nxy,nxy))));
  float gloss = nt.b;
  vec2 p = v_uv*u_res; 
  vec3 key = normalize(vec3(-.55,-.65,.62));
  vec3 L = vec3(0.);
  L += vec3(.30,.33,.46)*(.75+.25*N.z);
  float kd = max(dot(N,key),0.);
  L += vec3(1.05,.92,.74)*kd*1.05;
  vec3 H = normalize(key+vec3(0,0,1));
  float sp = pow(max(dot(N,H),0.), 26.)*gloss*.55;
  vec3 col = alb*L + sp*vec3(1.,.9,.75)*.35;
  // warm lamp
  vec2 lp = vec2(.68,.35)*u_res; vec3 ld = vec3(lp-p, 150.); float dl = length(ld); vec3 ldn = ld/dl;
  float at = 1./(1.+pow(dl/330.,2.)*2.);
  col += alb*vec3(1.,.62,.30)*max(dot(N,ldn),0.)*at*1.5;
  col += pow(max(dot(N,normalize(ldn+vec3(0,0,1))),0.),30.)*gloss*at*vec3(1.,.75,.45)*.35;
  col = col/(1.+col*.28);
  o = vec4(pow(col, vec3(1./2.2)), 1.);
}`;

export type Scene = (e: Emb) => void;

const scenes: Record<string, Scene> = {
  swatches(e) {
    e.fabric(S.rect(-10, -10, 1300, 740), { color: 0x6b6f86, weave: Weave.Linen, shadow: 0 });
    const w: [Weave, number, Print, number, number][] = [
      [Weave.Linen, 0xe9dcc3, Print.Gingham, 0xc65b4e, 0xffffff],
      [Weave.Denim, 0x35507e, Print.None, 0, 0],
      [Weave.Knit, 0xc9843f, Print.None, 0, 0],
      [Weave.Felt, 0x5f8a5a, Print.None, 0, 0],
      [Weave.Velvet, 0x8a1f3d, Print.None, 0, 0],
      [Weave.Burlap, 0xb08a58, Print.None, 0, 0],
      [Weave.Silk, 0x3a7f86, Print.None, 0, 0],
      [Weave.Corduroy, 0xa8602f, Print.None, 0, 0],
      [Weave.Lace, 0xf4ede0, Print.None, 0, 0],
      [Weave.Leather, 0x7a4a2c, Print.None, 0, 0],
      [Weave.Linen, 0xf0e6d2, Print.Florets, 0xd4627a, 0x5b84b8],
      [Weave.Linen, 0x2f4a6b, Print.Dots, 0xf1e7d0, 0],
      [Weave.Linen, 0xb23a3a, Print.Plaid, 0x23392f, 0xf0c969],
      [Weave.Linen, 0xe8d9b8, Print.Diamonds, 0x7aa08a, 0xffffff],
      [Weave.Linen, 0x27566b, Print.Waves, 0x3b7f92, 0xe9f0e4],
      [Weave.Linen, 0x2b2f55, Print.Stars, 0xf2d489, 0],
      [Weave.Linen, 0xf2ead9, Print.Stripes, 0x6d94b8, 0xc65b4e],
      [Weave.Linen, 0xe9dcc3, Print.Checks, 0x44403c, 0],
    ];
    w.forEach(([wv, c, pr, c2, c3], i) => {
      const x = 40 + (i % 6) * 205, y = 36 + Math.floor(i / 6) * 228;
      const sh = S.rect(x, y, 178, 196, 16);
      e.fabric(sh, { color: c, weave: wv, puff: 26, lift: 0.85, print: pr, color2: c2, color3: c3, scale: 26, shadow: 0.75 });
      e.run(S.offset(sh, -9), 0xf6ecd8, { closed: true, w: 2.4 });
    });
  },
  motifs(e) {
    e.fabric(S.rect(-10, -10, 1300, 740), { color: 0xe7dcc6, weave: Weave.Linen, shadow: 0, pitch: 2.0 });
    // fox, needle-painted
    const fx = 210, fy = 250;
    const body = S.blob(S.pts(fx - 95, fy + 70, fx - 60, fy - 5, fx + 5, fy - 30, fx + 70, fy - 5, fx + 95, fy + 60, fx + 50, fy + 98, fx - 50, fy + 100));
    const fur = ramp([[0, 0xf0a050], [0.45, 0xd9702c], [1, 0x9c3f1c]]);
    e.paint(body, (x, y, r) => shade(fur((y - fy + 30) / 130 + (r - 0.5) * 0.3), 0), (x, y) => Math.atan2(y - fy + 90, x - fx) + 0.4, { w: 2.6, len: 15 });
    const tail = S.blob(S.pts(fx + 60, fy + 80, fx + 120, fy + 60, fx + 165, fy + 0, fx + 150, fy - 60, fx + 112, fy - 30, fx + 100, fy + 20));
    e.paint(tail, (x, y, r) => (y < fy - 22 + r * 14 ? 0xf6ead4 : fur((y - fy + 60) / 150 + (r - 0.5) * 0.3)), (x, y) => Math.atan2(fy - 60 - y, fx + 150 - x) + 0.3, { w: 2.6, len: 15 });
    const head = S.blob(S.pts(fx - 70, fy - 60, fx - 58, fy - 125, fx - 28, fy - 92, fx + 12, fy - 92, fx + 40, fy - 126, fx + 54, fy - 60, fx + 24, fy - 18, fx - 8, fy + 2, fx - 40, fy - 18));
    e.paint(head, (x, y, r) => fur((y - fy + 130) / 170 + (r - 0.5) * 0.35), (x, y) => Math.atan2(y - (fy - 2), x - (fx - 8)), { w: 2.4, len: 12 });
    for (const sd of [-1, 1]) {
      const cx = fx - 8 + sd * 34;
      e.paint(S.blob(S.pts(cx - 18, fy - 40, cx + sd * 4, fy - 52, cx + 18, fy - 38, fx - 8 + sd * 6, fy - 4)), 0xf6ead4, (x, y) => Math.atan2(y - (fy - 2), x - (fx - 8)), { w: 2.2, len: 10 });
      e.bead(fx - 8 + sd * 26, fy - 56, 5.2, 0x1b1512);
    }
    e.satin(S.ellipse(fx - 8, fy - 6, 8, 6), 0x2a1a18, 0);
    // flowers
    const pal = [0xd4627a, 0xe9a23b, 0x5b84b8, 0xf1e7d0, 0x9a5fa8, 0xc7432f];
    for (let i = 0; i < 26; i++) {
      const a = e.rnd() * 6.28, r = 40 + e.rnd() * 130;
      const x = 640 + Math.cos(a) * r, y = 190 + Math.sin(a) * r * 0.72;
      e.sprig(S.curve(S.pts(x, y + 34, x + 5, y + 18, x, y)), 0x4d7a4a, 0x6c9a55, { leafLen: 10 });
      e.flower(x, y, 11 + e.rnd() * 9, pal[i % pal.length]!, 0xf2c94c, 5 + (i % 3));
    }
    // moth, wings by needle painting
    const mx = 1040, my = 190;
    for (const sd of [-1, 1]) {
      const wing = S.blob(S.pts(mx + sd * 6, my - 10, mx + sd * 60, my - 78, mx + sd * 128, my - 86, mx + sd * 120, my - 20, mx + sd * 66, my + 14));
      const low = S.blob(S.pts(mx + sd * 6, my + 2, mx + sd * 60, my + 8, mx + sd * 92, my + 50, mx + sd * 60, my + 92, mx + sd * 22, my + 56));
      const wc = ramp([[0, 0x6b5a4c], [0.35, 0xcdbfa6], [0.62, 0xf0e6d2], [0.8, 0xb39a7a], [1, 0x7b6048]]);
      const d = (x: number, y: number): number => Math.hypot(x - mx, y - my) / 150;
      e.paint(low, (x, y, r) => wc(d(x, y) * 1.25 + (r - 0.5) * 0.12), (x, y) => Math.atan2(y - my, x - mx), { w: 2.2, len: 12 });
      e.paint(wing, (x, y, r) => wc(d(x, y) + (r - 0.5) * 0.12), (x, y) => Math.atan2(y - my, x - mx), { w: 2.2, len: 12 });
      e.satin(S.ellipse(mx + sd * 88, my - 52, 13, 13), 0x2c2430, 0.5);
      e.satin(S.ellipse(mx + sd * 88, my - 52, 7, 7), 0xe0a13f, 1.2);
      e.knot(mx + sd * 88, my - 52, 3, 0x1b1512);
      e.stem(S.curve(S.pts(mx + sd * 4, my - 26, mx + sd * 14, my - 60, mx + sd * 34, my - 78)), 0x6b5a4c, { w: 1.8 });
    }
    e.satinPath(S.curve(S.pts(mx, my - 30, mx, my + 10, mx, my + 62)), (t) => 22 * Math.sin(0.5 + t * 2.4), (x, y, r) => mix(0xe8dcc6, 0x8a745c, (((y - my + 40) / 9) | 0) % 2 ? 0.75 : 0.1 + r * 0.1), { w: 2.6 });
    // house, appliqué
    const hx = 210, hy = 560;
    e.fabric(S.rect(hx - 90, hy - 50, 180, 120, 3), { color: 0xe9dcc3, print: Print.Gingham, color2: 0x7fa3c0, scale: 18, puff: 12, lift: 0.6 });
    e.fabric(S.pts(hx - 108, hy - 46, hx - 70, hy - 118, hx + 70, hy - 118, hx + 108, hy - 46), { color: 0xb1493d, weave: Weave.Corduroy, puff: 10, lift: 0.7 });
    e.blanket(S.pts(hx - 108, hy - 46, hx - 70, hy - 118, hx + 70, hy - 118, hx + 108, hy - 46), 0xf3e6cf);
    e.fabric(S.rect(hx - 18, hy + 6, 36, 64, 14), { color: 0x4a6b53, weave: Weave.Felt, puff: 7 });
    e.back(S.rect(hx - 18, hy + 6, 36, 64, 14), 0xf0c969, { closed: true, w: 1.8 });
    e.button(hx + 9, hy + 42, 4, 0xf0c969, 2);
    for (const sx of [-58, 58]) {
      e.fabric(S.rect(hx + sx - 18, hy - 22, 36, 36, 3), { color: 0xf7d27a, weave: Weave.Silk, puff: 5 });
      e.satinPath(S.pts(hx + sx, hy - 22, hx + sx, hy + 14), 4, 0xffffff);
      e.satinPath(S.pts(hx + sx - 18, hy - 4, hx + sx + 18, hy - 4), 4, 0xffffff);
      e.stem(S.rect(hx + sx - 18, hy - 22, 36, 36, 3), 0x8a4a3a, { closed: true, w: 2.4 });
    }
    // buttons, beads
    const bc = [0xc7432f, 0x3f6f9f, 0xf0c969, 0xf3ead8, 0x4a6b53, 0x35302c];
    bc.forEach((c, i) => e.button(560 + i * 62, 440, 22 - (i % 3) * 4, c, i % 2 ? 2 : 4, i * 0.7, 0xf3e6cf));
    bc.forEach((c, i) => e.bead(560 + i * 34, 500, 9, c));
    bc.forEach((c, i) => e.sequin(790 + i * 26, 500, 9, c));
    bc.forEach((c, i) => e.knot(560 + i * 24, 536, 6, c));
    e.run(S.curve(S.pts(560, 570, 680, 556, 800, 584, 940, 566)), 0xc7432f, { w: 3 });
    e.back(S.curve(S.pts(560, 594, 680, 580, 800, 608, 940, 590)), 0x3f6f9f, { w: 3 });
    e.stem(S.curve(S.pts(560, 618, 680, 604, 800, 632, 940, 614)), 0x4a6b53, { w: 3 });
    e.chain(S.curve(S.pts(560, 646, 680, 632, 800, 660, 940, 642)), 0xe0a13f, 11);
    e.satinPath(S.curve(S.pts(560, 684, 680, 668, 800, 698, 940, 680)), 15, (x) => ramp([[0, 0xd4627a], [0.5, 0xf0c969], [1, 0x5b84b8]])((x - 560) / 380));
    e.cross(['  rrr rrr  ', ' rrrrrrrrr ', ' rrwrrrrrr ', ' rrrrrrrrr ', '  rrrrrrr  ', '   rrrrr   ', '    rrr    ', '     r     '], 1010, 560, 11, { r: 0xc7432f, w: 0xf6d7c4 });
    e.fabric(S.heart(1090, 440, 46), { color: 0xb23a3a, weave: Weave.Velvet, puff: 26, lift: 1 });
    e.blanket(S.heart(1090, 440, 46), 0xf3e6cf);
  },
};

/** Bakes a recipe at an offset/rotation/scale into another recorder (lab only; the game uses an atlas). */
const place = (dst: Emb, src: (e: Emb) => void, x: number, y: number, rot = 0, s = 1, flip = 1): void => {
  const t = new Emb(3);
  src(t);
  const c = Math.cos(rot), n = Math.sin(rot);
  const X = (px: number, py: number): number => x + (px * flip * c - py * n) * s;
  const Y = (px: number, py: number): number => y + (px * flip * n + py * c) * s;
  for (const op of t.ops) {
    if (op.t === 'f') {
      const sh: number[] = [];
      for (let i = 0; i < op.shape.length; i += 2) sh.push(X(op.shape[i]!, op.shape[i + 1]!), Y(op.shape[i]!, op.shape[i + 1]!));
      dst.fabric(sh, { ...op.o, puff: (op.o.puff ?? 0) * s, pitch: (op.o.pitch ?? 1.7) * s, scale: (op.o.scale ?? 12) * s });
    } else for (let k = op.start; k < op.start + op.count; k++) {
      const d = t.data, i = k * 12, kind = d[i + 5]!;
      if (kind === 0) dst.push(X(d[i]!, d[i + 1]!), Y(d[i]!, d[i + 1]!), X(d[i + 2]!, d[i + 3]!), Y(d[i + 2]!, d[i + 3]!), d[i + 4]! * s, 0, d[i + 8]!, { twist: d[i + 7]!, gloss: d[i + 9]!, shadow: d[i + 10]! });
      else dst.push(X(d[i]!, d[i + 1]!), Y(d[i]!, d[i + 1]!), d[i + 2]! * s, d[i + 3]! * flip + rot, d[i + 4]! * s, kind, d[i + 8]!, { twist: d[i + 7]!, gloss: d[i + 9]!, shadow: d[i + 10]! });
    }
  }
};
const doll = (e: Emb, x: number, y: number, s: number, pose: 'idle' | 'back' | 'run' | 'lunge'): void => {
  const P = (f: (e: Emb) => void, px: number, py: number, r = 0): void => place(e, f, x + px * s, y + py * s, r, s);
  if (pose === 'lunge') {
    const a = -0.25;
    P(D.dollLeg, -20, 4, 1.5 + a); P(D.dollLeg, -18, 9, 1.75 + a);
    P(D.dollArm, -2, 6, -1.3 + a);
    P((q) => D.dollBody(q), -8, 2, 1.1 + a);
    P(D.dollNeedle, 14, 4, a);
    P((q) => D.dollKnot(q), -4, -20, -0.9);
    P((q) => D.dollHead(q), 6, -8, 0.15 + a);
    P(D.dollArm, 4, 8, -1.55 + a);
    return;
  }
  const back = pose === 'back', run = pose === 'run' ? 1 : 0;
  P(D.dollLeg, -5, 12, 0.5 * run); P(D.dollLeg, 5, 12, -0.6 * run);
  if (!back) P(D.dollNeedle, -13, 4, -2.35);
  P(D.dollArm, -10, -5, 0.35 + run * 0.6); P(D.dollArm, 10, -5, -0.35 - run * 0.7);
  P((q) => D.dollBody(q, back), 0, 4, run * 0.12);
  if (back) P(D.dollNeedle, 2, 2, -0.85);
  P((q) => D.dollKnot(q), run * 2, -34, run * -0.25);
  P((q) => D.dollHead(q, back), run * 2, -19, run * 0.08);
};
scenes['doll'] = (e) => {
  e.fabric(S.rect(-10, -10, 660, 740), { color: 0x9db08a, weave: Weave.Linen, shadow: 0, pitch: 1.9 });
  e.fabric(S.rect(640, -10, 660, 740), { color: 0x4d5a78, weave: Weave.Linen, shadow: 0, pitch: 1.9 });
  doll(e, 150, 230, 4.2, 'idle'); doll(e, 420, 230, 4.2, 'back');
  doll(e, 800, 230, 4.2, 'run'); doll(e, 1080, 230, 4.2, 'lunge');
  for (let i = 0; i < 4; i++) { doll(e, 90 + i * 130, 530, 1, (['idle', 'back', 'run', 'lunge'] as const)[i]!); doll(e, 720 + i * 130, 530, 1, (['idle', 'back', 'run', 'lunge'] as const)[i]!); }
  for (let i = 0; i < 4; i++) { doll(e, 90 + i * 130, 640, 1.5, (['idle', 'back', 'run', 'lunge'] as const)[i]!); doll(e, 720 + i * 130, 640, 1.5, (['idle', 'back', 'run', 'lunge'] as const)[i]!); }
};

scenes['coats'] = (e) => {
  const fl = [0xcdbd9c, 0x8aa07a, 0x4d5a78, 0x7a3040];
  fl.forEach((c, i) => e.fabric(S.rect(i * 320, -10, 322, 740), { color: c, weave: Weave.Linen, shadow: 0, pitch: 1.9 }));
  const coats: [number, number][] = [[0x23696e, 0x143f45], [0x2f2c3a, 0x17151f], [0x5a3a63, 0x35203c], [0x3f6b4a, 0x22402b]];
  coats.forEach(([c, d], j) => {
    D.DOLL.coat = c; D.DOLL.coatDark = d;
    for (let i = 0; i < 4; i++) { doll(e, 80 + i * 320, 90 + j * 180, 2.1, 'idle'); doll(e, 190 + i * 320, 80 + j * 180, 1.15, 'run'); doll(e, 260 + i * 320, 100 + j * 180, 1.15, 'lunge'); }
  });
};
scenes['letters'] = (e) => {
  e.fabric(S.rect(-10, -10, 1300, 740), { color: 0xe7dcc6, weave: Weave.Linen, shadow: 0, pitch: 2.0 });
  const F = [capr, chan, corb, youn, gloo] as unknown as GlyphFont[];
  F.forEach((f, i) => {
    letter(e, f, 'Whipstitch', 40, 110 + i * 135, { size: 118, color: 0xc92f2b, outline: 0x7d1a1e, angle: -0.35 });
    letter(e, f, '×3.5 128', 800, 80 + i * 135, { size: 62, color: 0xe9b44c, outline: 0x8a5a1f, angle: -0.35 });
    letter(e, f, 'Zigzag! Star Backstitch', 800, 122 + i * 135, { size: 34, color: 0x2f2c3a, angle: -0.35, w: 1.4 });
  });
};
scenes['fray'] = (e) => {
  e.fabric(S.rect(-10, -10, 660, 740), { color: 0xa9bd86, weave: Weave.Linen, shadow: 0, pitch: 1.9 });
  e.fabric(S.rect(640, -10, 660, 740), { color: 0x4d5a78, weave: Weave.Linen, shadow: 0, pitch: 1.9 });
  for (const [ox, s] of [[0, 1], [640, 1]] as const) {
    void s;
    const R = (n: string, x: number, y: number, r = 0, k = 3, f = 1): void => place(e, frayRecipes[n]!, ox + x, y, r, k, f);
    R('lint/body', 90, 100);
    R('snippet/half', 240, 130, -0.2); R('snippet/half', 240, 130, 0.2, 3, -1); R('snippet/screw', 240, 130);
    for (let i = 0; i < 12; i++) R('pincushion/pin', 420 + Math.cos(i * 0.5236) * 50, 110 + Math.sin(i * 0.5236) * 38, i * 0.5236);
    R('pincushion/body', 420, 110);
    R('thimble/foot', 72, 320); R('thimble/foot', 128, 320); R('thimble/dome', 100, 262); R('thimble/face', 110, 285); R('thimble/shield', 160, 280);
    R('moth/wing', 325, 270); R('moth/wing', 315, 270, 0, 3, -1); R('moth/body', 320, 270);
    R('prop/reel', 500, 270); R('prop/bigbutton', 90, 460); R('shot/pin', 200, 440); R('shot/dust', 270, 440); R('pick/button1', 330, 440); R('pick/button5', 390, 440); R('pick/stuffing', 460, 440);
    const names = ['lint/body', 'snippet/half', 'pincushion/body', 'thimble/dome', 'moth/body', 'moth/wing', 'prop/reel', 'prop/bigbutton', 'shot/pin', 'shot/dust', 'pick/button1', 'pick/stuffing'];
    names.forEach((n, i) => R(n, 60 + (i % 6) * 95, 570 + Math.floor(i / 6) * 80, 0, 1.15));
  }
};
export const runLab = (canvas: HTMLCanvasElement, name: string, scale: number, view: [number, number, number, number]): void => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })!;
  const sr = new StitchRenderer(gl);
  const t = new Target(gl, canvas.width, canvas.height, [{}, {}]);
  t.bind();
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const e = new Emb(7);
  scenes[name]!(e);
  sr.draw(e, { x0: view[0], y0: view[1], x1: view[2], y1: view[3], ppu: scale });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.BLEND);
  const p = new Program(gl, FULLSCREEN_VS.replace('v_uv = p;', 'v_uv = vec2(p.x, 1.0-p.y);'), LIGHT_FS, 'lab').use();
  p.tex('u_a', 0, t.tex[0]!).tex('u_n', 1, t.tex[1]!).f('u_res', canvas.width, canvas.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  console.log(`stitches=${e.n} ops=${e.ops.length}`);
};
(globalThis as unknown as { runLab: typeof runLab }).runLab = runLab;
