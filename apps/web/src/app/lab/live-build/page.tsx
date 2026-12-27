import type { Metadata } from "next";
import { LiveBuildSection } from "@outcraft/sections/live-build";

export const metadata: Metadata = { title: "Build", robots: { index: false } };

/** A section designed around Agentic Build. Not linked from the site, and shown without its header and footer. */
export default function BuildPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <LiveBuildSection />
    </>
  );
}
