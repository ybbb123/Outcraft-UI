import { assetUrl } from "../_shared/assets";

/** The built-in page: a winter catalogue. It exists only when the host has no sections of its own. */
export function demoMarkup(): string {
  const work = (n: number) => assetUrl("spiral-gallery", `work-${String(n).padStart(2, "0")}.webp`);
  const pad = "padding:clamp(44px,8cqw,120px) clamp(20px,8cqw,128px)";
  const h1 = "margin:0;font-size:clamp(40px,10.5cqw,152px);line-height:.9;letter-spacing:-.055em;font-weight:600";
  const h2 = "margin:0;font-size:clamp(34px,7cqw,104px);line-height:.94;letter-spacing:-.05em;font-weight:600";
  const lead = "margin:clamp(14px,2cqw,26px) 0 0;max-width:34em;font-size:clamp(14px,1.55cqw,21px);line-height:1.45";
  const grid = (cols: number) => `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:clamp(12px,1.8cqw,26px);margin-top:clamp(26px,4.4cqw,68px)`;
  const small = "font-size:clamp(12px,1.15cqw,16px);line-height:1.45";
  const card = (n: number, name: string, text: string, tone: string, note = "") => `
    <article ${note ? `data-oc-note="${note}"` : ""} style="background:${tone};border-radius:clamp(8px,1cqw,16px);overflow:hidden">
      <img src="${work(n)}" alt="" loading="eager" style="display:block;width:100%;aspect-ratio:4/3;object-fit:cover">
      <div style="padding:clamp(12px,1.5cqw,22px)"><h3 style="margin:0;font-size:clamp(14px,1.6cqw,23px);font-weight:600;letter-spacing:-.02em">${name}</h3><p style="margin:5px 0 0;${small}">${text}</p></div>
    </article>`;
  const link = (label: string, dark = false) => `<a href="#oc-visit" style="display:inline-block;padding:.75em 1.25em;border-radius:99px;text-decoration:none;font-weight:500;${small};background:${dark ? "#f4f0e6" : "#16211c"};color:${dark ? "#16211c" : "#f4f0e6"}">${label}</a>`;
  return `<div data-oc-demo style="container-type:inline-size;font-family:var(--font-sans,ui-sans-serif,system-ui,sans-serif);color:#16211c;background:#efebe0">
<section data-oc-title="Catalogue" style="background:#efebe0;${pad}">
  <h1 style="${h1}">Common<br>Objects</h1>
  <p style="${lead}">Things for a table, a shelf and a slow afternoon. This is the winter catalogue: twelve pieces, made in small numbers and meant to be handled.</p>
  <div style="margin-top:clamp(18px,2.4cqw,34px)">${link("See what is new")}</div>
</section>
<section data-oc-title="Table" style="background:#17513f;color:#f4f0e6;${pad}">
  <h2 style="${h2}">Table</h2>
  <p style="${lead}">Weight where you want it. Each piece sits still, feels cool and gets better with marks.</p>
  <div style="${grid(2)}">
    ${card(0, "Round lamp", "Plaster, dimmed by turning it.", "#22664f", "Turns to dim")}
    ${card(3, "Cairn", "Three river stones, one brass pin.", "#22664f")}
  </div>
</section>
<section data-oc-title="Shelf" style="background:#f0b429;${pad}">
  <h2 style="${h2}">Shelf</h2>
  <div style="${grid(3)}">
    ${card(1, "Loop", "A bookend that is mostly air.", "#f7cd6b")}
    ${card(4, "Ring", "Polished steel, to hang or to stand.", "#f7cd6b", "Stands on its own edge")}
    ${card(6, "Fold", "One sheet of glass, bent once.", "#f7cd6b")}
  </div>
  <div style="${grid(3)};color:#3f2d00">
    <p style="margin:0;${small}">Ships flat in card, with no plastic. <a href="#oc-visit" style="color:inherit">How we pack</a></p>
    <p style="margin:0;${small}">Repairs are free for as long as we have the tools.</p>
    <p style="margin:0;${small}">Seconds are sold on the first Saturday of the month.</p>
  </div>
</section>
<section data-oc-title="Window" style="background:#a9cfe6;${pad}">
  <h2 style="${h2}">Window</h2>
  <p style="${lead}">Pieces that need daylight. Put them where the sun arrives late.</p>
  <div style="${grid(2)}">
    ${card(7, "Petal", "Resin petals that colour the wall.", "#c6e1f0", "Best before noon")}
    ${card(9, "Prism", "Splits one hour of sun into six.", "#c6e1f0")}
  </div>
</section>
<section id="oc-visit" data-oc-title="Visit" style="background:#5a2140;color:#fbeef3;${pad}">
  <h2 style="${h2}">Visit</h2>
  <p style="${lead}">The studio is open on Thursdays and Fridays. Leave a name and we will put the kettle on.</p>
  <div data-oc-slab data-oc-note="Still a real form" style="margin-top:clamp(22px,3cqw,44px);padding:clamp(16px,2.2cqw,32px);border-radius:clamp(8px,1cqw,16px);background:#74325a;display:flex;gap:10px;flex-wrap:wrap;max-width:620px">
    <input aria-label="Your name" placeholder="Your name" style="flex:1 1 180px;min-width:0;padding:.8em 1em;border:0;border-radius:10px;background:#fbeef3;color:#2a0f1e;font:inherit;${small}">
    <button type="button" style="padding:.8em 1.2em;border:0;border-radius:10px;background:#f0b429;color:#2a0f1e;font:inherit;font-weight:600;${small};cursor:pointer">Book a visit</button>
  </div>
</section></div>`;
}
