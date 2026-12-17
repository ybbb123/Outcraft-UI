import {useEffect, useRef, useState, type MouseEvent} from "react";
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {CopyButton, DownloadTrigger, HeadlessMantineProvider} from "@mantine/core";

// Never bring catalogue metadata, previous clipboard text, a URL, or visitor
// input to these browser capabilities. The reviewed payloads are constants.
export const MANTINE_COPY_SAMPLE = "YBC preview: Mantine CopyButton";
export const MANTINE_DOWNLOAD_NAME = "ybc-mantine-sample.txt";
export const MANTINE_DOWNLOAD_SAMPLE = "YBC UI · Mantine DownloadTrigger\nThis is a fixed local preview file.\n";

function hasVisitorActivation(event: MouseEvent<HTMLButtonElement>) {
  // Trusted keyboard activation fires a genuine click as well. An in-page
  // synthetic click or a message is not a visitor gesture.
  return event.nativeEvent.isTrusted && (navigator.userActivation?.isActive ?? true);
}

function CopyAction({copy, copied}: {copy:()=>void; copied:boolean}) {
  const [status,setStatus] = useState("");
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  useEffect(() => {
    if (copied) {
      window.clearTimeout(pending.current);
      setStatus("Copied sample text.");
    }
  }, [copied]);

  return <section aria-label="Clipboard demo">
    <div className="capability-preview-line">
      <code>{MANTINE_COPY_SAMPLE}</code>
      <button type="button" disabled={copied} onClick={event => {
        if (!hasVisitorActivation(event) || copied) return;
        window.clearTimeout(pending.current);
        const unavailable = "Couldn’t confirm the copy. You can select the sample text and copy it.";
        if (!window.isSecureContext || !navigator.clipboard) {
          setStatus(unavailable);
          return;
        }
        try {
          setStatus("Requesting clipboard access…");
          copy();
          pending.current = window.setTimeout(() => setStatus(unavailable), 1600);
        } catch {
          setStatus(unavailable);
        }
      }}>{copied ? "Copied" : "Copy sample"}</button>
    </div>
    <p className="capability-status" role="status">{status}</p>
  </section>;
}

function DownloadAction() {
  const [status,setStatus] = useState("");
  return <section aria-label="Download demo">
    <div className="capability-preview-line">
      <code>{MANTINE_DOWNLOAD_NAME}</code>
      <DownloadTrigger data={MANTINE_DOWNLOAD_SAMPLE} fileName={MANTINE_DOWNLOAD_NAME}
        mimeType="text/plain;charset=utf-8"
        onDownloadComplete={() => setStatus("Download requested. Check your browser’s downloads.")}
        onError={() => setStatus("The download couldn’t start. Try again.")}>
        {({download}) => <button type="button" onClick={event => {
          if (!hasVisitorActivation(event)) return;
          download();
        }}>Download sample</button>}
      </DownloadTrigger>
    </div>
    <p className="capability-status" role="status">{status}</p>
  </section>;
}

export function mountMantineCopyButton(target: HTMLElement) {
  const root = createRoot(target);
  flushSync(() => root.render(<HeadlessMantineProvider>
    <CopyButton value={MANTINE_COPY_SAMPLE} timeout={1600}>
      {({copy,copied}) => <CopyAction copy={copy} copied={copied} />}
    </CopyButton>
  </HeadlessMantineProvider>));
  return () => root.unmount();
}

export function mountMantineDownloadTrigger(target: HTMLElement) {
  const root = createRoot(target);
  flushSync(() => root.render(<HeadlessMantineProvider><DownloadAction /></HeadlessMantineProvider>));
  return () => root.unmount();
}
