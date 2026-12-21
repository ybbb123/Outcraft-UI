"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { REPO_URL } from "@/lib/site";
import { GitHubMark } from "./Icon";
import { SiteCommand } from "./SiteCommand";

const links = [
  { href: "/originals", label: "Originals", keep: true },
  { href: "/kit", label: "Kit", keep: true },
  { href: "/docs", label: "Docs", keep: true },
  { href: "/archive", label: "Archive", keep: false, quiet: true },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="header">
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
        <a href={REPO_URL} className="nav__gh nav__keep" aria-label="Outcraft UI on GitHub"><GitHubMark /></a>
      </nav>
    </header>
  );
}
