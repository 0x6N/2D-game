// A light that knows what it is falling on.
//
// A sprite can tell which way each of its threads is facing. It cannot tell that it is round, or that it is only one part of something, and so with a low
// sun behind it, it is as bright in front as it is at the edge, and looks stuck on. So whatever stands in a place is first put together on a sheet of its
// own, and then laid on the cloth as one thing; and while it is being laid there, every bit of it looks towards the lamp, and sees how much of the rest is
// in the way. That gives it a burning edge with the fluff alight along it, a near side, a far side, and a dark foot.
import { type GL, FULLSCREEN_VS, Program, Target } from '../../gfx/gl.ts';
import type { Renderer } from '../../gfx/renderer.ts';

type Tint = readonly [r: number, g: number, b: number];

/** What there is to be lit by, in one of the places. */
export interface LitBy {
  /** Where it comes from. */
  x: number;
  y: number;
  /** What the side towards it is multiplied by, and what the side away from it is. */
  near: Tint;
  far: Tint;
  /** The edge that catches it; and the one on the other side, which only gets what comes down out of the sky. */
  rim: Tint;
  sky: Tint;
}

const FS = `
precision highp float; in vec2 v_uv;
uniform sampler2D u_g0,u_g1,u_g2;
uniform vec4 u_inv;   // sheet -> scene
uniform vec2 u_unit;  // one unit of the scene, on the sheet
uniform vec3 u_lamp;  // where it is, and how far in its light gets
uniform vec3 u_near,u_far,u_rim,u_sky;
uniform vec3 u_foot;  // where the ground is, how far up the dark comes from it, and how dark
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float A(vec2 p){ return texture(u_g0,p).a; }
void main(){
  vec4 c = texture(u_g0,v_uv);
  vec2 w = v_uv*u_inv.xy+u_inv.zw, L = normalize(u_lamp.xy-w), s = L*u_unit;
  float foot = clamp((w.y-u_foot.x+u_foot.y)/u_foot.y,0.,1.);
  // the fluff, which is outside it
  float out_ = 1.-c.a, wool = .35+1.1*vn(w*.9), fuzz = out_>.02 ? out_*(A(v_uv-s*1.1)*.55+A(v_uv-s*2.3)*.3+A(v_uv-s*3.8)*.15)*(1.-foot*.8) : 0.;
  if(c.a<.004){ if(fuzz<.01) discard; o0 = o1 = vec4(0.); o2 = vec4(u_rim*fuzz*wool*.55,0.); return; }
  vec4 n = texture(u_g1,v_uv), e = texture(u_g2,v_uv);
  vec2 nn = n.rg/max(n.a,1e-3)*2.-1.;
  // how much of it is between here and the lamp
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), way = 0., sum = 0.;
  for(int i=0;i<12;i++){ float t = (float(i)+j)/12., k = 1.-t*.75; way += A(v_uv+s*(2.+u_lamp.z*t*(.4+.6*t)))*k; sum += k; }
  float lit = 1.-way/sum, edge = 1.-(A(v_uv+s*1.2)*.4+A(v_uv+s*2.6)*.35+A(v_uv+s*4.4)*.25);
  vec2 K = vec2(.62,-.78)*u_unit;
  float lee = 1.-(A(v_uv+K*1.2)*.55+A(v_uv+K*2.8)*.45);
  vec3 col = c.rgb*mix(u_far,u_near,smoothstep(.02,.92,lit))*(1.-foot*foot*u_foot.z);
  // It is round, near its edges.
  nn += L*edge*.5+vec2(.62,-.78)*lee*.22; float l = length(nn); if(l>.94) nn *= .94/l;
  float turned = clamp(dot(nn,L)*.9+.45,0.,1.3), up = clamp(dot(nn,vec2(.62,-.78))*.8+.5,0.,1.);
  o0 = vec4(col,c.a);
  o1 = vec4((nn*.5+.5)*c.a,n.b,c.a);
  o2 = vec4(e.rgb+(u_rim*edge*turned*(.55+.45*wool)+u_sky*lee*up*(1.-foot))*c.a+u_rim*fuzz*wool*.55,e.a);
}`;

