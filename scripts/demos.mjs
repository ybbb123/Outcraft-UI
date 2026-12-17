// Only reviewed, pinned MIT examples are compiled. Never execute synced registry code.
import {
  cp,
  readFile,
  writeFile,
  mkdtemp,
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
const html = JSON.parse(
  gunzipSync(
    Buffer.from(
      await readFile("data/html-demos.json.gz.b64", "utf8"),
      "base64",
    ),
  ),
);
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
  const entryPoints = {};
  for (const [name, [component, demo]] of Object.entries(items)) {
    const file = temp + "/" + name + ".tsx";
    const source = component.files[0].content + "\n" + demo.files[0].content;
    for (const token of source.split(/[\s"`<>]+/))
      if (token.length < 1200) tokens.add(token);
    theme += vars(component.cssVars?.theme);
    css +=
      rules(component.css) + ":root{" + vars(component.cssVars?.light) + "}";
    await writeFile(
      temp + "/" + name + "-component.tsx",
      component.files[0].content.replaceAll("@/lib/utils", "./utils"),
    );
    await writeFile(
      file,
      demo.files[0].content
        .replaceAll("@/lib/utils", "./utils")
        .replaceAll("@/registry/magicui/" + name, "./" + name + "-component"),
    );
    entryPoints[name] = temp + "/" + name + "-entry.tsx";
    await writeFile(
      entryPoints[name],
      'import {createRoot} from "react-dom/client";import {useEffect} from "react";import Demo from "./' +
        name +
        '";function Example(){useEffect(()=>{const el=document.getElementById("root");const notify=()=>{if(el.children.length&&document.querySelector("link[rel=stylesheet]")?.sheet) parent.postMessage("ybc-preview-ready","*")};if(document.readyState==="complete") notify();else window.addEventListener("load",notify,{once:true})},[]);return <Demo/>} createRoot(document.getElementById("root")).render(<Example/>)',
    );
  }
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
      JSON.stringify(html),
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
} finally {
  await rm(temp, { recursive: true });
}
