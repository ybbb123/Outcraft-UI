import Link from "next/link";
import { originals } from "@outcraft/originals";
import { MCP_URL, REPO_URL } from "@/lib/site";
import { Icon } from "./Icon";

const FEATURED = ["agentic-build", "liquid-cursor-reveal", "page-flythrough", "spiral-gallery", "particle-morph", "fluid-canvas", "ferrofluid"];

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__top">
          <img className="footer__lockup" src="/brand/lockup-ink.svg" alt="Outcraft — Good isn’t good enough." width={520} height={137} />
          <div className="footer__cols">
            <div>
              <h3>Originals</h3>
              <ul>
                {FEATURED.map(slug => originals.find(o => o.slug === slug)).filter(o => o !== undefined).map(o => <li key={o.slug}><Link href={`/originals/${o.slug}`}>{o.name}</Link></li>)}
                <li><Link href="/originals">All {originals.length} Originals</Link></li>
              </ul>
            </div>
            <div>
              <h3>Kit</h3>
              <ul>
                <li><Link href="/kit">All components</Link></li>
                <li><Link href="/kit#kit-ai">AI interfaces</Link></li>
                <li><Link href="/kit/select">Select</Link></li>
                <li><Link href="/kit/command">Command palette</Link></li>
                <li><Link href="/kit/remix">Remix the theme</Link></li>
              </ul>
            </div>
            <div>
              <h3>Build</h3>
              <ul>
                <li><Link href="/docs">Documentation</Link></li>
                <li><Link href="/docs#agents">MCP for agents</Link></li>
                <li><a href="/llms.txt">llms.txt</a></li>
                <li><Link href="/lab">Quality lab</Link></li>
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
        <Link href="/archive" className="footer__archive">
          <span><strong>Looking for the old catalogue?</strong> Over 1,600 components from 25 third-party libraries now live in the Archive, still searchable and still served by the MCP.</span>
          <span className="btn btn--sm btn--ghost">Open the Archive <Icon name="arrow" /></span>
        </Link>
        <div className="footer__legal">
          <span>Original Outcraft code is MIT licensed. Archived third-party entries keep their own licences.</span>
          <span>MCP endpoint <code>{MCP_URL.replace("https://", "")}</code></span>
        </div>
      </div>
    </footer>
  );
}