/** What it keeps the light off. However many parts there are to it, it is one shadow: sharp where it starts, and softer and paler the further it has had to come. */
const DARK_FS = `
precision highp float; in vec2 v_uv;
uniform sampler2D u_g0;
uniform vec4 u_inv; uniform vec2 u_unit;
uniform vec4 u_how;   // where the ground is, how soft to begin with, and how much softer for every unit; how dark
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  vec2 w = v_uv*u_inv.xy+u_inv.zw;
  float far = max(0.,w.y-u_how.x), rad = u_how.y+u_how.z*far, a = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // (Most of the ground has nothing falling on it. It is not worth looking twice.)
  vec4 c = texture(u_g0,v_uv); vec2 m = rad*.8*u_unit;
  if(c.a+texture(u_g0,v_uv+m).a+texture(u_g0,v_uv-m).a+texture(u_g0,v_uv+m*vec2(1.,-1.)).a+texture(u_g0,v_uv+m*vec2(-1.,1.)).a<.004) discard;
  float fell = 0., near = c.g;
  for(int i=0;i<8;i++){
    float q = sqrt((float(i)+.5)/8.); vec2 d = vec2(cos(a),sin(a))*q; a += 2.39996;
    fell += texture(u_g0,v_uv+d*rad*u_unit).r;
    if(i>4) near += texture(u_g0,v_uv+d*min(rad,1.6)*u_unit).g;
  }
  float k = max(fell*.125*u_how.w*(1.-.42*smoothstep(0.,150.,far)), near*.25*.86);
  if(k<.004) discard;
  o0 = vec4(vec3(.05,.035,.09)*k,k); o1 = vec4(0.); o2 = vec4(0.,0.,0.,k);
}`;

/** The same thing again, upside down in a puddle. */
const WET_FS = `
precision highp float; in vec2 v_uv;
uniform sampler2D u_g0;
uniform vec4 u_inv; uniform vec4 u_cam;
uniform vec4 u_pool;  // its middle, and how far it goes each way
uniform vec3 u_at;    // where the water comes to, the time, how much of it there is
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  vec2 w = v_uv*u_inv.xy+u_inv.zw, q = (w-u_pool.xy)/u_pool.zw;
  float d = w.y-u_at.x, in_ = 1.-smoothstep(.72,.95,dot(q,q));
  if(d<0.||in_<.01) discard;
  vec2 p = vec2(w.x+(sin(w.y*.42-u_at.y*2.3)+.6*sin(w.y*.9+u_at.y*1.7))*(.4+d*.07), u_at.x-d*3.3);
  vec4 c = texture(u_g0,(p*u_cam.xy+u_cam.zw)*.5+.5);
  float k = c.a*in_*u_at.z*(1.-.62*smoothstep(2.,46.,d))*(.78+.22*sin(w.y*1.9+u_at.y*1.3));
  if(k<.004) discard;
  o0 = vec4(c.rgb/max(c.a,1e-3)*vec3(.76,.84,.86)*k,k); o1 = vec4(0.); o2 = vec4(0.,0.,0.,k);
}`;

const NONE = new Float32Array(4), KIND = [1.02, 0.95, 0.95] as const;
const sheets = new WeakMap<GL, Sheet>();

/** Somewhere to put a thing together before it is stood in the light. There is one, and whoever wants it next has it next. */
export class Sheet {
  static of(gl: GL): Sheet {
    let s = sheets.get(gl);
    if (!s) sheets.set(gl, (s = new Sheet(gl)));
    return s;
  }
  private readonly prog: Program;
  private readonly dark: Program;
  private readonly wet: Program;
  private readonly none: WebGLVertexArrayObject;
  private to: Target | null = null;
  private was: WebGLFramebuffer | null = null;
  private readonly box = new Int32Array(4);
  private w = 1;
  private h = 1;
  private x0 = Infinity;
  private y0 = Infinity;
  private x1 = -Infinity;
  private y1 = -Infinity;

  private constructor(private readonly gl: GL) {
    this.prog = new Program(gl, FULLSCREEN_VS, FS, 'keepsake light');
    this.dark = new Program(gl, FULLSCREEN_VS, DARK_FS, 'keepsake shadow');
    this.wet = new Program(gl, FULLSCREEN_VS, WET_FS, 'keepsake water');
    this.none = gl.createVertexArray()!;
  }
  /** Folded up and put away, until there is a use for it again. */
  fold(): void {
    this.to?.dispose();
    this.to = null;
  }

