import { type ComponentType, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "./style.css";

export function mount(id: string, Fixture: ComponentType<{id: string}>, kind = "core") {
  function Frame() {
    useEffect(() => {
      async function ready() {
        if (document.readyState !== "complete") await new Promise((done) => window.addEventListener("load", done, {once: true}));
        const stage = document.querySelector(".mantine-stage");
        if (!stage?.firstElementChild || [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].some((link) => !link.sheet)) return;
        if (kind === "charts") {
          // Recharts renders its marks after measuring the stage. Don't hide
          // the real poster merely because the React shell has mounted.
          const deadline = performance.now() + 1800;
          const selectors = ".mantine-chart-view :is(svg, .mantine-BarsList-bar, .mantine-BulletChart-bar)";
          do {
            const plotted = [...stage.querySelectorAll(selectors)].some((node) => {
              const {width, height} = node.getBoundingClientRect();
              return width > 8 && height > 8 && getComputedStyle(node).visibility !== "hidden";
            });
            if (plotted) break;
            await new Promise(requestAnimationFrame);
            if (performance.now() > deadline || !stage.isConnected) return;
          } while (true);
        }
        parent.postMessage("outcraft-preview-ready", "*");
      }
      void ready();
    }, []);
    return <MantineProvider forceColorScheme={document.documentElement.classList.contains("dark") ? "dark" : undefined}>
      <main className="mantine-stage" data-package={kind} data-demo={id}><Fixture id={id} /></main>
    </MantineProvider>;
  }
  createRoot(document.getElementById("root")!).render(<Frame />);
}
