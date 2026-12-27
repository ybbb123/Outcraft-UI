# Try it on your own site

`/try` shows Cloth Banner, Page Fly-through and Shatter on a picture of the visitor's own page. The picture is a screenshot they choose, which never leaves their browser.

It can also open an address and take the picture itself, through `api/capture.js`. That part is built and tested but switched off: the address box appears only when the site is built with both keys below.

## Run it here

```bash
OUTCRAFT_TRY_ADDRESS=1 npm run build
npm run serve
```

The variable puts the address box in the page without any keys; leave it out to see what visitors see today. `serve` runs the built site and its functions on http://localhost:4311 with Playwright's Chromium. `npm run dev` has no functions, so there only screenshots work.

To take pictures through Cloudflare instead, as the live site will, put both keys below in `.env.local` at the top of the repository and restart `serve`. It prints which browser it uses. Git ignores that file.

## Switch the address box on

Add two environment variables in Vercel, for Production only, and deploy again:

| Name | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | The account's ID |
| `CLOUDFLARE_BROWSER_TOKEN` | A custom API token with one permission: Browser Run, Edit |

Then add one rate-limit rule in the Vercel firewall for `/api/capture`: a fixed window of 10 minutes, 4 requests, counted by IP, answering 429. To switch it off, remove either variable and deploy again.

## Cost

$0 on Cloudflare's Workers Free plan, checked in December 2026. It gives 10 minutes of browser time a day, then stops until the next day (midnight UTC). Cloudflare lists charges for extra use only on its paid plan. One picture may take 15 seconds, so 40 pictures always fit. Do not move the account to a paid plan without a decision: beyond its included hours, a paid plan charges for use.

## What protects it

- Only `http` and `https` names that resolve to public addresses. No ports, passwords or bare IP addresses. Every request the page makes, and every step of a redirect, is checked again.
- The browser runs on Cloudflare's network, so a hostile page never runs beside our code. That also covers what a check here cannot: a name that changes its address between the check and the visit, and the one request a pop-up can make before it is closed.
- 15 seconds, 300 requests, 5 redirects, 4,200 pixels of page and a 4 MB picture at most. Two at once, 4 per visitor in 10 minutes and 40 a day. These counts live in each server instance, so the firewall rule and Cloudflare's own daily limit are the ones that always hold.
- Only our own page can ask. Neither the address nor the picture is stored or logged.

The limits are in `server/capture.mjs`, the address rules in `server/address.mjs`.

## Known gaps

- Cloudflare's browser says it is a bot, so some sites refuse it. The page then suggests a screenshot.
- Video is not loaded, so a page built on one shows a gap.
- Chrome will not open sites without `https`.
