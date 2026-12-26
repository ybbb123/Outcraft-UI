"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

const STAGE = "stage";
const cardOf = (path: string) => document.querySelector<HTMLElement>(`a.card[href="${CSS.escape(path).replace(/\\/g, "")}"] .card__work`);
const onScreen = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

/**
 * Pages change with the browser's own View Transitions: the header stays, the page crosses over, and a card grows
 * into the stage it opens. Links keep every normal behaviour (new tabs, modifiers, the back button), and
 * browsers without the API, or visitors who asked for less motion, simply navigate.
 */
export function PageTransitions() {
  const router = useRouter(), path = usePathname();
  const arrived = useRef<(() => void) | null>(null);

  useLayoutEffect(() => { arrived.current?.(); arrived.current = null; }, [path]);

  useEffect(() => {
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented || quiet.matches || !document.startViewTransition) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!link || link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname === location.pathname) return;
      // Links inside an Original's own demo belong to the demo, and files are not pages.
      if (/\.\w+$/.test(link.pathname) || link.pathname.startsWith("/api")) return;
      e.preventDefault();
      const from = location.pathname, to = link.pathname, href = link.pathname + link.search + link.hash;
      const work = link.querySelector<HTMLElement>(".card__work");
      const named: HTMLElement[] = [];
      const name = (el: HTMLElement | null) => { if (el && onScreen(el)) { el.style.setProperty("view-transition-name", STAGE); named.push(el); } };
      name(work);
      const change = document.startViewTransition(async () => {
        const here = new Promise<void>(done => { arrived.current = done; });
        router.push(href);
        // A slow page must not freeze the one you are on.
        await Promise.race([here, new Promise(done => setTimeout(done, 700))]);
        if (work) work.style.removeProperty("view-transition-name");
        if (location.pathname === to && !document.querySelector(".studio__stage, .section-view")) name(cardOf(from));
      });
      change.ready.catch(() => {});
      void change.finished.finally(() => { for (const el of named) el.style.removeProperty("view-transition-name"); });
    };
    // Ahead of next/link, which steps aside once the click is taken.
    window.addEventListener("click", onClick, { capture: true });
    return () => window.removeEventListener("click", onClick, { capture: true });
  }, [router]);
  return null;
}
