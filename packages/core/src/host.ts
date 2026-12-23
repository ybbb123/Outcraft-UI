import { GL } from "@outcraft/gl";
import { prng } from "./color";
import type { Context, Frame, Instance, Original, Pointer, Quality } from "./define";
import { getRuntime, isBrowser, MAX_DPR } from "./runtime";
import { defaults, resolve, type ParamsOf, type Schema } from "./schema";

export interface MountOptions<S extends Schema> {
  params?: Partial<ParamsOf<S>>;
  /** Name of a preset defined by the Original; explicit params override it. */
  preset?: string;
  /**
   * `dedicated`: own WebGL2 context (best for large or full-screen surfaces).
   * `shared`: render through the page's shared context (best for many small surfaces).
   * `auto` (default): dedicated when the surface covers ≥ 40% of the viewport.
   */
  context?: "auto" | "dedicated" | "shared";
  /** Force a quality tier instead of detecting it. */
  quality?: Quality;
  /** Cap the device-pixel ratio. */
  maxDpr?: number;
  /** Start paused. */
  paused?: boolean;
  /** Seed for ctx.random(), for reproducible output. */
  seed?: number;
  /** Freeze time at this value (seconds) — for snapshots and visual tests. */
  time?: number;
  /** Respond to pointer and keyboard input. Default true. */
  interactive?: boolean;
  /** Override prefers-reduced-motion detection. */
  reducedMotion?: boolean;
  onError?(error: unknown): void;
}

export interface Controller<S extends Schema> {
  readonly original: Original<S>;
  readonly canvas: HTMLCanvasElement | null;
  /** True when WebGL2 is unavailable and the CSS fallback is shown. */
  readonly fallback: boolean;
  readonly params: ParamsOf<S>;
  set(params: Partial<ParamsOf<S>>): void;
  preset(name: string): void;
  play(): void;
  pause(): void;
  readonly playing: boolean;
  /** Render a frame now (also when paused). */
  render(): void;
  /** Encode the current frame as a PNG blob. */
  snapshot(): Promise<Blob | null>;
  /** Live GPU object counts owned by this instance. */
  stats(): ReturnType<GL["stats"]>;
  dispose(): void;
}

const noop = () => {};

/**
 * Mount an Original into an element. SSR-safe to import; call only in the browser.
 * The element should have a size; a canvas is appended that fills it.
 */
