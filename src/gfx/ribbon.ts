// Dynamic geometry that is not sprites: thread strands, tears in the cloth, and tailor's-chalk marks.
// All of it is written into the material buffer so it is lit and layered with everything else.
import { type GL, Program } from './gl.ts';
import type { Rgb } from '../core/color.ts';
import { b8, g8, r8 } from '../core/color.ts';

const RIB_VS = `
precision highp float;
layout(location=0) in vec4 a_p; layout(location=1) in vec4 a_c; layout(location=2) in vec4 a_x;
uniform vec4 u_cam; out vec2 v_q; out vec4 v_c; out vec4 v_x;
void main(){ v_q=a_p.zw; v_c=a_c; v_x=a_x; gl_Position=vec4(a_p.xy*u_cam.xy+u_cam.zw,0.,1.); }`;
const RIB_FS = `
precision highp float; in vec2 v_q; in vec4 v_c; in vec4 v_x;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  float v = v_q.y, w = v_x.x; // half width in world units
  float aa = fwidth(v)*1.1;
  float a = smoothstep(1.,1.-aa,abs(v))*v_c.a;
  if(v_x.w > .5){ a = (1.-abs(v))*(1.-abs(v))*v_c.a; o0=vec4(v_c.rgb*a,a); o1=vec4(0.); o2=vec4(0.,0.,0.,a); return; }
  if(a<.004) discard;
  vec2 dir = v_x.yz; vec2 nr = vec2(-dir.y,dir.x);
  float ph = v_q.x/w*1.25 + v*1.6; float ply = sin(ph);
  vec2 n = nr*(v*.85+cos(ph)*.22) + dir*cos(ph)*.12;
  float z = sqrt(max(.04,1.-dot(n,n)*.85));
  vec3 c = v_c.rgb*(.74+.28*z+ply*.10);
  o0 = vec4(c*a,a); o1 = vec4((n*.92*.5+.5)*a,.8*a,a);
  o2 = vec4(v_c.rgb*fract(v_x.w*2.)*a*2.,a);
}`;

