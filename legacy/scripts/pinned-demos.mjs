// Build only explicitly pinned, checked-in sources. Never compile synced metadata or a remote manifest.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build as esbuild } from "esbuild";
import { compile } from "tailwindcss";
import { build as viteBuild } from "vite";
import vue from "@vitejs/plugin-vue";
import nuxtUI from "@nuxt/ui/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { previews } from "../data/preview-expansion.mjs";
import { buildChakraDemos } from "./chakra-demos.mjs";
import { buildMantineDemos } from "./mantine-demos.mjs";

const src = resolve("data/preview-sources");
const target = resolve("dist/demos/pinned");
const dir = await mkdtemp(resolve(".pinned-demos-"));
const baseCSS = await readFile(src + "/base.css", "utf8");
const themeCSS = await readFile("node_modules/tailwindcss/index.css", "utf8");
const assets = {};
const ready = `async () => {
  if (document.readyState !== "complete") await new Promise(resolve => window.addEventListener("load",resolve,{once:true}));
  if (document.querySelector("#root")?.firstElementChild && [...document.querySelectorAll('link[rel=stylesheet]')].every(link=>link.sheet)) parent.postMessage("outcraft-preview-ready","*");
}`;

try {
  await cp(src,dir,{recursive:true});
  await mkdir(target,{recursive:true});
  for (const p of previews) {
    const id = p.library + "/" + p.name;
    const folder = p.library + "/" + p.name;
    const out = resolve(target,folder);
    const working = resolve(dir,p.library);
    await mkdir(out,{recursive:true});
    await cp(resolve(working,"LICENSE.txt"),resolve(out,"LICENSE.txt"));
    if (p.notice) await cp(resolve(working,"NOTICE.txt"),resolve(out,"NOTICE.txt"));
    if (p.renderer === "react") {
      const fixture = p.fixture ?? "demo";
      const demo = await readFile(working + "/" + fixture + ".tsx", "utf8");
      const source = ["react-aria"].includes(p.library) ? "" : await readFile(working + "/" + p.source.split("/").at(-1),"utf8");
      // Preserve the downloaded source. Supply keyboard semantics in the reviewed gallery adaptation.
      if (id === "kibo-ui/comparison") {
        const original = 'role="slider"';
        const updated = `role="slider"
        onKeyDown={(event) => {
          const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
          if (step == null && !["Home","End"].includes(event.key)) return;
          event.preventDefault();
          const value = event.key === "Home" ? 0 : event.key === "End" ? 100 : Math.max(0, Math.min(100, sliderPosition + step));
          motionValue.set(value);
          setSliderPosition(value);
        }}`;
        if (!source.includes(original)) throw new Error("Pinned Comparison slider marker changed");
        await writeFile(working + "/index.tsx", source.replace(original, updated));
      }
      const tokens = (source + "\n" + demo).split(/[\s"`<>]+/).filter(token => token.length < 900);
      const css = await compile(themeCSS + "\n" + baseCSS);
      await writeFile(out + "/frame.css",css.build(tokens));
      await writeFile(working + "/entry.tsx",`import { useEffect } from "react";import { createRoot } from "react-dom/client";import Demo from "./${fixture}";function Frame(){useEffect(()=>void (${ready})(),[]);return <Demo/>;}createRoot(document.getElementById("root")).render(<Frame/>);`);
      await esbuild({entryPoints:[working + "/entry.tsx"], outfile:out + "/entry.mjs", bundle:true,minify:true,format:"esm",jsx:"automatic", alias:{"@/lib/utils":dir + "/utils.ts","@/registry/default/lib/utils":dir + "/utils.ts"}});
      assets[id] = { js: folder + "/entry.mjs", css:[folder + "/frame.css",...(p.library==="animata"?[folder + "/entry.css"]:[])] };
    } else {
      const isVue = p.renderer === "vue";
      await writeFile(working + "/style.css",
        isVue ? '@import "tailwindcss"; @import "@nuxt/ui";' + baseCSS : baseCSS.replace(/@theme\s*\{[^}]+\}/, ""),
      );
      await writeFile(working + "/entry.js",isVue
        ? `import { createApp, nextTick } from "vue";import ui from "@nuxt/ui/vue-plugin";import Demo from "./Demo.vue";import "./style.css";const app=createApp(Demo);app.use(ui);app.mount("#root");await nextTick();void (${ready})();`
        : `import { mount, tick } from "svelte";import Demo from "./Demo.svelte";import "./style.css";mount(Demo,{target:document.getElementById("root")});await tick();void (${ready})();`);
      await viteBuild({
        root:working, configFile:false, publicDir:false, base:"./", logLevel:"warn",
        plugins: isVue ? [vue(),nuxtUI({dts:false})] : [svelte({configFile:false})],
        resolve:{alias:{"$lib/utils.js":dir + "/utils.ts"}},
        build:{target:"esnext",outDir:out,emptyOutDir:false,cssCodeSplit:false,rollupOptions:{input:working + "/entry.js",output:{
          entryFileNames:"entry.mjs",chunkFileNames:"chunks/[name]-[hash].mjs",assetFileNames:"[name][extname]",
        }}},
      });
      assets[id] = { js:folder + "/entry.mjs", css:[folder + "/style.css"] };
    }
  }
  await buildChakraDemos(dir, target, assets);
  Object.assign(assets, await buildMantineDemos(target));
  for (const a of Object.values(assets)) for (const f of [a.js,...a.css]) await readFile(resolve(target,f));
  await writeFile("dist/pinned-demos.mjs",`export default ${JSON.stringify(assets)};\n`);
} finally {
  await rm(dir,{recursive:true,force:true});
}
