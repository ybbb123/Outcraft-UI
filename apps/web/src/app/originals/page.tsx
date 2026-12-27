import type { Metadata } from "next";
import Link from "next/link";
import { Explore } from "@/components/Explore";

export const metadata: Metadata = {
  title: "The effects on their own",
  description: "The effects behind the sections, live. Tune one, share the link and take the code.",
};

export default function Page() {
  return (
    <>
      <header className="page-head wrap">
        <h1>The effects on their own</h1>
        <p>These are the effects behind the <Link href="/sections">sections</Link>, without the design around them. Start here if you already have an idea of your own.</p>
      </header>
      <Explore />
    </>
  );
}
