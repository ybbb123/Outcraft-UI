import { KitGallery } from "@/components/kit/KitGallery";

export const metadata = { title: "Kit test bench", robots: { index: false } };

/** Every Kit demo on one page, for Playwright and axe. Not linked from the site. */
export default function KitBench() {
  return <KitGallery />;
}
