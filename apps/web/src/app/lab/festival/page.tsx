import type { Metadata } from "next";
import { FestivalScene } from "@/scenes/festival/FestivalScene";

export const metadata: Metadata = { title: "Festival", robots: { index: false } };

/** A section designed around Cloth Banner. Not linked from the site, and shown without its header and footer. */
export default function FestivalPage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <FestivalScene />
    </>
  );
}
