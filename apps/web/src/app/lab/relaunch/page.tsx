import type { Metadata } from "next";
import { RelaunchSection } from "@outcraft/sections/relaunch";

export const metadata: Metadata = { title: "Relaunch", robots: { index: false } };

/** A section designed around Shatter. Not linked from the site, and shown without its header and footer. */
export default function RelaunchPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <RelaunchSection />
    </>
  );
}
