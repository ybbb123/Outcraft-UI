/**
 * The DOM bridge: lets an Original animate real elements placed inside its host, then hand
 * them back untouched. It measures targets in host space (CSS pixels, origin top-left),
 * re-measures when the layout or the markup changes, and restores every style it set.
 * Elements marked `data-oc-overlay` (an effect's own chrome) are never tracked.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Tracked {
  readonly el: HTMLElement;
  /** Layout box in host space. Ignores transforms, so an effect's own transforms never skew it. */
  box: Box;
  readonly index: number;
}

export interface BridgeOptions {
  /** Which elements to track. Default: `[data-oc-part]`, else the content's direct children. */
  selector?: string;
  /** Called after targets are re-measured (layout change, added or removed elements). */
  onChange?(items: readonly Tracked[]): void;
}

export interface DomBridge {
  readonly host: HTMLElement;
  /** Current targets, re-measured lazily after any change. */
  readonly items: readonly Tracked[];
  /** Host size in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Force a re-measure on the next read. */
  invalidate(): void;
  /** Set inline styles on an element, remembering the author's values for restore(). */
  style(el: HTMLElement, styles: Record<string, string>): void;
  /** Put back the author's inline styles (one element, or every element touched). */
  restore(el?: HTMLElement): void;
  /** How far the host has travelled through the viewport: 0 as its top enters, 1 as its bottom leaves. */
  progress(): number;
  /** Text-line boxes of an element in host space (for typing, underlines, per-line reveals). */
  lines(el: HTMLElement): Box[];
  dispose(): void;
}

const CONTENT = "[data-outcraft-content]";

/** Layout offset of `el` relative to `host`, following the offsetParent chain (transform-proof). */
export function layoutBox(el: HTMLElement, host: HTMLElement): Box {
  let x = 0, y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== host) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent as HTMLElement | null;
    if (parent && parent !== host && !host.contains(parent)) {
      // The host is not an offsetParent of this element: fall back to rects.
      const a = el.getBoundingClientRect(), b = host.getBoundingClientRect();
      return { x: a.left - b.left, y: a.top - b.top, w: el.offsetWidth, h: el.offsetHeight };
    }
    node = parent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export function bridge(host: HTMLElement, options: BridgeOptions = {}): DomBridge {
  let items: Tracked[] = [];
  let dirty = true;
  let width = host.clientWidth, height = host.clientHeight;
  const saved = new Map<HTMLElement, Map<string, string>>();

  const query = (): HTMLElement[] => {
    if (options.selector) return [...host.querySelectorAll<HTMLElement>(options.selector)];
    const parts = host.querySelectorAll<HTMLElement>("[data-oc-part]");
    if (parts.length) return [...parts];
    const root = host.querySelector<HTMLElement>(CONTENT) ?? host;
    return [...root.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.tagName !== "CANVAS" && !c.hasAttribute("data-oc-overlay"));
  };

  const measure = () => {
    dirty = false;
    width = host.clientWidth;
    height = host.clientHeight;
    items = query().map((el, index) => ({ el, index, box: layoutBox(el, host) }));
    options.onChange?.(items);
  };

  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { dirty = true; }) : null;
  resizeObserver?.observe(host);
  const mutationObserver = typeof MutationObserver !== "undefined"
    ? new MutationObserver(records => {
        // Ignore the style writes this bridge makes itself.
        if (records.every(r => r.type === "attributes" && r.attributeName === "style")) return;
        dirty = true;
      })
    : null;
  mutationObserver?.observe(host, { childList: true, subtree: true, characterData: true });
  const onFonts = () => { dirty = true; };
  document.fonts?.addEventListener?.("loadingdone", onFonts);

  return {
    host,
    get items() {
      if (dirty) {
        measure();
        for (const t of items) resizeObserver?.observe(t.el);
      }
      return items;
    },
    get width() { if (dirty) measure(); return width; },
    get height() { if (dirty) measure(); return height; },
    invalidate() { dirty = true; },
    style(el, styles) {
      let prior = saved.get(el);
      if (!prior) saved.set(el, (prior = new Map()));
      for (const [key, value] of Object.entries(styles)) {
        if (!prior.has(key)) prior.set(key, el.style.getPropertyValue(key));
        el.style.setProperty(key, value);
      }
    },
    restore(el) {
      const targets = el ? [el] : [...saved.keys()];
      for (const t of targets) {
        const prior = saved.get(t);
        if (!prior) continue;
        for (const [key, value] of prior) {
          if (value) t.style.setProperty(key, value); else t.style.removeProperty(key);
        }
        saved.delete(t);
      }
    },
    progress() {
      const r = host.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      return Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
    },
    lines(el) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const base = host.getBoundingClientRect();
      const out: Box[] = [];
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        const last = out[out.length - 1];
        const box = { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
        // Merge fragments that sit on the same line.
        if (last && Math.abs(last.y - box.y) < box.h * 0.5) {
          const right = Math.max(last.x + last.w, box.x + box.w);
          last.x = Math.min(last.x, box.x); last.w = right - last.x; last.h = Math.max(last.h, box.h);
        } else out.push(box);
      }
      range.detach?.();
      return out;
    },
    dispose() {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", onFonts);
      this.restore();
      items = [];
    },
  };
}
