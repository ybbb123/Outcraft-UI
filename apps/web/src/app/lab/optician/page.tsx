import type { Metadata } from "next";
import { OpticianScene } from "@/scenes/optician/OpticianScene";

export const metadata: Metadata = { title: "Optician", robots: { index: false } };

/** A section designed around Optical Glass. Not linked from the site, and shown without its header and footer. */
export default function OpticianPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <OpticianScene />
    </>
  );
}
