// Frame graph: material buffer -> lighting -> glow overlay -> bloom -> grade. The renderer knows
// nothing about the game; the view feeds it floors, sprites, ribbons, lights and glows.
import { type GL, FULLSCREEN_VS, Program, Target } from './gl.ts';
import { StitchRenderer } from './stitchgl.ts';
import { Atlas } from './atlas.ts';
import { Batch } from './batch.ts';
import type { Cloth } from './cloth.ts';
import type { Rgb } from '../core/color.ts';
import { b8, g8, r8 } from '../core/color.ts';
import type { Emb } from '../art/emb.ts';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
  /** Extra offset in world units: shake. */
  sx: number;
  sy: number;
  rot: number;
}

export interface Mood {
  /** Sky/ambient colour and strength */
  ambient: Rgb;
  ambientK: number;
  key: Rgb;
  keyK: number;
  /** Direction the key light comes from (x,y) with height z */
  keyDir: [number, number, number];
  /** Colour outside the cloth */
  void0: Rgb;
  void1: Rgb;
  /** Grade */
  lift: [number, number, number];
  gain: [number, number, number];
  sat: number;
  contrast: number;
  vignette: number;
  bloom: number;
}

export const DEFAULT_MOOD: Mood = {
  ambient: 0x8f9ccc, ambientK: 0.62, key: 0xffe7c2, keyK: 0.95, keyDir: [-0.5, -0.62, 0.62],
  void0: 0x100e1c, void1: 0x211d38, lift: [0, 0, 0.01], gain: [1.03, 1, 0.97], sat: 1.06, contrast: 1.04, vignette: 0.34, bloom: 0.34,
};

const LIN = `vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }`;
const HASH = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

const FLOOR_FS = `
precision highp float;
in vec2 v_uv;
uniform vec4 u_inv;          // screen uv -> world
uniform sampler2D u_alb, u_nrm, u_cloth;
uniform vec4 u_rect;         // floor texture world rect: x0,y0,w,h
uniform vec4 u_crect;        // cloth sim world rect
uniform vec2 u_ctexel;
uniform vec3 u_v0, u_v1;
uniform float u_time, u_faded, u_keep;
uniform vec4 u_blooms[16]; uniform int u_nb;
uniform sampler2D u_mask; uniform vec4 u_mrect;   // optional per-square 'already mended' map
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${HASH}
void main(){
  vec2 w = v_uv*u_inv.xy + u_inv.zw;
  vec2 cu = (w-u_crect.xy)/u_crect.zw;
  vec4 c = texture(u_cloth, cu);
  vec2 disp = c.yz;
  vec2 src = w - disp;
  vec2 uv = (src-u_rect.xy)/u_rect.zw;
  vec3 vd = vec3(0.);
  vec4 a = vec4(0.), n = vec4(0.);
  if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.){ a = texture(u_alb,uv); n = texture(u_nrm,uv); }
  vec2 e = u_ctexel;
  float hl = texture(u_cloth,cu-vec2(e.x,0.)).x, hr = texture(u_cloth,cu+vec2(e.x,0.)).x;
  float hu = texture(u_cloth,cu-vec2(0.,e.y)).x, hd = texture(u_cloth,cu+vec2(0.,e.y)).x;
  vec2 grad = vec2(hr-hl, hd-hu);
  // (Noise is dear, and this is every pixel there is: it is only worked out where it can be seen.)
  if(a.a<1.){
    // void: slow drifting depth, and the shadow of the quilt's edge upon it
    vec2 vp = w*.0016;
    float vv = vn(vp*2.+u_time*.02)*.6+vn(vp*5.-u_time*.03)*.4, edge = 0.;
    vec2 su = (src-vec2(14.,26.)-u_rect.xy)/u_rect.zw; if(su.x>0.&&su.y>0.&&su.x<1.&&su.y<1.) edge = textureLod(u_alb,su,4.5).a;
    vd = mix(u_v0,u_v1,vv)*(1.-.55*edge);
  }
  vec3 col = mix(vd, a.rgb/max(a.a,1e-3), a.a);
  vec2 nn = n.rg/max(n.a,1e-3)*2.-1.; float gl = n.b/max(n.a,1e-3);
  // memory returns in rings around every mend
  float alive = 1.-u_faded;
  if(u_mrect.z>0.) alive = max(alive, texture(u_mask, (src-u_mrect.xy)/u_mrect.zw).r);
  float rim = 0.;
  for(int i=0;i<u_nb;i++){
    vec4 b = u_blooms[i]; float d = length(src-b.xy);
    if(d<b.z-80.){ alive = max(alive,b.w); continue; }
    if(d>b.z+72.) continue;
    float wob = (vn(src*.018+b.xy)-.5)*70. + (vn(src*.07)-.5)*22.;
    float k = smoothstep(b.z+16., b.z-34., d+wob);
    alive = max(alive, k*b.w);
    rim += smoothstep(26.,0.,abs(d+wob-b.z))*b.w*smoothstep(1400.,200.,b.z);
  }
  float g = dot(col, vec3(.299,.587,.114));
  if(alive<1.&&a.a>0.){
  float moth = smoothstep(.62,.78,vn(src*.021+7.)*.7+vn(src*.09)*.3);
  vec3 faded = mix(vec3(g)*vec3(.60,.59,.66), vec3(.36,.35,.40), .38) * (1.-.22*moth);
  // How much of its own colour cloth keeps when it has been forgotten (the map has to be readable).
  faded = mix(faded, col*vec3(.66,.64,.72)*(1.-.16*moth), u_keep);
  col = mix(col, mix(faded, col, alive), a.a);
  }
  // radial puckers where the cloth is gathered
  float str = length(disp);
  float fold = 0.;
  if(str>.4){ float ang = atan(disp.y,disp.x); fold = sin(ang*17.+vn(src*.03)*5.)*smoothstep(.4,16.,str); }
  vec2 dn = str>.1 ? vec2(-disp.y,disp.x)/str : vec2(0.);
  vec2 N = nn*.9 - grad*.105 + dn*fold*.62;
  N *= a.a;
  float ln = length(N); if(ln>.95) N *= .95/ln;
  col *= 1.-clamp(-c.x*.012,0.,.22) - abs(fold)*.05;
  o0 = vec4(col,1.); o1 = vec4(N*.5+.5, gl*a.a, 1.);
  o2 = vec4(vec3(1.,.86,.55)*rim*.35*a.a + vd*(1.-a.a)*.55, 1.);
}`;

