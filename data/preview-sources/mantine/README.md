# Mantine preview provenance

The Mantine previews use the real pinned packages, not lookalikes or copied publisher demo markup. Usage code, calendar scenarios, chart data, and captions in this directory were independently authored for YBC UI using public component APIs. All sample dates, values, traffic, and organisations are fictional. The fixtures load no external images, fonts, data, or services.

| Fixture | Runtime | Upstream rights and usage |
| --- | --- | --- |
| demo.tsx | `@mantine/core@9.9.1` | [Official library license](https://github.com/mantinedev/mantine/blob/master/LICENSE) |
| dates.tsx | `@mantine/dates@9.9.1` + `dayjs@1.11.23` | [Official package setup](https://mantine.dev/dates/getting-started/), [Day.js license](https://github.com/iamkun/dayjs/blob/dev/LICENSE) |
| charts.tsx | `@mantine/charts@9.9.1` + `recharts@3.8.0` | [Official package setup](https://mantine.dev/charts/getting-started/), [Recharts license](https://github.com/recharts/recharts/blob/main/LICENSE) |

The locked NPM tarballs supply the authoritative notices for the versions actually shipped. The build emits original license and notice texts for each extension bundle's dependencies into `dist/demos/pinned/mantine/{dates,charts}-NOTICE.txt`, including the Victory vendor notice for its bundled D3 modules. Extension fixtures load only their own package bundle and stage CSS, retain the opaque `allow-scripts` sandbox, and respect the device's reduced-motion preference. Static posters are captures of these renders; a poster never counts as a live demo.

The dates package's indexed `getting-started` record is documentation, not a component or a hosted preview.

## Remaining core gallery coverage

`core-extra.tsx` uses real `@mantine/core@9.9.1` exports with original YBC fixture markup, generated vector illustrations, and synthetic sample values. It is built independently from the existing core, dates, and charts fixtures and ships its own `core-extra-NOTICE.txt`. No upstream demo assets or external artwork are required.

- **CopyButton** stays indexed. It delegates to Mantine's real `useClipboard` hook; the opaque preview frame cannot write to the operating system clipboard. A future individually reviewed first-party fixture would need an exact pinned import, an explicit button activation, a constant YBC sample, denial-aware feedback, no clipboard read, and no bridge permitting arbitrary frame messages to write.
- **DownloadTrigger** stays indexed. Its actual browser download is blocked by the unchanged sandbox, which intentionally lacks `allow-downloads`. A future individually reviewed first-party fixture would need the pinned component, an explicit click, a fixed harmless local document and filename, no arbitrary URLs or upload, and a test proving an actual download. A visual click callback is not a valid preview.
- **Getting started** is package installation documentation, not a component. It remains searchable in the full catalogue.
