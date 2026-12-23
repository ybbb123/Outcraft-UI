"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { REPO_URL } from "@/lib/site";
import { GitHubMark, Icon } from "./Icon";
import { SiteCommand } from "./SiteCommand";

const links = [
  { href: "/originals", label: "Originals", keep: true },
  { href: "/kit", label: "Kit", keep: true },
  { href: "/docs", label: "Docs", keep: true },
  { href: "/archive", label: "Archive", keep: false, quiet: true },
];

export function Header({ stars }: { stars: string | null }) {
  const path = usePathname();
  const home = path === "/";
  // On the home page the header floats over the black hero until the paper has slid up to meet it.
  const [over, setOver] = useState(true);
  useEffect(() => {
    const paper = home ? document.querySelector(".home-paper") : null;
    if (!paper) return;
    const check = () => setOver(paper.getBoundingClientRect().top > 40);
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, [home]);
  return (
    <header className={`header${home && over ? " header--over" : ""}`}>
      <Link href="/" className="header__brand" aria-label="Outcraft UI home">
        <img src="/brand/logo-header-lockup.svg" alt="" width={124} height={21} />
      </Link>
      <nav className="nav" aria-label="Primary">
        {links.map(l => (
          <Link key={l.href} href={l.href} className={`${l.keep ? "nav__keep" : ""}${l.quiet ? " nav__archive" : ""}`} aria-current={path?.startsWith(l.href) ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
        <SiteCommand />
        <a href={REPO_URL} className="nav__gh nav__keep" aria-label={`Star Outcraft UI on GitHub${stars ? `, ${stars} stars` : ""}`}>
          <GitHubMark /><span className="nav__star"><Icon name="star" />{stars ?? "Star"}</span>
        </a>
      </nav>
    </header>
  );
}
