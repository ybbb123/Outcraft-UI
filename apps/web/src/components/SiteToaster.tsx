"use client";
import { Toaster, toast } from "@outcraft/kit";
import { useEffect } from "react";
import { REPO_URL } from "@/lib/site";
import { COPIED_EVENT } from "./CopyButton";

const ASKED = "outcraft:star-asked";

/** One toast stack for the whole site, and one quiet ask: after the first copy, once per visitor, never again. */
export function SiteToaster() {
  useEffect(() => {
    let timer = 0;
    const ask = () => {
      try {
        if (timer || localStorage.getItem(ASKED)) return;
        localStorage.setItem(ASKED, "1");
      } catch { return; } // Without storage we couldn't keep the "once" promise, so don't ask.
      timer = window.setTimeout(() => {
        toast("Copied. Enjoying Outcraft?", {
          id: "star", duration: 9000, description: "A star on GitHub helps other people find it.",
          action: { label: "Star it", onClick: () => { window.open(REPO_URL, "_blank", "noopener"); } },
        });
      }, 1400);
    };
    window.addEventListener(COPIED_EVENT, ask);
    return () => { window.removeEventListener(COPIED_EVENT, ask); clearTimeout(timer); };
  }, []);
  // Centred, so it never lands under the cursor on a button in the corner (hovering pauses its timer).
  return <Toaster position="bottom-center" />;
}
