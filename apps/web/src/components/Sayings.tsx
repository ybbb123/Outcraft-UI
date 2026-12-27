import Link from "next/link";
import { sectionHref, sections } from "@/lib/sections";

/** The way in: people know what they have to say long before they know which effect they want. */
export function Sayings({ here = false }: { here?: boolean }) {
  return (
    <ul className="sayings">
      {sections.map(s => (
        <li key={s.slug}>
          <Link href={here ? `#${s.slug}` : sectionHref(s.slug)}>
            <span className="sayings__say">{s.say}</span>
            <span className="sayings__name">{s.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
