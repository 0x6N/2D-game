// Renders embroidery recipes (art/emb.ts) into material textures: attachment 0 is albedo, attachment 1
// is packed normal.xy + gloss. Both are premultiplied so pieces layer correctly.

import { type Emb, type Op, STITCH_FLOATS, type FabricOpts } from '../art/emb.ts';
import { bounds } from '../art/shape.ts';
import { type GL, Program } from './gl.ts';
import { b8, g8, r8, type Rgb } from '../core/color.ts';

const NOISE = `
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

const STITCH_VS = `
precision highp float;
layout(location=0) in vec2 a_quad;
layout(location=1) in vec4 a_seg;
layout(location=2) in vec4 a_par;   // width, kind, seed, twist
layout(location=3) in vec4 a_mat;   // colour, gloss, shadow, lift
uniform vec4 u_view;                // clip = p*view.xy + view.zw
uniform float u_ppu;
out vec2 v_p;
flat out float v_len;
flat out vec4 v_par;
flat out vec3 v_col;
flat out vec3 v_mat;
flat out vec2 v_dir;
void main(){
  float c = a_mat.x;
  v_col = vec3(floor(c/65536.), floor(mod(c/256.,256.)), mod(c,256.))/255.;
  v_mat = a_mat.yzw;
  v_par = a_par;
  float px = 1.0/u_ppu;
  if(a_par.y < 0.5){
    vec2 d = a_seg.zw-a_seg.xy; float L = max(length(d),1e-4); vec2 dir = d/L; vec2 n = vec2(-dir.y,dir.x);
    float hw = a_par.x*.5, pad = px + hw*(.9*a_mat.z+.15);
    vec2 l = vec2(mix(-hw-pad, L+hw+pad, a_quad.x), (a_quad.y*2.-1.)*(hw+pad));
    v_p = l; v_len = L; v_dir = dir;
    vec2 w = a_seg.xy + dir*l.x + n*l.y;
    gl_Position = vec4(w*u_view.xy+u_view.zw, 0., 1.);
  } else {
    float r = a_seg.z, pad = px + r*.45;
    float co=cos(a_seg.w), si=sin(a_seg.w);
    v_dir = vec2(co,si); v_len = r;
    vec2 q = (a_quad*2.-1.)*(r+pad);
    v_p = q;
    gl_Position = vec4((a_seg.xy+q)*u_view.xy+u_view.zw, 0., 1.);
  }
}`;

const STITCH_FS = `
precision highp float;
in vec2 v_p;
flat in float v_len; flat in vec4 v_par; flat in vec3 v_col; flat in vec3 v_mat; flat in vec2 v_dir;
uniform float u_ppu;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_nrm;
${NOISE}
void put(vec3 col, vec2 n, float gloss, float a, float sh){
  // sh: darkening halo that sits under the strand
  float A = a + sh*(1.-a);
  o_col = vec4(col*a, A);
  o_nrm = vec4((n*.5+.5)*a + vec2(.5)*sh*(1.-a), gloss*a, A);
}
void main(){
  float aa = .75/u_ppu;
  float kind = v_par.y, seed = v_par.z;
  if(kind < .5){
    float hw = v_par.x*.5, L = v_len;
    float cx = clamp(v_p.x, 0., L);
    // strands pinch slightly where they dive into the cloth
    float e = min(v_p.x+hw*.6, L-v_p.x+hw*.6)/(hw*3.);
    float pinch = mix(.62, 1., smoothstep(0., 1., e));
    float hwp = hw*pinch;
    float d = length(vec2(v_p.x-cx, v_p.y)) - hwp;
    float a = smoothstep(aa, -aa, d);
    float sh = v_mat.y*.75*smoothstep(hw*.9, -hw*.2, d);
    float v = clamp(v_p.y/hwp, -1., 1.);
    float along = smoothstep(hw*2.6, 0., L-v_p.x) - smoothstep(hw*2.6, 0., v_p.x);
    // plied floss: two strands twisting round each other
    float ph = (v_p.x/hw)*1.15 + v*1.5 + seed*6.283;
    float ply = sin(ph)*v_par.w;
    float fib = vnoise(vec2(v_p.x/hw*.7+seed*91., v*4.+seed*17.));
    vec2 dir = v_dir, nr = vec2(-dir.y, dir.x);
    vec2 n = nr*(v*.86 + cos(ph)*v_par.w*.16) + dir*along*.62;
    float z = sqrt(max(.04, 1.-dot(n,n)*.85));
    float tone = .74 + .26*z + ply*.075 + (fib-.5)*.13 + (h11(seed*7.7)-.5)*.09;
    tone *= mix(.8, 1., smoothstep(-.1, .9, e));
    if(a+sh < .004) discard;
    put(clamp(v_col*tone,0.,1.), n*.92, v_mat.x, a, sh);
    return;
  }
  float r = v_len; vec2 q = v_p; float l = length(q);
  float d = l-r;
  float a = smoothstep(aa, -aa, d);
  float sh = v_mat.y*.8*smoothstep(r*.42, -r*.1, length(q-vec2(0.,r*.12))-r);
  vec2 n = q/max(r,1e-4);
  vec3 col = v_col; float gloss = v_mat.x;
  if(kind < 1.5){ // french knot: thread wound round itself
    float ang = atan(q.y,q.x);
    float spiral = sin(ang*1. + l/r*9. + seed*6.28);
    n = n*.9 + vec2(cos(ang),sin(ang))*spiral*.28;
    col *= .82 + spiral*.13 + (1.-l/r)*.16;
    col *= mix(1.,.45,smoothstep(.22,.0,l/r));
  } else if(kind < 2.5){ // button
    float t = l/r;
    float rim = smoothstep(.70,.78,t)*(1.-smoothstep(.86,1.,t));
    float groove = smoothstep(.60,.68,t)*(1.-smoothstep(.70,.78,t));
    vec2 rd = q/max(l,1e-4);
    n = rd*(smoothstep(.84,1.,t)*.95 - groove*.75 + smoothstep(.70,.76,t)*(1.-smoothstep(.76,.84,t))*-.35);
    col *= .92 + rim*.12 - groove*.16;
    vec2 k = vec2(q.x*v_dir.x+q.y*v_dir.y, -q.x*v_dir.y+q.y*v_dir.x)/r;
    float hd = v_par.w < 3. ? length(vec2(abs(k.x)-.3, k.y)) : length(abs(k)-vec2(.27));
    float hole = smoothstep(.15,.10,hd);
    col = mix(col, col*.16, hole);
    n = mix(n, vec2(0.), hole); gloss *= 1.-hole;
    n += (abs(k)-vec2(.27))*0.;
    col *= .96+.08*vnoise(q*2.+seed*40.);
  } else if(kind < 3.5){ // bead: glassy sphere with a hole glint
    float t = l/r;
    n *= .98;
    col = mix(col*1.05, col*.55, t*t);
    col += vec3(.55)*smoothstep(.34,.0,length(q/r-vec2(-.34,-.38)));
    col += v_col*.35*smoothstep(.6,.0,length(q/r-vec2(.3,.42)));
  } else { // sequin
    float t = l/r;
    float ang = atan(q.y,q.x)+v_dir.x*3.;
    n = vec2(cos(seed*6.28),sin(seed*6.28))*.35 + q/r*.25;
    col *= .85+.3*sin(ang*2.+seed*9.);
    col *= mix(.25,1.,smoothstep(.12,.2,t));
    gloss = 1.;
  }
  if(a+sh < .004) discard;
  put(clamp(col,0.,1.), n, gloss, a, sh);
}`;

const FABRIC_VS = `
precision highp float;
uniform vec4 u_view; uniform vec4 u_box;
out vec2 v_p;
void main(){
  vec2 q = vec2(float(gl_VertexID&1), float(gl_VertexID>>1));
  v_p = mix(u_box.xy, u_box.zw, q);
  gl_Position = vec4(v_p*u_view.xy+u_view.zw, 0., 1.);
}`;

const FABRIC_FS = `
precision highp float; precision highp int;
in vec2 v_p;
uniform float u_ppu;
uniform vec2 u_pts[120]; uniform int u_n;
uniform vec3 u_c0, u_c1, u_c2;
uniform vec4 u_puff;   // radius, lift, shadow, gloss
uniform vec4 u_wv;     // weave, pitch, cos, sin
uniform vec4 u_pr;     // print, scale, fray, worn
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_nrm;
${NOISE}
float poly(vec2 p, out vec2 g){
  vec2 pj = u_pts[u_n-1]; float d = 1e18, s = 1.; g = vec2(0.);
  for(int i=0;i<u_n;i++){
    vec2 pi = u_pts[i]; vec2 e = pj-pi, w = p-pi;
    vec2 b = w - e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.);
    float bb = dot(b,b);
    if(bb<d){ d=bb; g=b; }
    bvec3 c = bvec3(p.y>=pi.y, p.y<pj.y, e.x*w.y>e.y*w.x);
    if(all(c)||all(not(c))) s=-s;
    pj = pi;
  }
  d = sqrt(d); g = d>1e-5 ? g/d*s : vec2(0.);
  return s*d;
}
void weave(vec2 p, inout vec3 col, inout vec2 n, inout float gloss, inout float alpha){
  int k = int(u_wv.x+.5); float pt = u_wv.y;
  if(k==0 || k==5){
    float irregular = k==5 ? 1. : .35;
    vec2 q = p/pt; q += (vec2(vnoise(q.yx*vec2(.12,.6)), vnoise(q*vec2(.12,.6)+9.))-.5)*irregular;
    vec2 c = floor(q), f = fract(q)-.5;
    float ov = mod(c.x+c.y,2.);
    float ac = ov<.5 ? f.y : f.x, al = ov<.5 ? f.x : f.y;
    float id = ov<.5 ? c.y+37. : c.x;
    float th = h11(id*1.37)-.5;
    float hgt = cos(ac*3.1416)*(.55+.45*cos(al*3.1416));
    col *= (k==5 ? .62 : .80) + (k==5 ? .46 : .24)*hgt + th*(k==5?.16:.07) + (h21(c)-.5)*.05;
    n += (ov<.5 ? vec2(al*.35,ac) : vec2(ac,al*.35))*(k==5?1.1:.62);
    if(k==5) col *= mix(.35,1.,smoothstep(.02,.35,hgt));
  } else if(k==1){
    vec2 q = p/pt; vec2 c = floor(q), f = fract(q)-.5;
    float tw = mod(c.x+c.y, 3.);
    float warp = step(.5, tw);
    vec3 weft = mix(col, vec3(.93,.94,.96), .42);
    float ac = warp>.5 ? f.x : f.y;
    float hgt = cos(ac*3.1416);
    col = mix(weft, col, warp)*( .78+.28*hgt + (h11(c.x*3.1)-.5)*.14 + (h21(c)-.5)*.06);
    n += (warp>.5 ? vec2(ac,(tw-1.5)*.35) : vec2(0.,ac))*.6;
  } else if(k==2){
    vec2 cell = vec2(pt*2.6, pt*2.1);
    vec2 q = p/cell; float cx = floor(q.x); float fx = fract(q.x)-.5;
    float sd = sign(fx); float ax = abs(fx);
    float yy = q.y + ax*.95; float cy = floor(yy); float fy = fract(yy)-.5;
    vec2 e = vec2((ax-.25)/.25, fy/.5);
    float hgt = sqrt(max(0.,1.-dot(e*vec2(1.,.8),e*vec2(1.,.8))));
    float fib = sin((ax*14.+fy*8.*1.)*2.)*.05;
    col *= .5 + .56*hgt + fib + (h21(vec2(cx*2.+sd,cy))-.5)*.07;
    n += vec2(e.x*sd, e.y)*.62*smoothstep(0.,.4,hgt+.2);
  } else if(k==3){
    float a = vnoise(p*.9/pt*2.), b = vnoise(p*2.3/pt*2.+7.), c2 = vnoise(p*vec2(.4,3.)/pt*1.6);
    col *= .90 + (a-.5)*.13 + (b-.5)*.15 + (c2-.5)*.05;
    n += vec2(vnoise(p*2.2/pt+31.)-.5, vnoise(p*2.2/pt+77.)-.5)*.75;
    gloss *= .25;
  } else if(k==4){
    float a = vnoise(p*.10/pt)*.6+vnoise(p*.26/pt+5.)*.4, b = vnoise(vec2(p.x*2.6,p.y*.9)/pt);
    col *= .84 + (a-.5)*.46 + (b-.5)*.07;
    n += vec2(a-.5, vnoise(p*.10/pt+19.)-.5)*1.0;
    gloss = .9;
  } else if(k==6){
    float a = vnoise(vec2(p.x*.06, p.y*.55)/pt*2.), f1 = vnoise(vec2(p.x*.4,p.y*5.)/pt);
    col *= .92 + (a-.5)*.22 + (f1-.5)*.07;
    n += vec2(0., (a-.5)*1.1 + (f1-.5)*.2);
    gloss = 1.;
  } else if(k==7){
    float rb = p.x/(pt*2.4); float f = fract(rb)-.5; float hgt = cos(f*3.1416);
    col *= .55 + .52*pow(hgt,.7) + (vnoise(p*vec2(1.,.8)*1.5)-.5)*.14;
    n += vec2(f*1.7, 0.);
  } else if(k==8){
    float sz = pt*3.2; vec2 q = p/sz; vec2 s = vec2(1.,1.732);
    vec4 hc = floor(vec4(q, q-vec2(.5,1.))/s.xyxy)+.5;
    vec4 hh = vec4(q-hc.xy*s, q-(hc.zw+.5)*s);
    vec2 g = dot(hh.xy,hh.xy)<dot(hh.zw,hh.zw) ? hh.xy : hh.zw;
    float hd = max(abs(g.x), dot(abs(g), vec2(.5,.866)));
    float web = smoothstep(.33,.40,hd);
    float fl = vnoise(p*.05);
    float dense = smoothstep(.56,.62,fl);
    alpha *= max(web, dense*.95);
    n += g*web*1.2; col *= .86+.2*web;
  } else if(k==9){
    vec2 q = p/(pt*3.); vec2 ic=floor(q); float m1=9.,m2=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 r=o+vec2(h21(ic+o),h21(ic+o+33.))-fract(q); float dd=dot(r,r); if(dd<m1){m2=m1;m1=dd;}else if(dd<m2)m2=dd; }
    float cr = smoothstep(0.,.18,sqrt(m2)-sqrt(m1));
    col *= .72+.3*cr; n += (vec2(vnoise(q*3.),vnoise(q*3.+9.))-.5)*.5; gloss=.7;
  }
}
void prints(vec2 p, inout vec3 col){
  int k = int(u_pr.x+.5); if(k==0) return; float s = u_pr.y; vec2 q = p/s;
  if(k==1){ vec2 g = step(.5, fract(q)); col = mix(col, u_c1, (g.x+g.y)*.5); }
  else if(k==2){ vec2 c=floor(q); vec2 f=fract(q+vec2(mod(c.y,2.)*.5,0.))-.5; col = mix(col,u_c1,smoothstep(.24,.20,length(f))); }
  else if(k==3){ float f=abs(fract(q.x)-.5)*2.; col = mix(col,u_c1,smoothstep(.52,.48,f)); col = mix(col,u_c2,smoothstep(.10,.06,abs(f-.78))); }
  else if(k==4){ vec2 f=abs(fract(q)-.5)*2.; vec2 b=smoothstep(.40,.36,f); vec2 t=smoothstep(.09,.05,abs(f-.72));
    col = mix(col,u_c1,(b.x+b.y)*.45); col = mix(col,u_c2,max(t.x,t.y)*.75); }
  else if(k==5){ vec2 c=floor(q); col = mix(col,u_c1,mod(c.x+c.y,2.)); }
  else if(k==6){ vec2 c=floor(q); vec2 o=vec2(h21(c),h21(c+17.)); vec2 f=fract(q)-.5-(o-.5)*.5; float a=atan(f.y,f.x)+o.x*6.; float r=length(f);
    float pet=.17+.06*cos(a*5.); float on=step(.25,h21(c+5.)); col=mix(col, h21(c+3.)<.5?u_c1:u_c2, on*smoothstep(pet+.015,pet-.015,r)); col=mix(col,vec3(.98,.86,.45),on*smoothstep(.065,.045,r)); }
  else if(k==7){ vec2 r=vec2(q.x+q.y*.6,q.x-q.y*.6); vec2 c=floor(r); col=mix(col,u_c1,mod(c.x+c.y,2.)*.9); vec2 f=abs(fract(r)-.5); float ln=smoothstep(.03,.0,min(f.x,f.y)); col=mix(col,u_c2,ln*.6); }
  else if(k==8){ float w=q.y+sin(q.x*3.1416)*.28; float f=abs(fract(w)-.5)*2.; col=mix(col,u_c1,smoothstep(.45,.38,f)); col=mix(col,u_c2,smoothstep(.08,.03,abs(f-.72))*.8); }
  else if(k==9){ vec2 c=floor(q); vec2 o=vec2(h21(c),h21(c+7.)); vec2 f=fract(q)-.5-(o-.5)*.6; float a=atan(f.y,f.x)+o.y*6.; float r=length(f)*(1.+.42*cos(a*5.)); col=mix(col,u_c1,step(.35,h21(c+2.))*smoothstep(.13,.11,r)); }
}
void main(){
  vec2 g; float d = poly(v_p, g);
  float fray = u_pr.z;
  if(fray>0.) d += (vnoise(v_p*1.1)-.5)*fray*1.6 + (vnoise(v_p*3.7)-.5)*fray*.8;
  float aa = .75/u_ppu;
  float a = smoothstep(aa,-aa,d);
  float sh = u_puff.z*smoothstep(3.6, -1.2, d);
  if(a+sh<.004) discard;
  vec2 pw = vec2(v_p.x*u_wv.z+v_p.y*u_wv.w, -v_p.x*u_wv.w+v_p.y*u_wv.z);
  vec3 col = u_c0; vec2 n = vec2(0.); float gloss = u_puff.w; float al = 1.;
  prints(pw, col);
  float worn = u_pr.w;
  if(worn>0.){ float gr=dot(col,vec3(.3,.59,.11)); float m=worn*(.55+.6*vnoise(v_p*.05)+.3*(vnoise(v_p*.4)-.5)); col=mix(col, mix(vec3(gr),vec3(.72,.69,.64),.45), clamp(m,0.,1.)); }
  weave(pw, col, n, gloss, al);
  n = vec2(n.x*u_wv.z-n.y*u_wv.w, n.x*u_wv.w+n.y*u_wv.z);
  float t = u_puff.x>0. ? clamp(-d/u_puff.x,0.,1.) : 1.;
  float slope = (1.-t)*u_puff.y;
  vec2 N = g*slope*.92 + n*.55;
  float ln = length(N); if(ln>.97) N *= .97/ln;
  col *= mix(1., .70, slope*slope*.8);
  col *= 1.+.05*(vnoise(v_p*.11)-.5);
  a *= al;
  col = clamp(col,0.,1.);
  float A = a+sh*(1.-a);
  o_col = vec4(col*a, A);
  o_nrm = vec4((N*.5+.5)*a+vec2(.5)*sh*(1.-a), gloss*a, A);
}`;

export interface View {
  /** World-space centre and size mapped onto the bound target. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Pixels per world unit. */
  ppu: number;
  /** Target textures are sampled with v up; atlas targets keep world-y down = texture-v down. */
  flipY?: boolean;
}

export class StitchRenderer {
  private readonly stitch: Program;
  private readonly fabric: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly inst: WebGLBuffer;
  private readonly empty: WebGLVertexArrayObject;
  private cap = 0;

  constructor(private readonly gl: GL) {
    this.stitch = new Program(gl, STITCH_VS, STITCH_FS, 'stitch');
    this.fabric = new Program(gl, FABRIC_VS, FABRIC_FS, 'fabric');
    this.empty = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const q = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.inst = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
  }

  private setView(p: Program, v: View): void {
    const sx = 2 / (v.x1 - v.x0), sy = 2 / (v.y1 - v.y0);
    if (v.flipY) p.f('u_view', sx, -sy, -1 - v.x0 * sx, 1 + v.y0 * sy);
    else p.f('u_view', sx, sy, -1 - v.x0 * sx, -1 - v.y0 * sy);
    p.f('u_ppu', v.ppu);
  }

  /** Draws `emb` into the currently bound target. `from`/`to` limit the stitch range for live stitching. */
  draw(emb: Emb, view: View, from = 0, to = Infinity): void {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (emb.n > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      const bytes = emb.n * STITCH_FLOATS * 4;
      if (bytes > this.cap) {
        this.cap = Math.max(bytes, this.cap * 2, 65536);
        gl.bufferData(gl.ARRAY_BUFFER, this.cap, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, emb.data, 0, emb.n * STITCH_FLOATS);
    }
    for (const op of emb.ops) this.op(op, view, from, to);
    gl.bindVertexArray(null);
  }

  private op(op: Op, view: View, from: number, to: number): void {
    const gl = this.gl;
    if (op.t === 's') {
      const a = Math.max(op.start, from), b = Math.min(op.start + op.count, to);
      if (b <= a) return;
      this.stitch.use();
      this.setView(this.stitch, view);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      const stride = STITCH_FLOATS * 4, base = a * stride;
      for (let i = 0; i < 3; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride, base + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
    } else {
      this.drawFabric(op.shape, op.o, view);
    }
  }

  private drawFabric(shape: number[], o: FabricOpts, view: View): void {
    const gl = this.gl, p = this.fabric.use();
    this.setView(p, view);
    const b = bounds(shape), m = 4.5;
    p.f('u_box', b.x0 - m, b.y0 - m, b.x1 + m, b.y1 + m);
    p.fv('u_pts', 2, shape).i('u_n', shape.length / 2);
    const c3 = (n: string, c: Rgb): void => void p.f(n, r8(c) / 255, g8(c) / 255, b8(c) / 255);
    c3('u_c0', o.color);
    c3('u_c1', o.color2 ?? o.color);
    c3('u_c2', o.color3 ?? o.color2 ?? o.color);
    p.f('u_puff', o.puff ?? 0, o.lift ?? 0.8, o.shadow ?? 0.5, o.gloss ?? 0.25);
    const an = o.angle ?? 0;
    p.f('u_wv', o.weave ?? 0, o.pitch ?? 1.7, Math.cos(an), Math.sin(an));
    p.f('u_pr', o.print ?? 0, o.scale ?? 12, o.fray ?? 0, o.worn ?? 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
