import type { GL } from "@outcraft/gl";
import type { ParamsOf, Schema } from "./schema";

export type Quality = "low" | "medium" | "high";
export type Cost = "low" | "medium" | "high";

export interface Pointer {
  /** Position in 0..1 UV space, origin bottom-left (matches shader UVs). */
  x: number;
  y: number;
  /** Smoothed velocity in UV units per second. */
  vx: number;
  vy: number;
  /** Primary button / touch is down. */
  down: boolean;
  /** Pointer (or keyboard-driven virtual pointer) is over the surface. */
  inside: boolean;
  /** Seconds since the pointer last moved. */
  idle: number;
  /** Increments on every press — engines can detect new clicks without events. */
  presses: number;
}

export interface Frame {
  /** Scaled seconds since mount (honours reduced-motion slow-down and pause). */
  time: number;
  /** Scaled delta, clamped to ≤ 1/20 s. */
  delta: number;
  /** Drawing-buffer size in device pixels. */
  width: number;
  height: number;
  /** Effective pixel ratio (devicePixelRatio × adaptive resolution scale). */
  dpr: number;
  pointer: Pointer;
  /** Monotonic frame counter. */
  index: number;
}

export interface Context {
  readonly gl: GL;
  readonly quality: Quality;
  readonly reducedMotion: boolean;
  /** The host element the Original is mounted in. */
  readonly element: HTMLElement;
  /** Deterministic PRNG seeded per instance (options.seed). */
  random(): number;
  /** Bind the instance's output surface with the correct viewport. Always draw final pixels after this. */
  output(): void;
  /** Request a frame when not animating continuously (e.g. after async asset loads). */
  invalidate(): void;
  /** Load an image (CORS-anonymous), cached per page. */
  loadImage(src: string): Promise<HTMLImageElement>;
}

export interface Instance<S extends Schema> {
  /** Render one frame. */
  frame(frame: Frame): void;
  /** Called with the new drawing-buffer size (device pixels). */
  resize?(width: number, height: number, dpr: number): void;
  /** Params changed. `changed` lists the keys whose values differ. */
  update?(params: ParamsOf<S>, changed: readonly (keyof S)[]): void;
  /** Release everything not created through ctx.gl (which is released automatically). */
  dispose?(): void;
}

export interface Guidance {
  /** One-line summary an agent can quote. */
  summary: string;
  /** Situations where this Original is a strong fit. */
  use: string[];
  /** Situations to avoid. */
  avoid: string[];
  /** Implementation notes for agents (layout, layering, performance). */
  notes: string[];
}

export interface OriginalDefinition<S extends Schema> {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  /** Gallery-label line: the techniques the piece is made of. */
  medium: string;
  version: string;
  tags: {
    mood: string[];
    capability: string[];
    interaction: string[];
    use: string[];
  };
  cost: Cost;
  schema: S;
  presets: Record<string, Partial<ParamsOf<S>>>;
  /** `static`: render a single still frame; `slow`: run at quarter speed with gentler motion. */
  reducedMotion: "static" | "slow";
  /** CSS `background` used when WebGL2 is unavailable. */
  fallback: string;
  /**
   * HTML shown over the fallback when WebGL2 is unavailable and the host holds no
   * content of its own: DOM-driven Originals use it for their built-in demo, so an
   * empty host never becomes a blank box. Static markup only.
   */
  fallbackDemo?: () => string;
  /**
   * Effects that work on real page elements placed inside the host.
   * `over`: the canvas draws above the elements (cursors, overlays) and lets pointer events through.
   * `under`: the canvas is a backdrop and the elements stay interactive above it.
   * Omit for self-contained canvases.
   */
  dom?: "over" | "under";
  /**
   * `viewport`: the host may be as tall as a whole page, so the canvas is never taller than the window
   * (the Original keeps it in view), and arrow keys are left to scroll the page.
   */
  surface?: "viewport";
  guidance: Guidance;
  setup(ctx: Context, params: ParamsOf<S>): Instance<S>;
}

export type Original<S extends Schema = Schema> = Readonly<OriginalDefinition<S>> & { readonly __outcraft: 1 };

export function defineOriginal<const S extends Schema>(definition: OriginalDefinition<S>): Original<S> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(definition.slug)) throw new Error(`Invalid Original slug: ${definition.slug}`);
  for (const [name, preset] of Object.entries(definition.presets)) {
    for (const key of Object.keys(preset)) {
      if (!Object.hasOwn(definition.schema, key)) throw new Error(`${definition.slug}: preset "${name}" sets unknown param "${key}"`);
    }
  }
  return Object.freeze({ ...definition, __outcraft: 1 as const });
}
