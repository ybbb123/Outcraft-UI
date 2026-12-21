import type { Metadata } from "next";
import { Remix } from "@/components/kit/Remix";

export const metadata: Metadata = {
  title: "Remix the Kit",
  description: "Change the accent, corners, neutrals, density and type, watch every Kit component follow, and take the CSS.",
};

export default function RemixPage() {
  return (
    <>
      <header className="page-head wrap">
        <h1>Remix</h1>
        <p>Every Kit component reads the same thirty tokens. Change a few here, watch the whole set follow, then take the CSS.</p>
      </header>
      <Remix />
    </>
  );
}
