// Thin WebGL2 helpers. No state caching cleverness; the renderer is organised so state changes are few.

export type GL = WebGL2RenderingContext;

export class Program {
  readonly prog: WebGLProgram;
  private readonly locs = new Map<string, WebGLUniformLocation | null>();

  constructor(private readonly gl: GL, vs: string, fs: string, readonly name: string) {
    const compile = (type: number, src: string): WebGLShader => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src.startsWith('#version') ? src : `#version 300 es\n${src}`);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        const log = gl.getShaderInfoLog(sh) ?? '';
        const lines = src.split('\n').map((l, i) => `${i + 2}: ${l}`).join('\n');
        throw new Error(`Shader ${name} failed to compile:\n${log}\n${lines}`);
      }
      return sh;
    };
    const p = gl.createProgram()!;
    const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Program ${name} failed to link: ${gl.getProgramInfoLog(p)}`);
    gl.deleteShader(v);
    gl.deleteShader(f);
    this.prog = p;
  }

  use(): this {
    this.gl.useProgram(this.prog);
    return this;
  }
  loc(n: string): WebGLUniformLocation | null {
    let l = this.locs.get(n);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.prog, n);
      this.locs.set(n, l);
    }
    return l;
  }
  f(n: string, a: number, b?: number, c?: number, d?: number): this {
    const l = this.loc(n), gl = this.gl;
    if (l === null) return this;
    if (b === undefined) gl.uniform1f(l, a);
    else if (c === undefined) gl.uniform2f(l, a, b);
    else if (d === undefined) gl.uniform3f(l, a, b, c);
    else gl.uniform4f(l, a, b, c, d);
    return this;
  }
  i(n: string, a: number): this {
    const l = this.loc(n);
    if (l !== null) this.gl.uniform1i(l, a);
    return this;
  }
  fv(n: string, size: 1 | 2 | 3 | 4, v: Float32Array | number[]): this {
    const l = this.loc(n), gl = this.gl;
    if (l === null) return this;
    if (size === 1) gl.uniform1fv(l, v);
    else if (size === 2) gl.uniform2fv(l, v);
    else if (size === 3) gl.uniform3fv(l, v);
    else gl.uniform4fv(l, v);
    return this;
  }
  tex(n: string, unit: number, t: WebGLTexture | null): this {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    return this.i(n, unit);
  }
}

export interface TexOpts {
  w: number;
  h: number;
  format?: 'rgba8' | 'rgba16f' | 'r8';
  filter?: 'linear' | 'nearest' | 'mip';
  wrap?: 'clamp' | 'repeat';
  data?: ArrayBufferView | null;
}

export const createTexture = (gl: GL, o: TexOpts): WebGLTexture => {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  const f = o.format ?? 'rgba8';
  if (f === 'rgba16f') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, o.w, o.h, 0, gl.RGBA, gl.HALF_FLOAT, (o.data as ArrayBufferView) ?? null);
  else if (f === 'r8') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, o.w, o.h, 0, gl.RED, gl.UNSIGNED_BYTE, (o.data as ArrayBufferView) ?? null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, (o.data as ArrayBufferView) ?? null);
  const fl = o.filter ?? 'linear';
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fl === 'nearest' ? gl.NEAREST : fl === 'mip' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl === 'nearest' ? gl.NEAREST : gl.LINEAR);
  const wr = o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return t;
};

/** Render target with one or more colour attachments. */
export class Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture[] = [];
  w = 0;
  h = 0;

  constructor(private readonly gl: GL, w: number, h: number, private readonly atts: Omit<TexOpts, 'w' | 'h'>[]) {
    this.fbo = gl.createFramebuffer()!;
    this.resize(w, h);
  }

  resize(w: number, h: number): boolean {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (w === this.w && h === this.h) return false;
    const gl = this.gl;
    for (const t of this.tex) gl.deleteTexture(t);
    this.w = w;
    this.h = h;
    this.tex = this.atts.map((a) => createTexture(gl, { ...a, w, h }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    this.tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(this.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error(`Framebuffer incomplete: 0x${st.toString(16)}`);
    return true;
  }

  bind(): this {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
    return this;
  }

  dispose(): void {
    for (const t of this.tex) this.gl.deleteTexture(t);
    this.gl.deleteFramebuffer(this.fbo);
    this.tex = [];
  }
}

/** A single big triangle covering the viewport; the vertex shader derives positions from gl_VertexID. */
export const FULLSCREEN_VS = `
out vec2 v_uv;
void main(){
  vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2));
  v_uv = p;
  gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`;