const AMBIENT_FS = `
precision highp float; in vec2 v_uv; out vec4 o;
uniform sampler2D u_g0,u_g1,u_g2;
uniform vec3 u_amb,u_key,u_kd;
${LIN}
void main(){
  vec3 alb = lin(texture(u_g0,v_uv).rgb); vec4 n = texture(u_g1,v_uv); vec3 em = texture(u_g2,v_uv).rgb;
  vec2 nx = n.rg*2.-1.; vec3 N = vec3(nx, sqrt(max(.03,1.-dot(nx,nx))));
  float kd = max(dot(N,u_kd),0.);
  vec3 L = u_amb*(.72+.28*N.z) + u_key*kd;
  vec3 H = normalize(u_kd+vec3(0.,0.,1.));
  float sp = pow(max(dot(N,H),0.),28.)*n.b;
  o = vec4(alb*L + u_key*sp*.16 + lin(em)*2.2, 1.);
}`;

const LIGHT_VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 a_l; layout(location=2) in vec4 a_c;
uniform vec4 u_cam; out vec2 v_w; out vec2 v_uv; flat out vec4 v_l; flat out vec4 v_c;
void main(){ vec2 w = a_l.xy+(a_q*2.-1.)*a_l.w; v_w=w; v_l=a_l; v_c=a_c; vec2 c=w*u_cam.xy+u_cam.zw; v_uv=c*.5+.5; gl_Position=vec4(c,0.,1.); }`;
const LIGHT_FS = `
precision highp float; in vec2 v_w; in vec2 v_uv; flat in vec4 v_l; flat in vec4 v_c; out vec4 o;
uniform sampler2D u_g0,u_g1;
${LIN}
void main(){
  vec3 d = vec3(v_l.xy-v_w, v_l.z); float r = length(d.xy)/v_l.w; if(r>=1.) discard;
  vec3 alb = lin(texture(u_g0,v_uv).rgb); vec4 n = texture(u_g1,v_uv);
  vec2 nx = n.rg*2.-1.; vec3 N = vec3(nx, sqrt(max(.03,1.-dot(nx,nx))));
  vec3 L = normalize(d); float f = 1.-r*r; f = f*f/(1.+r*r*3.);
  float k = max(dot(N,L)*.85+.15,0.);
  float sp = pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),34.)*n.b;
  o = vec4((alb*k + sp*.22)*v_c.rgb*f*v_c.a, 1.);
}`;

const GLOW_VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 a_p; layout(location=2) in vec4 a_c; layout(location=3) in vec4 a_s;
uniform vec4 u_cam; out vec2 v_q; flat out vec4 v_c; flat out vec4 v_s;
void main(){ vec2 q=a_q*2.-1.; v_q=q; v_c=a_c; v_s=a_s; float c=cos(a_s.x), s=sin(a_s.x); vec2 l=q*a_p.zw; vec2 w=a_p.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c); gl_Position=vec4(w*u_cam.xy+u_cam.zw,0.,1.); }`;
const GLOW_FS = `
precision highp float; in vec2 v_q; flat in vec4 v_c; flat in vec4 v_s; out vec4 o;
${HASH}
void main(){
  int k = int(v_s.y+.5); float r = length(v_q); float a = 0.; float p = v_s.z;
  if(k==0) a = pow(max(0.,1.-r),2.2);                                   // soft disc
  else if(k==1){ a = smoothstep(p,0.,abs(r-(1.-p))); }                   // ring, p=thickness
  else if(k==2){ a = pow(max(0.,1.-abs(v_q.y)),2.)*pow(max(0.,1.-abs(v_q.x)),.8); } // streak
  else if(k==3){ float x=abs(v_q.x),y=abs(v_q.y); a = max(smoothstep(.10,.0,x*(1.+y*2.))*max(0.,1.-y), smoothstep(.10,.0,y*(1.+x*2.))*max(0.,1.-x))+pow(max(0.,1.-r*1.4),3.); } // glint
  else if(k==4){ float n=vn(v_q*4.+p*9.); a = smoothstep(1.,.2,r+n*.55)*.8; } // puff
  else if(k==5){ float ang=atan(v_q.y,v_q.x); float s=pow(.5+.5*cos(ang*p),18.); a = s*max(0.,1.-r)*smoothstep(0.,.3,r); } // rays
  else { a = step(r,1.); }
  if(a<.002) discard;
  // v_s.w: 1 = additive, 0 = opaque-ish
  vec3 c = v_c.rgb*a*v_c.a; o = vec4(c, a*v_c.a*(1.-v_s.w));
}`;

