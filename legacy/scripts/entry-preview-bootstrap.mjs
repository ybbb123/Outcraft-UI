// The only eagerly booted demos are two owned catalogue entries, and the
// gallery adopts their existing frames instead of starting them a second time.
export const entryPreviewBootstrap = `<script>
(() => {
  if (location.search || matchMedia("(prefers-reduced-motion: reduce)").matches ||
      navigator.connection?.saveData) return;
  const stylesheet = document.getElementById("entry-timeline-style")?.content.firstElementChild?.textContent;
  const pending = new Map();
  const finish = () => {
    removeEventListener("message", ready);
    pending.clear();
  };
  const ready = event => {
    if (event.origin !== "null" || event.data !== "outcraft-preview-ready") return;
    const frame = pending.get(event.source);
    if (!frame) return;
    pending.delete(event.source);
    frame.classList.add("ready");
    frame.parentElement.classList.add("ready-preview");
    if (!pending.size) finish();
  };
  addEventListener("message", ready);
  addEventListener("outcraft-entry-adopted", finish, {once:true});
  for (const card of document.querySelectorAll("#cards .first-look[data-entry-doc]")) {
    const frame = document.createElement("iframe");
    frame.dataset.entryLive = "";
    frame.title = card.querySelector(".title").textContent;
    frame.tabIndex = -1;
    frame.referrerPolicy = "no-referrer";
    frame.setAttribute("sandbox", "allow-scripts");
    if (card.dataset.entry.startsWith("magic-ui/")) frame.className = "magic";
    frame.srcdoc = card.dataset.entry === "daisy-ui/timeline" && stylesheet
      ? card.dataset.entryDoc.replace('<link rel="stylesheet" href="demos/timeline.css">', () => '<style>' + stylesheet + '</style>')
      : card.dataset.entryDoc;
    card.removeAttribute("data-entry-doc");
    card.querySelector(".stage").append(frame);
    pending.set(frame.contentWindow, frame);
  }
  setTimeout(finish, 12000);
})();
</script>`;
