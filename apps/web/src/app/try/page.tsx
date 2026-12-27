import type { Metadata } from "next";
import { TryIt } from "@/components/try/TryIt";

export const metadata: Metadata = {
  title: "Try it on your own site",
  description: "Type your address and see your own page hung in the wind, tipped back into space or broken like glass.",
};

export default function TryPage() {
  return <TryIt />;
}
