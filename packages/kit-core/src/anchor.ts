/**
 * Anchor positioning: place a floating box next to an anchor, flipping to the
 * opposite side when it does not fit, shifting along the cross axis to stay in
 * view, and reporting the space left so lists can cap their height. Pure maths:
 * pass rects in, get a placement out. The pipeline follows Floating UI's flip,
 * shift and size middleware.
 */

export type Side = "top" | "right" | "bottom" | "left";
export type Align = "start" | "center" | "end";

export interface Rect { x: number; y: number; width: number; height: number }
export interface Size { width: number; height: number }

export interface PlaceOptions {
  side?: Side;
  align?: Align;
  /** Gap between anchor and floating box, px. */
  offset?: number;
  /** Minimum distance kept from the viewport edge, px. */
  padding?: number;
  /** Try the opposite side when the preferred one overflows. */
  flip?: boolean;
  /** Arrow size, px; the arrow offset is clamped so it stays on the box. */
  arrow?: number;
  /** Text direction: in RTL, start and end swap on the horizontal axis. */
  dir?: "ltr" | "rtl";
}

export interface Placement {
  x: number;
  y: number;
  side: Side;
  align: Align;
  /** Space available along the main axis, for max-height or max-width. */
  available: { width: number; height: number };
  /** transform-origin, relative to the floating box, so it grows out of the anchor. */
  origin: { x: number; y: number };
  /** Arrow position along the edge facing the anchor, px from the box's start. */
  arrow: number;
}

const opposite: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const isVertical = (side: Side) => side === "top" || side === "bottom";

function spaceOn(side: Side, anchor: Rect, view: Size, offset: number, padding: number) {
  switch (side) {
    case "top": return anchor.y - offset - padding;
    case "bottom": return view.height - (anchor.y + anchor.height) - offset - padding;
    case "left": return anchor.x - offset - padding;
    case "right": return view.width - (anchor.x + anchor.width) - offset - padding;
  }
}

export function place(anchor: Rect, floating: Size, view: Size, options: PlaceOptions = {}): Placement {
  const { offset = 8, padding = 8, flip = true, arrow: arrowSize = 0, dir = "ltr" } = options;
  let side = options.side ?? "bottom";
  let align = options.align ?? "center";
  if (dir === "rtl" && isVertical(side) && align !== "center") align = align === "start" ? "end" : "start";

  const need = isVertical(side) ? floating.height : floating.width;
  if (flip && spaceOn(side, anchor, view, offset, padding) < need) {
    const other = opposite[side];
    if (spaceOn(other, anchor, view, offset, padding) > spaceOn(side, anchor, view, offset, padding)) side = other;
  }

  let x: number, y: number;
  if (isVertical(side)) {
    y = side === "bottom" ? anchor.y + anchor.height + offset : anchor.y - offset - floating.height;
    x = align === "start" ? anchor.x : align === "end" ? anchor.x + anchor.width - floating.width : anchor.x + (anchor.width - floating.width) / 2;
    x = Math.min(Math.max(x, padding), Math.max(padding, view.width - padding - floating.width));
  } else {
    x = side === "right" ? anchor.x + anchor.width + offset : anchor.x - offset - floating.width;
    y = align === "start" ? anchor.y : align === "end" ? anchor.y + anchor.height - floating.height : anchor.y + (anchor.height - floating.height) / 2;
    y = Math.min(Math.max(y, padding), Math.max(padding, view.height - padding - floating.height));
  }

  const main = Math.max(0, spaceOn(side, anchor, view, offset, padding));
  const available = isVertical(side)
    ? { width: view.width - padding * 2, height: main }
    : { width: main, height: view.height - padding * 2 };

  // Grow out of the anchor's centre, clamped to the box.
  const cx = anchor.x + anchor.width / 2 - x;
  const cy = anchor.y + anchor.height / 2 - y;
  const clampTo = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  const origin = isVertical(side)
    ? { x: clampTo(cx, floating.width), y: side === "bottom" ? 0 : floating.height }
    : { x: side === "right" ? 0 : floating.width, y: clampTo(cy, floating.height) };
  const edge = isVertical(side) ? floating.width : floating.height;
  const along = isVertical(side) ? cx : cy;
  const arrow = clampTo(along - arrowSize / 2, Math.max(0, edge - arrowSize));

  return { x: Math.round(x), y: Math.round(y), side, align, available, origin, arrow };
}

export const toRect = (r: DOMRect | Rect): Rect => ({ x: r.x, y: r.y, width: r.width, height: r.height });
