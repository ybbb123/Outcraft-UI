import type { Metadata } from "next";
import { WatchSection } from "@outcraft/sections/watch";

export const metadata: Metadata = { title: "Watch", robots: { index: false } };

/** Trial of a section designed around one effect. Not linked from the site, and shown without its header and footer. */
export default function WatchPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <WatchSection />
    </>
  );
}
