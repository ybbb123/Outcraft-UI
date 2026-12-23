import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ChakraProvider, createSystem, DownloadTrigger } from "@chakra-ui/react";
import { CacheProvider } from "@emotion/react";
import createCache from "@emotion/cache";

const system = createSystem({ cssVarsRoot: ":host", disableLayers: true, preflight: false });
const SAMPLE_NAME = "outcraft-chakra-sample.txt";
const SAMPLE_FILE = "Outcraft UI · Chakra DownloadTrigger\nThis is a fixed local preview file.\n";

function guardNativeDownload(event: MouseEvent<HTMLButtonElement>) {
  // Ark calls this onClick before download() and respects preventDefault().
  return event.nativeEvent.isTrusted && (navigator.userActivation?.isActive ?? true);
}

function browserSupportsFileDownload() {
  const ua = navigator.userAgent;
  // Locked Zag file-utils otherwise falls back to opening a popup or replacing
  // the page on this WebView path. This fixture only permits a native save.
  const embeddedAppleWebView = ua.includes("Macintosh") && ua.includes("AppleWebKit") && !ua.includes("Safari");
  return !embeddedAppleWebView &&
    typeof Blob === "function" && typeof URL.createObjectURL === "function" &&
    "download" in document.createElement("a");
}

function DownloadSample() {
  const [status,setStatus] = useState("");
  return <section aria-label="Chakra download demo">
    <div className="capability-preview-line">
      <code>{SAMPLE_NAME}</code>
      <DownloadTrigger data={SAMPLE_FILE} fileName={SAMPLE_NAME} mimeType="text/plain;charset=utf-8"
        onClick={event => {
          if (!guardNativeDownload(event)) {
            event.preventDefault();
            return;
          }
          if (!browserSupportsFileDownload()) {
            event.preventDefault();
            setStatus("File downloads aren’t supported in this browser view.");
            return;
          }
          // Ark intentionally does not expose confirmation of a browser save.
          setStatus("Check your browser’s downloads. It may ask before saving.");
        }}>Download sample</DownloadTrigger>
    </div>
    <p className="capability-status" role="status">{status}</p>
  </section>;
}

export function mountChakraDownloadTrigger(target: HTMLElement, shadow: ShadowRoot) {
  const cache = createCache({key: "outcraft-chakra-download", container: shadow});
  const root = createRoot(target);
  flushSync(() => root.render(<CacheProvider value={cache}>
    <ChakraProvider value={system}><DownloadSample /></ChakraProvider>
  </CacheProvider>));
  return () => {
    root.unmount();
    cache.sheet.flush();
  };
}
