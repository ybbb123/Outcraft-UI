Outcraft's gallery wheel smoothing uses [Lenis 1.3.31](https://www.npmjs.com/package/lenis/v/1.3.31), under the included MIT license. The vendored module is the official package's `dist/lenis.mjs`, minified as ESM with esbuild. The verified package integrity is `sha512-tQ16oRM2xO2WfOVmXy/eWgPX/f44ew3qUg6TQsgegBz0KCxvTZzAQSVUFP2/M1J550JzsQ6zdHwSBJiQ8M66VQ==`. Update the pinned filename and re-run the browser wheel gates when upgrading.

Don't include Lenis's stock styles here: the gallery's genuine iframe previews must stay clickable throughout scrolling.