const DOWN_FS = `
precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_t; uniform vec2 u_px; uniform float u_th;
void main(){
  vec3 s = texture(u_t,v_uv).rgb*4.;
  s += texture(u_t,v_uv+u_px*vec2(1.,1.)).rgb+texture(u_t,v_uv+u_px*vec2(-1.,1.)).rgb+texture(u_t,v_uv+u_px*vec2(1.,-1.)).rgb+texture(u_t,v_uv+u_px*vec2(-1.,-1.)).rgb;
  s /= 8.; if(u_th>0.){ float l=max(s.r,max(s.g,s.b)); s *= smoothstep(u_th*.7,u_th*1.6,l); s=min(s,vec3(12.)); }
  o = vec4(s,1.);
}`;
const UP_FS = `
precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_t; uniform vec2 u_px; uniform float u_k;
void main(){
  vec3 s = texture(u_t,v_uv+u_px*vec2(-1.,0.)).rgb*2.+texture(u_t,v_uv+u_px*vec2(1.,0.)).rgb*2.+texture(u_t,v_uv+u_px*vec2(0.,1.)).rgb*2.+texture(u_t,v_uv+u_px*vec2(0.,-1.)).rgb*2.;
  s += texture(u_t,v_uv+u_px*vec2(1.,1.)).rgb+texture(u_t,v_uv+u_px*vec2(-1.,1.)).rgb+texture(u_t,v_uv+u_px*vec2(1.,-1.)).rgb+texture(u_t,v_uv+u_px*vec2(-1.,-1.)).rgb;
  o = vec4(s/12.*u_k,1.);
}`;