  /** Whatever is flushed from now on goes on the sheet, and not on the cloth. Say as you go along where it was put (round()). */
  open(r: Renderer): void {
    const gl = this.gl;
    this.x0 = this.y0 = Infinity;
    this.x1 = this.y1 = -Infinity;
    this.was = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    // (It comes clean, and is left clean: see lay().)
    if (!this.to) this.to = new Target(gl, r.width, r.height, [{}, {}, {}]);
    else this.to.resize(r.width, r.height);
    this.to.bind();
  }
  /** Something was put down round (x,y), no further than `w` and `h` from it. */
  round(x: number, y: number, w: number, h = w): void {
    this.x0 = Math.min(this.x0, x - w);
    this.y0 = Math.min(this.y0, y - h);
    this.x1 = Math.max(this.x1, x + w);
    this.y1 = Math.max(this.y1, y + h);
  }
  /** How wide it has turned out. */
  get wide(): number {
    return Math.max(0, this.x1 - this.x0);
  }
  /** Back to the cloth, and only the part of it that is wanted. False if none of it can be seen. */
  private back(r: Renderer, cv: readonly [number, number, number, number], m: number): boolean {
    const gl = this.gl, W = (this.w = r.width), H = (this.h = r.height), at = (v: number, k: number, o: number, n: number): number => Math.min(n, Math.max(0, Math.round(((v * k + o) * 0.5 + 0.5) * n)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.was);
    gl.viewport(0, 0, W, H);
    const l = at(this.x0 - m, cv[0], cv[2], W), q = at(this.x1 + m, cv[0], cv[2], W), b = at(this.y1 + m, cv[1], cv[3], H), t = at(this.y0 - m, cv[1], cv[3], H);
    if (!(q > l && t > b)) return false;
    this.box[0] = l;
    this.box[1] = b;
    this.box[2] = q - l;
    this.box[3] = t - b;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(l, b, q - l, t - b);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  /** `wipe`: that was the last that is wanted of it. It is only wiped where it has been used, that being a good deal less than all of it. */
  private lay(wipe = true): void {
    const gl = this.gl, b = this.box;
    gl.bindVertexArray(this.none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    if (wipe) {
      this.to!.bind();
      gl.scissor(b[0]! - 2, b[1]! - 2, b[2]! + 4, b[3]! + 4);
      for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.was);
      gl.viewport(0, 0, this.w, this.h);
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  /** What is on the sheet is a shadow: in red, whatever has fallen on the ground, and in green, wherever something touches it. `soft`: how soft it is where it starts; `more`: how much softer it gets for every unit it comes. */
  shade(r: Renderer, cv: readonly [number, number, number, number], ground: number, soft: number, more: number, dark: number): void {
    if (!this.back(r, cv, 14)) return;
    this.dark.use().tex('u_g0', 0, this.to!.tex[0]!).f('u_inv', 2 / cv[0], 2 / cv[1], (-1 - cv[2]) / cv[0], (-1 - cv[3]) / cv[1]).f('u_unit', cv[0] * 0.5, cv[1] * 0.5).f('u_how', ground, soft, more, dark);
    this.lay();
  }

  /** What is on the sheet, seen in some water: a pool round (x,y), `w` by `h` each way from there, with whatever is on the sheet standing in it at `at`. (Then it can be laid down over that.) */
  mirror(r: Renderer, cv: readonly [number, number, number, number], x: number, y: number, w: number, h: number, at: number, t: number, k: number): void {
    const a = this.y0, b = this.y1;
    this.y0 = at;
    this.y1 = y + h;
    if (this.back(r, cv, 2)) {
      this.wet.use().tex('u_g0', 0, this.to!.tex[0]!).f('u_inv', 2 / cv[0], 2 / cv[1], (-1 - cv[2]) / cv[0], (-1 - cv[3]) / cv[1]).f('u_cam', cv[0], cv[1], cv[2], cv[3]).f('u_pool', x, y, w, h).f('u_at', at, t, k);
      this.lay(false);
    }
    this.y0 = a;
    this.y1 = b;
  }

  /** And down on the cloth it goes, lit. `foot`: where the ground is under it, if it is standing on any. `reach`: how far round it the light gets. `kind`: 1 for somebody whose face it is important to be able to see. `some`: how much of the light gets there. */
  close(r: Renderer, cv: readonly [number, number, number, number], by: LitBy, foot: number, reach: number, k = 1, kind = 0, some = 1): void {
    if (!this.back(r, cv, 6)) return;
    const q = this.to!;
    const stands = foot === foot, far = (i: 0 | 1 | 2): number => by.far[i] + (KIND[i] - by.far[i]) * kind, near = (i: 0 | 1 | 2): number => Math.min(by.near[i], by.far[i] * 1.3) * (1 - some) + by.near[i] * some;
    this.prog.use().tex('u_g0', 0, q.tex[0]!).tex('u_g1', 1, q.tex[1]!).tex('u_g2', 2, q.tex[2]!)
      .f('u_inv', 2 / cv[0], 2 / cv[1], (-1 - cv[2]) / cv[0], (-1 - cv[3]) / cv[1]).f('u_unit', cv[0] * 0.5, cv[1] * 0.5).f('u_lamp', by.x, by.y, reach)
      .f('u_near', near(0), near(1), near(2)).f('u_far', far(0), far(1), far(2))
      .f('u_rim', by.rim[0] * k * some, by.rim[1] * k * some, by.rim[2] * k * some).f('u_sky', by.sky[0] * k, by.sky[1] * k, by.sky[2] * k)
      .f('u_foot', stands ? foot : 1e6, 44, stands ? 0.24 : 0);
    this.lay();
  }
}
