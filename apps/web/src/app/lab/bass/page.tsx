import type { Metadata } from "next";
import { BassScene } from "@/scenes/bass/BassScene";

export const metadata: Metadata = { title: "Bass", robots: { index: false } };

/** A section designed around Ferrofluid. Not linked from the site, and shown without its header and footer. */
export default function BassPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <BassScene />
    </>
  );
}
