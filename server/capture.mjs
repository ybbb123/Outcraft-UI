// One picture of one public page, for /try. Nothing is stored: not the address, not the picture.
//
// The browser is Cloudflare's, on their network, so a hostile page never runs next to anything of ours. Their free plan
// gives 10 minutes a day and then simply stops; it cannot bill. LIMITS.time makes those 10 minutes 40 pictures.
// Without the two keys below there is no browser and /try falls back to screenshots.
import puppeteer from "puppeteer-core";
import { assertPublic, readAddress, Refusal } from "./address.mjs";

export const LIMITS = {
  time: 15_000,          // browser time per picture, everything included
  perDay: 40,
  perVisitor: 4,         // in any `window`
  window: 10 * 60_000,
  atOnce: 2,
  desk: { width: 1280, height: 800, deviceScaleFactor: 1.5 },
  phone: { width: 430, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  height: 4200,          // of the page; the rest is left out
  requests: 300,
  redirects: 5,
  bytes: 4_000_000,      // Vercel answers with 4.5 MB at most
};

// On your own machine there is a home network to reach, so no page may open a window at all.
// Puppeteer turns Chrome's own pop-up blocker off; this leaves it on.
export const LOCAL = { ignoreDefaultArgs: ["--disable-popup-blocking"] };

const slow = () => new Refusal(504, "slow", "That site took too long to load. A screenshot works just as well.");
const shut = () => new Refusal(422, "shut", "That site doesn’t let automated visitors in. A screenshot works just as well.");
const plain = () => new Refusal(422, "plain", "That site has no secure (https) version, so our browser won’t open it. A screenshot works just as well.");
const full = () => new Refusal(429, "full", "Today’s page pictures are used up, or several people are asking at once. A screenshot works just as well.");
const off = () => new Refusal(503, "off", "Opening a site by its address isn’t switched on here. Use a screenshot instead.");

export async function connectBrowser(env = process.env) {
  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_BROWSER_TOKEN) {
    try {
      return await puppeteer.connect({
        // If we vanish, the session ends after ten idle seconds rather than running down the day's allowance.
        browserWSEndpoint: `wss://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/browser-run/devtools/browser?keep_alive=10000`,
        headers: { Authorization: `Bearer ${env.CLOUDFLARE_BROWSER_TOKEN}` },
      });
    } catch (fault) {
      const said = String(fault?.message ?? fault);
      if (/\b429\b/.test(said)) throw full();
      if (/\b40[0134]\b/.test(said)) { console.error("capture: Cloudflare refused the keys. Check both, and the token's Browser Run permission."); throw off(); }
      throw fault;
    }
  }
  // scripts/serve.mjs sets this on your own machine. Never on the server.
  if (env.OUTCRAFT_BROWSER && !env.VERCEL) return puppeteer.launch({ executablePath: env.OUTCRAFT_BROWSER, headless: true, ...LOCAL });
  throw off();
}

/** Counts in memory, so each server instance keeps its own. The cap that holds everywhere is the browser's ten minutes. */
export function createGate(limits = LIMITS, now = Date.now) {
  const visits = new Map();
  let day = "", used = 0, running = 0;
  return {
    enter(who) {
      const t = now(), today = new Date(t).toISOString().slice(0, 10);
      if (today !== day) { day = today; used = 0; }
      for (const [k, times] of visits) { const kept = times.filter(x => t - x < limits.window); if (kept.length) visits.set(k, kept); else visits.delete(k); }
      const mine = visits.get(who) ?? [];
      if (mine.length >= limits.perVisitor) throw new Refusal(429, "often", "That’s a few in a row. Wait ten minutes, or use a screenshot.");
      if (used >= limits.perDay || running >= limits.atOnce) throw full();
      visits.set(who, [...mine, t]);
      used++; running++;
      let left = false;
      return () => { if (!left) { left = true; running--; } };
    },
  };
}

