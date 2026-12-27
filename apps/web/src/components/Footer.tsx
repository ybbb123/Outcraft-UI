import Link from "next/link";
import { sectionHref, sections } from "@/lib/sections";
import { MCP_URL, REPO_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__top">
          <img className="footer__lockup" src="/brand/lockup-ink.svg" alt="Outcraft — Good isn’t good enough." width={520} height={137} />
          <div className="footer__cols">
            <div>
              <h3>Sections</h3>
              <ul className="footer__two">
                {sections.map(s => <li key={s.slug}><Link href={sectionHref(s.slug)}>{s.name}</Link></li>)}
              </ul>
            </div>
            <div>
              <h3>Build</h3>
              <ul>
                <li><Link href="/try">Try it on your site</Link></li>
                <li><Link href="/docs">Documentation</Link></li>
                <li><Link href="/docs#agents">MCP for agents</Link></li>
                <li><a href="/llms.txt">llms.txt</a></li>
                <li><Link href="/originals">The effects on their own</Link></li>
              </ul>
            </div>
            <div>
              <h3>Project</h3>
              <ul>
                <li><a href={REPO_URL}>Star on GitHub</a></li>
                <li><a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}>Contribute</a></li>
                <li><a href={`${REPO_URL}/blob/main/LICENSE`}>MIT licence</a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="footer__legal">
          <span>MIT licensed, pictures and sound included. The names and places in the sections are made up.</span>
          <span>MCP endpoint <code>{MCP_URL.replace("https://", "")}</code></span>
        </div>
      </div>
    </footer>
  );
}
