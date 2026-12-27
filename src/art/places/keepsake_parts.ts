// Where each picture comes apart, and the few extra pieces some of them want: the back of a card, what is under the bowl, a worm.
//
// The numbers count stitches and pieces of cloth in the order they were sewn (see cut() in keepsake.ts). The extra pieces are drawn about the same
// (0,0) as the picture they belong to if they are part of it, and about their own if they only turn up.
import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, b8, fromLab, g8, mix, r8, ramp, shade, toLab } from '../../core/color.ts';
import { clamp01 } from '../../core/math.ts';
import { type Emb, Print, Weave, unfinished } from '../emb.ts';
import * as S from '../shape.ts';
import { C, edge, felt, hand, handWidth, hoop, ink, linnet, metal, paper, pelt, pencil, plate, put, tag, tube, turn, twine } from '../motifs/kit.ts';
import type { Cut } from './keepsake.ts';

/** One name for each of a row of things: a0, a1, a2... */
const row = (name: string, at: readonly (readonly [number, number])[]): Record<string, Cut> => Object.fromEntries(at.map((r, i) => [`${name}${i}`, [r]]));

export const CUTS: Record<string, Record<string, Cut>> = {
  // ------------------------------------------------------------------ the garden
  coats: { pots: [[18, 395]], small: [[395, 445]], big: [[445, 535]], pot: [[535, 728]], arm: [[728, 850], [896, 1042]], earth: [[850, 896]] },
  bicycle: { back: [[212, 341]], fore: [[341, 453]], frame: [[453, 902]], bars: [[902, 1040]], grass: [[1040, 1074]] },
  marrow: { table: [[0, 132]], second: [[132, 356]], card: [[356, 399]], first: [[399, 667]], zip: [[667, 755]], wad: [[755, 900]] },
  tortoise: { back: [[18, 43]], shell: [[43, 442]], straw: [[442, 510]], neck: [[510, 580]], head: [[837, 936], [1076, 1087], [1098, 1109]], lid: [[1087, 1098]], box: [[580, 837]], feet: [[936, 1076]] },
  tidy: {
    cloth: [[0, 68]], loose: [[485, 580]], card: [[580, 647]],
    ...row('p', [[68, 86], [86, 106], [106, 122], [122, 144], [144, 160], [160, 182], [182, 201], [201, 216], [216, 238], [238, 253], [253, 275], [275, 290], [290, 308], [308, 329], [329, 344], [344, 365], [365, 380], [380, 402], [402, 417], [417, 435], [435, 451], [451, 471], [471, 485]]),
  },
  bird: { fence: [[0, 488]], sing: [[488, 1068]], n0: [[1068, 1098]], n1: [[1098, 1134]] },
  lint: { legL: [[2, 53]], legR: [[53, 104]], body: [[104, 585]], fistL: [[585, 595], [605, 682]], fistR: [[595, 605], [682, 759]] },
  // ------------------------------------------------------------------ the harbour
  'ferry.1': { ship: [[4, 390]], wash: [[390, 497]], sign: [[497, 700]], captain: [[700, 899]], arm: [[899, 904]], rail: [[904, 909]] },
  'ferry.2': { ship: [[4, 390]], wash: [[390, 495]], sign: [[495, 683]], captain: [[683, 882]], arm: [[882, 937]], rail: [[937, 942]] },
  lost: { string: [[0, 38]], clerk: [[38, 245], [560, 711], [815, 825], [826, 884], [885, 972]], eyes: [[825, 826], [884, 885]], counter: [[245, 372], [393, 560]], bell: [[372, 393]], arm: [[756, 767]], pen: [[767, 815]], form: [[711, 756]] },
  coat: { rail: [[209, 341]], coat: [[341, 848], [857, 935]], b0: [[848, 851]], b1: [[851, 854]], b2: [[854, 857]] },
  band: { wall: [[0, 6]], cornet: [[6, 72]], drum: [[72, 198]], tuba: [[198, 350]], stand: [[350, 746]], c0: [[746, 829]], c1: [[829, 912]], c2: [[912, 995]], c3: [[995, 1078]] },
  sorry: { post: [[30, 144]], horn: [[144, 512]], w0: [[512, 562]], w1: [[562, 634]], w2: [[634, 684]], sign: [[684, 730]] },
  jigsaw: { tray: [[0, 911]], piece: [[911, 1033]] },
  // ------------------------------------------------------------------ the theatre
  'calico.1': { hand: [[60, 111]], tab: [[111, 208]], hem: [[208, 264]], dress: [[264, 749]], sleeve: [[749, 814]], ...row('n', Array.from({ length: 9 }, (_, i) => [814 + i * 4, 818 + i * 4] as const)) },
  'calico.2': { ring: [[245, 410]], armL: [[436, 499]], armR: [[499, 561]], dress: [[561, 1093]], glints: [[1093, 1117]] },
  change: { fish: [[0, 378], [687, 757]], duchess: [[378, 627], [639, 687]], seam: [[627, 639]], handL: [[757, 932], [1102, 1107]], handR: [[932, 1102]] },
  horse: { tail: [[17, 133]], legB: [[133, 223]], legA: [[223, 312]], rump: [[312, 511], [740, 794]], tapes: [[511, 582]], mouth: [[582, 740]], l0: [[794, 815]], l1: [[815, 840]], girth: [[840, 880]] },
  curtain: { dark: [[0, 81]], cloth: [[81, 416]], rail: [[416, 532]], frame: [[532, 726]], floats: [[726, 894]], shoes: [[894, 954]], tail: [[954, 1001]], lip: [[1001, 1089]] },
  bingo: { card: [[0, 699]], lot: [[699, 735]], dab: [[735, 738]] },
  hook: { skirt: [[0, 616]], left: [[616, 690], [764, 1060]], right: [[690, 764], [1060, 1245]] },
  // ------------------------------------------------------------------ the kitchen
  'supper.1': { towel: [[26, 107]], plate: [[107, 445]], bowl: [[445, 966]], ...row('w', [[966, 1011], [1011, 1054], [1054, 1100], [1100, 1138]]), card: [[1138, 1214]] },
  'supper.2': { cooker: [[15, 147], [358, 444]], door: [[147, 358]], plate: [[444, 635]], bowl: [[635, 974]], ...row('w', [[974, 1006], [1006, 1025]]), card: [[1025, 1185]] },
  telephone: { paper: [[0, 73], [992, 1106]], flex: [[89, 125]], body: [[125, 485]], wheel: [[485, 687]], boss: [[687, 779]], cradle: [[779, 781]], ear: [[781, 992]] },
  doorframe: { dark: [[183, 184]], door: [[184, 386]], frame: [[401, 747]], mark: [[747, 813]] },
  chair: { legs: [[22, 202]], old: [[202, 463], [724, 805]], new: [[463, 724], [805, 816]], top: [[816, 960]], ...row('w', [[960, 979], [979, 1001]]), tag: [[1001, 1065]] },
  list: { door: [[0, 439]], paper: [[439, 680], [751, 940]], pencil: [[680, 751]] },
  clock: { face: [[0, 983]], hour: [[983, 1015]], min: [[1015, 1058]], boss: [[1058, 1059]], tag: [[1059, 1094]] },
  // ------------------------------------------------------------------ anywhere
  mending: { cloth: [[0, 571]], arrow: [[571, 741]] },
  scissors: { left: [[0, 244]], right: [[244, 453]], screw: [[453, 463]], tag: [[463, 580]], curl: [[580, 876]] },
  tacking: { right: [[0, 77]], left: [[77, 195]], ...row('s', [[195, 211], [211, 224], [224, 240], [240, 254]]), knot: [[254, 269]], case: [[269, 514]] },
  cat: { square: [[0, 67]], body: [[67, 583]], tail: [[583, 620]], paws: [[620, 686]], earL: [[686, 733]], earR: [[733, 781]], head: [[781, 1092]] },
};

