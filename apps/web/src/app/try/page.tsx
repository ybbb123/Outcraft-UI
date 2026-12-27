import type { Metadata } from "next";
import { TryIt } from "@/components/try/TryIt";

// Decided when the site is built: with no browser to open an address, the page asks only for a screenshot. See docs/try.md.
const byAddress = Boolean((process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_BROWSER_TOKEN) || process.env.OUTCRAFT_TRY_ADDRESS);

export const metadata: Metadata = {
  title: "Try it on your own site",
  description: `${byAddress ? "Type your address" : "Add a screenshot"} and see your own page hung in the wind, tipped back into space or broken like glass.`,
};

export default function TryPage() {
  return <TryIt byAddress={byAddress} />;
}