const POST_FS = `
precision highp float; in vec2 v_uv; out vec4 o;
uniform sampler2D u_t,u_b; uniform vec2 u_res; uniform float u_time,u_bloom,u_sat,u_con,u_vig,u_ab,u_hurt,u_fade,u_grain; uniform vec3 u_lift,u_gain,u_fadeC;
${HASH}
vec3 tone(vec3 x){ x*=.92; return clamp((x*(2.35*x+.06))/(x*(2.20*x+.62)+.10),0.,1.); }
void main(){
  vec2 c = v_uv-.5; vec2 off = c*dot(c,c)*u_ab;
  vec3 s; if(u_ab>.0005){ s = vec3(texture(u_t,v_uv-off).r, texture(u_t,v_uv).g, texture(u_t,v_uv+off).b); } else s = texture(u_t,v_uv).rgb;
  s += texture(u_b,v_uv).rgb*u_bloom;
  s = tone(s);
  s = pow(s, vec3(1./2.2));
  s = (s-.5)*u_con+.5; s = s*u_gain+u_lift;
  float g = dot(s, vec3(.299,.587,.114)); s = mix(vec3(g), s, u_sat);
  float v = smoothstep(.25,1.05,length(c*vec2(1.,.86))*1.35);
  s *= 1.-v*u_vig;
  s = mix(s, vec3(.46,.03,.09), u_hurt*v*.9);
  s += (h21(v_uv*u_res+fract(u_time)*61.)-.5)*u_grain;
  s = mix(s, u_fadeC, u_fade);
  o = vec4(clamp(s,0.,1.),1.);
}`;

const COPY_FS = `precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_t; void main(){ o = texture(u_t,v_uv); }`;

const c3 = (c: Rgb, k = 1): [number, number, number] => {
  const f = (v: number): number => Math.pow(v / 255, 2.2) * k;
  return [f(r8(c)), f(g8(c)), f(b8(c))];
};

export const enum Glow {
  Disc = 0,
  Ring = 1,
  Streak = 2,
  Glint = 3,
  Puff = 4,
  Rays = 5,
  Solid = 6,
}

export interface PostFx {
  aberration: number;
  hurt: number;
  fade: number;
  fadeColor: Rgb;
}

export interface FloorTex {
  target: Target;
  x0: number;
  y0: number;
  w: number;
  h: number;
}

export class Renderer {
  readonly gl: GL;
  readonly stitch: StitchRenderer;
  readonly atlas: Atlas;
  readonly batch: Batch;
  mood: Mood = { ...DEFAULT_MOOD };
  readonly post: PostFx = { aberration: 0, hurt: 0, fade: 0, fadeColor: 0x15131f };
  readonly cam: Camera = { x: 0, y: 0, zoom: 1, sx: 0, sy: 0, rot: 0 };
  /** World units visible vertically at zoom 1. */
  viewH = 610;
  width = 1;
  height = 1;
  bloomOn = true;
  grain = 0.028;
  time = 0;

  private g: Target;
  private lit: Target;
  private mips: Target[] = [];
  private readonly pFloor: Program;
  private readonly pAmb: Program;
  private readonly pLight: Program;
  private readonly pGlow: Program;
  private readonly pDown: Program;
  private readonly pUp: Program;
  private readonly pPost: Program;
  readonly pCopy: Program;
  private readonly empty: WebGLVertexArrayObject;
  private readonly lightVao: WebGLVertexArrayObject;
  private readonly lightBuf: WebGLBuffer;
  private readonly glowVao: WebGLVertexArrayObject;
  private readonly glowBuf: WebGLBuffer;
  private lights = new Float32Array(8 * 96);
  private nl = 0;
  private glows = new Float32Array(12 * 2048);
  private ng = 0;
  private quad: WebGLBuffer;