// ------------------------------------------------------------------------------------------------ dye

/** Reds and corals only, or anything there is if `all`; as light or as dark as it was, but as if it had been sewn in `to`. `far`: how much of the way. */
const dye = (to: Rgb, far = 1, all = false) => (c: Rgb): Rgb => {
  if (!all && !(r8(c) > g8(c) * 1.42 && r8(c) > b8(c) * 1.25)) return c;
  const p = toLab(c), q = toLab(to);
  return fromLab(p.L + (q.L - p.L) * 0.35 * far, p.a + (q.a - p.a) * far, p.b + (q.b - p.b) * far);
};
/** On a page by itself, brick red is brick red. Next to her, and with the sun going down on both of them, it is too much like her hair, and that is hers: so some of it is dyed for the occasion. */
export const DYES: Record<string, Record<string, (c: Rgb) => Rgb>> = {
  coats: { pots: dye(0x9c6247, 0.62), pot: dye(0x9c6247, 0.62) },
  // Tailor's chalk, more or less.
  mending: { arrow: dye(0x3f6f9c) },
  // What it says is only air, and rather pale at that.
  sorry: { w0: dye(0xf6ecd4, 1, true), w1: dye(0xf6ecd4, 1, true), w2: dye(0xf6ecd4, 1, true) },
  // There was half a tin left over from the hull.
  'ferry.2': { sign: dye(0x2f7f80), arm: dye(0x2f7f80) },
  horse: { legA: dye(0x3a7f7c), legB: dye(0x3a7f7c) },
};

// ------------------------------------------------------------------------------------------------ extra pieces

const steel = metal('steel'), brass = metal('brass');
const say = (e: Emb, t: string, x: number, y: number, size: number, c: Rgb = C.ink, o: Parameters<typeof hand>[6] = {}): void => hand(e, t, x, y, size, c, { align: 'center', w: size * 0.17, ...o });

