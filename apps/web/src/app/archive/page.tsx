import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArchiveSearch } from "@/components/ArchiveSearch";
import { ARCHIVE_COUNT } from "@/lib/site";

export const metadata: Metadata = {
  title: "Archive",
  description: `${ARCHIVE_COUNT.components} components from ${ARCHIVE_COUNT.libraries} third-party libraries, frozen and still searchable.`,
};

export default function Page() {
  return (
    <>
      <header className="page-head wrap">
        <h1>Archive</h1>
        <p>
          Outcraft began by indexing other people’s components. That catalogue is frozen here:{" "}
          {ARCHIVE_COUNT.components} components from {ARCHIVE_COUNT.libraries} libraries, still searchable, still served by the MCP. Outcraft now makes <Link href="/sections">finished sections</Link>.
        </p>
      </header>
      <Suspense>
        <ArchiveSearch />
      </Suspense>
    </>
  );
}
