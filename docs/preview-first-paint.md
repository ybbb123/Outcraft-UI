# First-paint preview architecture

The time from opening an already-live inspector to its next paint isn't the
same thing as gallery speed. Measure three stages independently: the category
or scroll interaction, the first genuine image in the visible tile, and the
first interactive sandbox frame.

## Rendering model

- The main catalogue is delivered as one compiled module rather than a chain
  of metadata imports. Sample code and sandboxed demo bundles retain separate
  loading and execution paths.
- Real 512×288 fixture captures are matched against the catalogue's earlier
  thumbnails before being repacked. The leading and commonly visited cards
  have real 1024×576 DPR2 captures from the same 512×288 CSS viewport. The
  browser loads only the native images it needs, never the base64 source pack.
  Older or unavailable capture types and reduced-data connections have lower
  bandwidth fallbacks. One still swaps to one live view, without a blur effect.
- Intention and the next strip get artwork ahead of iframe work. The image
  cache is size-bounded and ignores speculation on data-saver/2G connections.
  Small asset batches, rather than more simultaneously booting iframes, keep
  navigation responsive. Static images are not presented as live controls.
- Opening a card can lift its still-loading sandbox into the inspector, not
  just its already-ready sandbox. The viewport is frozen and the iframe node,
  WindowProxy, and sandbox policy do not change. Software suggestions that
  return the same results do not recreate the gallery.
- Local build-generated hints identify actual dependencies of the existing
  hashed iframe bundles. They start in the iframe itself, so no publisher
  scripts run in the gallery's origin. There is no shared trusted iframe, new
  messaging capability, or service worker.
- On narrow screens, native horizontal scrolling has explicit previous and
  next buttons with 44px targets. The buttons reflect the current scroll
  limits and fall back to immediate motion for reduced-motion users.

## Verify

Compare first actual preview pixels separately from live readiness, with
identical viewport, device scale, browser and connection. Check fresh Forms
and Motion selections, a 2,800px scroll jump, category revisit, cold open
while the entry response is delayed, warm open, interactive state on close,
and mobile overflow at both ends. Record elapsed times and failed/timeout
samples rather than dropping them. Browser-engine emulation is not the same
as testing on a real phone or on a user's carrier.
