"use client";
import { mount, type Controller, type MountOptions, type Original, type ParamsOf, type Schema } from "@outcraft/core";
import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref, useImperativeHandle } from "react";

export interface OriginalProps<S extends Schema> extends Omit<MountOptions<S>, "params" | "onError"> {
  original: Original<S>;
  params?: Partial<ParamsOf<S>>;
  className?: string;
  style?: CSSProperties;
  /** Accessible label. When omitted the surface is treated as decorative. */
  label?: string;
  /** Content layered above the canvas (e.g. headlines over a background). */
  children?: ReactNode;
  /** Receives the imperative controller. */
  controllerRef?: Ref<Controller<S> | null>;
  onError?(error: unknown): void;
  /** Called once the Original has mounted (or fallen back). */
  onReady?(controller: Controller<S>): void;
}

/**
 * Render any Outcraft Original. SSR-safe: the canvas mounts after hydration;
 * the server renders an empty, sized container (with the CSS fallback when JS is off).
 */
export function OriginalCanvas<S extends Schema>(props: OriginalProps<S>) {
  const { original, params, className, style, label, children, controllerRef, onError, onReady, ...options } = props;
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller<S> | null>(null);
  const latest = useRef({ params, onError, onReady });
  useEffect(() => { latest.current = { params, onError, onReady }; });

  useImperativeHandle(controllerRef, () => controller.current!, []);

  // Mount once per Original/structural option; params flow through set().
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const c = mount(element, original, {
      ...options,
      params: latest.current.params,
      // Without a handler, report like the vanilla mount does instead of failing silently.
      onError: error => (latest.current.onError ? latest.current.onError(error) : console.error(`[outcraft:${original.slug}]`, error)),
    });
    controller.current = c;
    latest.current.onReady?.(c);
    return () => {
      c.dispose();
      controller.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [original, options.context, options.quality, options.maxDpr, options.seed, options.time, options.interactive, options.reducedMotion, options.preset]);

  const serialized = JSON.stringify(params ?? {});
  useEffect(() => {
    if (params) controller.current?.set(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized]);

  useEffect(() => {
    const c = controller.current;
    if (!c) return;
    if (options.paused) c.pause(); else c.play();
  }, [options.paused]);

  return (
    <div
      ref={host}
      className={className}
      style={{ overflow: "hidden", ...style }}
      role={label && !original.dom ? "img" : undefined}
      aria-label={original.dom ? undefined : label}
      data-outcraft-host={original.slug}
    >
      {children ? (
        <div data-outcraft-content="" style={{ position: "relative", zIndex: 1, height: "100%", pointerEvents: original.dom ? undefined : "none" }}>{children}</div>
      ) : null}
    </div>
  );
}

/** Build a typed component for one Original: `const FluidCanvas = createOriginalComponent(fluidCanvas)`. */
export function createOriginalComponent<S extends Schema>(original: Original<S>) {
  type Props = Omit<OriginalProps<S>, "original" | "params"> & Partial<ParamsOf<S>>;
  const keys = new Set(Object.keys(original.schema));
  function Component(props: Props) {
    const params: Record<string, unknown> = {};
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(props)) (keys.has(k) ? params : rest)[k] = v;
    return <OriginalCanvas {...(rest as Omit<OriginalProps<S>, "original">)} original={original} params={params as Partial<ParamsOf<S>>} />;
  }
  Component.displayName = original.name.replace(/[^A-Za-z0-9]+/g, "");
  return Component;
}
