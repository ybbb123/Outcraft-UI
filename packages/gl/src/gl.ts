/**
 * @outcraft/gl — a deliberately tiny, typed WebGL2 toolkit.
 *
 * Every GPU object is created through a `GL` instance, which tracks it so that
 * `dispose()` releases everything and `stats()` can prove nothing leaked.
 * No allocations happen in the per-frame paths (`use`, `uniforms`, `draw`).
 */

export type UniformValue = number | boolean | ArrayLike<number> | Texture | RenderTarget;

export interface Texture {
  readonly kind: "texture";
  readonly handle: WebGLTexture;
  width: number;
  height: number;
  upload(source: TexImageSource | ArrayBufferView | null, width?: number, height?: number): void;
  dispose(): void;
}

export interface RenderTarget {
  readonly kind: "target";
  readonly texture: Texture;
  readonly framebuffer: WebGLFramebuffer;
  readonly width: number;
  readonly height: number;
  resize(width: number, height: number): void;
  dispose(): void;
}

export interface PingPong {
  readonly read: RenderTarget;
  readonly write: RenderTarget;
  swap(): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export interface Program {
  readonly handle: WebGLProgram;
  use(): Program;
  uniforms(values: Record<string, UniformValue | undefined>): Program;
  dispose(): void;
}

export interface Geometry {
  readonly vao: WebGLVertexArrayObject;
  /** Replace the data of attribute `index` (in the order given at creation). Buffer must be created with `dynamic: true`. */
  write(index: number, data: Float32Array): void;
  count: number;
  instances: number;
  mode: number;
  draw(): void;
  dispose(): void;
}

export interface TargetOptions {
  /** Prefer a float/half-float colour buffer (falls back to 8-bit when unsupported). */
  float?: boolean;
  filter?: "linear" | "nearest";
  wrap?: "clamp" | "repeat" | "mirror";
  channels?: 1 | 2 | 4;
}

export interface TextureOptions extends TargetOptions {
  width?: number;
  height?: number;
  mipmaps?: boolean;
  flipY?: boolean;
  /** Multiply colour by alpha on upload. Needed for cut-outs: otherwise filtering pulls in the colour of invisible pixels. */
  premultiply?: boolean;
}

export interface GLStats {
  textures: number;
  targets: number;
  programs: number;
  buffers: number;
  geometries: number;
}

export interface Capabilities {
  /** Can render to RGBA16F/RGBA32F textures. */
  floatTargets: boolean;
  /** Float textures can be linearly filtered. */
  floatLinear: boolean;
  maxTextureSize: number;
  renderer: string;
}

export const FULLSCREEN_VERTEX = /* glsl */ `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

let liveTotals: GLStats = { textures: 0, targets: 0, programs: 0, buffers: 0, geometries: 0 };
/** Process-wide live GPU object counts, across every GL instance. Used by leak tests. */
export const globalStats = (): GLStats => ({ ...liveTotals });

const capabilityCache = new WeakMap<WebGL2RenderingContext, Capabilities>();

export function capabilities(gl: WebGL2RenderingContext): Capabilities {
  const cached = capabilityCache.get(gl);
  if (cached) return cached;
  const colorFloat = !!gl.getExtension("EXT_color_buffer_float");
  const halfFloat = !!gl.getExtension("EXT_color_buffer_half_float");
  const floatLinear = !!gl.getExtension("OES_texture_float_linear");
  let renderer = "unknown";
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "unknown");
  } catch { /* privacy-restricted browsers */ }
  let floatTargets = colorFloat || halfFloat;
  if (floatTargets) floatTargets = probeHalfFloat(gl);
  const caps: Capabilities = {
    floatTargets,
    floatLinear: floatLinear || floatTargets, // half floats are always filterable in WebGL2
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    renderer,
  };
  capabilityCache.set(gl, caps);
  return caps;
}

function probeHalfFloat(gl: WebGL2RenderingContext): boolean {
  const tex = gl.createTexture();
  const fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.deleteFramebuffer(fb);
  gl.deleteTexture(tex);
  return ok;
}

function formatFor(gl: WebGL2RenderingContext, float: boolean, channels: 1 | 2 | 4) {
  if (float) {
    if (channels === 1) return { internal: gl.R16F, format: gl.RED, type: gl.HALF_FLOAT };
    if (channels === 2) return { internal: gl.RG16F, format: gl.RG, type: gl.HALF_FLOAT };
    return { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
  }
  if (channels === 1) return { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE };
  if (channels === 2) return { internal: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE };
  return { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
}

export class GL {
  readonly gl: WebGL2RenderingContext;
  readonly caps: Capabilities;
  private readonly owned = new Set<{ dispose(): void }>();
  private readonly counts: GLStats = { textures: 0, targets: 0, programs: 0, buffers: 0, geometries: 0 };
  private triangle: Geometry | null = null;
  private unit = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.caps = capabilities(gl);
  }

  stats(): GLStats {
    return { ...this.counts };
  }

  private track<T extends { dispose(): void }>(kind: keyof GLStats, item: T, release: () => void): T {
    this.counts[kind]++;
    liveTotals[kind]++;
    let disposed = false;
    const original = item.dispose.bind(item);
    item.dispose = () => {
      if (disposed) return;
      disposed = true;
      original();
      release();
      this.owned.delete(item);
      this.counts[kind]--;
      liveTotals = { ...liveTotals, [kind]: liveTotals[kind] - 1 };
    };
    this.owned.add(item);
    return item;
  }

  /** Compile and link a program. Uniform locations are cached on first use. */
  program(vertex: string, fragment: string): Program {
    const gl = this.gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        const log = gl.getShaderInfoLog(shader) ?? "";
        gl.deleteShader(shader);
        throw new Error(`Shader compile failed:\n${log}\n${numbered(source)}`);
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    const handle = gl.createProgram()!;
    gl.attachShader(handle, vs);
    gl.attachShader(handle, fs);
    gl.bindAttribLocation(handle, 0, "position");
    gl.linkProgram(handle);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = gl.getProgramInfoLog(handle);
      gl.deleteProgram(handle);
      throw new Error(`Program link failed: ${log}`);
    }
    const locations = new Map<string, WebGLUniformLocation | null>();
    const types = new Map<string, number>();
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i);
      if (info) types.set(info.name.replace(/\[0\]$/, ""), info.type);
    }
    const rewind = () => { this.unit = 0; }, assign = (at: WebGLUniformLocation, type: number, value: UniformValue) => this.setUniform(at, type, value);
    const program: Program = {
      handle,
      use() {
        gl.useProgram(handle);
        rewind();
        return program;
      },
      uniforms(values) {
        for (const name in values) {
          const value = values[name];
          if (value === undefined) continue;
          let location = locations.get(name);
          if (location === undefined) {
            location = gl.getUniformLocation(handle, name);
            locations.set(name, location);
          }
          if (location === null) continue;
          assign(location, types.get(name) ?? 0, value);
        }
        return program;
      },
      dispose() {
        gl.deleteProgram(handle);
      },
    };
    return this.track("programs", program, () => {});
  }

  private setUniform(location: WebGLUniformLocation, type: number, value: UniformValue) {
    const gl = this.gl;
    if (typeof value === "number" || typeof value === "boolean") {
      const n = Number(value);
      if (type === gl.INT || type === gl.BOOL || type === gl.SAMPLER_2D) gl.uniform1i(location, n);
      else gl.uniform1f(location, n);
      return;
    }
    if ((value as Texture).kind === "texture" || (value as RenderTarget).kind === "target") {
      const texture = (value as Texture).kind === "texture" ? (value as Texture) : (value as RenderTarget).texture;
      const unit = this.unit++;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture.handle);
      gl.uniform1i(location, unit);
      return;
    }
    const array = value as ArrayLike<number> & Float32List;
    switch (type) {
      case gl.FLOAT_VEC2: gl.uniform2fv(location, array); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(location, array); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(location, array); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(location, false, array); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(location, false, array); break;
      default: gl.uniform1fv(location, array);
    }
  }

  texture(options: TextureOptions = {}): Texture {
    const gl = this.gl;
    const handle = gl.createTexture()!;
    const float = !!options.float && this.caps.floatTargets;
    const fmt = formatFor(gl, float, options.channels ?? 4);
    const filter = options.filter === "nearest" ? gl.NEAREST : gl.LINEAR;
    const wrap = options.wrap === "repeat" ? gl.REPEAT : options.wrap === "mirror" ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, options.mipmaps ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    let gone = false;
    const texture: Texture = {
      kind: "texture",
      handle,
      width: options.width ?? 1,
      height: options.height ?? 1,
      upload(source, width, height) {
        // A picture can finish loading after its Original has gone; on a shared context it would land in someone else's texture.
        if (gone) return;
        gl.bindTexture(gl.TEXTURE_2D, handle);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!options.flipY);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!options.premultiply);
        if (source === null || ArrayBuffer.isView(source)) {
          texture.width = width ?? texture.width;
          texture.height = height ?? texture.height;
          const type = source instanceof Float32Array && float ? gl.FLOAT : fmt.type;
          gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internal, texture.width, texture.height, 0, fmt.format, type, (source as ArrayBufferView | null) ?? null);
        } else {
          const el = source as { width: number; height: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number };
          texture.width = el.videoWidth || el.naturalWidth || el.width;
          texture.height = el.videoHeight || el.naturalHeight || el.height;
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (options.mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
      },
      dispose() {
        gone = true;
        gl.deleteTexture(handle);
      },
    };
    if (options.width && options.height) texture.upload(null, options.width, options.height);
    return this.track("textures", texture, () => {});
  }

  /** An offscreen colour target. `float` silently degrades to 8-bit on hardware without float render support. */
  target(width: number, height: number, options: TargetOptions = {}): RenderTarget {
    const gl = this.gl;
    const texture = this.texture({ ...options, width: Math.max(1, width), height: Math.max(1, height) });
    const framebuffer = gl.createFramebuffer()!;
    const attach = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture.handle, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    attach();
    const target: RenderTarget = {
      kind: "target",
      texture,
      framebuffer,
      get width() { return texture.width; },
      get height() { return texture.height; },
      resize(w, h) {
        w = Math.max(1, Math.round(w));
        h = Math.max(1, Math.round(h));
        if (w === texture.width && h === texture.height) return;
        texture.upload(null, w, h);
      },
      dispose() {
        gl.deleteFramebuffer(framebuffer);
        texture.dispose();
      },
    };
    return this.track("targets", target, () => {});
  }

  pingPong(width: number, height: number, options: TargetOptions = {}): PingPong {
    let a = this.target(width, height, options);
    let b = this.target(width, height, options);
    return {
      get read() { return a; },
      get write() { return b; },
      swap() { const t = a; a = b; b = t; },
      resize(w, h) { a.resize(w, h); b.resize(w, h); },
      dispose() { a.dispose(); b.dispose(); },
    };
  }

  /** Bind a render target (or the default output when `null`) and set the viewport to it. */
  bind(target: RenderTarget | null, width?: number, height?: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, target ? target.width : width ?? gl.drawingBufferWidth, target ? target.height : height ?? gl.drawingBufferHeight);
  }

  /**
   * Create a vertex array. `attributes` maps attribute location → data. Location 0 is always `position`.
   * Attributes with `divisor: 1` are per-instance.
   */
  geometry(attributes: { location: number; data: Float32Array; size: number; divisor?: number; dynamic?: boolean }[], count: number, mode?: number, indices?: Uint16Array | Uint32Array): Geometry {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buffers: WebGLBuffer[] = [];
    for (const attribute of attributes) {
      const buffer = gl.createBuffer()!;
      buffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, attribute.data, attribute.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(attribute.location);
      gl.vertexAttribPointer(attribute.location, attribute.size, gl.FLOAT, false, 0, 0);
      if (attribute.divisor) gl.vertexAttribDivisor(attribute.location, attribute.divisor);
      this.counts.buffers++;
      liveTotals.buffers++;
    }
    let indexType = 0;
    if (indices) {
      const buffer = gl.createBuffer()!;
      buffers.push(buffer);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      indexType = indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      this.counts.buffers++;
      liveTotals.buffers++;
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    if (indices) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    const geometry: Geometry = {
      vao,
      write(index, data) {
        const buffer = buffers[index];
        if (!buffer) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
      },
      count,
      instances: 0,
      mode: mode ?? gl.TRIANGLES,
      draw() {
        gl.bindVertexArray(vao);
        if (indexType) gl.drawElements(geometry.mode, geometry.count, indexType, 0);
        else if (geometry.instances > 0) gl.drawArraysInstanced(geometry.mode, 0, geometry.count, geometry.instances);
        else gl.drawArrays(geometry.mode, 0, geometry.count);
        gl.bindVertexArray(null);
      },
      dispose: () => {
        for (const buffer of buffers) gl.deleteBuffer(buffer);
        this.counts.buffers -= buffers.length;
        liveTotals = { ...liveTotals, buffers: liveTotals.buffers - buffers.length };
        gl.deleteVertexArray(vao);
      },
    };
    return this.track("geometries", geometry, () => {});
  }

  /** Draw a single oversized triangle covering the viewport. */
  fullscreen() {
    if (!this.triangle) this.triangle = this.geometry([{ location: 0, data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 }], 3);
    this.triangle.draw();
  }

  /** One-call pass: bind target, use program, set uniforms, draw fullscreen. */
  pass(program: Program, target: RenderTarget | null, uniforms: Record<string, UniformValue | undefined>, width?: number, height?: number) {
    this.bind(target, width, height);
    program.use().uniforms(uniforms);
    this.fullscreen();
  }

  clear(r = 0, g = 0, b = 0, a = 0) {
    this.gl.clearColor(r, g, b, a);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  /** Reset blend/depth state to the toolkit defaults. Called by the runtime before each instance renders. */
  reset() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
  }

  dispose() {
    for (const item of [...this.owned]) item.dispose();
    this.triangle = null;
  }
}

function numbered(source: string) {
  return source.split("\n").map((line, i) => `${String(i + 1).padStart(3)}  ${line}`).join("\n");
}
