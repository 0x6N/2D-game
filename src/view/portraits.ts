// Portraits for Inch's book: one creature, standing still for once, lit from the lamp side, on nothing.
import type { Renderer } from '../gfx/renderer.ts';
import { FULLSCREEN_VS, Program, Target } from '../gfx/gl.ts';
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import { noInput } from '../sim/types.ts';
import { ENEMIES } from '../content/index.ts';
import { CREATURE_ART } from '../art/creatures/index.ts';
import { Rig } from './rigs.ts';

const FS = `
precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_a,u_n,u_e;
vec3 lin(vec3 c){ return pow(max(c,vec3(0.)),vec3(2.2)); }
void main(){
  vec4 a=texture(u_a,v_uv), n=texture(u_n,v_uv), e=texture(u_e,v_uv);
  if(a.a<.004){ o=vec4(0.); return; }
  vec3 alb=lin(a.rgb/a.a), nt=n.rgb/max(n.a,1e-3); vec2 q=nt.rg*2.-1.; vec3 N=vec3(q,sqrt(max(.03,1.-dot(q,q))));
  vec3 key=normalize(vec3(-.5,-.62,.62));
  vec3 L=vec3(.38,.40,.50)*(.72+.28*N.z)+vec3(1.18,1.04,.86)*max(dot(N,key),0.);
  float sp=pow(max(dot(N,normalize(key+vec3(0.,0.,1.))),0.),28.)*nt.b;
  vec3 c=alb*L*1.12+sp*vec3(1.,.93,.8)*.17+lin(e.rgb/max(a.a,1e-3))*.6; c=c/(1.+c*.12);
  c=pow(c,vec3(1./2.2)); o=vec4(c*a.a,a.a);
}`;

export class Portraits {
  private readonly prog: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly rig = new Rig();
  private readonly cache = new Map<string, HTMLCanvasElement>();

  private static one: Portraits | null = null;
  /** The one studio. */
  static of(r: Renderer): Portraits {
    return (Portraits.one ??= new Portraits(r));
  }

  private constructor(private readonly r: Renderer) {
    this.prog = new Program(r.gl, FULLSCREEN_VS, FS, 'portrait');
    this.vao = r.gl.createVertexArray()!;
  }

  /** `size` in canvas pixels. Returns null for things nobody has drawn. */
  take(id: string, size = 128): HTMLCanvasElement | null {
    const hit = this.cache.get(id);
    if (hit) return hit;
    const def = ENEMIES.get(id), art = CREATURE_ART.get(id);
    if (!def || !art) return null;
    // Stands back for anybody who does not fit, and if there is nobody there at all, tries them on a thread.
    let wide = 1, held = false, px = this.shoot(id, wide, held);
    for (let i = 0; i < 4; i++) {
      const f = this.fits(px);
      if (f === 'yes') break;
      if (f === 'none') {
        if (held) return null;
        held = true;
      } else wide *= 1.45;
      px = this.shoot(id, wide, held);
    }
    const c = this.crop(px, size, Math.min(2.6, 74 / Math.max(10, def.r)));
    this.cache.set(id, c);
    return c;
  }

  private fits({ data, n }: { data: Uint8Array; n: number }): 'yes' | 'none' | 'no' {
    let any = false;
    for (let i = 3, k = 0; i < data.length; i += 4, k++) if (data[i]! > 40) {
      any = true;
      const x = k % n, y = Math.floor(k / n);
      if (x < 2 || y < 2 || x > n - 3 || y > n - 3) return 'no';
    }
    return any ? 'yes' : 'none';
  }

  private shoot(id: string, wide: number, held: boolean): { data: Uint8Array; n: number; ppu: number } {
    const r = this.r, gl = r.gl, w = new World(new Arena(['#####', '#####', '#####'], 200), 5, ENEMIES), n = 360;
    w.autoClear = false;
    w.player.x = w.player.px = 340;
    w.player.y = w.player.py = 60;
    let e = w.spawn(id, 0, 0, { emerge: 0.01 });
    const inp = noInput();
    // Long enough to be out and about, short of doing anything rash. If it leaves, wait for another.
    for (let i = 0; i < 46; i++) w.step(inp);
    if (e.dead || e.hidden) {
      e = w.spawn(id, 0, 0, { emerge: 0.01 });
      for (let i = 0; i < 6; i++) w.step(inp);
    }
    if (held) e.strung = 1;
    const half = (e.r * 4 + 34) * wide, ppu = n / (half * 2), cy = -e.r * 0.5 - (wide - 1) * 60, mat = new Target(gl, n, n, [{}, {}, {}]), out = new Target(gl, n, n, [{}]);
    for (let go = 0; go < 2; go++) {
      const sewn = r.atlas.resets;
      mat.bind();
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      r.batch.begin();
      this.rig.at(r.batch, 0, 0, 1, 1, 0, {});
      art_rig(id, this.rig, e, w);
      // If the sewing table filled up half-way through, do it again on the clean one.
      if (r.atlas.resets !== sewn) continue;
      mat.bind();
      r.batch.flush([2 / (half * 2), 2 / (half * 2), 0, (-2 * cy) / (half * 2)]);
      break;
    }
    out.bind();
    gl.disable(gl.BLEND);
    this.prog.use().tex('u_a', 0, mat.tex[0]!).tex('u_n', 1, mat.tex[1]!).tex('u_e', 2, mat.tex[2]!);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const data = new Uint8Array(n * n * 4);
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    mat.dispose();
    out.dispose();
    return { data, n, ppu };
  }

  /** Trims to the stitches and sits it in the middle, never blown up past what its size deserves. */
  private crop(p: { data: Uint8Array; n: number; ppu: number }, size: number, most: number): HTMLCanvasElement {
    const { data, n, ppu } = p, full = document.createElement('canvas'), out = document.createElement('canvas');
    full.width = full.height = n;
    out.width = out.height = size;
    const ctx = full.getContext('2d')!, img = ctx.createImageData(n, n);
    let x0 = n, y0 = n, x1 = 0, y1 = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!, q = a > 0 ? 255 / a : 0;
      img.data[i] = Math.min(255, data[i]! * q);
      img.data[i + 1] = Math.min(255, data[i + 1]! * q);
      img.data[i + 2] = Math.min(255, data[i + 2]! * q);
      img.data[i + 3] = a;
      if (a > 40) {
        const x = (i / 4) % n, y = Math.floor(i / 4 / n);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    if (x1 < x0) return out;
    ctx.putImageData(img, 0, 0);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min((size - 8) / bw, (size - 8) / bh, (most * 1.6) / ppu), g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(full, x0, y0, bw, bh, (size - bw * k) / 2, (size - bh * k) / 2, bw * k, bh * k);
    return out;
  }
}

const art_rig = (id: string, g: Rig, e: import('../sim/ents.ts').Enemy, w: World): void => CREATURE_ART.get(id)!.rig(g, e, 1.7, w);
