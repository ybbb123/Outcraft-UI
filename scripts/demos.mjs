// Only reviewed, pinned MIT examples are compiled. Never execute synced registry code.
import {
  cp,
  readFile,
  writeFile,
  mkdtemp,
  mkdir,
  rm,
  copyFile,
} from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
import { compile } from "tailwindcss";
import daisyui from "daisyui";
const items = JSON.parse(
  gunzipSync(
    Buffer.from(
      await readFile("data/magic-demos.json.gz.b64", "utf8"),
      "base64",
    ),
  ),
);
// Pin a separate reviewed expansion set; metadata sync has no access to this input.
const expansion = JSON.parse(gunzipSync(Buffer.from(await readFile("data/magic-preview-expansion.json.gz.b64","utf8"),"base64")));
if (!/^[a-f0-9]{40}$/.test(expansion.revision) || expansion.license !== "LICENSE.md") throw new Error("Invalid Magic UI expansion provenance");
// Keep the source exact for Copy Source; the usage fixture verifies actual
// WebGL pixels and has a separate honest static mode when WebGL is absent.
const globe = JSON.parse(await readFile("data/local-demos/magic-globe-registry.json", "utf8"));
const globeFixture = await readFile("data/local-demos/magic-globe-fixture.tsx", "utf8");
const globePair = [globe, { files: [{ content: globeFixture }] }];
const tweetDir = "data/local-demos/magic-tweets/";
const clientTweet = {
  name: "client-tweet-card",
  files: [{path: "registry/magicui/client-tweet-card.tsx", content: await readFile(tweetDir + "client-tweet-card.tsx", "utf8"), type: "registry:ui"}],
};
const clientTweetFixture = await readFile(tweetDir + "client-fixture.tsx", "utf8");
for (const [name, pair] of Object.entries({ ...expansion.entries, globe: globePair, "client-tweet-card": [clientTweet, { files: [{ content: clientTweetFixture }] }] })) {
  const [component, demo] = pair;
  if (items[name] || !/^[a-z0-9-]+$/.test(name) || component?.name !== name || component.files?.length !== 1 ||
      component.files[0].path !== "registry/magicui/" + name + ".tsx" || demo?.files?.length !== 1) throw new Error("Invalid Magic UI preview: " + name);
  items[name] = pair;
}
const html = JSON.parse(
  gunzipSync(
    Buffer.from(
      await readFile("data/html-demos.json.gz.b64", "utf8"),
      "base64",
    ),
  ),
);
// Explicitly reviewed, version-pinned shadcn source checked in with MIT notice.
const shadcn = [
  "badge", "button", "checkbox", "dialog", "input",
  "separator", "slider", "switch", "tabs", "textarea",
  "carousel", "command", "resizable",
];
const temp = await mkdtemp(".demos-");
function rules(obj) {
  return Object.entries(obj ?? {})
    .map(([key, value]) =>
      typeof value === "object"
        ? key + "{" + rules(value) + "}"
        : key + ":" + value + ";",
    )
    .join("");
}
const vars = (obj) =>
  rules(
    Object.fromEntries(
      Object.entries(obj ?? {}).map(([k, v]) => ["--" + k, v]),
    ),
  );
let theme = "",
  css = "",
  tokens = new Set();
