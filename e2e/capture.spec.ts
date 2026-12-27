import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, expect, test } from "@playwright/test";
import puppeteer from "puppeteer-core";
import { readAddress } from "../server/address.mjs";
import { capture, LIMITS, LOCAL } from "../server/capture.mjs";

// A real browser against pages that try to get somewhere they shouldn't. Every name leads to one small server here,
// and `resolve` says which of them count as private, so nothing leaves this machine.
let server: Server, hits: string[] = [];
const PRIVATE = /secret|rebind/;
const page = (body: string) => `<!doctype html><title>A page</title><body style="margin:0;background:#fff"><h1>Hello</h1><p>${"Words. ".repeat(60)}</p>${body}`;
const PAGES: Record<string, string> = {
  "plain.com": page(`<div style="height:9000px"></div>`),
  "sneaky.com": page(`<img src="http://secret.com/img"><iframe src="http://secret.com/frame"></iframe><link rel="stylesheet" href="http://secret.com/css">
    <script>fetch("http://secret.com/fetch",{mode:"no-cors"}).catch(()=>{});
    new Worker(URL.createObjectURL(new Blob(['fetch("http://secret.com/worker",{mode:"no-cors"}).catch(()=>{})'])));
    navigator.sendBeacon("http://secret.com/beacon","x"); open("http://secret.com/popup");
    const a = Object.assign(document.createElement("a"), { href: "http://secret.com/link", target: "_blank" }); document.body.append(a); a.click();
    const f = Object.assign(document.createElement("form"), { action: "http://secret.com/form", target: "_blank", method: "post" }); document.body.append(f); f.submit();
    const fresh = document.createElement("iframe"); document.body.append(fresh); fresh.contentWindow.open("http://secret.com/fresh"); fresh.contentWindow.fetch("http://secret.com/freshfetch",{mode:"no-cors"}).catch(()=>{});
    try{new fresh.contentWindow.WebSocket("ws://secret.com/freshsocket")}catch{}
    try{new WebSocket("ws://secret.com/socket")}catch{}</script>`),
  "moves.com": page(`<script>location.href="http://secret.com/moved"</script>`),
  "asks.com": page(`<div id="cookie-banner" style="position:fixed;inset:0;background:#f00">Cookies?</div><script>alert(1)</script>`),
  "robots.com": "<!doctype html><title>Just a moment...</title><p>Verify you are human</p>",
};

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const host = req.headers.host!.split(":")[0]!;
    hits.push(host + req.url);
    if (host === "bounce.com") { res.writeHead(302, { Location: "http://secret.com/bounced" }); return res.end(); }
    if (host === "circle.com") { res.writeHead(302, { Location: `http://circle.com/${Date.now()}${Math.random()}` }); return res.end(); }
    if (host === "file.com") { res.writeHead(200, { "Content-Type": "application/pdf" }); return res.end("%PDF"); }
    if (host === "gone.com") { res.writeHead(404, { "Content-Type": "text/html" }); return res.end("gone"); }
    if (host === "stuck.com") return;
    res.writeHead(200, { "Content-Type": "text/html" }); res.end(PAGES[host] ?? "");
  });
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
});
test.afterAll(() => { server.closeAllConnections(); server.close(); });
test.beforeEach(() => { hits = []; });
test.describe.configure({ mode: "serial" });

const take = (host: string, more = {}, strict = false) => capture(readAddress(`http://${host}/`), {
  connect: () => puppeteer.launch({ executablePath: chromium.executablePath(), headless: true, ...LOCAL, args: [`--host-resolver-rules=MAP *:443 127.0.0.1:1,MAP * 127.0.0.1:${(server.address() as AddressInfo).port}`, "--no-sandbox", ...(strict ? [] : ["--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable,HttpsFirstModeV2"])] }),
  resolve: async (name: string) => [{ address: PRIVATE.test(name) ? "10.0.0.1" : "93.184.216.34", family: 4 }],
  ...more,
} as never) as Promise<Buffer>;

const size = (jpeg: Buffer) => { for (let i = 2; ; i += 2 + jpeg.readUInt16BE(i + 2)) if (jpeg[i + 1]! >= 0xc0 && jpeg[i + 1]! <= 0xc2) return [jpeg.readUInt16BE(i + 7), jpeg.readUInt16BE(i + 5)]; };

test("takes a whole page, up to the height limit, at the size asked for", async () => {
  expect(size(await take("plain.com"))).toEqual([1920, 6300]);
  expect(size(await take("plain.com", { phone: true }))).toEqual([860, 8400]);
});

test("never reaches a private address, however the page tries", async () => {
  await take("sneaky.com");
  await new Promise(r => setTimeout(r, 500));
  expect(hits.filter(h => PRIVATE.test(h))).toEqual([]);
});

for (const host of ["bounce.com", "moves.com"]) test(`stops when ${host} leads to a private address`, async () => {
  await expect(take(host)).rejects.toMatchObject({ code: "address" });
  expect(hits.filter(h => PRIVATE.test(h))).toEqual([]);
});

for (const [host, code] of [["secret.com", "address"], ["circle.com", "missing"], ["file.com", "missing"], ["gone.com", "missing"], ["robots.com", "shut"]] as const) {
  test(`${host} is refused as "${code}"`, async () => { await expect(take(host)).rejects.toMatchObject({ code }); });
}

test("says so when a site has no https", async () => { await expect(take("plain.com", {}, true)).rejects.toMatchObject({ code: "plain" }); });

test("gives up on a site that never answers", async () => {
  const from = Date.now();
  await expect(take("stuck.com", { limits: { ...LIMITS, time: 3000 } })).rejects.toMatchObject({ code: "slow" });
  expect(Date.now() - from).toBeLessThan(6000);
});

test("closes dialogs and gets past a cookie wall", async () => { expect((await take("asks.com")).length).toBeGreaterThan(1000); });
