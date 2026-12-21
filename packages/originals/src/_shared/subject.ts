/**
 * The "subject" of an image-driven Original: a user image when one is given, otherwise a
 * procedural poster. Keeps one texture, tracks its aspect, and never blocks a frame on loading.
 */
import type { Context } from "@outcraft/core";
import type { Texture } from "@outcraft/gl";

export interface Subject {
  readonly texture: Texture;
  /** Width / height of what is currently uploaded. */
  readonly aspect: number;
  /** Show `image` if set (poster while it loads), else the poster. `key` changes redraw the poster. */
  sync(image: string, key: string, draw: () => HTMLCanvasElement): void;
}

export function subject(ctx: Context, options: { mipmaps?: boolean } = {}): Subject {
  const texture = ctx.gl.texture({ flipY: true, mipmaps: options.mipmaps ?? true });
  let aspect = 1, shownImage = "", shownKey = "", loading = "";
  const upload = (source: HTMLCanvasElement | HTMLImageElement) => {
    const w = "naturalWidth" in source ? source.naturalWidth : source.width;
    const h = "naturalHeight" in source ? source.naturalHeight : source.height;
    texture.upload(source);
    aspect = w / Math.max(1, h);
    ctx.invalidate();
  };
  return {
    texture,
    get aspect() { return aspect; },
    sync(image, key, draw) {
      if (image === shownImage && (image || key === shownKey)) return;
      if (!image) { shownImage = ""; shownKey = key; upload(draw()); return; }
      if (!shownImage && shownKey !== key) { shownKey = key; upload(draw()); }
      if (loading === image) return;
      loading = image;
      ctx.loadImage(image).then(img => {
        if (loading !== image) return;
        shownImage = image; upload(img);
      }).catch(() => { loading = ""; });
    },
  };
}

/** GLSL: map screen UV to texture UV with object-fit cover (mode 0) or contain (mode 1). */
export const FIT = /* glsl */ `
vec2 fitUv(vec2 uv, float screenAspect, float texAspect, float contain) {
  vec2 s = vec2(1.0);
  float r = screenAspect / texAspect;
  if ((r > 1.0) == (contain < 0.5)) s.y = 1.0 / r; else s.x = r;
  return (uv - 0.5) * s + 0.5;
}
float inside01(vec2 uv) { vec2 q = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return q.x * q.y; }
`;