/** Potato, mince, and the carrots, which were supposed to stay hidden. */
const dinner = (e: Emb, x: number, y: number, w: number): void => put(e, { x, y, s: w / 100 }, () => {
  const heap = S.blob(S.pts(-46, 4, -40, -12, -18, -24, 8, -27, 32, -18, 46, 2, 26, 12, -22, 13), 6);
  felt(e, heap, 0x7d5236, { puff: 14, shadow: 1 });
  pelt(e, heap, (_x, py, r) => shade(0x855a3a, (r - 0.5) * 0.18 - (py + 10) * 0.004), () => e.rnd() * 6.28, { w: 3, len: 7, lie: 0.4, jitter: 2, shadow: 0.4 });
  const mash = S.blob(S.pts(-34, -14, -24, -30, -4, -36, 18, -33, 28, -20, 18, -10, 4, -14, -10, -8, -22, -9), 6);
  felt(e, mash, 0xf0dda8, { puff: 13, lift: 1, shadow: 1 });
  e.satin(mash, (px, py, r) => shade(0xf3e2b2, 0.03 - (px + py + 20) * 0.0018 + (r - 0.5) * 0.05), 0.5, { w: 2.6, len: 15, gloss: 0.4, shadow: 0.1 });
  for (const [px, py, a] of [[-30, 2, 0.3], [-14, 7, -0.2], [12, 6, 0.4], [30, 0, -0.5], [4, -3, 0.1]] as const) { felt(e, S.ellipse(px, py, 7, 5, a, 16), 0xc9743a, { puff: 4, shadow: 1 }); e.satin(S.ellipse(px, py - 0.6, 6.4, 4.4, a, 16), (_x, _y, r) => shade(0xd98a48, (r - 0.5) * 0.08), a, { w: 2, gloss: 0.8, shadow: 0 }); }
});
/** The cooker's own small plate: a thimble turned over it, to keep it hot. */
const thimbleful = (e: Emb): void => {
  put(e, {}, () => { plate(e, 26, 5.4); });
  const s = S.pts(-10, -1, -8.4, -17, -5, -22, 5, -22, 8.4, -17, 10, -1);
  felt(e, s, 0xa9b1ba, { weave: Weave.Silk, puff: 6, shadow: 1, gloss: 0.9 });
  tube(e, s, steel, { w: 1.9, shadow: 0.1 });
  for (let j = 0; j < 3; j++) for (let i = -2; i <= 2; i++) e.knot(i * 3 + (j % 2) * 1.5, -18 + j * 4, 0.9, 0x6b7686, { shadow: 0 });
  hoop(e, 0, -2, 10.4, 2, 3, steel, 'front', { w: 1.7 });
};
/** The back of the card. In the same capitals, only smaller, as if it had been thought better of. */
const overleaf = (e: Emb, x: number, y: number, a: number, w: number, h: number, lines: readonly (readonly [string, number, number])[]): void => put(e, { x, y, rot: a }, () => {
  paper(e, w, h, { c: 0xf2e6cb, puff: 3, shadow: 1 });
  for (const [t, dy, size] of lines) say(e, t, 0, dy, size, C.slate, { w: size * 0.16, shake: 1.4 });
});

