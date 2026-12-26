/**
 * The Outcraft runtime: one requestAnimationFrame loop, one adaptive-resolution
 * governor and (optionally) one shared WebGL2 context for every Original on the page.
 *
 * Shared mode renders each small instance into a single hidden WebGL2 canvas and copies
 * the pixels to the instance's own 2D canvas in the same task. That sidesteps the
 * browser's ~16-context limit, so a gallery of 40 live shaders costs one context.
 */
import type { Quality } from "./define";

export interface Task {
  /** Return false to skip this frame (hidden, paused…). */
  active(): boolean;
  tick(now: number, delta: number): void;
}

const CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: "high-performance",
};

export const isBrowser = () => typeof window !== "undefined" && typeof document !== "undefined";

class Runtime {
  private readonly tasks = new Set<Task>();
  private raf = 0;
  private last = 0;
  private avg = 1 / 60;
  private slowFrames = 0;
  private fastFrames = 0;
  /** Adaptive resolution multiplier applied on top of devicePixelRatio. */
  scale = 1;
  private readonly scaleListeners = new Set<() => void>();
  private shared: { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; users: number } | null = null;
  private tierCache: Quality | null = null;
  private readonly images = new Map<string, Promise<HTMLImageElement>>();

  /**
   * One download per address, however many effects ask for it. It lives here and not in the effect because
   * a cached picture's handlers would otherwise keep every effect that ever loaded one alive.
   */
  loadImage(src: string): Promise<HTMLImageElement> {
    const known = this.images.get(src);
    if (known) return known;
    const promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => { img.onload = img.onerror = null; if (once) this.images.delete(src); resolve(img); };
      img.onerror = () => { img.onload = img.onerror = null; this.images.delete(src); reject(new Error(`Failed to load image ${src}`)); };
      img.src = src;
    });
    // Pictures made on the page (blob:, data:) are used once; a failed one may work next time.
    const once = /^(blob|data):/.test(src);
    this.images.set(src, promise);
    return promise;
  }

  add(task: Task) {
    this.tasks.add(task);
    this.wake();
    return () => {
      this.tasks.delete(task);
    };
  }

  wake() {
    if (this.raf || !isBrowser()) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = 0;
    const delta = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    let any = false;
    for (const task of this.tasks) {
      if (!task.active()) continue;
      any = true;
      task.tick(now, delta);
    }
    if (any) {
      this.govern(delta);
      // A task may have called wake() during its tick; never schedule twice.
      if (!this.raf) this.raf = requestAnimationFrame(this.loop);
    }
  };

  /**
   * Frame-time governor. Sustained frames slower than ~45 fps lower the resolution
   * scale in 12% steps (floor 0.55); sustained headroom restores it.
   */
  private govern(delta: number) {
    if (delta <= 0 || delta > 0.2 || document.hidden) return;
    this.avg += (delta - this.avg) * 0.08;
    if (this.avg > 1 / 45) {
      this.fastFrames = 0;
      if (++this.slowFrames > 45 && this.scale > 0.55) {
        this.setScale(Math.max(0.55, this.scale * 0.88));
        this.slowFrames = 0;
        this.avg = 1 / 60;
      }
    } else if (this.avg < 1 / 57) {
      this.slowFrames = 0;
      if (++this.fastFrames > 240 && this.scale < 1) {
        this.setScale(Math.min(1, this.scale * 1.1));
        this.fastFrames = 0;
      }
    }
  }

  setScale(value: number) {
    if (value === this.scale) return;
    this.scale = value;
    for (const fn of this.scaleListeners) fn();
  }

  onScale(fn: () => void) {
    this.scaleListeners.add(fn);
    return () => {
      this.scaleListeners.delete(fn);
    };
  }

  /** Average frame time in ms (diagnostics). */
  get frameTime() {
    return this.avg * 1000;
  }

  /** Create a dedicated WebGL2 context on a canvas. */
  dedicated(canvas: HTMLCanvasElement) {
    return canvas.getContext("webgl2", CONTEXT_ATTRIBUTES);
  }

  /** Acquire the page's shared WebGL2 context, growing its backing canvas to fit. */
  acquireShared(width: number, height: number) {
    if (!this.shared || this.shared.gl.isContextLost()) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const gl = canvas.getContext("webgl2", CONTEXT_ATTRIBUTES);
      if (!gl) return null;
      this.shared = { canvas, gl, users: 0 };
    }
    this.shared.users++;
    this.fitShared(width, height);
    return this.shared;
  }

  fitShared(width: number, height: number) {
    const s = this.shared;
    if (!s) return;
    // Grow only (in 256px steps) so resizing one instance doesn't thrash the others.
    const w = Math.ceil(Math.max(s.canvas.width, width) / 256) * 256;
    const h = Math.ceil(Math.max(s.canvas.height, height) / 256) * 256;
    if (w !== s.canvas.width || h !== s.canvas.height) {
      s.canvas.width = w;
      s.canvas.height = h;
    }
  }

  releaseShared() {
    if (!this.shared) return;
    if (--this.shared.users <= 0) {
      this.shared.gl.getExtension("WEBGL_lose_context")?.loseContext();
      this.shared = null;
    }
  }

  /** Best-effort device tier. Conservative: when unsure, "medium". */
  tier(): Quality {
    if (this.tierCache) return this.tierCache;
    if (!isBrowser()) return "medium";
    const nav = navigator as Navigator & { deviceMemory?: number };
    const coarse = matchMedia("(pointer: coarse)").matches;
    const memory = nav.deviceMemory ?? 8;
    const cores = nav.hardwareConcurrency ?? 8;
    let renderer = "";
    try {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (probe) {
        const info = probe.getExtension("WEBGL_debug_renderer_info");
        renderer = String(probe.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
        probe.getExtension("WEBGL_lose_context")?.loseContext();
      }
    } catch { /* ignore */ }
    let tier: Quality = "medium";
    if (/swiftshader|llvmpipe|software|mali-[gt]?[1-7]\d\b|adreno \(tm\) [2-5]\d\d|powervr/i.test(renderer) || memory <= 2 || cores <= 2) tier = "low";
    else if (coarse && (memory <= 4 || cores <= 4)) tier = "low";
    else if (!coarse && /apple m\d|apple gpu|nvidia|geforce|rtx|radeon (rx|pro)|arc\(tm\)/i.test(renderer)) tier = "high";
    this.tierCache = tier;
    return tier;
  }
}

let runtime: Runtime | null = null;
/** The page-wide runtime singleton (created lazily, never at import time). */
export function getRuntime(): Runtime {
  return (runtime ??= new Runtime());
}

export const MAX_DPR: Record<Quality, number> = { low: 1.25, medium: 1.75, high: 2 };