  constructor(readonly canvas: HTMLCanvasElement, ppu = 2.25) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float');
    this.stitch = new StitchRenderer(gl);
    this.atlas = new Atlas(gl, this.stitch, ppu);
    this.batch = new Batch(gl, this.atlas);
    this.g = new Target(gl, 4, 4, [{}, {}, {}]);
    this.lit = new Target(gl, 4, 4, [{ format: 'rgba16f' }]);
    this.pFloor = new Program(gl, FULLSCREEN_VS, FLOOR_FS, 'floor');
    this.pAmb = new Program(gl, FULLSCREEN_VS, AMBIENT_FS, 'ambient');
    this.pLight = new Program(gl, LIGHT_VS, LIGHT_FS, 'light');
    this.pGlow = new Program(gl, GLOW_VS, GLOW_FS, 'glow');
    this.pDown = new Program(gl, FULLSCREEN_VS, DOWN_FS, 'down');
    this.pUp = new Program(gl, FULLSCREEN_VS, UP_FS, 'up');
    this.pPost = new Program(gl, FULLSCREEN_VS, POST_FS, 'post');
    this.pCopy = new Program(gl, FULLSCREEN_VS, COPY_FS, 'copy');
    this.empty = gl.createVertexArray()!;
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const mk = (attrs: number, stride: number): [WebGLVertexArrayObject, WebGLBuffer] => {
      const vao = gl.createVertexArray()!, buf = gl.createBuffer()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (let i = 0; i < attrs; i++) {
        gl.enableVertexAttribArray(1 + i);
        gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride * 4, i * 16);
        gl.vertexAttribDivisor(1 + i, 1);
      }
      gl.bindVertexArray(null);
      return [vao, buf];
    };
    [this.lightVao, this.lightBuf] = mk(2, 8);
    [this.glowVao, this.glowBuf] = mk(3, 12);
  }

  resize(w: number, h: number): void {
    this.width = w;
    this.height = h;
    // Held upright, it steps back far enough to show where a lunge will come down.
    this.viewH = Math.max(610, (720 * h) / w);
    if (this.g.resize(w, h)) {
      this.lit.resize(w, h);
      for (const m of this.mips) m.dispose();
      this.mips = [];
      let mw = w, mh = h;
      for (let i = 0; i < 5; i++) {
        mw = Math.max(2, mw >> 1);
        mh = Math.max(2, mh >> 1);
        this.mips.push(new Target(this.gl, mw, mh, [{ format: 'rgba16f' }]));
      }
    }
  }

  /** Clip-space transform for world coordinates in the current camera. y is down in the world. */
  camVec(): [number, number, number, number] {
    const c = this.cam, sy = (2 * c.zoom) / this.viewH, sx = (sy * this.height) / this.width;
    return [sx, -sy, -(c.x + c.sx) * sx, (c.y + c.sy) * sy];
  }
  /** World units visible horizontally. */
  get viewW(): number {
    return (this.viewH * this.width) / this.height;
  }
  worldToScreen(x: number, y: number): [number, number] {
    const v = this.camVec();
    return [((x * v[0] + v[2]) * 0.5 + 0.5) * this.width, (0.5 - (y * v[1] + v[3]) * 0.5) * this.height];
  }
  screenToWorld(px: number, py: number): [number, number] {
    const v = this.camVec();
    return [((px / this.width) * 2 - 1 - v[2]) / v[0], ((1 - (py / this.height) * 2) - v[3]) / v[1]];
  }

  /** Stitches a floor recipe into its own texture. */
  bakeFloor(e: Emb, x0: number, y0: number, w: number, h: number, ppu: number): FloorTex {
    const gl = this.gl;
    const lim = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    const k = Math.min(ppu, lim / w, lim / h);
    const t = new Target(gl, Math.ceil(w * k), Math.ceil(h * k), [{ filter: 'mip' }, { filter: 'mip' }]);
    t.bind();
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.stitch.draw(e, { x0, y0, x1: x0 + w, y1: y0 + h, ppu: k });
    for (const tex of t.tex) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    return { target: t, x0, y0, w, h };
  }

  light(x: number, y: number, z: number, radius: number, color: Rgb, k: number): void {
    if (this.nl >= 96) return;
    const c = c3(color), i = this.nl++ * 8, d = this.lights;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = radius;
    d[i + 4] = c[0]; d[i + 5] = c[1]; d[i + 6] = c[2]; d[i + 7] = k;
  }

  /** Unlit HDR shapes composited after lighting. `add` 1 = additive, 0 = covering. */
  glow(kind: Glow, x: number, y: number, w: number, h: number, rot: number, color: Rgb, a: number, p = 0, add = 1, hdr = 1): void {
    if (this.ng >= 2048) return;
    const c = c3(color, hdr), i = this.ng++ * 12, d = this.glows;
    d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = h;
    d[i + 4] = c[0]; d[i + 5] = c[1]; d[i + 6] = c[2]; d[i + 7] = a;
    d[i + 8] = rot; d[i + 9] = kind; d[i + 10] = p; d[i + 11] = add;
  }

  beginMaterials(): void {
    const gl = this.gl;
    this.batch.drawn = 0;
    this.g.bind();
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
  }

  drawFloor(f: FloorTex, cloth: Cloth, faded: number, blooms: Float32Array, nb: number, mask?: { tex: WebGLTexture; x0: number; y0: number; w: number; h: number; keep?: number }): void {
    const gl = this.gl, p = this.pFloor.use(), v = this.camVec();
    gl.disable(gl.BLEND);
    // uv in [0,1] -> world
    p.f('u_inv', 2 / v[0], 2 / v[1], (-1 - v[2]) / v[0], (-1 - v[3]) / v[1]);
    p.tex('u_alb', 0, f.target.tex[0]!).tex('u_nrm', 1, f.target.tex[1]!).tex('u_cloth', 2, cloth.tex);
    p.f('u_rect', f.x0, f.y0, f.w, f.h);
    p.f('u_crect', cloth.x0, cloth.y0, cloth.cols * cloth.cell, cloth.rows * cloth.cell);
    p.f('u_ctexel', 1 / cloth.cols, 1 / cloth.rows);
    const m = this.mood;
    p.f('u_v0', r8(m.void0) / 255, g8(m.void0) / 255, b8(m.void0) / 255);
    p.f('u_v1', r8(m.void1) / 255, g8(m.void1) / 255, b8(m.void1) / 255);
    p.f('u_time', this.time).f('u_faded', faded).f('u_keep', mask?.keep ?? 0).i('u_nb', nb);
    p.tex('u_mask', 3, mask?.tex ?? f.target.tex[0]!);
    p.f('u_mrect', mask?.x0 ?? 0, mask?.y0 ?? 0, mask?.w ?? 0, mask?.h ?? 1);
    if (nb > 0) p.fv('u_blooms', 4, blooms);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private full(): void {
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** Lighting, glow, bloom, grade. Leaves the default framebuffer (or `out`) bound for UI. */
  finish(out: Target | null = null): void {
    const gl = this.gl, m = this.mood, cv = this.camVec();
    this.lit.bind();
    gl.disable(gl.BLEND);
    const a = c3(m.ambient, m.ambientK * 1.9), k = c3(m.key, m.keyK * 1.75);
    const kl = Math.hypot(...m.keyDir);
    this.pAmb.use().tex('u_g0', 0, this.g.tex[0]!).tex('u_g1', 1, this.g.tex[1]!).tex('u_g2', 2, this.g.tex[2]!)
      .f('u_amb', ...a).f('u_key', ...k).f('u_kd', m.keyDir[0] / kl, m.keyDir[1] / kl, m.keyDir[2] / kl);
    this.full();
    if (this.nl) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(this.lightVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lightBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.lights, gl.DYNAMIC_DRAW);
      this.pLight.use().tex('u_g0', 0, this.g.tex[0]!).tex('u_g1', 1, this.g.tex[1]!).f('u_cam', ...cv);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nl);
      this.nl = 0;
    }
    if (this.ng) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.glowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.glows, gl.DYNAMIC_DRAW);
      this.pGlow.use().f('u_cam', ...cv);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ng);
      this.ng = 0;
    }
    gl.disable(gl.BLEND);
    if (this.bloomOn) {
      let src = this.lit;
      this.pDown.use();
      this.mips.forEach((mp, i) => {
        mp.bind();
        this.pDown.tex('u_t', 0, src.tex[0]!).f('u_px', 1 / src.w, 1 / src.h).f('u_th', i === 0 ? 1.35 : 0);
        this.full();
        src = mp;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.pUp.use();
      for (let i = this.mips.length - 1; i > 0; i--) {
        const s = this.mips[i]!, d = this.mips[i - 1]!;
        d.bind();
        this.pUp.tex('u_t', 0, s.tex[0]!).f('u_px', 1 / s.w, 1 / s.h).f('u_k', 0.85);
        this.full();
      }
      gl.disable(gl.BLEND);
    }
    if (out) out.bind();
    else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
    }
    const q = this.post;
    this.pPost.use().tex('u_t', 0, this.lit.tex[0]!).tex('u_b', 1, this.mips[0]!.tex[0]!).f('u_res', this.width, this.height)
      .f('u_time', this.time).f('u_bloom', this.bloomOn ? m.bloom : 0).f('u_sat', m.sat).f('u_con', m.contrast).f('u_vig', m.vignette)
      .f('u_ab', q.aberration).f('u_hurt', q.hurt).f('u_fade', q.fade).f('u_grain', this.grain).f('u_lift', ...m.lift).f('u_gain', ...m.gain)
      .f('u_fadeC', r8(q.fadeColor) / 255, g8(q.fadeColor) / 255, b8(q.fadeColor) / 255);
    this.full();
  }
}
