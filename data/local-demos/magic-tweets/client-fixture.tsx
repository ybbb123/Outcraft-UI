import { ClientTweetCard } from "./client-tweet-card-component";
import { useEffect, useRef } from "react";

const text = "A little progress, documented well, goes a long way. Today: a sharper preview and one less loading state.";
const avatar = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#315bff"/><path fill="#fff" d="M24 10 39 37H9z"/><circle cx="24" cy="26" r="5" fill="#315bff"/></svg>');
const mock = "data:application/json," + encodeURIComponent(JSON.stringify({ data: {
  id_str: "0", text, display_text_range: [0, text.length], entities: {},
  user: { name: "Example Studio", screen_name: "example_studio", profile_image_url_https: avatar }
} }));
function preventSyntheticLinks(event: { target: EventTarget; preventDefault: () => void }) {
  if (event.target instanceof Element && event.target.closest("a")) event.preventDefault();
}

export default function Demo() {
  const host = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!host.current) return;
    let notified = false;
    const ready = () => {
      if (!notified && host.current?.textContent?.includes(text)) {
        notified = true;
        parent.postMessage("ybc-preview-ready", "*");
      }
    };
    const observer = new MutationObserver(ready);
    observer.observe(host.current, { childList: true, subtree: true });
    ready();
    return () => observer.disconnect();
  }, []);
  return <section ref={host} aria-label="Fictional offline social post" className="w-full max-w-sm px-4 py-3"
    onClick={preventSyntheticLinks}>
    <ClientTweetCard apiUrl={mock} aria-label="Fictional tweet preview" logo="x" />
    <p className="mt-2 text-center text-xs text-neutral-500">Fictional fixture · no connection to X</p>
  </section>;
}
