import type { Metadata } from "next";
import { HouseSection } from "@outcraft/sections/house";

export const metadata: Metadata = { title: "House", robots: { index: false } };

/** A section designed around Thermal Lens. Not linked from the site, and shown without its header and footer. */
export default function HousePage() {
  return (
    <>
      <style>{"body > :not(main):not(script):not(style) { display: none !important }"}</style>
      <HouseSection />
    </>
  );
}
