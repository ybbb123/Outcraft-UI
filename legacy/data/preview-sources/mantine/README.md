# Mantine preview provenance

The Mantine previews use the real pinned packages, not lookalikes or copied publisher demo markup. Usage code, calendar scenarios, chart data, and captions in this directory were independently authored for Outcraft UI using public component APIs. All sample dates, values, traffic, and organisations are fictional. The fixtures load no external images, fonts, data, or services.

| Fixture | Runtime | Upstream rights and usage |
| --- | --- | --- |
| demo.tsx | `@mantine/core@9.9.1` | [Official library license](https://github.com/mantinedev/mantine/blob/master/LICENSE) |
| dates.tsx | `@mantine/dates@9.9.1` + `dayjs@1.11.23` | [Official package setup](https://mantine.dev/dates/getting-started/), [Day.js license](https://github.com/iamkun/dayjs/blob/dev/LICENSE) |
| charts.tsx | `@mantine/charts@9.9.1` + `recharts@3.8.0` | [Official package setup](https://mantine.dev/charts/getting-started/), [Recharts license](https://github.com/recharts/recharts/blob/main/LICENSE) |

The locked NPM tarballs supply the authoritative notices for the versions actually shipped. The build emits original license and notice texts for each extension bundle's dependencies into `dist/demos/pinned/mantine/{dates,charts}-NOTICE.txt`, including the Victory vendor notice for its bundled D3 modules. Extension fixtures load only their own package bundle and stage CSS, retain the opaque `allow-scripts` sandbox, and respect the device's reduced-motion preference. Static posters are captures of these renders; a poster never counts as a live demo.

The dates package's indexed `getting-started` record is documentation, not a component or a hosted preview.

## Remaining core gallery coverage

`core-extra.tsx` uses real `@mantine/core@9.9.1` exports with original Outcraft fixture markup, generated vector illustrations, and synthetic sample values. It is built independently from the existing core, dates, and charts fixtures and ships its own `core-extra-NOTICE.txt`. No upstream demo assets or external artwork are required.

- **CopyButton** and **DownloadTrigger** use the actual pinned headless Mantine components in two exact first-party shadow-root fixtures. Import happens only when a matching preview mounts. The copy value and plain-text file are constants. Both require a trusted click from the visitor; no clipboard reads, file inputs, URL parameters, permissions bridge, or sandbox changes. The copy fallback says if the write could not be confirmed, and download feedback says only that the browser request was dispatched.
- **Getting started** is package installation documentation, not a component. It remains searchable in the full catalogue.
