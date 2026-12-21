"use client";
import { aiDemos } from "./aiDemos";
import { demos } from "./demos";

export function KitGallery() {
  return (
    <div className="wrap" style={{ padding: "48px var(--gutter)" }}>
      {Object.entries({ ...demos, ...aiDemos }).map(([slug, Demo]) => (
        <section key={slug} data-demo={slug} style={{ padding: "28px 0", borderTop: "1px solid var(--mist-2)" }}>
          <h2 style={{ fontSize: "1rem", marginBottom: 16 }}>{slug}</h2>
          <Demo />
        </section>
      ))}
    </div>
  );
}
