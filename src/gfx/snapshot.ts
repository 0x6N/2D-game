// Turns embroidery recipes into lit, transparent canvases for the DOM: icons, panels, buttons, labels.
import { Emb } from '../art/emb.ts';
import { embBounds, type Recipe } from './atlas.ts';
import { FULLSCREEN_VS, type GL, Program, Target } from './gl.ts';
import type { StitchRenderer } from './stitchgl.ts';

const FS = `
precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_a,u_n; uniform float u_fade;
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){
  vec4 a=texture(u_a,v_uv), n=texture(u_n,v_uv);
  if(a.a<.002){ o=vec4(0.); return; }
  float cover = n.a; // contact shadows have albedo alpha but little normal
  vec3 alb=lin(a.rgb/max(a.a,1e-3)); vec3 nt=n.rgb/max(n.a,1e-3); vec2 q=nt.rg*2.-1.; vec3 N=vec3(q,sqrt(max(.03,1.-dot(q,q))));
  vec3 key=normalize(vec3(-.5,-.62,.62));
  vec3 L=vec3(.38,.40,.50)*(.72+.28*N.z)+vec3(1.18,1.04,.86)*max(dot(N,key),0.);
  float sp=pow(max(dot(N,normalize(key+vec3(0.,0.,1.))),0.),28.)*nt.b;
  vec3 c=alb*L*1.12+sp*vec3(1.,.93,.8)*.17; c=c/(1.+c*.12);
  float g=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(g)*vec3(.9,.9,1.),u_fade);
  c=pow(c,vec3(1./2.2)); o=vec4(c*a.a,a.a);
}`;

export class Snapshots {
  private readonly prog: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly cache = new Map<string, HTMLCanvasElement>();

  constructor(private readonly gl: GL, private readonly sr: StitchRenderer) {
    this.prog = new Program(gl, FULLSCREEN_VS, FS, 'snapshot');
    this.vao = gl.createVertexArray()!;
  }

  /** Sewn already? */
  has(key: string, ppu: number): boolean {
    return this.cache.has(`${key}@${ppu}::0`);
  }

  /** Renders a recipe to its own canvas. `box` fixes the framing; otherwise it hugs the stitches. */
  bake(key: string, r: Recipe, ppu: number, box?: [number, number, number, number], fade = 0): HTMLCanvasElement {
    const k = `${key}@${ppu}:${box?.join(',') ?? ''}:${fade}`;
    const hit = this.cache.get(k);
    if (hit) return hit;
    const e = new Emb(11);
    r(e);
    const b = box ? { x0: box[0], y0: box[1], x1: box[2], y1: box[3] } : embBounds(e);
    if (!box) {
      b.x0 -= 3;
      b.y0 -= 3;
      b.x1 += 3;
      b.y1 += 3;
    }
    const w = Math.max(1, Math.ceil((b.x1 - b.x0) * ppu)), h = Math.max(1, Math.ceil((b.y1 - b.y0) * ppu));
    const gl = this.gl;
    const mat = new Target(gl, w, h, [{}, {}]), out = new Target(gl, w, h, [{}]);
    mat.bind();
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.sr.draw(e, { x0: b.x0, y0: b.y0, x1: b.x0 + w / ppu, y1: b.y0 + h / ppu, ppu });
    out.bind();
    gl.disable(gl.BLEND);
    this.prog.use().tex('u_a', 0, mat.tex[0]!).tex('u_n', 1, mat.tex[1]!).f('u_fade', fade);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    mat.dispose();
    out.dispose();
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!, img = ctx.createImageData(w, h);
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3]!;
      const q = a > 0 ? 255 / a : 0;
      img.data[i] = Math.min(255, px[i]! * q);
      img.data[i + 1] = Math.min(255, px[i + 1]! * q);
      img.data[i + 2] = Math.min(255, px[i + 2]! * q);
      img.data[i + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    this.cache.set(k, c);
    return c;
  }
}
