// An inline native dialog is the lifetime owner of this demo. showModal()
// promotes its box to the top layer without ever reparenting the sandbox.
export function previewDock(stage, existing) {
  const cell = existing ?? document.createElement("div");
  if (!existing) {
    cell.className = "preview-slot";
    cell.innerHTML = '<dialog class="preview-dock"><div class="preview-dock-content"><div class="surface preview-dock-surface"></div></div></dialog>';
    cell.querySelector(".preview-dock-surface").append(stage);
  }
  const dialog = cell.querySelector(".preview-dock");
  return {
    cell, stage, dialog,
    content: dialog.querySelector(".preview-dock-content"),
    surface: dialog.querySelector(".preview-dock-surface"),
  };
}

// Pin the already-painted logical viewport rather than generating a new
// breakpoint layout during the handoff. Only the outer fit changes.
export function pinPreview(dock) {
  const { cell, stage } = dock;
  const body = stage.querySelector(":scope > iframe, :scope > .native-preview");
  // Pin even while its sandbox is booting; do not restart an in-flight demo
  // just because its visitor clicked before its readiness signal arrived.
  const [width, height] = body?.clientWidth && body.clientHeight
    ? [body.clientWidth, body.clientHeight] : stage.dockViewport?.() ?? [];
  if (!width || !height) return false;
  cell.style.minHeight = stage.offsetHeight + "px";
  stage.style.setProperty("--dock-width", width + "px");
  stage.style.setProperty("--dock-height", height + "px");
  stage.dataset.docked = "";
  const resize = entries => {
    const {width: w,height: h} = entries?.[0]?.contentRect ?? {width:stage.clientWidth,height:stage.clientHeight};
    if (w && h) stage.style.setProperty("--dock-scale", String(Math.min(w/width,h/height)));
  };
  dock.syncFit = () => resize();
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  dock.unpin = () => {
    observer.disconnect();
    cell.style.removeProperty("min-height");
    delete stage.dataset.docked;
    for (const prop of ["--dock-width", "--dock-height", "--dock-scale"]) stage.style.removeProperty(prop);
    dock.unpin = undefined;
    dock.syncFit = undefined;
  };
  return true;
}