export const EXTRAS: Record<string, Record<string, Recipe>> = {
  coats: {
    // led to expect a duffel coat
    worm: (e) => {
      const p = S.curve(S.pts(0, 14, 1, -4, -4, -16, 3, -26, 11, -27));
      e.satinPath(p, (t) => 7.4 - t * 1.6, (_x, _y, r) => shade(0xc98b7c, (r - 0.5) * 0.1), { w: 2, slant: 0.2, shadow: 0.8 });
      for (const t of [0.2, 0.36, 0.5]) { const i = Math.floor((t * p.length) / 2) * 2; ink(e, S.pts(p[i]! - 3.6, p[i + 1]! + 1, p[i]! + 3.6, p[i + 1]! - 0.6), 0x8f5a52, { w: 1.4, shadow: 0 }); }
      e.knot(10.6, -28, 1.2, 0x2a2024, { shadow: 0 });
    },
    // for watering with
    thimble: (e) => {
      const s = S.pts(-13, -15, 13, -15, 9, 10, 5, 15, -5, 15, -9, 10);
      felt(e, s, 0xa9b1ba, { weave: Weave.Silk, puff: 7, shadow: 1, gloss: 0.9 });
      tube(e, s, steel, { w: 2.1, shadow: 0.1 });
      for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) e.knot(i * 3.8 + (j % 2) * 1.9, -7 + j * 5, 1, 0x6b7686, { shadow: 0 });
      hoop(e, 0, -15, 13, 3, 3.4, steel, 'all', { w: 1.8 });
      e.satin(S.ellipse(0, -15, 11, 2, 0, 18), 0x7fa3b0, 0, { w: 1.6, shadow: 0, gloss: 1 });
    },
    // Your size, and lined.
    waistcoat: (e) => {
      const c: Rgb = 0x6a3d61, l = S.pts(-3, -20, -13, -24, -20, -20, -17, -4, -21, 18, -3, 24, 0, 2), r = S.mirrorX(l);
      e.satin(S.ellipse(0, -19, 12, 5, 0, 18), 0xd9b26a, 0, { w: 2, gloss: 0.9 });
      for (const p of [l, r]) { felt(e, p, c, { weave: Weave.Velvet, puff: 6, lift: 1, shadow: 1 }); turn(e, p, shade(c, -0.1), { depth: 6, w: 1.9 }); }
      for (const p of [l, r]) e.run(S.offset(p, -2), 0xd9b26a, { w: 1.3, len: 3, gap: 2.4, closed: true, shadow: 0 });
      for (const y of [4, 11, 18]) e.button(0, y, 2.8, 0xe4bf68, 2, 0.4, 0x7a5528, { shadow: 0.8 });
    },
  },
  bird: { shut: (e) => put(e, { x: -1, y: -1, s: 0.982 }, () => put(e, { x: 13, y: 10, s: 0.98 }, () => linnet(e, { sing: 0 }))) },
  lint: {
    // it cannot look
    shut: (e) => {
      for (const [x, y, r] of [[-17, -8, 11.4], [15, -9, 12.4]] as const) {
        e.satin(S.ellipse(x, y + 0.6, r, r, 0, 22), (_x, _y, q) => shade(0x8d86a0, (q - 0.5) * 0.09), 0.2, { w: 2.4, shadow: 0 });
        for (const k of [-1, 1]) ink(e, S.pts(x - 8, y - 4 * k + 1, x, y + 1, x + 8, y - 4 * k + 1), 0x2f283b, { w: 2.6, even: 0.9, shadow: 0 });
      }
    },
  },
  tidy: {
    // Round the back, every corner has been gone over in the smallest stitches she could manage.
    back: (e) => put(e, { x: 0, y: -1, rot: 0.035, s: 0.95 }, () => {
      const p = S.pts(-71, -66, -34, -61, 20, -67, 68, -62, 72, -24, 67, 20, 73, 63, 40, 70, -10, 64, -66, 69, -72, 40, -67, -10);
      e.fabric(p, { color: 0xe6d3a2, weave: Weave.Linen, puff: 9, lift: 0.8, shadow: 1, pitch: 1.8 });
      for (const q of edge(p, 6.4)) if (e.rnd() < 0.7) e.line(q.x - q.nx * 2, q.y - q.ny * 2, q.x + q.nx * (2 + e.rnd() * 5), q.y + q.ny * (2 + e.rnd() * 5), shade(0xdcc08c, (e.rnd() - 0.5) * 0.1), { w: 1.4, shadow: 0.3 });
      for (const q of edge(S.offset(p, -14), 23)) { e.line(q.x, q.y, q.x - q.nx * 9 + 2, q.y - q.ny * 9, 0x3d5c90, { w: 5, shadow: 0.4, gloss: 0.2 }); e.knot(q.x, q.y, 3.4, 0x33507f, { shadow: 0.5 }); }
      for (const [x, y, a, b] of [[-66, -58, 1, 1], [66, -56, -1, 1], [66, 58, -1, -1], [-64, 58, 1, -1]] as const) for (let i = 0; i < 8; i++) for (let j = 0; j < 8 - i; j++) { const u = x + a * (4 + i * 4.6), v = y + b * (4 + j * 4.6); e.line(u - 1.5, v + 1.2, u + 1.5, v - 1.2, 0xfdf8ea, { w: 1.6, shadow: 0.5, gloss: 0.8 }); }
    }),
  },
  'ferry.1': {}, 'ferry.2': {
    whelk: (e) => {
      // point to the left, and the way in at the front
      const p = S.blob(S.pts(-27, -7, -16, -14, -2, -17, 12, -15, 21, -5, 22, 8, 27, 15, 14, 16, 2, 13, -12, 4), 6), c = ramp([[0, 0xf8ead0], [0.5, 0xd9b48f], [1, 0x9a6f58]]);
      felt(e, p, 0xd9b896, { puff: 11, lift: 1, shadow: 1 });
      e.satin(p, (x, y, r) => shade(c(clamp01((y + 16) / 32 + (r - 0.5) * 0.2)), 0.07 * Math.sin((x + y * 0.4) * 0.72)), 1.1, { w: 2, len: 12, gloss: 0.8, shadow: 0.1 });
      for (const [x, a, b] of [[-19, -11, -3], [-12, -14, 3], [-3, -16, 10], [8, -15, 14]] as const) ink(e, S.curve(S.pts(x, a, x + 5, (a + b) / 2, x + 1, b)), 0x8a5f4c, { w: 2, even: 0.6, shadow: 0 });
      e.satin(S.blob(S.pts(11, 1, 19, -3, 21, 8, 24, 14, 14, 13), 5), 0x6b3f3a, 1.2, { w: 1.9, shadow: 0, gloss: 0.9 });
      ink(e, S.curve(S.pts(11, 2, 19, -4, 22, 7)), 0xf6e8d4, { w: 2.4, even: 0.8 });
    },
  },
  lost: {
    // Blue.
    kite: (e) => {
      const p = S.pts(0, -44, 27, -8, 0, 36, -27, -8);
      felt(e, p, 0x4f78a8, { puff: 3, shadow: 1 });
      e.satin(S.pts(0, -44, 27, -8, 0, -8), (_x, _y, r) => shade(0x6f9ac4, (r - 0.5) * 0.06), 0.9, { w: 2.2, len: 26, shadow: 0.1 });
      e.satin(S.pts(-27, -8, 0, -8, 0, 36), (_x, _y, r) => shade(0x3f658f, (r - 0.5) * 0.06), 0.9, { w: 2.2, len: 26, shadow: 0.1 });
      e.back(S.pts(0, -43, 0, 35), C.cream, { w: 1.8, len: 6 });
      e.back(S.pts(-26, -8, 26, -8), C.cream, { w: 1.8, len: 6 });
      const t = S.curve(S.pts(0, 36, 9, 48, -4, 60, 8, 74));
      twine(e, t, 1.8, C.oat);
      for (const [x, y] of [[4, 47], [0, 60], [5, 70]] as const) for (const s of [-1, 1]) e.satin(S.leaf(x, y, 9, 5, s > 0 ? 0.3 : 3.4), s > 0 ? C.rose : C.butter, 1, { w: 1.7, shadow: 0.5 });
    },
    // The school hat. She looked at it for some time.
    hat: (e) => {
      e.satin(S.ellipse(0, 6, 33, 9, 0, 34), (x, _y, r) => shade(0xd9b773, -x * 0.0014 + (r - 0.5) * 0.07), 0, { w: 2.2, len: 24, shadow: 1 });
      const d = [...S.arc(0, 3, 21, 24, Math.PI, Math.PI * 2, 20), ...S.arc(0, 3, 21, 5, 0, Math.PI, 14)];
      felt(e, d, 0xd9b773, { puff: 12, lift: 1, shadow: 0.8 });
      e.satin(d, (x, _y, r) => shade(0xe0c081, 0.03 - (x + 8) * 0.003 + (r - 0.5) * 0.06), 0.1, { w: 2.3, len: 18, shadow: 0.1 });
      e.satinPath(S.arc(0, 1, 21, 5, 0.05, Math.PI - 0.05, 16), 6, (_x, _y, r) => shade(0x2f5b4c, (r - 0.5) * 0.06), { w: 1.9, slant: 0, shadow: 0.5 });
    },
    label: (e) => { for (const s of [-1, 1]) twine(e, S.curve(S.pts(-15 + s, 0, -9, -12, s * 9 + 2, -17)), 1.5, C.oat); tag(e, 34, 19, { string: false }); hand(e, 'Pocket', 4, 3.4, 8, C.ink, { align: 'center', w: 1.3 }); },
  },
  band: {
    // It has rained on nobody else all evening.
    cloud: (e) => {
      const p = S.blob(S.pts(-78, 6, -80, -10, -60, -20, -44, -36, -16, -38, 2, -30, 22, -42, 48, -34, 58, -20, 80, -12, 80, 6, 44, 12, 0, 9, -44, 13), 6);
      felt(e, p, 0x596078, { puff: 22, lift: 1, shadow: 1 });
      e.satin(p, (x, y, r) => mix(0xaab0bd, 0x474d66, clamp01((y + 40) / 48 + x * 0.001 + (r - 0.5) * 0.18)), 0.03, { w: 3.2, len: 30, gloss: 0.4, shadow: 0.1 });
      for (const q of [S.pts(-60, -16, -46, -24, -30, -22), S.pts(8, -26, 26, -32, 42, -24)]) ink(e, S.curve(q), 0xc9cdd4, { w: 2.6, even: 0.3, shadow: 0 });
    },
    // where the collection was going to be
    cap: (e) => {
      const p = S.blob(S.pts(-20, -4, -13, -12, 0, -14, 13, -12, 20, -4, 14, 6, 0, 9, -14, 6), 5);
      felt(e, p, 0x35456a, { puff: 8, lift: 1, shadow: 1 });
      e.satin(S.ellipse(0, -5, 15, 6, 0, 22), 0x1d2338, 0, { w: 2, shadow: 0 });
      for (const [x, y, c] of [[-6, -5, 0xe4bf68], [2, -7, 0xb5533f], [7, -4, 0x5c9793], [-1, -3, 0xf4e8cf]] as const) e.button(x, y, 4, c, 2, x, null, { shadow: 0.6 });
    },
  },
  coat: {
    // The pocket. It is a good deep one: there is sand in it, and a toffee paper
    gape: (e) => {
      const p = S.blob(S.pts(4, 28, 19, 24.6, 35, 29, 33, 34, 19, 34, 6, 33), 5);
      e.fabric(p, { color: 0x3a2620, weave: Weave.Felt, puff: 3, lift: -1, shadow: 0 });
      e.satin(p, (_x, y, r) => shade(0x432c22, (r - 0.5) * 0.06 - (y - 24) * 0.006), 0, { w: 2, len: 18, shadow: 0 });
      ink(e, S.curve(S.pts(4, 28.4, 19, 25, 35, 29.2)), 0xa87c48, { w: 2.2, even: 0.8, shadow: 0.2 });
    },
    purse: (e) => {
      const c: Rgb = 0xc79a62, p = [...S.curve(S.pts(3, 30, 19, 32.4, 36, 31)), ...S.curve(S.pts(36.6, 48, 33, 59, 20, 60.6, 6, 58.6, 2.4, 48))];
      e.fabric(p, { color: c, weave: Weave.Felt, puff: 7, lift: 0.95, shadow: 1, pitch: 1.7 });
      turn(e, p, shade(c, -0.12), { depth: 8, w: 2 });
      turn(e, p, shade(c, 0.07), { depth: 5, w: 1.9, toward: 3.9, wrap: 0.3 });
      for (const q of edge(p, 5.2)) if (q.ny > -0.4 || Math.abs(q.nx) > 0.75) e.line(q.x, q.y, q.x - q.nx * 4.4, q.y - q.ny * 4.4, 0xf0dcb4, { w: 1.4, shadow: 0.5 });
      e.satinPath(S.curve(S.pts(3, 31, 19, 33.4, 36, 32)), 4.4, (_x, _y, r) => shade(0xd4a970, (r - 0.5) * 0.06), { w: 1.8, slant: 0.2, shadow: 0.9 });
    },
  },
  jigsaw: {
    // what it is propped up on: part of a deck chair
    strut: (e) => {
      for (const [x0, y0, x1, y1] of [[76, -78, 108, 34], [-60, -80, -103, 30]] as const) {
        const p = S.pts(x0 - 4, y0, x0 + 4, y0, x1 + 4, y1, x1 - 4, y1 + 1);
        felt(e, p, 0x7a5638, { puff: 4, lift: 1, shadow: 0.9 });
        e.satin(p, (_x, _y, r) => shade(0x8a6342, (r - 0.5) * 0.08), Math.atan2(y1 - y0, x1 - x0), { w: 2.2, len: 26, shadow: 0.1 });
      }
    },
  },
  sorry: {
    // January. She has only the one glove, and is not going to look round.
    girl: (e) => {
      const c: Rgb = 0x2f5b4c;
      for (const x of [-7, 6]) { e.satinPath(S.pts(x, 60, x, 88), 6, (_x, _y, r) => shade(0x6b5a58, (r - 0.5) * 0.06), { w: 2, slant: 0.05, shadow: 0.4 }); felt(e, S.ellipse(x - 1, 90, 7, 4, 0, 14), 0x3a2a2c, { puff: 3, shadow: 1 }); }
      const coat = S.blob(S.pts(-13, -26, 0, -30, 13, -26, 20, 10, 27, 62, 0, 68, -27, 62, -20, 10), 5);
      felt(e, coat, c, { puff: 16, lift: 1, shadow: 1 });
      e.satin(coat, (x, y, r) => shade(mix(c, 0xd9b57c, clamp01(-0.5 - (x + y * 0.02) / 22)), -clamp01((x + 4) / 30) * 0.12 + 0.05 * Math.sin(x * 0.42) * clamp01((y - 6) / 40) + (r - 0.5) * 0.05), 1.57, { w: 2.6, len: 34, shadow: 0.1, gloss: 0.4 });
      e.satinPath(S.pts(-11, 14, 11, 14), 5, shade(c, -0.08), { w: 1.9, shadow: 0.6 });
      for (const [s, y1] of [[-1, 40], [1, 34]] as const) e.satinPath(S.curve(S.pts(s * 14, -20, s * 21, 4, s * 23, y1)), 10, (_x, _y, r) => shade(c, -0.03 * s + (r - 0.5) * 0.05), { w: 2.2, shadow: 0.7 });
      // one mitten, and one hand
      felt(e, S.ellipse(-23, 45, 6, 7, 0, 16), 0x9c4a40, { weave: Weave.Knit, puff: 5, shadow: 0.9 });
      felt(e, S.ellipse(23, 38, 5, 5.4, 0, 16), 0xdba888, { puff: 4, shadow: 0.9 });
      const box = S.rect(-48, 52, 33, 24, 3);
      felt(e, box, 0x85502f, { puff: 5, lift: 1, shadow: 1 });
      e.satin(box, (x, y, r) => shade(0x8f5836, 0.05 - (x + 48 + y - 52) * 0.003 + (r - 0.5) * 0.06), 0, { w: 2.2, len: 20, gloss: 0.6, shadow: 0.1 });
      for (const x of [-42, -22]) e.line(x, 53, x, 75, 0xd0a468, { w: 2.6, shadow: 0.4 });
      e.satinPath(S.arc(-32, 52, 6, 6, Math.PI, Math.PI * 2, 8), 2.6, 0x53301f, { w: 1.6 });
      // the back of a head, and a scarf
      const hair = S.blob(S.pts(-15, -44, -10, -60, 4, -63, 15, -54, 16, -38, 10, -24, -8, -23, -15, -32), 6);
      felt(e, hair, 0x7a4c30, { puff: 13, lift: 1, shadow: 1 });
      pelt(e, hair, (x, y, r) => mix(0xb9804e, 0x5e3825, clamp01((x + 14) / 28 + (y + 60) / 80 + (r - 0.5) * 0.3)), (x) => 1.5 + x * 0.02, { w: 2.4, len: 11, lie: 1.57 });
      e.satinPath(S.curve(S.pts(-14, -27, 0, -21, 14, -27)), 9, (x, _y, r) => shade(Math.floor((x + 30) / 5) % 2 ? 0xefe4cb : 0xa9503f, (r - 0.5) * 0.06), { w: 2, slant: 0.05, shadow: 0.8 });
    },
  },
  change: {
    // Whoever it is, they are dressed not to be seen.
    sleeve: (e) => {
      const p = S.pts(-14, 6, -17, -200, 21, -200, 15, 6);
      e.fabric(p, { color: 0x2a2534, weave: Weave.Knit, puff: 15, lift: 0.9, shadow: 0.7, pitch: 2 });
      for (let i = 0; i < 5; i++) e.line(-12 + i * 6, -4, -12 + i * 6, 5, 0x45405a, { w: 2.4, shadow: 0.2 });
    },
  },
  bingo: {
    easel: (e) => {
      for (const [x0, x1] of [[-52, -74], [50, 72]] as const) e.satinPath(S.pts(x0, -76, x1, 94), 7, (x, _y, r) => shade(0x8d5f3e, -(x - x0) * 0.002 + (r - 0.5) * 0.07), { w: 2.6, slant: 0, shadow: 1 });
      e.satinPath(S.pts(-80, 78, 78, 77), 7, (_x, _y, r) => shade(0x9a6a46, (r - 0.5) * 0.07), { w: 2.6, slant: 0, shadow: 1 });
    },
    // Somebody's.
    teeth: (e) => {
      for (const [s, y] of [[-1, -6], [1, 5]] as const) {
        const g = [...S.arc(0, y, 19, 9, s < 0 ? Math.PI : 0, s < 0 ? Math.PI * 2 : Math.PI, 16)];
        felt(e, g, 0xc9807a, { weave: Weave.Silk, puff: 5, gloss: 0.9, shadow: 1 });
        for (let i = -3; i <= 3; i++) e.satin(S.rect(i * 4.8 - 2.1, y + (s < 0 ? -2.4 - 3 * (1 - Math.abs(i) / 4) : -2.6), 4.2, 6 + 2 * (1 - Math.abs(i) / 4), 1), 0xf7f0dc, 1.57, { w: 1.6, gloss: 1, shadow: 0.4 });
      }
    },
  },
  'supper.1': {
    food: (e) => dinner(e, -8, 50, 92),
    over: (e) => overleaf(e, 37, 48, -0.085, 90, 57, [['Unless', -8, 13], ["you're", 7, 13], ['hungry', 22, 13]]),
  },
  'supper.2': {
    inside: (e) => {
      const c = ramp([[0, 0xffe9a8], [0.5, 0xeea04a], [1, 0x9c4f22]]), box = S.rect(-73, 20, 102, 50, 3);
      e.fabric(box, { color: 0xd9822c, weave: Weave.Felt, puff: 4, lift: -0.8, shadow: 0 });
      e.satin(box, (x, y, r) => c(clamp01(Math.hypot((x + 22) / 60, (y - 40) / 34) * 0.9 + (r - 0.5) * 0.14)), 0, { w: 2.6, len: 40, gloss: 0.8, shadow: 0 });
      for (const y of [38, 60]) e.back(S.pts(-71, y, 27, y), 0x7c4a26, { w: 2.2, len: 9, shadow: 0.2 });
    },
    small: thimbleful,
    blank: (e) => overleaf(e, 42, -41, 0.055, 82, 82, []),
  },
  doorframe: {
    // The top of it. There is a lot of door left over.
    lintel: (e) => {
      const g: Rgb = 0xf3ead6, p = S.pts(-52, -126, 98, -126, 98, -90, -52, -90);
      felt(e, p, g, { puff: 6, lift: 0.9, shadow: 1.1 });
      e.satin(p, (_x, y, r) => shade(g, (y > -96 ? -0.1 : y < -116 ? 0.03 : -0.02) + (r - 0.5) * 0.035), 0, { w: 2.8, len: 60, gloss: 0.8, shadow: 0.1 });
      for (const y of [-97, -115]) e.back(S.pts(-51, y, 97, y), 0xa8987a, { w: 1.9, len: 11, shadow: 0 });
    },
    pencil: (e) => put(e, { x: -4, y: 0, rot: 0.02 }, () => pencil(e, 70, C.honey)),
    line: (e) => { for (let i = 0; i < 3; i++) e.back(S.pts(-30 + e.rnd() * 3, (e.rnd() - 0.5) * 2.4, 0, (e.rnd() - 0.5) * 1.4, 30 + e.rnd() * 3, (e.rnd() - 0.5) * 2.4), 0x26202c, { w: 2.2, len: 8, shadow: 0, gloss: 0.6 }); },
  },
  chair: {
    // a ring where a cup might have been
    scuffs: (e) => put(e, { x: 0, y: 1, s: 0.93 }, () => {
      const dark: Rgb = 0x4e2c1c, raw: Rgb = 0xcf9a68;
      e.back(S.ellipse(60, 10, 13, 5, 0, 20), 0x9b7458, { w: 2.2, len: 5, closed: true, shadow: 0, gloss: 0.2 });
      for (const [x, y, l, a, c] of [[84, 30, 9, 1.2, raw], [86, 48, 13, 1.5, raw], [83, 66, 8, 1.3, dark], [41, 40, 11, 1.7, raw], [42, 62, 14, 1.5, raw], [40, 78, 6, 1.2, dark], [70, 27, 12, 0.1, raw], [52, 27, 8, -0.1, dark], [93, -20, 12, 1.6, raw], [94, -38, 8, 1.7, raw]] as const) e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, { w: 2.4, shadow: 0, gloss: 0.1 });
      for (const [x, y] of [[66, 12], [74, 15], [48, 12]] as const) e.line(x, y, x + 5, y + 3, 0xb98f7f, { w: 2, shadow: 0 });
    }),
  },
  // Written out in four goes, so that it can be seen to be written.
  list: Object.fromEntries(['STUFFING', 'BUTTONS', 'DIFFERENT THREAD'].flatMap((t, i) => {
    const all: Recipe = (e) => put(e, { x: -36, y: 0, rot: 0.012, s: 0.975 }, () => {
      // (There is only just room for the last of them.)
      const lines = i === 2 ? t.split(' ') : [t], size = i === 2 ? 10 : 14.4;
      for (const [j, w] of lines.entries()) hand(e, w, -44, i === 2 ? 72 + j * 11.6 : 78, size, 0x4c4a55, { w: size * 0.2, shake: 1.8, track: handWidth(w, size) > 92 ? -0.8 : 0 });
    });
    return [1, 2, 3, 4].map((j) => [`word${i}.${j}`, unfinished(all, j / 4)]);
  })),
  clock: {
    // It feels it should have some of the credit.
    glad: (e) => {
      for (const s of [-1, 1]) {
        const x = (-3 + s * 15.5) * 0.975, y = -25 * 0.975;
        e.satin(S.ellipse(x, y, 9.4, 10.4, 0, 24), (_x, _y, r) => shade(0xf8f0dc, (r - 0.5) * 0.03), 0, { w: 2.4, shadow: 0 });
        ink(e, S.curve(S.pts(x - 7, y + 2.4, x, y - 4, x + 7, y + 2.4)), C.ink, { w: 2.8, even: 0.7, shadow: 0.1 });
      }
    },
    // Very flustered, with the potatoes not done.
    dinner: (e) => { plate(e, 56, 14); dinner(e, 0, -4, 86); for (const [x, y] of [[-30, -12], [28, -14], [2, -40]] as const) { felt(e, S.ellipse(x, y, 13, 10, 0.3, 20), 0xc9a878, { puff: 9, lift: 1, shadow: 1 }); for (let i = 0; i < 4; i++) e.knot(x - 6 + e.rnd() * 12, y - 4 + e.rnd() * 8, 1.1, 0x8a6b48, { shadow: 0 }); } },
  },
  mending: {
    // four inches, and it must have taken somebody all night
    seam: (e) => { for (let i = 0; i < 26; i++) { const x = 18 + i * 1.5, y = -30 + Math.sin(i * 0.4) * 2.4; e.line(x, y - 5, x + 0.8, y + 5, 0xfff3cf, { w: 1.2, gloss: 1, shadow: 0.2 }); } },
    hole: (e) => {
      const p = S.leaf(10, -26, 54, 21, 0.06, 0.5);
      e.fabric(p, { color: 0x1d1826, weave: Weave.Felt, puff: 5, lift: -1.2, shadow: 0 });
      for (const q of edge(p, 4.4)) e.line(q.x, q.y, q.x - q.nx * (3 + e.rnd() * 7), q.y - q.ny * (3 + e.rnd() * 7) + e.rnd() * 3, shade(0x9fb0b6, (e.rnd() - 0.5) * 0.12), { w: 1.6, shadow: 0.4 });
    },
  },
  scissors: {
    star: (e) => { const p = S.star(0, 0, 13, 5.6, 5); felt(e, p, 0xfcf5e4, { puff: 1.5, shadow: 1, pitch: 1.1, gloss: 0.12 }); e.back(S.pts(0, -11, 0, 5), 0xe6dabd, { w: 1.4, len: 5, shadow: 0 }); },
    // holding hands
    ladies: (e) => {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 25, c: Rgb = i % 2 ? 0xf3e9d2 : 0xfcf5e4;
        e.fabric(S.pts(x - 12.6, -7, x - 4, -11, x - 3, -14, x + 3, -14, x + 4, -11, x + 12.6, -7, x + 12.6, -3, x + 5, -5, x + 10, 16, x + 3.4, 16, x + 3, 24, x + 1, 24, x + 0.6, 16, x - 0.6, 16, x - 1, 24, x - 3, 24, x - 3.4, 16, x - 10, 16, x - 5, -5, x - 12.6, -3), { color: c, weave: Weave.Felt, puff: 1, shadow: 0.8, pitch: 1.1, gloss: 0.12 });
        e.fabric(S.ellipse(x, -19, 6, 6, 0, 18), { color: c, weave: Weave.Felt, puff: 1, shadow: 0.6, pitch: 1.1, gloss: 0.12 });
        if (i) e.back(S.pts(x - 12.5, -9, x - 12.5, 14), 0xdccfb0, { w: 1.2, len: 5, shadow: 0 });
      }
    },
  },
  tacking: {
    // done properly, at last
    proper: (e) => put(e, { s: 0.965 }, () => { for (const q of S.resample(S.pts(2, -80, 5, -30, 0, 20, 5, 82), 5.4)) { e.line(q.x - 4.4, q.y - 2.2, q.x + 4.8, q.y + 2, 0xfdf8ea, { w: 2, shadow: 0.7, gloss: 0.8 }); } }),
    // They might put one up.
    picture: (e) => {
      twine(e, S.pts(-13, -12, 0, -24, 13, -12), 1.7, C.oat);
      const f = S.rect(-20, -13, 40, 31, 2);
      felt(e, f, 0x9a6a40, { puff: 5, lift: 1, shadow: 1 });
      e.satinPath(S.rect(-17.6, -10.6, 35.2, 26.2, 1), 5, (x, y) => brass(clamp01(0.4 + (x + y) / 90)), { w: 1.8, closed: true, gloss: 1, shadow: 0.3 });
      e.satin(S.rect(-14, -7, 28, 11), 0xa3c0cd, 0, { w: 2, len: 20, shadow: 0 });
      e.satin(S.rect(-14, 4, 28, 8.4), 0x86a65a, 0, { w: 2, len: 20, shadow: 0 });
      e.line(4, 5, 4, -3, 0x8d5133, { w: 2, shadow: 0 });
      e.knot(4, -4, 3.6, 0x5d7c44, { shadow: 0.3 });
    },
    // there is another one underneath
    under: (e) => put(e, { s: 0.965 }, () => {
      const p = S.pts(-26, -72, 30, -76, 82, -73, 83, 0, 80, 74, 20, 77, -18, 75);
      e.fabric(p, { color: 0x4f78a8, print: Print.Florets, color2: 0xf4e8cf, color3: 0xdf9f3c, scale: 24, puff: 6, lift: 0.8, shadow: 1, pitch: 2 });
      e.run(S.offset(p, -6), 0xf4e8cf, { w: 2, len: 5, gap: 4, closed: true, shadow: 0.3 });
    }),
  },
  cat: {
    // One eye. That is generally enough.
    eye: (e) => put(e, { x: -2, y: -1, s: 0.98 }, () => put(e, { x: -44, y: 17, rot: -0.12 }, () => {
      const p = S.leaf(-31, 1, 24, 15, 0.12, 0.5);
      e.satin(p, 0x2b2126, 0.1, { w: 2.2, shadow: 0.3 });
      e.satin(S.xf(p, { x: -19.4 * 0.16, y: 0.4, s: 0.84 }), (x, y, r) => mix(0xf3d27a, 0xb9802f, clamp01(Math.hypot(x + 19, y - 3) / 11 + (r - 0.5) * 0.3)), 1.4, { w: 1.9, gloss: 1, shadow: 0 });
      e.satin(S.leaf(-19, -3, 12, 4.4, 1.57, 0.5), 0x1a1418, 1.57, { w: 1.7, shadow: 0, gloss: 1 });
      e.knot(-21, 0.4, 1.1, 0xfffaf0, { shadow: 0, gloss: 1 });
    })),
  },
};
