"use client";
import { SegmentedControl } from "@outcraft/kit";
import { useState } from "react";
import { KitDemo } from "./KitDemo";

/** The live demo on a component page, with light/dark and LTR/RTL switches. */
export function KitStage({ slug }: { slug: string }) {
  const [theme, setTheme] = useState("light");
  const [dir, setDir] = useState("ltr");
  return (
    <section className="kit-stage" data-oc-theme={theme} aria-label="Live demo">
      <div className="kit-stage__bar">
        <SegmentedControl size="sm" aria-label="Theme" value={theme} onValueChange={setTheme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        <SegmentedControl size="sm" aria-label="Direction" value={dir} onValueChange={setDir} options={[{ value: "ltr", label: "LTR" }, { value: "rtl", label: "RTL" }]} />
      </div>
      <div className="kit-stage__canvas" dir={dir}><KitDemo slug={slug} /></div>
    </section>
  );
}
