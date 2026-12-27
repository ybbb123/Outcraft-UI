import { PhoneFrame } from "@/components/PhoneFrame";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOriginal } from "@outcraft/originals";
import { CopyButton, CopyChip } from "@/components/CopyButton";
import { Film } from "@/components/Film";
import { SectionStage } from "@/components/SectionStage";
import { sectionSize } from "@/lib/section-sizes";
import { getSection, isWholePage, sectionHref, sections } from "@/lib/sections";
import { MCP_URL, REPO_URL, installCommand, shortInstall, studioHref } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return sections.map(s => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = getSection((await params).slug);
  return s ? { title: `${s.name}: ${s.headline.replace(/\.$/, "")}`, description: s.idea, openGraph: { images: `/films/${s.slug}.jpg` } } : {};
}

/** The three effects /try can show on a picture of someone's own page. */
const TRY: Record<string, string> = { festival: "cloth", trail: "fly", relaunch: "break" };

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString("en")} KB`;
const weight = (bytes: number) => bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : kb(bytes);
/** File and setting names in the instructions read as code. */
const named = (text: string) => text.split(/((?:\.[a-z]+(?:-[a-z]+)+|\b[\w-]+\.(?:tsx|ts|css|webp|jpg|mp4|mp3|py))\b|\b[A-Z]{3,}(?: \* \d)?\b(?!’))/g)
  .map((part, i) => (i % 2 && !/^(CSS|MP3|WebGL|README)$/.test(part) ? <code key={i}>{part}</code> : part));

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = getSection(slug);
  if (!s) notFound();
  const size = sectionSize(slug), effect = getOriginal(s.effect)!, sound = s.pictures.some(p => p.file.endsWith(".mp3"));
  const next = sections[(sections.indexOf(s) + 1) % sections.length]!;
  const prompt = [
    `Add the Outcraft section "${s.name}" to this project.`,
    `1. Run \`${installCommand(slug)}\`. The code lands in components/outcraft/sections/${slug}, its pictures in the public folder.`,
    `2. Render it full width:\nimport { ${s.component} } from "@/components/outcraft/sections/${slug}";\n<${s.component} />`,
    `3. Replace its words with mine. They are in ${s.words}.`,
    s.pictures.length ? `4. Follow the README beside it to replace the ${sound ? "sound" : "pictures"}. Ask me for what you need instead of inventing it.` : "4. It has no pictures to replace.",
    `Keep the button that does the same job as the gesture, the reduced-motion version and the no-WebGL version. Don't use it when: ${s.avoid.join("; ")}.`,
    `Outcraft MCP (get_item "${slug}"): ${MCP_URL}`,
  ].join("\n\n");
  // A whole page brings its own main heading.
  const Title = isWholePage(slug) ? "h2" : "h1";

  return (
    <>
      <div className="section-view" data-section={slug}><SectionStage slug={slug} /></div>

      <div className="section-doc wrap">
        <header className="section-doc__head">
          <div>
            <Title className="section-doc__title">{s.name}</Title>
            <p className="section-doc__say">“{s.say}”</p>
          </div>
          <div>
            <p className="section-doc__idea">{s.idea}</p>
            <div className="label__actions">
              <CopyChip light text={installCommand(slug)} label="Copy install command">{shortInstall(slug)}</CopyChip>
              <CopyButton text={prompt} label="Copy for your agent" className="btn btn--sm btn--ghost" />
              {TRY[slug] ? <Link href={`/try#${TRY[slug]}`} className="btn btn--sm btn--ghost">Try the effect on your site</Link> : null}
            </div>
          </div>
        </header>

        <div className="section-doc__fit">
          <section aria-labelledby="use-title">
            <h2 id="use-title">Use it for</h2>
            <ul>{s.use.map(u => <li key={u}>{u}</li>)}</ul>
          </section>
          <section aria-labelledby="avoid-title">
            <h2 id="avoid-title">Pick another if</h2>
            <ul>{s.avoid.map(u => <li key={u}>{u}</li>)}</ul>
          </section>
          <section aria-labelledby="facts-title">
            <h2 id="facts-title">Good to know</h2>
            <dl className="specs">
              <dt>By hand</dt><dd>{s.gesture}</dd>
              <dt>By button</dt><dd>{s.button}</dd>
              <dt>Without motion or WebGL</dt><dd>{s.without}</dd>
              <dt>Effect</dt><dd><Link href={studioHref(s.effect)}>{effect.name}, in the Studio</Link></dd>
              {size ? <><dt>Code</dt><dd className="tabular">{kb(size.total + size.effect)} gzipped, plus the 13 KB runtime every section shares</dd></> : null}
              {size ? <><dt>{sound ? "Sound" : "Pictures"}</dt><dd className="tabular">{size.pictures ? weight(size.pictures) : "None"}</dd></> : null}
            </dl>
          </section>
        </div>

        <div className="section-doc__make">
          <div>
            <h2 id="make-title">Make it yours</h2>
            <ol className="steps steps--tall">
              <li>
                <h3>Add it</h3>
                <p>New to Outcraft? Run <code>npx outcraft@latest init</code> first. Then put it on a page and give it the full width. It sets its own height.</p>
                <pre tabIndex={0} className="code code--light"><code>{`${installCommand(slug)}\n\nimport { ${s.component} } from "@/components/outcraft/sections/${slug}";\n\n<${s.component} />`}</code></pre>
              </li>
              <li>
                <h3>Change the words</h3>
                <p>They are in {named(s.words)}.</p>
              </li>
              <li id="pictures">
                <h3>{s.pictures.length ? sound ? "Change the music" : "Change the pictures" : "Change the look"}</h3>
                <ul>{s.make.map(m => <li key={m}>{named(m)}</li>)}</ul>
                {s.pictures.length ? (
                  <div className="section-doc__files">
                    <table>
                      <thead><tr><th scope="col">File</th><th scope="col">Size of ours</th><th scope="col">What it shows</th></tr></thead>
                      <tbody>{s.pictures.map(p => <tr key={p.file}><td><code>{p.file}</code></td><td>{p.size}</td><td>{p.shows}</td></tr>)}</tbody>
                    </table>
                    <p>Put yours in <code>public/outcraft/{slug}/</code> under the same names.{s.source ? <> You can also start from <a href={`${REPO_URL}/tree/main/assets-src/${s.source}`}>the scripts that made ours</a>.</> : null}</p>
                  </div>
                ) : null}
              </li>
            </ol>
          </div>
          <aside className="phone" aria-labelledby="phone-title">
            <PhoneFrame src={`/lab/${slug}`} title={`${s.name} on a phone`} />
            <p id="phone-title">The phone version, live. <a href={`/lab/${slug}`} target="_blank" rel="noreferrer">Open it on its own</a></p>
          </aside>
        </div>

        <Link href={sectionHref(next.slug)} className="next-section">
          <span className="card__work"><Film slug={next.slug} alt="" /></span>
          <span><span className="next-section__label">Next: {next.name}</span><strong>“{next.say}”</strong></span>
        </Link>
      </div>
    </>
  );
}
