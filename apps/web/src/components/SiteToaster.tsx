"use client";
import { Toaster } from "@outcraft/kit";

/** One toast stack for the whole site. */
export function SiteToaster() {
  return <Toaster position="bottom-right" />;
}