export function mount<S extends Schema>(element: HTMLElement, original: Original<S>, options: MountOptions<S> = {}): Controller<S> {
  if (!isBrowser()) throw new Error("Outcraft: mount() must run in the browser");
  const runtime = getRuntime();
  const presetParams = options.preset ? original.presets[options.preset] : undefined;
  let params: ParamsOf<S> = resolve(original.schema, { ...(presetParams ?? {}), ...(options.params ?? {}) } as Record<string, unknown>, defaults(original.schema));

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.outcraft = original.slug;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;";
  if (original.dom === "over") canvas.style.cssText += "z-index:3;pointer-events:none;";
  else if (original.dom === "under") canvas.style.cssText += "z-index:0;pointer-events:none;";
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  element.appendChild(canvas);

  const viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
  const rect0 = element.getBoundingClientRect();
  const mode: "shared" | "dedicated" = options.context === "shared" || options.context === "dedicated"
    ? options.context
    : (rect0.width * rect0.height) / viewportArea >= 0.4 ? "dedicated" : "shared";

  const quality = options.quality ?? runtime.tier();
  const maxDpr = Math.min(options.maxDpr ?? MAX_DPR[quality], MAX_DPR[quality]);
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = options.reducedMotion ?? motionQuery.matches;
  const random = prng(options.seed ?? 1);

  let raw: WebGL2RenderingContext | null = null;
  let shared: ReturnType<typeof runtime.acquireShared> = null;
  let out2d: CanvasRenderingContext2D | null = null;
  let gl: GL | null = null;
  let instance: Instance<S> | null = null;
  let disposed = false;
  let playing = !options.paused;
  let visible = true;
  let needsFrame = true;
  // A page-tall host only ever needs a window-tall canvas.
  const tall = original.surface === "viewport";
  const fitH = (h: number) => Math.max(1, tall ? Math.min(h, window.innerHeight || h) : h);
  let cssW = Math.max(1, rect0.width), cssH = fitH(rect0.height);
  let width = 1, height = 1, dpr = 1;
  let time = options.time ?? 0;
  let index = 0;
  const pointer: Pointer = { x: 0.5, y: 0.5, vx: 0, vy: 0, down: false, inside: false, idle: 1e3, presses: 0 };
  const frame: Frame = { time: 0, delta: 0, width: 1, height: 1, dpr: 1, pointer, index: 0 };
  const cleanups: (() => void)[] = [];

  const fail = (error: unknown) => {
    if (options.onError) options.onError(error);
    else console.error(`[outcraft:${original.slug}]`, error);
    showFallback();
  };

  let fallbackDemo: HTMLElement | null = null;
  function showFallback() {
    canvas.style.display = "none";
    element.style.background = original.fallback;
    element.dataset.outcraftFallback = "";
    const content = element.querySelector<HTMLElement>("[data-outcraft-content]") ?? element;
    const own = [...content.children].some(c => c !== canvas && c instanceof HTMLElement && !c.hasAttribute("data-oc-demo") && !c.hasAttribute("data-oc-overlay"));
    if (original.fallbackDemo && !own && !fallbackDemo) {
      fallbackDemo = document.createElement("div");
      fallbackDemo.setAttribute("data-oc-demo", "");
      fallbackDemo.style.cssText = "position:absolute;inset:0;overflow:hidden";
      fallbackDemo.innerHTML = original.fallbackDemo();
      content.appendChild(fallbackDemo);
    }
  }
  const removeFallbackDemo = () => { fallbackDemo?.remove(); fallbackDemo = null; };

  function computeSize() {
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * runtime.scale;
    width = Math.max(1, Math.round(cssW * dpr));
    height = Math.max(1, Math.round(cssH * dpr));
    if (mode === "dedicated" || !raw) {
      canvas.width = width;
      canvas.height = height;
    } else {
      canvas.width = width;
      canvas.height = height;
      runtime.fitShared(width, height);
    }
    instance?.resize?.(width, height, dpr);
    needsFrame = true;
  }

  const ctx: Context = {
    get gl() { return gl!; },
    quality,
    get reducedMotion() { return reducedMotion; },
    element,
    random,
    output() {
      if (!gl) return;
      gl.bind(null, width, height);
    },
    invalidate() {
      needsFrame = true;
      runtime.wake();
    },
    loadImage(src) {
      let promise = runtime.images.get(src);
      if (!promise) {
        promise = new Promise((resolveImage, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.decoding = "async";
          img.onload = () => resolveImage(img);
          img.onerror = () => reject(new Error(`Failed to load image ${src}`));
          img.src = src;
        });
        runtime.images.set(src, promise);
      }
      return promise;
    },
  };

  function init(): boolean {
    try {
      if (mode === "dedicated") {
        raw = runtime.dedicated(canvas);
      } else {
        shared = runtime.acquireShared(Math.round(cssW * 2), Math.round(cssH * 2));
        raw = shared?.gl ?? null;
        out2d = canvas.getContext("2d");
      }
      if (!raw) {
        showFallback();
        return false;
      }
      gl = new GL(raw);
      computeSize();
      instance = original.setup(ctx, params);
      instance.resize?.(width, height, dpr);
      needsFrame = true;
      return true;
    } catch (error) {
      teardownGL();
      fail(error);
      return false;
    }
  }

  function teardownGL() {
    try { instance?.dispose?.(); } catch { /* lost context */ }
    instance = null;
    gl?.dispose();
    gl = null;
    if (shared) runtime.releaseShared();
    shared = null;
    raw = null;
  }

  function draw() {
    if (!gl || !raw || !instance) return;
    if (raw.isContextLost()) return;
    if (mode === "shared") runtime.fitShared(width, height);
    gl.reset();
    frame.time = time;
    frame.width = width;
    frame.height = height;
    frame.dpr = dpr;
    frame.index = index++;
    try {
      instance.frame(frame);
    } catch (error) {
      teardownGL();
      fail(error);
      return;
    }
    if (mode === "shared" && out2d && shared) {
      // Copy this instance's pixels out of the shared drawing buffer in the same task.
      out2d.globalCompositeOperation = "copy";
      out2d.drawImage(shared.canvas, 0, shared.canvas.height - height, width, height, 0, 0, width, height);
    }
  }

  const task = {
    active: () => !disposed && !!instance && visible && !document.hidden && (needsFrame || (playing && !(reducedMotion && original.reducedMotion === "static"))),
    tick(_now: number, delta: number) {
      const scale = reducedMotion ? (original.reducedMotion === "static" ? 0 : 0.25) : 1;
      const dt = Math.min(delta, 1 / 20) * (playing ? 1 : 0);
      if (options.time === undefined) time += dt * scale;
      frame.delta = options.time === undefined ? dt * scale : 0;
      // Pointer bookkeeping: decay velocity so it reads as momentum, not raw deltas.
      pointer.idle += delta;
      const decay = Math.exp(-delta * 6);
      pointer.vx *= decay;
      pointer.vy *= decay;
      needsFrame = false;
      draw();
    },
  };

  if (!init()) {
    return inertController();
  }

  cleanups.push(runtime.add(task));
  cleanups.push(runtime.onScale(computeSize));

  const resizeObserver = new ResizeObserver(entries => {
    const box = entries[0]?.contentRect;
    if (!box) return;
    cssW = Math.max(1, box.width);
    cssH = fitH(box.height);
    computeSize();
    runtime.wake();
  });
  resizeObserver.observe(element);
  cleanups.push(() => resizeObserver.disconnect());
  if (tall) {
    const onWindow = () => { const h = fitH(element.getBoundingClientRect().height); if (h !== cssH) { cssH = h; computeSize(); runtime.wake(); } };
    window.addEventListener("resize", onWindow, { passive: true });
    cleanups.push(() => window.removeEventListener("resize", onWindow));
  }

  const intersection = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1]?.isIntersecting ?? true;
    if (visible) runtime.wake();
  }, { rootMargin: "120px" });
  intersection.observe(element);
  cleanups.push(() => intersection.disconnect());

  const onMotion = () => {
    if (options.reducedMotion !== undefined) return;
    reducedMotion = motionQuery.matches;
    needsFrame = true;
    runtime.wake();
  };
  motionQuery.addEventListener("change", onMotion);
  cleanups.push(() => motionQuery.removeEventListener("change", onMotion));

  // A still Original draws only when asked, so scroll-driven ones need asking.
  const onStillScroll = () => { if (reducedMotion && original.reducedMotion === "static" && visible) { needsFrame = true; runtime.wake(); } };
  window.addEventListener("scroll", onStillScroll, { passive: true, capture: true });
  cleanups.push(() => window.removeEventListener("scroll", onStillScroll, { capture: true }));

  const onVisibility = () => { if (!document.hidden) runtime.wake(); };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

  // Context loss: rebuild the instance from scratch on restore.
  if (mode === "dedicated") {
    const lost = (e: Event) => { e.preventDefault(); teardownGL(); };
    const restored = () => { if (!disposed) { init(); runtime.wake(); } };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    cleanups.push(() => { canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", restored); });
  }

  if (options.interactive !== false) {
    let rect = element.getBoundingClientRect();
    let lastMove = 0;
    const refreshRect = () => { rect = element.getBoundingClientRect(); };
    const move = (clientX: number, clientY: number) => {
      const x = (clientX - rect.left) / Math.max(1, rect.width);
      const y = 1 - (clientY - rect.top) / Math.max(1, rect.height);
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastMove) / 1000);
      lastMove = now;
      if (pointer.inside && pointer.idle < 0.2) {
        const blend = 0.5;
        pointer.vx += (((x - pointer.x) / dt) - pointer.vx) * blend;
        pointer.vy += (((y - pointer.y) / dt) - pointer.vy) * blend;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.idle = 0;
      pointer.inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      needsFrame = true;
      runtime.wake();
    };
    const onMove = (e: PointerEvent) => move(e.clientX, e.clientY);
    const onEnter = (e: PointerEvent) => { refreshRect(); pointer.inside = true; pointer.idle = 1; move(e.clientX, e.clientY); };
    const onLeave = () => { pointer.inside = false; pointer.down = false; };
    const onDown = (e: PointerEvent) => { refreshRect(); move(e.clientX, e.clientY); pointer.down = true; pointer.presses++; };
    const onUp = () => { pointer.down = false; };
    const onKey = (e: KeyboardEvent) => {
      // Keys typed into the author's own fields are not ours.
      if (e.target !== element && (e.target as Element).closest?.("input,textarea,select,[contenteditable]")) return;
      const step = e.shiftKey ? 0.1 : 0.03;
      const keys: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const d = tall ? undefined : keys[e.key];
      if (d) {
        e.preventDefault();
        pointer.vx = d[0] * 30;
        pointer.vy = d[1] * 30;
        pointer.x = Math.min(1, Math.max(0, pointer.x + d[0]));
        pointer.y = Math.min(1, Math.max(0, pointer.y + d[1]));
        pointer.inside = true;
        pointer.idle = 0;
      } else if (e.key === "Enter" || e.key === " ") {
        if (e.target !== element) return;
        e.preventDefault();
        pointer.presses++;
      } else return;
      needsFrame = true;
      runtime.wake();
    };
    element.addEventListener("pointermove", onMove, { passive: true });
    element.addEventListener("pointerenter", onEnter, { passive: true });
    element.addEventListener("pointerleave", onLeave, { passive: true });
    element.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    element.addEventListener("keydown", onKey);
    window.addEventListener("scroll", refreshRect, { passive: true, capture: true });
    window.addEventListener("resize", refreshRect, { passive: true });
    cleanups.push(() => {
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerenter", onEnter);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      element.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", refreshRect, { capture: true });
      window.removeEventListener("resize", refreshRect);
    });
  }

  const controller: Controller<S> = {
    original,
    canvas,
    fallback: false,
    get params() { return params; },
    set(next) {
      const merged = resolve(original.schema, next as Record<string, unknown>, params);
      const changed = (Object.keys(original.schema) as (keyof S)[]).filter(k => JSON.stringify(merged[k]) !== JSON.stringify(params[k]));
      if (!changed.length) return;
      params = merged;
      try {
        instance?.update?.(params, changed);
      } catch (error) {
        teardownGL();
        fail(error);
      }
      needsFrame = true;
      runtime.wake();
    },
    preset(name) {
      const preset = original.presets[name];
      if (preset) controller.set({ ...defaults(original.schema), ...preset });
    },
    play() { playing = true; runtime.wake(); },
    pause() { playing = false; },
    get playing() { return playing; },
    render() { needsFrame = false; draw(); },
    snapshot() {
      draw();
      return new Promise(resolveBlob => canvas.toBlob(resolveBlob, "image/png"));
    },
    stats() { return gl?.stats() ?? { textures: 0, targets: 0, programs: 0, buffers: 0, geometries: 0 }; },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const fn of cleanups.splice(0)) fn();
      const lose = mode === "dedicated" ? raw : null;
      teardownGL();
      lose?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
      removeFallbackDemo();
      delete element.dataset.outcraftFallback;
    },
  };
  return controller;

  function inertController(): Controller<S> {
    return {
      original, canvas: null, fallback: true,
      get params() { return params; },
      set(next) { params = resolve(original.schema, next as Record<string, unknown>, params); },
      preset: noop, play: noop, pause: noop, playing: false, render: noop,
      snapshot: () => Promise.resolve(null),
      stats: () => ({ textures: 0, targets: 0, programs: 0, buffers: 0, geometries: 0 }),
      dispose() { canvas.remove(); removeFallbackDemo(); element.style.background = ""; delete element.dataset.outcraftFallback; },
    };
  }
}
