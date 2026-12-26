import type { Metadata } from "next";
import { TrailScene } from "@/scenes/trail/TrailScene";

export const metadata: Metadata = { title: "Trail", robots: { index: false } };

/** A whole page designed around Page Fly-through. Not linked from the site, and shown without its header and footer. */
export default function TrailPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <TrailScene />
    </>
  );
}