try {
  await writeFile(
    temp + "/utils.ts",
    'import {clsx} from "clsx"; import {twMerge} from "tailwind-merge";export const cn=(...values)=>twMerge(clsx(values))',
  );
  // Explicit helpers from the same pinned MIT revision; no remote reads.
  for (const name of ["button", "scroll-area"]) {
    const source = expansion.helpers?.[name];
    if (typeof source !== "string") throw new Error("Missing pinned Magic UI helper " + name);
    await writeFile(temp + "/magic-helper-" + name + ".tsx", source.replaceAll("@/lib/utils", "./utils"));
    for (const token of source.split(/[\s"`<>]+/)) if (token.length < 1200) tokens.add(token);
  }
  await copyFile("data/local-demos/magic-highlighter.ts", temp + "/magic-highlighter.ts");
  const entryPoints = {};
  await cp(tweetDir + "vendor", temp + "/react-tweet", { recursive: true });
  const tweetSource = await readFile(tweetDir + "tweet-card.tsx", "utf8");
  for (const token of tweetSource.split(/[\s"`<>]+/)) if (token.length < 1200) tokens.add(token);
  await writeFile(temp + "/tweet-card-component.tsx", tweetSource
    .replaceAll("@/lib/utils", "./utils").replaceAll('"react-tweet"', '"./react-tweet/utils"')
    .replaceAll('"react-tweet/api"', '"./react-tweet/api/index"'));
  for (const [name, [component, demo]] of Object.entries(items)) {
    const file = temp + "/" + name + ".tsx";
    let beamIndex = 0;
    const source = component.files[0].content + "\n" + demo.files[0].content;
    for (const token of source.split(/[\s"`<>]+/))
      if (token.length < 1200) tokens.add(token);
    theme += vars(component.cssVars?.theme);
    css +=
      rules(component.css) + ":root{" + vars(component.cssVars?.light) + "}";
    await writeFile(
      temp + "/" + name + "-component.tsx",
      (name === "animated-list"
        // Show the existing first item immediately rather than animating an
        // initially invisible card; later additions keep the original motion.
        ? component.files[0].content.replace("<AnimatePresence>", "<AnimatePresence initial={false}>")
        : name === "animated-beam"
          ? component.files[0].content.replace("ease: [0.16, 1, 0.3, 1]", 'ease: "linear"')
          : name === "hero-video-dialog"
            // Keep the gallery's local video control keyboard-labelled and limit nested permissions.
            ? component.files[0].content.replace('role="button"', 'role="dialog" aria-modal="true" aria-label="Local video"')
              .replace('allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"', 'allow="autoplay; fullscreen"')
            : component.files[0].content).replaceAll("@/lib/utils", "./utils")
        .replaceAll("@/components/ui/button", "./magic-helper-button")
        .replaceAll("@/components/ui/scroll-area", "./magic-helper-scroll-area")
        .replace('await import("shiki")', 'await import("./magic-highlighter")')
        .replaceAll('"react-tweet"', '"./react-tweet/hooks"')
        .replaceAll('"@/registry/magicui/tweet-card"', '"./tweet-card-component"'),
    );
    await writeFile(
      file,
      (name === "animated-beam"
        ? demo.files[0].content.replace(/<AnimatedBeam\s/g, (match) => {
          // Tune this usage example, not the pinned component users copy.
          const stagger = [0, .14, .28, .06, .2, .34];
          return match + `duration={1.65} repeatDelay={0.18} delay={${stagger[beamIndex++]}}\n        `;
        })
        : demo.files[0].content)
        .replaceAll("@/lib/utils", "./utils")
        .replaceAll("@/registry/magicui/" + name, "./" + name + "-component"),
    );
    entryPoints[name] = temp + "/" + name + "-entry.tsx";
    await writeFile(
      entryPoints[name],
      ["globe", "client-tweet-card"].includes(name) ? 'import {createRoot} from "react-dom/client";import Demo from "./' + name + '";createRoot(document.getElementById("root")).render(<Demo/>);' :
      'import {createRoot} from "react-dom/client";import {useEffect} from "react";import Demo from "./' +
        name +
        '";function Example(){useEffect(()=>{const el=document.getElementById("root");const notify=()=>{if(el.children.length&&document.querySelector("link[rel=stylesheet]")?.sheet) parent.postMessage("ybc-preview-ready","*")};if(document.readyState==="complete") notify();else window.addEventListener("load",notify,{once:true})},[]);return <Demo/>} createRoot(document.getElementById("root")).render(<Example/>)',
    );
  }
  const shadcnDir = "data/local-demos/shadcn/";
  await mkdir(temp + "/shadcn");
  await mkdir("dist/demos", { recursive: true });
  const fixture = await readFile("data/local-demos/shadcn-fixtures.tsx", "utf8");
  const shadcnTokens = new Set(fixture.split(/[\s"`<>]+/));
  await writeFile(temp + "/shadcn-fixtures.tsx", fixture);
  await Promise.all(shadcn.map(async (name) => {
    const source = await readFile(shadcnDir + name + ".tsx", "utf8");
    for (const token of source.split(/[\s"`<>]+/)) shadcnTokens.add(token);
    await writeFile(temp + "/shadcn/" + name + ".tsx",
      source.replaceAll('from "cn"', 'from "../utils"')
        .replaceAll('from "@/registry/new-york-v4/ui/button"', 'from "./button"')
        .replaceAll('from "@/registry/new-york-v4/ui/dialog"', 'from "./dialog"'));
    const exportName = name[0].toUpperCase() + name.slice(1) + "Demo";
    entryPoints["shadcn-" + name] = temp + "/shadcn-" + name + "-entry.tsx";
    await writeFile(entryPoints["shadcn-" + name],
      'import {createRoot} from "react-dom/client";import {useEffect} from "react";import {' +
      exportName + ' as Demo} from "./shadcn-fixtures";function Example(){useEffect(()=>{const root=document.getElementById("root");const notify=()=>{if(root.children.length&&document.querySelector("link[rel=stylesheet]")?.sheet) parent.postMessage("ybc-preview-ready","*")};if(document.readyState==="complete") notify();else window.addEventListener("load",notify,{once:true})},[]);return <Demo/>} createRoot(document.getElementById("root")).render(<Example/>)');
  }));
  const shadcnCss = await compile(
    (await readFile("node_modules/tailwindcss/index.css", "utf8")) +
    `@theme {
      --color-background:#fff;--color-foreground:#18181b; --color-primary:#18181b;
      --color-primary-foreground:#fafafa;--color-muted:#f4f4f5;--color-muted-foreground:#6b6b72;
      --color-secondary:#f4f4f5;--color-secondary-foreground:#18181b;
      --color-accent:#f4f4f5;--color-accent-foreground:#18181b;
      --color-ring:#71717a;--color-border:#e4e4e7;--color-input:#e4e4e7;
      --color-destructive:#b91c1c;
    } @layer base { * { border-color: var(--color-border); } }`,
  );
  await writeFile("dist/demos/shadcn.css", shadcnCss.build([...shadcnTokens].filter(token => token.length < 800)) +
    "body{margin:0;color:#18181b;background:white}#root{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:12px 18px}");
  await copyFile(shadcnDir + "LICENSE.md", "dist/demos/shadcn-license.txt");
  await copyFile("node_modules/radix-ui/LICENSE", "dist/demos/radix-license.txt");
  await build({
    entryPoints,
    outdir: "dist/demos",
    bundle: true,
    format: "esm",
    splitting: true,
    jsx: "automatic",
    minify: true,
    outExtension: { ".js": ".mjs" },
  });
  await Promise.all(
    Object.entries(items).map(([name, [component]]) =>
      writeFile(
        "dist/demos/" + name + ".json",
        JSON.stringify(component.files),
      ),
    ),
  );
  const utilities = await compile(
    (await readFile("node_modules/tailwindcss/index.css", "utf8")) +
      "@custom-variant dark (&:where(.dark, .dark *));@theme inline {--color-background:#fff;--color-foreground:#16161d;--color-primary:#18181b;--color-muted-foreground:#71717a;--color-primary-foreground:white;--color-border:#e4e4e7;" +
      theme +
      "}",
  );
  await writeFile(
    "dist/demos/style.css",
    utilities.build([...tokens]) +
      css +
      "*{border-color:#e4e4e7}body{margin:0;overflow:hidden;color:#15151c}#root{width:100%;height:100dvh;display:flex;align-items:center;justify-content:center;isolation:isolate;border-color:#e4e4e7}#root>*{flex-shrink:0}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition:none!important}}",
  );
  await writeFile(
    "dist/demos.mjs",
    "export default new Set(" +
      JSON.stringify(Object.keys(items)) +
      ");export const html=" +
      JSON.stringify(html) + ";export const radix=" + JSON.stringify(shadcn) + ";",
  );
  // The first gallery row only needs Timeline. Compile its own publisher's
  // styles so that one preview doesn't download every daisyUI component.
  const timeline = await compile(
    (await readFile("node_modules/tailwindcss/index.css", "utf8")) +
      '@plugin "daisyui" { themes: light --default; include: properties, rootcolor, svg, timeline; logs: false; }',
    { loadModule: async () => ({ module: daisyui, base: process.cwd() }) },
  );
  await writeFile("dist/demos/timeline.css", timeline.build([
    "timeline", "timeline-start", "timeline-middle", "timeline-end", "timeline-box",
    "timeline-vertical", "w-5", "h-5",
  ]));
  await Promise.all([["cmdk", "LICENSE.md"], ["react-resizable-panels", "LICENSE.md"]].map(([dep, license]) => copyFile("node_modules/" + dep + "/" + license, "dist/demos/" + dep + "-license.txt")));
  await copyFile(shadcnDir + "EMBLA-LICENSE.md", "dist/demos/embla-carousel-license.txt");
  await copyFile("node_modules/lucide-react/LICENSE", "dist/demos/lucide-license.txt");
  await Promise.all([copyFile("node_modules/cally/dist/cally.js", "dist/demos/cally.mjs"), copyFile("node_modules/cally/LICENSE", "dist/demos/cally-license.txt")]);
  const shoelace = "node_modules/@shoelace-style/shoelace/";
  // The flagship picker needs one module, not the full autoloader waterfall.
  // Bundle exactly the same installed component (including its dependencies).
  await build({
    entryPoints: [shoelace + "cdn/components/color-picker/color-picker.js"],
    outfile: "dist/demos/color-picker.mjs",
    bundle: true,
    format: "esm",
    minify: true,
  });
  // One explicit first-party specimen; not a general permissions escape.
  await build({
    entryPoints: [shoelace + "cdn/components/copy-button/copy-button.js"],
    outfile: "dist/demos/copy-button.mjs",
    bundle: true,
    format: "esm",
    minify: true,
  });
  await Promise.all([
    cp(shoelace + "cdn", "dist/demos/sl", {
      recursive: true,
      filter: (path) => !path.endsWith(".ts"),
    }),
    copyFile(shoelace + "LICENSE.md", "dist/demos/sl-license.txt"),
    copyFile("node_modules/daisyui/LICENSE", "dist/demos/daisy-license.txt"),
    copyFile("node_modules/daisyui/daisyui.css", "dist/demos/daisy.css"),
  ]);
  const daisy = await compile(
    await readFile("node_modules/tailwindcss/index.css", "utf8"),
  );
  await writeFile(
    "dist/demos/utilities.css",
    daisy.build(
      Object.values(html).flatMap((s) =>
        [...s.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(" ")),
      ),
    ),
  );
  await copyFile("data/magic-ui-license.txt", "dist/demos/LICENSE.txt");
  const notices = [ "cobe", "swr", "use-sync-external-store", "phenomenon", "rough-notation", "canvas-confetti", "svg-dotted-map", "@radix-ui/react-icons",
    "shiki", "@shikijs/transformers", "@shikijs/langs", "@shikijs/themes", "@shikijs/engine-javascript", "@shikijs/core"];
  await mkdir("dist/demos/magic-license-notices", { recursive: true });
  await copyFile(tweetDir + "vendor/LICENSE.txt", "dist/demos/magic-license-notices/react-tweet.txt");
  await Promise.all(notices.map(name => copyFile("node_modules/" + name + "/LICENSE",
    "dist/demos/magic-license-notices/" + name.replace(/^@/,"").replaceAll("/","-") + ".txt")));
} finally {
  await rm(temp, { recursive: true });
}
