// Clipboard writes need a secure first-party context. This exception is one
// reviewed, pinned component and a constant, not a generic iframe bridge.
export const COPY_SAMPLE = "Hello, Shoelace!";
export function isCopyButtonPreview(row) {
  return row?.id === "shoelace/copy-button" &&
    row.library === "shoelace" && row.name === "copy-button";
}

export function createCopyButtonPreview() {
  const host = document.createElement("div");
  host.className = "native-preview";
  const shadow = host.attachShadow({ mode: "open" });
  const theme = document.createElement("link");
  theme.rel = "stylesheet";
  theme.href = new URL("demos/sl/themes/light.css", import.meta.url);
  const themeReady = new Promise((resolve, reject) => {
    theme.addEventListener("load", resolve, { once: true });
    theme.addEventListener("error", reject, { once: true });
  });
  // The style is private to this stage. The only data exposed to the widget is
  // the displayed constant; no registry value, DOM selector or message input.
  const style = document.createElement("style");
  style.textContent = `
    :host { color: #19191e; }
    .sample {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 5px 7px 5px 12px; border: 1px solid #e4e4ea; border-radius: 9px;
      background: #f8f8fb; max-width: 100%; box-sizing: border-box;
    }
    code { font: 13px/1.5 ui-monospace,monospace; overflow-wrap: anywhere; min-width: 0; }
    sl-copy-button { flex: none; }
    sl-copy-button::part(button) { min-width: 32px; min-height: 32px; justify-content: center; }
    .fixture { position: relative; }
    .hint { position: absolute; top: 100%; width: 100%; margin: 7px 0 0; text-align: center; font: 12px/1.5 system-ui,sans-serif; }
  `;
  const surface = document.createElement("div");
  surface.className = "fixture";
  const sample = document.createElement("div");
  sample.className = "sample";
  const text = document.createElement("code");
  text.textContent = COPY_SAMPLE;
  const copy = document.createElement("sl-copy-button");
  copy.setAttribute("value", COPY_SAMPLE);
  copy.setAttribute("copy-label", "Copy demo text");
  copy.setAttribute("success-label", "Copied");
  copy.setAttribute("error-label", "Clipboard unavailable");
  const status = document.createElement("p");
  status.className = "hint";
  status.setAttribute("role", "status");
  status.hidden = true;
  copy.addEventListener("sl-error", () => {
    status.textContent = "Clipboard access was blocked. You can select and copy the text.";
    status.hidden = false;
  });
  copy.addEventListener("sl-copy", () => {
    status.textContent = "Copied demo text.";
    status.hidden = false;
  });
  sample.append(text, copy);
  surface.append(sample, status);
  shadow.append(theme, style, surface);

  host.prepare = async () => {
    await Promise.all([
      themeReady,
      import("./demos/copy-button.mjs"),
    ]);
    await copy.updateComplete;
  };
  return host;
}