const TEAR_VS = `
precision highp float;
uniform vec4 u_cam; uniform vec4 u_t; uniform vec2 u_len; out vec2 v_p; out vec2 v_w;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec2 l=q*vec2(u_len.x*.5+34.,66.); v_p=l; vec2 w=u_t.xy+vec2(l.x*u_t.z-l.y*u_t.w,l.x*u_t.w+l.y*u_t.z); v_w=w; gl_Position=vec4(w*u_cam.xy+u_cam.zw,0.,1.); }`;
const TEAR_FS = `
precision highp float; in vec2 v_p; in vec2 v_w;
uniform vec4 u_t; uniform vec2 u_len; uniform float u_time,u_seed,u_closed; uniform vec3 u_c0,u_c1,u_lip;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
void main(){
  float L=u_len.x, g=u_len.y; vec2 p=v_p;
  p.y += (vn(vec2(p.x*.022+u_seed,1.))-.5)*16.;                 // the rip wanders
  float e = clamp(1.-pow(abs(p.x)/(L*.5),2.2),0.,1.);
  float jag = (vn(vec2(p.x*.11,sign(p.y)*3.+u_seed))-.5)*9. + (vn(vec2(p.x*.4,sign(p.y)*9.+u_seed))-.5)*4.;
  float W = (27.*g*sqrt(e) + jag*g*e*.8 + 1.4)*step(abs(p.x),L*.5+1.);
  float d = abs(p.y)-W;                                          // <0 inside the hole
  float side = sign(p.y);
  // loose warp threads poking out of both lips
  float ti = floor(p.x/2.6); float tl = h11(ti+u_seed+side*31.); float tlen = (3.+tl*tl*15.)*g*sqrt(e);
  float bend = sin(p.x*.8+u_time*1.6+tl*20.)*1.1*(-d/14.);
  float tx = abs(fract(p.x/2.6+bend*.2)-.5)*2.6;
  float inThread = step(-tlen,d)*step(d,0.)*smoothstep(1.05,.5,tx);
  float rim = smoothstep(9.,0.,d)*step(0.,d);
  vec3 col; vec2 n; float a; vec3 em=vec3(0.);
  if(d<0.){
    vec2 q = v_w*.02; float dep = -d/max(W,1.);
    float m = vn(q*1.6+vec2(0.,u_time*.12))*.6 + vn(q*4.-vec2(u_time*.2,0.))*.4;
    col = mix(u_c0*.55,u_c1,m*dep); n=vec2(0.); a=smoothstep(0.,-1.2,d);
    float mote = smoothstep(.93,1.,vn(v_w*.12+vec2(u_time*.5,-u_time*.8)));
    em = u_c1*(.35*dep*m+mote*1.4)*g;
    col *= mix(.45,1.,smoothstep(0.,16.,-d));
    if(inThread>.02){ float v=(fract(p.x/2.6)-.5)*2.; col=mix(col,u_lip*(.55+.45*h11(ti*3.1+side)),inThread); n=mix(n,vec2(v*.7,0.),inThread); em*=1.-inThread; }
  } else {
    // cloth curls back at the lip
    a = max(rim*.9*g, 0.); float curl = smoothstep(8.,1.,d);
    col = u_lip*(.62+.5*curl); n=vec2(0.,side*(.75*curl-.35*smoothstep(3.,0.,d)));
    a *= smoothstep(L*.5+6.,L*.5-14.,abs(p.x));
    float sh = smoothstep(26.,0.,d)*.30*g*e; // shadowed dip around it
    float A = a+sh*(1.-a); 
    vec2 nw=vec2(n.x*u_t.z-n.y*u_t.w,n.x*u_t.w+n.y*u_t.z);
    o0=vec4(col*a,A); o1=vec4((nw*.5+.5)*a,0.1*a,a); o2=vec4(0.,0.,0.,A); return;
  }
  vec2 nw=vec2(n.x*u_t.z-n.y*u_t.w,n.x*u_t.w+n.y*u_t.z);
  o0=vec4(col*a,a); o1=vec4((nw*.5+.5)*a,.1*a,a); o2=vec4(em*a,a);
}`;

const CHALK_VS = `
precision highp float;
uniform vec4 u_cam; uniform vec4 u_box; out vec2 v_w;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); v_w=mix(u_box.xy,u_box.zw,q); gl_Position=vec4(v_w*u_cam.xy+u_cam.zw,0.,1.); }`;
const CHALK_FS = `
precision highp float; in vec2 v_w; uniform vec4 u_a,u_b; uniform float u_kind,u_k,u_time,u_ink; uniform vec3 u_col; uniform sampler2D u_on; uniform vec4 u_rect;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
void main(){
  float d, along, fill; vec2 p=v_w;
  if(u_kind<.5){ vec2 a=u_a.xy,b=u_a.zw; vec2 ab=b-a; float L=length(ab); vec2 dir=ab/L; vec2 q=vec2(dot(p-a,dir),dot(p-a,vec2(-dir.y,dir.x)));
    vec2 h=vec2(L*.5,u_b.x*.5); vec2 e=abs(q-vec2(L*.5,0.))-h; d=length(max(e,0.))+min(max(e.x,e.y),0.); along=e.x>e.y?q.y:q.x; fill=step(q.x,L*u_k); }
  else { vec2 q=p-u_a.xy; float r=length(q); d=r-u_a.z; along=atan(q.y,q.x)*u_a.z; fill=step(r,u_a.z*u_k);
    if(u_kind>1.5){ float da=abs(atan(sin(atan(q.y,q.x)-u_b.x),cos(atan(q.y,q.x)-u_b.x))); float dc=(da-u_b.y)*r; if(dc>d){ d=dc; along=r; } } }
  float grit=.45+.75*vn(p*.55)*vn(p*1.7+3.);
  float dash=smoothstep(.62,.5,abs(fract(along/19.)-.5)*2.);
  float line=smoothstep(2.6,1.2,abs(d+1.5))*dash;
  float inside=smoothstep(0.,-1.5,d);
  float hatch=smoothstep(.62,.3,abs(fract((p.x+p.y)/11.)-.5)*2.);
  float a=(line*1.1+inside*fill*(.16+.24*hatch)+inside*.06)*grit;
  a*=smoothstep(0.,.12,u_k)*(1.+.8*smoothstep(.82,1.,u_k));
  // Chalk is for cloth. Past the hem there is nothing to draw on.
  if(u_rect.z>0.){ vec2 uv=(p-u_rect.xy)/u_rect.zw; a*=uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.?smoothstep(.15,.7,textureLod(u_on,uv,1.).a):0.; }
  a=clamp(a,0.,1.);
  if(a<.004) discard;
  // White chalk glows a little on dark cloth; blue chalk on pale cloth covers instead.
  a=mix(a,clamp(a*1.55,0.,1.),u_ink); float cov=mix(.6,.95,u_ink), lit=mix(.75,.1,u_ink);
  o0=vec4(u_col*a*cov,a*cov); o1=vec4(vec2(.5)*a*.3,0.,a*.3); o2=vec4(u_col*a*lit,a*cov);
}`;

