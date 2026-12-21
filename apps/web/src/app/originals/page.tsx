import type { Metadata } from "next";
import { Explore } from "@/components/Explore";

export const metadata: Metadata = {
  title: "Originals",
  description: "Twenty-one real-time effects, each tunable, shareable and yours to own. Browse them live.",
};

export default function Page() {
  return (
    <>
      <header className="page-head wrap">
        <h1>The Originals</h1>
        <p>Every work on this wall is running live. Open one to tune it, save a preset and take the code.</p>
      </header>
      <Explore />
    </>
  );
}
