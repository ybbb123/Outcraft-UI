import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOriginal, originals } from "@outcraft/originals";
import { Studio } from "@/components/Studio";

export const dynamicParams = false;
export function generateStaticParams() {
  return originals.map(o => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = getOriginal((await params).slug);
  return o ? { title: `${o.name} Studio`, description: `${o.tagline} ${o.description}` } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getOriginal(slug)) notFound();
  return <Studio slug={slug} />;
}
