import { getOriginal } from "@outcraft/originals";
import Link from "next/link";
import { isWholePage, sectionHref, type SectionMeta } from "@/lib/sections";
import { installCommand, shortInstall } from "@/lib/site";
import { CopyChip } from "./CopyButton";
import { Film, FilmSwitch } from "./Film";
import { Icon } from "./Icon";
import { HungSection } from "./SectionStage";

/** One section on the wall, running for real, with its label underneath. */
export function Work({ section: s }: { section: SectionMeta }) {
  const page = isWholePage(s.slug);
  return (
    <article className="work" id={s.slug} aria-labelledby={`${s.slug}-label`}>
      <div className="work__frame">
        {page ? (
          <>
            <Link className="work__film" href={sectionHref(s.slug)} aria-label={`Open ${s.name}`}><Film slug={s.slug} alt={`A recording of ${s.name}: ${s.idea}`} /></Link>
            <FilmSwitch className="glassbtn" />
          </>
        ) : <HungSection slug={s.slug} />}
      </div>
      <div className="label">
        <div className="label__title">
          <h3 id={`${s.slug}-label`}>{s.name}</h3>
          <p>“{s.say}”</p>
        </div>
        <div className="label__body">
          <p>{s.idea}</p>
          {page ? <p className="label__note">This one is a whole page, so it is shown here as a film.</p> : null}
        </div>
        <div className="label__specs">
          <dl className="specs">
            <dt>By hand</dt><dd>{s.gesture}</dd>
            <dt>By button</dt><dd>{s.button}</dd>
            <dt>Effect</dt><dd>{getOriginal(s.effect)!.name}</dd>
          </dl>
          <div className="label__actions">
            <Link className="btn btn--sm" href={sectionHref(s.slug)}>{page ? "Open the page" : "Make it yours"} <Icon name="arrow" /></Link>
            <CopyChip light text={installCommand(s.slug)} label="Copy install command">{shortInstall(s.slug)}</CopyChip>
          </div>
        </div>
      </div>
    </article>
  );
}
