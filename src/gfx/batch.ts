// Instanced sprite batcher that writes into the material buffer (albedo, normal/gloss, glow).
import type { GL } from './gl.ts';
import { Program } from './gl.ts';
import type { Atlas, Sprite } from './atlas.ts';

const VS = `
precision highp float;
layout(location=0) in vec2 a_q;
layout(location=1) in vec4 a_m;      // 2x2 matrix columns
layout(location=2) in vec4 a_t;      // translation, layer, mode
layout(location=3) in vec4 a_uv;
layout(location=4) in vec4 a_box;
layout(location=5) in vec4 a_tint;   // rgb multiplier, alpha
layout(location=6) in vec4 a_fx;     // flash, fade, glow, lodBias
uniform vec4 u_cam;                  // scale.xy, offset.xy
out vec3 v_uv; out vec4 v_tint; out vec4 v_fx; flat out vec4 v_m; flat out float v_mode;
void main(){
  vec2 l = mix(a_box.xy, a_box.zw, a_q);
  vec2 w = vec2(a_m.x*l.x + a_m.z*l.y, a_m.y*l.x + a_m.w*l.y) + a_t.xy;
  v_uv = vec3(mix(a_uv.xy, a_uv.zw, a_q), a_t.z);
  v_tint = a_tint; v_fx = a_fx; v_m = a_m; v_mode = a_t.w;
  gl_Position = vec4(w*u_cam.xy+u_cam.zw, 0., 1.);
}`;

const FS = `
precision highp float; precision highp sampler2DArray;
in vec3 v_uv; in vec4 v_tint; in vec4 v_fx; flat in vec4 v_m; flat in float v_mode;
uniform sampler2DArray u_alb, u_nrm;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  if(v_mode > .5){ // soft contact shadow, sampled from a blurry mip
    float a = texture(u_alb, v_uv, v_fx.w).a*v_tint.a;
    o0 = vec4(v_tint.rgb*a, a); o1 = vec4(0.); o2 = vec4(0.,0.,0.,a);
    return;
  }
  vec4 c = texture(u_alb, v_uv, v_fx.w-.35);
  if(c.a<.004) discard;
  vec4 n = texture(u_nrm, v_uv, v_fx.w-.35);
  vec3 col = c.rgb/c.a;
  float g = dot(col, vec3(.299,.587,.114));
  col = mix(col, vec3(g)*vec3(1.0,.97,.92), v_fx.y);
  col = col*v_tint.rgb;
  col = mix(col, vec3(1.,.97,.9), v_fx.x);
  vec2 nn = n.rg/max(n.a,1e-3)*2.-1.;
  // rotate normals with the sprite; flips and squashes carry through the matrix
  vec2 cx = normalize(v_m.xy+1e-5), cy = normalize(v_m.zw+1e-5);
  nn = cx*nn.x + cy*nn.y;
  float a = c.a*v_tint.a;
  o0 = vec4(col*a, a);
  o1 = vec4((nn*.5+.5)*a, n.b/max(n.a,1e-3)*a, a);
  o2 = vec4(col*v_fx.z*a + vec3(1.,.95,.85)*v_fx.x*.3*a, a);
}`;

const FLOATS = 24;

export interface DrawOpts {
  rot?: number;
  sx?: number;
  sy?: number;
  /** Shear in x, for lean. */
  skew?: number;
  r?: number;
  g?: number;
  b?: number;
  a?: number;
  /** White hit-flash 0..1 */
  flash?: number;
  /** Desaturation 0..1 */
  fade?: number;
  /** Self-illumination 0..2 */
  glow?: number;
  shadow?: boolean;
}

export class Batch {
  /** How white a hit goes: the player's own setting. */
  flashes = 1;
  private data = new Float32Array(FLOATS * 1024);
  private n = 0;
  private cap = 0;
  private readonly prog: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buf: WebGLBuffer;
  drawn = 0;

  constructor(private readonly gl: GL, readonly atlas: Atlas) {
    this.prog = new Program(gl, VS, FS, 'sprites');
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const q = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
  }

  begin(): void {
    this.n = 0;
  }

  /** Raw matrix form: columns (a,b) and (c,d). */
  put(s: Sprite, x: number, y: number, a: number, b: number, c: number, d: number, o: DrawOpts, mode = 0, lod = 0): void {
    if ((this.n + 1) * FLOATS > this.data.length) {
      const nd = new Float32Array(this.data.length * 2);
      nd.set(this.data);
      this.data = nd;
    }
    const i = this.n++ * FLOATS, q = this.data;
    q[i] = a; q[i + 1] = b; q[i + 2] = c; q[i + 3] = d;
    q[i + 4] = x; q[i + 5] = y; q[i + 6] = s.layer; q[i + 7] = mode;
    q[i + 8] = s.u0; q[i + 9] = s.v0; q[i + 10] = s.u1; q[i + 11] = s.v1;
    q[i + 12] = s.x0; q[i + 13] = s.y0; q[i + 14] = s.x1; q[i + 15] = s.y1;
    q[i + 16] = o.r ?? 1; q[i + 17] = o.g ?? 1; q[i + 18] = o.b ?? 1; q[i + 19] = o.a ?? 1;
    q[i + 20] = (o.flash ?? 0) * this.flashes; q[i + 21] = o.fade ?? 0; q[i + 22] = o.glow ?? 0; q[i + 23] = lod;
  }

  draw(name: string, x: number, y: number, o: DrawOpts = {}): void {
    const s = this.atlas.get(name);
    const c = Math.cos(o.rot ?? 0), n = Math.sin(o.rot ?? 0), sx = o.sx ?? 1, sy = o.sy ?? o.sx ?? 1, k = o.skew ?? 0;
    this.put(s, x, y, c * sx, n * sx, (-n + c * k) * sy, (c + n * k) * sy, o);
  }

  /** Blurred silhouette on the cloth. */
  shadow(name: string, x: number, y: number, o: DrawOpts = {}, alpha = 0.34, blur = 2.6): void {
    const s = this.atlas.get(name);
    const c = Math.cos(o.rot ?? 0), n = Math.sin(o.rot ?? 0), sx = o.sx ?? 1, sy = o.sy ?? o.sx ?? 1;
    this.put(s, x, y, c * sx, n * sx, -n * sy, c * sy, { r: 0.05, g: 0.035, b: 0.09, a: alpha * (o.a ?? 1) }, 1, blur);
  }

  flush(cam: readonly [number, number, number, number]): void {
    if (!this.n) return;
    const gl = this.gl;
    this.atlas.sync();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const bytes = this.n * FLOATS * 4;
    if (bytes > this.cap) {
      this.cap = Math.max(bytes, this.cap * 2, 262144);
    }
    gl.bufferData(gl.ARRAY_BUFFER, this.cap, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FLOATS);
    const p = this.prog.use();
    p.f('u_cam', cam[0], cam[1], cam[2], cam[3]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas.albedo);
    p.i('u_alb', 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas.normal);
    p.i('u_nrm', 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
    this.drawn += this.n;
    this.n = 0;
  }
}
