import type { Metadata } from "next";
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
          Before the Originals, Outcraft indexed other people’s components. That catalogue is frozen here:{" "}
          {ARCHIVE_COUNT.components} components from {ARCHIVE_COUNT.libraries} libraries, still searchable, still served by the MCP.
        </p>
      </header>
      <Suspense>
        <ArchiveSearch />
      </Suspense>
    </>
  );
}
