import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PageTransitions } from "@/components/PageTransitions";
import { SiteToaster } from "@/components/SiteToaster";
import { SmoothScroll } from "@/components/SmoothScroll";
import { starCount } from "@/lib/stars";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Outcraft UI — Interfaces worth stopping for", template: "%s — Outcraft UI" },
  description: "The part of your website people remember, with your own words and pictures. Finished sections, each built around one idea, that you install with one command.",
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }], apple: "/apple-touch-icon.png" },
  openGraph: { images: "/brand/social-card.png", siteName: "Outcraft UI" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const stars = await starCount();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        {/* This site is where the bundled pictures live, so previews and local dev use their own copies. */}
        <script dangerouslySetInnerHTML={{ __html: 'globalThis.OUTCRAFT_ASSET_BASE=""' }} />
        <a className="skip" href="#main">Skip to content</a>
        <Header stars={stars} />
        <main id="main">{children}</main>
        <Footer />
        <SiteToaster />
        <SmoothScroll />
        <PageTransitions />
      </body>
    </html>
  );
}
