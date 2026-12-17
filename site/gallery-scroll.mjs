import Lenis from "./vendor/lenis-1.3.31.mjs";

const EASE = t => 1 - (1 - t) ** 3;
const DURATION = 0.15;
const FAST_STEP = 115;
const MAX_PENDING = 135;
const CONTROL = "iframe, dialog[open], aside, input, textarea, select, canvas, [role=slider], [contenteditable], [data-native-scroll]";
const SCROLL_KEYS = new Set(["Tab", "Escape", " ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

function localScroll(event) {
  for (const node of event.composedPath()) {
    if (node === document.body || node === document.documentElement) break;
    if (!(node instanceof Element)) continue;
    if (node.matches(CONTROL)) return true;
    // A nested scroller owns its own wheel input, even at an edge.
    if (node.scrollHeight > node.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return true;
  }
  return false;
}

export function connectGalleryScroll(panel) {
  // Lenis renders the short eased motion. Only our handler can opt real
  // wheel input into that motion; stock wheel and iframe CSS are not used.
  const lenis = new Lenis({
    eventsTarget: new EventTarget(),
    smoothWheel: false,
    syncTouch: false,
    anchors: false,
    autoRaf: false,
  });
  const listeners = new AbortController();
  const { signal } = listeners;
  let target = null;
  let frame = 0;
  let clock = 0;
  let lastFrame = 0;
  let pointer;
  let fastTimer = 0;
  const surface = document.getElementById("catalogue");
  let lastWheel = 0;
  let burst = 0;

  function reset(finish = false) {
    if (target === null) return;
    const goal = target;
    target = null;
    cancelAnimationFrame(frame);
    frame = 0;
    lenis.reset();
    // Don't lose already accepted wheel distance when a fast gesture or an
    // embedded preview takes over. On clicks/keys/etc, stop in place instead.
    if (finish && Math.abs(goal - window.scrollY) > 1) {
      window.scrollTo({ top: goal, behavior: "instant" });
      lenis.reset();
    }
  }

  const figureUnderPointer = () => pointer && document
    .elementFromPoint(pointer.x, pointer.y)?.closest("#cards iframe");

  function step(time) {
    frame = 0;
    if (target === null) return;
    if (panel.open || document.hidden) {
      reset();
      return;
    }
    // The gallery can move a live, opaque frame under a stationary pointer.
    // Finish the small accepted remainder and let native scroll chaining
    // take over there. No pointer-events suppression or messages to frames.
    if (figureUnderPointer()) {
      reset(true);
      return;
    }
    // Don't let a long task turn an eased wheel tick into a single jump.
    // The clock only runs while a bounded, already-accepted move is active.
    clock += Math.max(0, Math.min(36, time - lastFrame));
    lastFrame = time;
    lenis.raf(clock);
    if (target !== null) frame = requestAnimationFrame(step);
  }

  function endFast() {
    fastTimer = 0;
    surface.removeEventListener("wheel", nativeBurst);
    surface.addEventListener("wheel", wheel, { passive: false, signal });
  }

  function nativeBurst(event) {
    if (!event.isTrusted) return;
    pointer = { x: event.clientX, y: event.clientY };
    clearTimeout(fastTimer);
    fastTimer = setTimeout(endFast, 115);
  }

  function wheel(event) {
    if (!event.isTrusted) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (panel.open || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(event.deltaX) > 1 ||
        event.deltaMode === 2 || localScroll(event)) {
      reset();
      return;
    }
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    if (!Number.isFinite(delta) || !delta) return;
    const now = performance.now();
    burst = burst * Math.max(0, 1 - (now - lastWheel) / 55) + Math.abs(delta);
    lastWheel = now;
    const current = window.scrollY;
    const remaining = target === null ? 0 : target - current;
    const reversed = Math.abs(remaining) > 1 && Math.sign(remaining) !== Math.sign(delta);

    if (Math.abs(delta) >= FAST_STEP || burst > 240 || !event.cancelable ||
        Math.abs(remaining + delta) > MAX_PENDING) {
      reset(!reversed);
      // Subsequent packets in this flick stay passive, so the compositor
      // doesn't need to wait for a JS wheel handler. Rearm after quiet.
      surface.removeEventListener("wheel", wheel);
      surface.addEventListener("wheel", nativeBurst, { passive: true, signal });
      nativeBurst(event);
      return;
    }
    if (reversed) reset();

    const next = Math.min(lenis.limit, Math.max(0, (target ?? current) + delta));
    if (Math.abs(current - next) < 1) return;
    event.preventDefault();
    // Another tick against the same clamped edge must not terminate the
    // animation that is still making its way there.
    if (next === target) return;
    if (target === null) {
      // With autoRaf disabled, Lenis's previous time can be seconds old.
      // Seed it before starting the next tick, not after.
      clock = lastFrame = performance.now();
      lenis.raf(clock);
    }
    target = next;
    lenis.scrollTo(next, {
      programmatic: false,
      duration: DURATION,
      easing: EASE,
      onComplete: () => { target = null; },
    });
    if (target !== null && !frame) frame = requestAnimationFrame(step);
  }
  surface.addEventListener("wheel", wheel, { passive: false, signal });

  document.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse") pointer = { x: event.clientX, y: event.clientY };
  }, { passive: true, signal });
  document.addEventListener("pointerenter", event => {
    if (!event.target.matches?.("#cards iframe")) return;
    const parked = pointer && Math.abs(pointer.x - event.clientX) + Math.abs(pointer.y - event.clientY) < 2;
    reset(parked);
  }, { capture: true, passive: true, signal });
  document.addEventListener("pointerdown", () => reset(), { capture: true, passive: true, signal });
  document.addEventListener("focusin", () => reset(), { signal });
  document.addEventListener("visibilitychange", () => reset(), { signal });
  window.addEventListener("popstate", () => reset(), { signal });
  window.addEventListener("hashchange", () => reset(), { signal });
  window.addEventListener("keydown", event => { if (SCROLL_KEYS.has(event.key)) reset(); }, { capture: true, signal });
  window.addEventListener("scroll", () => {
    // Native scrollbar dragging, scroll chaining, or external navigation
    // must win if the page moves independently of Lenis.
    if (target !== null && Math.abs(window.scrollY - lenis.animatedScroll) > 2) reset();
  }, { passive: true, signal });

  document.documentElement.dataset.galleryScroll = "lenis";
  return {
    reset: () => reset(),
    destroy() {
      reset();
      clearTimeout(fastTimer);
      listeners.abort();
      lenis.destroy();
      delete document.documentElement.dataset.galleryScroll;
    },
  };
}