export async function capture(url, { phone = false, connect = connectBrowser, resolve, limits = LIMITS } = {}) {
  await assertPublic(url, resolve);
  let browser, timer, late = false;
  const deadline = new Promise((_, reject) => { timer = setTimeout(() => { late = true; reject(slow()); }, limits.time); });
  const opening = Promise.resolve().then(connect).then(b => { browser = b; if (late) void b.close().catch(() => {}); return b; });
  try {
    return await Promise.race([opening.then(b => shoot(b, url, phone ? limits.phone : limits.desk, resolve, limits)), deadline]);
  } finally {
    clearTimeout(timer);
    opening.catch(() => {});
    if (browser) await Promise.race([browser.close().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  }
}

async function shoot(browser, url, screen, resolve, limits) {
  const page = await browser.newPage();
  // Another window would step outside the checks below, so each one is held as it opens and closed. One request can
  // still win that race; on Cloudflare's network it finds nothing of ours, and LOCAL rules it out here.
  const root = await browser.target().createCDPSession(), { targetInfo: own } = await (await page.createCDPSession()).send("Target.getTargetInfo");
  root.on("Target.attachedToTarget", ({ targetInfo: t, waitingForDebugger }) => { if (waitingForDebugger && t.targetId !== own.targetId) void root.send("Target.closeTarget", { targetId: t.targetId }).catch(() => {}); });
  await root.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: "page" }] });
  page.on("dialog", d => void d.dismiss().catch(() => {}));
  const cdp = await page.createCDPSession();
  await Promise.all([
    page.setViewport(screen),
    page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }, { name: "prefers-color-scheme", value: "light" }]),
    page.setBypassServiceWorker(true),
    cdp.send("Browser.setDownloadBehavior", { behavior: "deny" }).catch(() => {}),
    page.evaluateOnNewDocument(() => { for (const k of ["WebSocket", "WebTransport", "RTCPeerConnection", "webkitRTCPeerConnection"]) Reflect.deleteProperty(globalThis, k); }),
  ]);

  // Every request is checked, and each step of a redirect arrives here as a request of its own.
  const known = new Map();
  let refused = null, count = 0;
  const allowed = async request => {
    const to = new URL(request.url());
    if (to.protocol === "data:" || to.protocol === "blob:") return true;
    if (++count > limits.requests || request.resourceType() === "media") return false;
    if (request.redirectChain().length > limits.redirects) throw new Refusal(422, "missing", "That address keeps sending us somewhere else. A screenshot works just as well.");
    if (!known.has(to.origin)) known.set(to.origin, assertPublic(to, resolve));
    await known.get(to.origin);
    return true;
  };
  await page.setRequestInterception(true);
  page.on("request", request => {
    const main = request.isNavigationRequest() && request.frame() === page.mainFrame();
    allowed(request).then(
      ok => (ok ? request.continue() : request.abort("blockedbyclient")),
      why => { if (main) refused = why; return request.abort("blockedbyclient"); },
    ).catch(() => {});
  });

  let answer;
  page.on("response", r => { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) answer = r; });
  try { await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: limits.time * 0.5 }); }
  catch (fault) {
    if (refused instanceof Refusal) throw refused;
    // Some scripts hold a page back for ever. If its words are already there, that is enough.
    const readable = () => page.evaluate(() => (document.body?.innerText ?? "").length > 200).catch(() => false);
    if (fault?.name === "TimeoutError") { if (!answer || !(await readable())) throw slow(); }
    // Chrome puts a warning in the way of sites without https, and says it was blocked.
    else if (/ERR_BLOCKED_BY_CLIENT/.test(fault?.message)) throw plain();
    else throw new Refusal(422, "missing", "We couldn’t open that website. Check the address, or use a screenshot.");
  }
  if (!answer && page.url().startsWith("chrome-error:")) throw plain();
  const status = answer?.status() ?? 0;
  if ([401, 403, 407, 429, 503].includes(status)) throw shut();
  if (status >= 400) throw new Refusal(422, "missing", `That address answered with an error (${status}). Try the home page.`);
  if (!/html/.test(answer?.headers()["content-type"] ?? "html")) throw new Refusal(422, "missing", "That address is a file, not a page.");

  const settled = () => page.waitForFunction(() => document.readyState === "complete", { timeout: limits.time * 0.2 }).catch(() => {});
  await settled();
  // Scroll through once so late pictures load, and put away anything asking about cookies. Nothing is accepted.
  const tidyUp = () => page.evaluate(async max => {
    const rest = ms => new Promise(r => setTimeout(r, ms));
    const end = () => Math.min(max, document.documentElement.scrollHeight);
    const named = /cookie-?_?(banner|bar|notice|consent|popup|modal|message|policy)|consent|gdpr|onetrust|didomi|usercentrics|sp_message|truste|cmp(box|-)/i;
    const tidy = () => {
      for (const el of document.querySelectorAll("body *")) {
        if (/^(HEADER|NAV|MAIN|SCRIPT|STYLE)$/.test(el.tagName) || el.querySelector("main, h1")) continue;
        const at = getComputedStyle(el).position, name = `${el.id} ${el.getAttribute("class") ?? ""} ${el.tagName}`;
        if (named.test(name) || (at === "fixed" || at === "sticky") && /cookie|consent/i.test((el.textContent ?? "").slice(0, 1500))) el.style.setProperty("display", "none", "important");
      }
      // Pages often lock themselves while they ask.
      for (const el of [document.documentElement, document.body]) for (const [k, v] of [["overflow", "visible"], ["position", "static"], ["height", "auto"]]) el.style.setProperty(k, v, "important");
    };
    tidy();
    for (let y = 0; y < end(); y += 700) { scrollTo({ top: y, behavior: "instant" }); await rest(90); }
    scrollTo({ top: 0, behavior: "instant" });
    tidy();
    await Promise.race([document.fonts.ready, rest(500)]);
    await rest(250);
    return { tall: end(), words: `${document.title} ${document.body.innerText}`.slice(0, 1600) };
  }, limits.height);
  let seen;
  // Some sites move on to another page by script once they have loaded. That one is checked too, then read again.
  for (let go = 0; !seen; go++) {
    try { seen = await tidyUp(); } catch (fault) {
      if (refused) throw refused;
      if (go === 2) throw fault;
      await settled();
    }
  }
  const { tall, words } = seen;
  if (words.length < 1500 && /not a robot|prove your humanity|verify(ing)? (that )?you are (a )?human|checking your browser|just a moment\.\.\.|enable javascript and cookies|access denied/i.test(words)) throw shut();

  if (refused) throw refused;
  const clip = { x: 0, y: 0, width: screen.width, height: Math.max(screen.height, Math.round(tall)) };
  for (const quality of [80, 60, 40]) {
    const image = await page.screenshot({ type: "jpeg", quality, clip, captureBeyondViewport: true });
    if (image.byteLength <= limits.bytes) return Buffer.from(image);
  }
  throw new Refusal(422, "large", "That page is too large to send back. A screenshot works just as well.");
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  let text = "";
  for await (const part of req) { text += part; if (text.length > 4096) throw new Error("too long"); }
  return JSON.parse(text);
}

