# Local Nova page previews

This first tranche contains the exact Base and Radix Login 01–05 and Signup 01–05 pages. The publisher files are verbatim MIT-licensed shadcn/ui source from [this immutable revision](https://github.com/shadcn-ui/ui/tree/e6e247e855b0a72d056db5645541a39399ddf6da/apps/v4/registry/bases). The source pin records their actual bytes, and the build never fetches executable publisher code.

The layouts use the same framework, form fields, and local UI controls as each publisher variant. Original local SVG decoration replaces the publisher's image placeholder. Layout and normal scrolling adapt to the width of the real frame. The demo explicitly requests sample details: the fields retain native validation, but account creation, log-in, autofill, social sign-in, and navigation are disabled inside the sandbox. No backend, remote request, stored detail, or real account is required.

Only verified rows are in the local preview allowlist. Browser assets, including the dynamically collected dependency notices, are loaded only for these page previews. The enclosing iframe remains script-only and opaque.
