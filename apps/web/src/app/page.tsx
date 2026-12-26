import Link from "next/link";
import { CopyChip } from "@/components/CopyButton";
import { Hero } from "@/components/Hero";
import { Icon } from "@/components/Icon";
import { Sayings } from "@/components/Sayings";
import { Work } from "@/components/Work";
import { sections } from "@/lib/sections";
import { MCP_URL } from "@/lib/site";

const promises = [
  { title: "A button for every gesture", body: "Whatever the cursor does, a button does too, so nobody misses the point because they use a keyboard or a phone." },
  { title: "Calm when asked", body: "Visitors who prefer less motion get the same idea without the movement." },
  { title: "Never a blank box", body: "Without WebGL, each section still makes its point with plain pictures and CSS." },
  { title: "A real phone version", body: "Laid out again for an upright screen, with its own pictures where they are needed. Scrolling past always works." },
  { title: "Asleep off screen", body: "Effects stop when they are out of view or the tab is hidden, and lower their own resolution before the page slows down." },
  { title: "Your code", body: "Readable source in your project, MIT licensed, with nothing to install beyond React." },
];

const agentExample = `You    We’re relaunching our site next month.
       The old one was embarrassing.

Agent  suggest → relaunch
       “The old one had to go.”
       Needs two screenshots of the old site.

       npx outcraft@latest add relaunch`;

export default function Home() {
  return (
    <>
      <Hero />
      <div className="home-paper">
        <section className="opening wrap" aria-labelledby="opening-title">
          <h2 id="opening-title" className="reveal">What do you have to&nbsp;say?</h2>
          <div className="opening__side reveal">
            <p>Each section here makes one sentence true in front of the visitor. Nobody is told the watch is running. They wipe the dial and find out.</p>
          </div>
          <Sayings here />
        </section>

        <section className="works" aria-label="The sections">
          {sections.map(s => <Work key={s.slug} section={s} />)}
        </section>

        <section className="section wrap" aria-labelledby="yours-title">
          <div className="section__head">
            <h2 id="yours-title" className="reveal">Then make it yours.</h2>
            <p className="reveal">You get the whole section: layout, type, colour, phone version, pictures and effect. Swap in your own until nothing of ours is left.</p>
          </div>
          <ol className="steps">
            <li className="reveal">
              <h3>Add it</h3>
              <p>The code goes in your components folder and the pictures in your public folder. It works before you change anything.</p>
              <CopyChip light text="npx outcraft@latest add relaunch" label="Copy install command">npx outcraft add relaunch</CopyChip>
            </li>
            <li className="reveal">
              <h3>Change the words</h3>
              <p>They sit together in one file, and the README beside it says exactly where. The type and layout have room for yours.</p>
            </li>
            <li className="reveal">
              <h3>Change the pictures</h3>
              <p>Each README lists every picture, its shape and how to make your own. Relaunch needs two screenshots. Live build and Optician need no pictures at all.</p>
            </li>
          </ol>
        </section>

        <section className="section wrap" aria-labelledby="ship-title">
          <div className="section__head">
            <h2 id="ship-title" className="reveal">It holds up on a real&nbsp;site.</h2>
            <p className="reveal">A section people remember is no use if it breaks for some of them.</p>
          </div>
          <div className="guarantees">
            {promises.map(g => (
              <div className="guarantee reveal" key={g.title}>
                <h3>{g.title}</h3>
                <p>{g.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="agent-title">
          <div className="agent">
            <div className="agent__copy">
              <h2 id="agent-title">Or tell your agent what you have to say.</h2>
              <p>Connect it once. It finds the section that fits, tells you what pictures it needs, and puts the files in your project.</p>
              <div><Link className="btn btn--paper btn--sm" href="/docs#agents">Set up your agent <Icon name="arrow" /></Link></div>
            </div>
            <div className="agent__code">
              <CopyChip text={`claude mcp add --transport http outcraft-ui ${MCP_URL}`} label="Copy Claude Code command">claude mcp add --transport http outcraft-ui {MCP_URL.replace("https://", "")}</CopyChip>
              <CopyChip text={`codex mcp add outcraft-ui --url ${MCP_URL}`} label="Copy Codex command">codex mcp add outcraft-ui --url {MCP_URL.replace("https://", "")}</CopyChip>
              <pre tabIndex={0} className="code" aria-label="Example conversation (illustrative)"><code>{agentExample}</code></pre>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
