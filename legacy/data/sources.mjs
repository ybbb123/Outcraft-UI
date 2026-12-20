const registry = (id, name, repo, homepage, feed, options = {}) => ({
  id, name, repo, homepage, feed, adapter: "registry", framework: "React", ...options,
});
const library = (id, name, repo, homepage, feed, packageName, sourceDir, pattern, options = {}) => ({
  id, name, repo, homepage, feed, packageName, sourceDir, pattern, adapter: "docs", framework: "React", ...options,
});

export const sources = [
  registry("shadcn", "shadcn/ui · Radix", "shadcn-ui/ui", "https://ui.shadcn.com", "https://ui.shadcn.com/r/styles/radix-nova/registry.json", { demoStyle: "new-york-v4", license: "MIT" }),
  registry("shadcn-base", "shadcn/ui · Base", "shadcn-ui/ui", "https://ui.shadcn.com", "https://ui.shadcn.com/r/styles/base-nova/registry.json", { demoStyle: "new-york-v4", license: "MIT" }),
  registry("magic-ui", "Magic UI", "magicuidesign/magicui", "https://magicui.design", "https://magicui.design/r/registry.json", { docs: "/docs/components/{name}", category: "Motion", license: "MIT" }),
  registry("motion-primitives", "Motion Primitives", "ibelick/motion-primitives", "https://motion-primitives.com", "https://motion-primitives.com/c/registry.json", { docs: "/docs/{name}", category: "Motion", license: "MIT" }),
  registry("animate-ui", "Animate UI", "animate-ui/animate-ui", "https://animate-ui.com", "https://animate-ui.com/r/registry.json", { sitemap: "/sitemap.xml", category: "Motion", exclude: /^(icons-|.*-demo$)/, license: "LicenseRef-MIT-Commons-Clause", linkOnly: true,
    aliases: { "buttons-flip": "flip-button", "buttons-github-stars": "github-stars-button", "buttons-liquid": "liquid-button", "buttons-theme-toggler": "theme-toggler-button", "components-page-transition-react-router": "page-transition", "components-page-transition-tanstack-router": "page-transition", "components-page-transition": "page-transition" } }),
  registry("aceternity", "Aceternity UI", null, "https://ui.aceternity.com", "https://ui.aceternity.com/registry/registry.json", { docs: "/components/{name}", sitemap: "/sitemap.xml", category: "Motion", exclude: /./, aliases: { "3d-card": "3d-card-effect" }, linkOnly: true }),
  registry("shadcn-vue", "shadcn-vue", "unovue/shadcn-vue", "https://www.shadcn-vue.com", "https://www.shadcn-vue.com/r/styles/new-york-v4/registry.json", { framework: "Vue", docs: "/docs/components/{name}", cli: "shadcn-vue" }),
  registry("react-bits", "React Bits", "DavidHDev/react-bits", "https://reactbits.dev", "https://reactbits.dev/r/registry.json", { sitemap: "/sitemap.xml", category: "Motion", pick: /-TS-TW$/, suffix: /-TS-TW$/, aliases: { "asciitext": "ascii-text", "crtwarp": "crt-warp" }, license: "LicenseRef-MIT-Commons-Clause", linkOnly: true }),
  library("radix", "Radix Primitives", "radix-ui/primitives", "https://www.radix-ui.com", "https://www.radix-ui.com/primitives/docs/overview/introduction", "radix-ui", "packages/react", /\/primitives\/docs\/components\/([\w-]+)\/?$/),
  library("radix-themes", "Radix Themes", "radix-ui/themes", "https://www.radix-ui.com", "https://www.radix-ui.com/themes/docs/overview/getting-started", "@radix-ui/themes", "packages/radix-ui-themes/src/components", /\/themes\/docs\/components\/([\w-]+)\/?$/),
  library("base-ui", "Base UI", "mui/base-ui", "https://base-ui.com", "https://base-ui.com/llms.txt", "@base-ui/react", "packages/react/src", /\/react\/components\/([\w-]+)(?:\.md|\/)?$/),
  library("material-ui", "Material UI", "mui/material-ui", "https://mui.com", "https://mui.com/material-ui/llms.txt", "@mui/material", "packages/mui-material/src", /\/material-ui\/react-([\w-]+)(?:\.md|\/)?$/, {
    setup: ["@emotion/react", "@emotion/styled"],
    sourceNames: { "progress": "CircularProgress", "text-field": "TextField", "click-away-listener": "ClickAwayListener", "no-ssr": "NoSsr", "use-media-query": "useMediaQuery", "transfer-list": "List", "autocomplete": "Autocomplete" },
  }),
  library("mantine", "Mantine", "mantinedev/mantine", "https://mantine.dev", "https://mantine.dev/llms.txt", "@mantine/core", "packages/@mantine/core/src/components", /\/llms\/(core|dates|charts)-([\w-]+)\.md$/, {
    documents: (_, match) => `/${match[1]}/${match[2]}/`,
    packageGroups: { dates: ["@mantine/dates", "packages/@mantine/dates/src/components"], charts: ["@mantine/charts", "packages/@mantine/charts/src"] },
  }),
  library("chakra", "Chakra UI", "chakra-ui/chakra-ui", "https://chakra-ui.com", "https://chakra-ui.com/sitemap.xml", "@chakra-ui/react", "packages/react/src/components", /\/docs\/components\/([\w-]+)(?:\.md|\/)?$/, { setup: ["@emotion/react"] }),
  library("daisy-ui", "daisyUI", "saadeghi/daisyui", "https://daisyui.com", "https://daisyui.com/llms.txt", "daisyui", "packages/daisyui/src/components", /\/components\/([\w-]+)\/?$/, { framework: "HTML / CSS", setup: ["tailwindcss"] }),
  library("shoelace", "Shoelace", "shoelace-style/shoelace", "https://shoelace.style", "https://shoelace.style/", "@shoelace-style/shoelace", "src/components", /\/components\/([\w-]+)\/?$/, { framework: "Web Components" }),
  library("headless-ui", "Headless UI", "tailwindlabs/headlessui", "https://headlessui.com", "https://headlessui.com/", "@headlessui/react", "packages/@headlessui-react/src/components", /\/react\/([\w-]+)\/?$/),
];
