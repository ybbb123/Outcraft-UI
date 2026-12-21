import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { kit } from "@outcraft/kit/meta";
import { CopyButton, CopyChip } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { KitStage } from "@/components/kit/KitStage";
import { formatKB, kitBySlug, kitCategories, kitEntries } from "@/lib/kit";
import { MCP_URL, installCommand, registryUrl, shortInstall } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return kit.map(k => ({ slug: k.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const k = kitBySlug((await params).slug);
  return k ? { title: `${k.name} · Kit`, description: `${k.summary} ${k.craft}` } : {};
}

export default async function KitItem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const k = kitBySlug(slug);
  if (!k) notFound();
  const all = kitEntries();
  const i = all.findIndex(e => e.slug === slug);
  const prev = all[(i - 1 + all.length) % all.length]!, next = all[(i + 1) % all.length]!;
  const category = kitCategories.find(([c]) => c === k.category)?.[1];
  const siblings = k.requires.filter(r => all.some(e => e.slug === r));
  const importLine = `import { ${k.exports.filter(x => /^[A-Z]/.test(x) || x === "toast").join(", ")} } from "@/components/outcraft/kit/${k.slug}";`;

  const agentPrompt = [
    `Add the Outcraft Kit ${k.name} to this project.`,
    `1. Run \`${installCommand(k.slug)}\` (it writes source into components/outcraft/kit/${k.slug} and its kit-core runtime; nothing else to install).`,
    `2. Use it like this:\n${importLine}\n\n${k.example}`,
    k.keyboard ? `3. Keep the keyboard behaviour intact: ${k.keyboard.map(([keys, does]) => `${keys} ${does.toLowerCase()}`).join("; ")}.` : null,
    `Accessibility it already handles: ${k.a11y.join("; ")}.`,
    `Theme it with --oc-* CSS variables, not by editing its CSS. Registry item: ${registryUrl(k.slug)}. Outcraft MCP (get_kit_component "${k.slug}"): ${MCP_URL}`,
  ].filter(Boolean).join("\n\n");

  return (
    <div className="kit-doc wrap">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/kit">Kit</Link><span aria-hidden="true">/</span><span>{category}</span></nav>
      <header className="kit-doc__head">
        <h1>{k.name}</h1>
        <p className="kit-doc__summary">{k.summary}</p>
        <p className="kit-doc__craft">{k.craft}</p>
        <div className="kit-doc__actions">
          <CopyChip light text={installCommand(k.slug)} label="Copy install command">{shortInstall(k.slug)}</CopyChip>
          <CopyButton text={agentPrompt} label="Copy agent prompt" className="btn btn--sm btn--ghost" />
          <Link className="btn btn--sm btn--ghost" href="/kit/remix">Theme it <Icon name="arrow" /></Link>
        </div>
      </header>

      <KitStage slug={k.slug} />

      <div className="kit-doc__body">
        <article className="prose">
          <h2 id="usage">Usage</h2>
          <div className="codeblock">
            <CopyButton text={`${importLine}\n\n${k.example}`} label="Copy example" className="codeblock__copy btn btn--sm btn--ghost" />
            <pre tabIndex={0} className="code code--light"><code>{importLine}{"\n\n"}{k.example}</code></pre>
          </div>

          {k.keyboard && (
            <>
              <h2 id="keyboard">Keyboard</h2>
              <table className="keys">
                <thead><tr><th scope="col">Keys</th><th scope="col">Does</th></tr></thead>
                <tbody>{k.keyboard.map(([keys, does]) => <tr key={keys}><td><code>{keys}</code></td><td>{does}</td></tr>)}</tbody>
              </table>
            </>
          )}

          <h2 id="a11y">Accessibility</h2>
          <ul>{k.a11y.map(a => <li key={a}>{a}</li>)}</ul>
          <p className="muted">Respects reduced motion (springs snap to their end state), mirrors in right-to-left layouts, and works with touch.</p>
        </article>

        <aside className="kit-doc__side" aria-label="Details">
          <dl className="specs">
            <dt>Exports</dt><dd>{k.exports.join(", ")}</dd>
            {k.size && (<><dt>Size</dt><dd className="tabular">{formatKB(k.size.total)} gzip <span className="muted">({formatKB(k.size.js)} JS + {formatKB(k.size.css)} CSS)</span></dd></>)}
            <dt>Depends on</dt><dd>{siblings.length ? siblings.map((s, n) => <span key={s}>{n ? ", " : ""}<Link href={`/kit/${s}`}>{all.find(e => e.slug === s)?.name}</Link></span>) : "Kit core only"}</dd>
            <dt>Runtime deps</dt><dd>None</dd>
            <dt>Verified</dt><dd>Keyboard flows in Playwright, axe clean, reduced motion</dd>
          </dl>
          <p className="muted kit-doc__note">Source lands in <code>components/outcraft/kit/{k.slug}</code>. Change anything; <code>npx outcraft diff</code> shows how your copy differs from ours.</p>
        </aside>
      </div>

      <nav className="kit-doc__pager" aria-label="More components">
        <Link href={`/kit/${prev.slug}`} rel="prev"><span>Previous</span>{prev.name}</Link>
        <Link href={`/kit/${next.slug}`} rel="next"><span>Next</span>{next.name}</Link>
      </nav>
    </div>
  );
}
