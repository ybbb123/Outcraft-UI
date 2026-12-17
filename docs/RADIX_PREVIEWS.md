# Radix preview support

All Radix Primitives gallery cards render locally authored examples using the
repository's pinned `radix-ui@1.4.3` package. The gallery does not execute
publisher docs, embed publisher pages, or fetch preview fonts, assets, or
scripts externally. The build ships the upstream MIT license next to the
generated modules. Fixtures are gallery examples, not official Radix demo code.

## Experimental upstream components

| Gallery ID | Actual export in the pinned release |
| --- | --- |
| `radix/one-time-password-field` | `unstable_OneTimePasswordField` |
| `radix/password-toggle-field` | `unstable_PasswordToggleField` |

These demonstrate actual **unstable** exports in version 1.4.3. They are not
stable install recipes or promises of a supported API. Use the pinned export
and confirm upstream status and the changelog before using in production.
