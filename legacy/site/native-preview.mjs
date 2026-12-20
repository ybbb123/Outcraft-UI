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

// Exact, pinned first-party exceptions only. Unlike a generic parent bridge,
// these functions accept no authored action payload, event message, or URL.
export function isMantineCapabilityPreview(row) {
  return row?.library === "mantine" &&
    row.license?.id === "MIT" && row.install?.method === "npm" &&
    row.install?.package === "@mantine/core" && row.install?.version === "9.9.1" &&
    ((row.id === "mantine/copy-button" && row.name === "copy-button") ||
      (row.id === "mantine/download-trigger" && row.name === "download-trigger"));
}

export function isChakraDownloadPreview(row) {
  return row?.id === "chakra/download-trigger" && row.library === "chakra" && row.name === "download-trigger" &&
    row.license?.id === "MIT" && row.install?.method === "npm" &&
    row.install?.package === "@chakra-ui/react" && row.install?.version === "3.38.0";
}

export function isNativePreview(row) {
  return isCopyButtonPreview(row) || isMantineCapabilityPreview(row) || isChakraDownloadPreview(row);
}

function createCapabilityPreview(row) {
  const isChakra = isChakraDownloadPreview(row);
  if (!isChakra && !isMantineCapabilityPreview(row)) return null;
  const isCopy = row.id === "mantine/copy-button";
  const host = document.createElement("div");
  host.className = "native-preview";
  const shadow = host.attachShadow({mode: "open"});
  const style = document.createElement("style");
  style.textContent = `
    :host { color: #201b31; display: grid; place-items: center; padding: 12px; }
    [data-fixture] { max-width: min(100%, 330px); width: 100%; }
    .capability-preview-line { border: 1px solid #e5e0ef; border-radius: 12px; box-sizing: border-box;
      background: #f9f7ff; padding: 8px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px;
    }
    code { display: block; font: 12px/1.55 ui-monospace, monospace; overflow-wrap: anywhere; min-width: 0; user-select: text; }
    button { background: #fff; border: 1px solid #ded7ed; color: #3d2a72; border-radius: 7px;
      font: 600 12px/1.25 system-ui,sans-serif; cursor: pointer; min-height: 40px; padding: 6px 9px; }
    button:hover { background: #ede8fa; }
    button:focus-visible { outline: 2px solid #6348cf; outline-offset: 2px; }
    .capability-status { margin: 7px 0 0; font: 12px/1.45 system-ui,sans-serif;
      min-height: 1.45em; color: #504763; text-align: center; }
  `;
  const target = document.createElement("div");
  target.dataset.fixture = isChakra ? "chakra-download" : isCopy ? "mantine-copy" : "mantine-download";
  shadow.append(style,target);
  let disposed = false;
  let disposeRoot;
  host.prepare = async () => {
    if (isChakra) {
      const {mountChakraDownloadTrigger} = await import("./demos/pinned/chakra/native-download.mjs");
      if (!disposed && host.isConnected) disposeRoot = mountChakraDownloadTrigger(target, shadow);
    } else {
      const {mountMantineCopyButton, mountMantineDownloadTrigger} = await import("./demos/pinned/mantine/native-capabilities.mjs");
      if (!disposed && host.isConnected) {
        disposeRoot = isCopy ? mountMantineCopyButton(target) : mountMantineDownloadTrigger(target);
      }
    }
  };
  host.dispose = () => {
    disposed = true;
    disposeRoot?.();
    disposeRoot = undefined;
  };
  return host;
}

export function createNativePreview(row) {
  if (isCopyButtonPreview(row)) return createCopyButtonPreview();
  return createCapabilityPreview(row);
}