function visitor(req) {
  // Vercel overwrites this header, so there it can be trusted.
  const sent = process.env.VERCEL ? String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() : "";
  return sent || req.socket?.remoteAddress || "unknown";
}

function sameSite(req) {
  const { origin, host } = req.headers, from = req.headers["sec-fetch-site"];
  if (from && from !== "same-origin") return false;
  if (!origin) return Boolean(from);
  try { return new URL(origin).host === host; } catch { return false; }
}

export function captureHandler({ gate = createGate(), ...options } = {}) {
  return async (req, res) => {
    const say = (status, body) => { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(body)); };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "POST") { res.setHeader("Allow", "POST"); return say(405, { code: "method", message: "Use POST." }); }
    if (!sameSite(req) || !/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")) return say(403, { code: "origin", message: "This only answers the page at /try." });
    let leave;
    try {
      let body;
      try { body = await readBody(req); } catch { throw new Refusal(400, "address", "That doesn’t look like a web address."); }
      const url = readAddress(body?.url);
      leave = gate.enter(visitor(req));
      const image = await capture(url, { ...options, phone: body.phone === true });
      res.statusCode = 200;
      res.setHeader("Content-Type", "image/jpeg");
      res.end(image);
    } catch (fault) {
      if (fault instanceof Refusal) return say(fault.status, { code: fault.code, message: fault.message });
      // The address stays out of the log.
      console.error("capture failed:", fault?.name ?? "error");
      say(502, { code: "failed", message: "Something went wrong on our side. A screenshot works just as well." });
    } finally { leave?.(); }
  };
}
