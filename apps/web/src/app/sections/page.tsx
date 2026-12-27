import type { Metadata } from "next";
import Link from "next/link";
import { Film, FilmSwitch } from "@/components/Film";
import { sectionHref, sections } from "@/lib/sections";

export const metadata: Metadata = {
  title: "Sections",
  description: "Finished website sections, each built around one idea. Try them, install one with a command, then add your own words and pictures.",
};

export default function SectionsPage() {
  return (
    <>
      <header className="page-head wrap">
        <h1>Sections</h1>
        <div className="page-head__aside">
          <p>Pick by what you have to say, not by how it looks. The colours, type and pictures are all yours to change. The idea is the part to keep.</p>
          <div className="page-head__actions"><FilmSwitch /></div>
        </div>
      </header>
      <div className="gallery">
        {sections.map(s => (
          <Link key={s.slug} href={sectionHref(s.slug)} className="card card--film">
            <div className="card__work"><Film slug={s.slug} alt="" /></div>
            <div className="card__meta">
              <div>
                <h2>“{s.say}”</h2>
                <p>{s.name}. {s.use[0]}.</p>
              </div>
              <span className="card__arrow" aria-hidden="true">→</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
