import type { Context } from "@outcraft/core";

export const isVideo = (src: string) => /\.(mp4|webm)(\?|#|$)/i.test(src);

export interface VideoSource { readonly el: HTMLVideoElement; dispose(): void }

/** A muted, looping video that decodes only while its Original is on screen. Reduced motion holds the first frame. */
export function videoSource(ctx: Context, src: string, onFrame: () => void): VideoSource {
  const el = document.createElement("video");
  el.crossOrigin = "anonymous"; el.muted = true; el.loop = true; el.playsInline = true; el.preload = "auto";
  el.addEventListener("loadeddata", onFrame);
  el.src = src;
  const play = (on: boolean) => { if (on && !ctx.reducedMotion) void el.play().catch(() => {}); else el.pause(); };
  const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(e => play(e[e.length - 1]!.isIntersecting), { rootMargin: "120px" }) : null;
  if (io) io.observe(ctx.element); else play(true);
  return {
    el,
    dispose() {
      io?.disconnect();
      el.removeEventListener("loadeddata", onFrame);
      el.pause(); el.removeAttribute("src"); el.load();
    },
  };
}