const FL = 12;

export class Ribbons {
  private data = new Float32Array(FL * 6 * 512);
  private n = 0;
  private readonly prog: Program;
  private readonly tear: Program;
  private readonly chalk: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly empty: WebGLVertexArrayObject;
  private readonly buf: WebGLBuffer;

  private static readonly made = new WeakMap<GL, Ribbons>();
  /** What the chalk is drawn on. */
  cloth: { target: { tex: WebGLTexture[] }; x0: number; y0: number; w: number; h: number } | null = null;
  /** One set of programs and buffers for every scene there will ever be. Only one draws at a time. */
  static of(gl: GL): Ribbons {
    let r = Ribbons.made.get(gl);
    if (!r) Ribbons.made.set(gl, (r = new Ribbons(gl)));
    r.n = 0;
    return r;
  }

  private constructor(private readonly gl: GL) {
    this.prog = new Program(gl, RIB_VS, RIB_FS, 'ribbon');
    this.tear = new Program(gl, TEAR_VS, TEAR_FS, 'tear');
    this.chalk = new Program(gl, CHALK_VS, CHALK_FS, 'chalk');
    this.empty = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    this.buf = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FL * 4, i * 16);
    }
    gl.bindVertexArray(null);
  }

  private vert(x: number, y: number, u: number, v: number, c: Rgb, a: number, hw: number, dx: number, dy: number, w: number): void {
    const need = (this.n + 1) * FL;
    if (need > this.data.length) {
      const d = new Float32Array(this.data.length * 2);
      d.set(this.data);
      this.data = d;
    }
    const i = this.n++ * FL, d = this.data;
    d[i] = x; d[i + 1] = y; d[i + 2] = u; d[i + 3] = v;
    d[i + 4] = r8(c) / 255; d[i + 5] = g8(c) / 255; d[i + 6] = b8(c) / 255; d[i + 7] = a;
    d[i + 8] = hw; d[i + 9] = dx; d[i + 10] = dy; d[i + 11] = w;
  }

  /** Append a strand through `pts` ([x,y,...]). `glow` 0..0.49. */
  strand(pts: ArrayLike<number>, count: number, hw: number, color: Rgb, alpha = 1, glow = 0, taper = 0): void {
    this.line(pts, count, hw, color, alpha, glow, taper);
  }
  /** Soft dark copy underneath. */
  strandShadow(pts: ArrayLike<number>, count: number, hw: number, ox: number, oy: number, alpha: number): void {
    this.line(pts, count, hw * 2.3, 0x0a0714, alpha, 0.51, 0, ox, oy);
  }

  private line(p: ArrayLike<number>, m: number, hw: number, c: Rgb, al: number, g: number, taper: number, ox = 0, oy = 0): void {
    if (m < 2) return;
    let u = 0;
    let px = 0, py = 0, qx = 0, qy = 0, pu = 0, pdx = 0, pdy = 0, ph = 0;
    for (let i = 0; i < m; i++) {
      const x = p[i * 2]! + ox, y = p[i * 2 + 1]! + oy;
      const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
      let dx = p[b * 2]! - p[a * 2]!, dy = p[b * 2 + 1]! - p[a * 2 + 1]!;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const k = taper > 0 ? Math.min(1, (m - 1 - i) / (m * taper) + 0.12) : 1;
      const h = hw * k, nx = -dy * h, ny = dx * h;
      if (i > 0) {
        u += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!);
        const x0 = px + qx, y0 = py + qy, x1 = px - qx, y1 = py - qy;
        this.vert(x0, y0, pu, 1, c, al, ph, pdx, pdy, g);
        this.vert(x1, y1, pu, -1, c, al, ph, pdx, pdy, g);
        this.vert(x + nx, y + ny, u, 1, c, al, h, dx, dy, g);
        this.vert(x + nx, y + ny, u, 1, c, al, h, dx, dy, g);
        this.vert(x1, y1, pu, -1, c, al, ph, pdx, pdy, g);
        this.vert(x - nx, y - ny, u, -1, c, al, h, dx, dy, g);
      }
      px = x; py = y; qx = nx; qy = ny; pu = u; pdx = dx; pdy = dy; ph = h;
    }
  }

  flush(cam: readonly [number, number, number, number]): void {
    if (!this.n) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * FL), gl.STREAM_DRAW);
    this.prog.use().f('u_cam', ...cam);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
    gl.bindVertexArray(null);
    this.n = 0;
  }

  drawTear(cam: readonly [number, number, number, number], x: number, y: number, ang: number, length: number, gape: number, seed: number, time: number, lip: Rgb, c0: Rgb, c1: Rgb): void {
    if (gape < 0.012) return;
    const gl = this.gl, p = this.tear.use();
    const f = (n: string, c: Rgb): void => void p.f(n, r8(c) / 255, g8(c) / 255, b8(c) / 255);
    p.f('u_cam', ...cam).f('u_t', x, y, Math.cos(ang), Math.sin(ang)).f('u_len', length, gape).f('u_time', time).f('u_seed', seed);
    f('u_lip', lip);
    f('u_c0', c0);
    f('u_c1', c1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  drawChalk(cam: readonly [number, number, number, number], kind: 0 | 1 | 2, a: [number, number, number, number], b: [number, number], k: number, time: number, color: Rgb, ink = false): void {
    const gl = this.gl, p = this.chalk.use();
    let box: [number, number, number, number];
    if (kind === 0) {
      const m = b[0] + 8;
      box = [Math.min(a[0], a[2]) - m, Math.min(a[1], a[3]) - m, Math.max(a[0], a[2]) + m, Math.max(a[1], a[3]) + m];
    } else box = [a[0] - a[2] - 6, a[1] - a[2] - 6, a[0] + a[2] + 6, a[1] + a[2] + 6];
    p.f('u_cam', ...cam).f('u_box', ...box).f('u_a', ...a).f('u_b', b[0], b[1], 0, 0).f('u_kind', kind).f('u_k', k).f('u_time', time).f('u_ink', ink ? 1 : 0);
    p.f('u_col', r8(color) / 255, g8(color) / 255, b8(color) / 255);
    const on = this.cloth;
    if (on) p.tex('u_on', 0, on.target.tex[0]!);
    p.f('u_rect', on?.x0 ?? 0, on?.y0 ?? 0, on?.w ?? 0, on?.h ?? 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
