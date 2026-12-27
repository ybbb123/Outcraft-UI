import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { assertPublic, isPublicIp, readAddress } from "../server/address.mjs";
import { capture, captureHandler, connectBrowser, createGate, LIMITS } from "../server/capture.mjs";
import { slice } from "../apps/web/src/lib/slice";

const at = (...ips: string[]) => async () => ips.map(address => ({ address, family: address.includes(":") ? 6 : 4 }));

describe("which addresses /try will open", () => {
  it("reads what people type", () => {
    expect(readAddress(" yoursite.com ").href).toBe("https://yoursite.com/");
    expect(readAddress("HTTP://Yoursite.com/a?b=1#c").href).toBe("http://yoursite.com/a?b=1");
    expect(readAddress("münchen.de").hostname).toBe("xn--mnchen-3ya.de");
  });
  it.each([
    "", "   ", "hello", "a b.com", "javascript:alert(1)", "file:///etc/passwd", "ftp://a.com", "data:text/html,x", "about:blank", "view-source:https://a.com",
    "localhost", "localhost:3000", "app.localhost", "printer.local", "db.internal", "metadata.google.internal", "a.com:8080", "https://me:secret@a.com", "https://a.com@127.0.0.1",
    "127.0.0.1", "127.1", "2130706433", "0x7f000001", "0177.0.0.1", "http://169.254.169.254/latest/meta-data", "10.0.0.1", "[::1]", "http://[::ffff:127.0.0.1]/", "8.8.8.8", "localhost.", "https:\\\\a.com",
    `a.com/${"x".repeat(2100)}`,
  ])("refuses %j", typed => { expect(() => readAddress(typed)).toThrow(); });

  it("knows public addresses from the rest", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "100.128.0.1", "2606:4700:4700::1111", "2a00:1450:4009::200e"]) expect(isPublicIp(ip), ip).toBe(true);
    for (const ip of ["0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.1.1", "192.0.2.1", "198.18.0.1", "224.0.0.1", "255.255.255.255",
      "::", "::1", "::ffff:10.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "fc00::1", "fd12::1", "fe80::1", "fe80::1%en0", "ff02::1", "2001:db8::1", "2001::1", "2002:7f00:1::", "nonsense", ""]) expect(isPublicIp(ip), ip).toBe(false);
  });
  it("refuses a public name with any private address behind it", async () => {
    const url = readAddress("innocent.com");
    await expect(assertPublic(url, at("93.184.216.34"))).resolves.toBeUndefined();
    await expect(assertPublic(url, at("10.0.0.1"))).rejects.toMatchObject({ code: "address" });
    await expect(assertPublic(url, at("93.184.216.34", "::1"))).rejects.toMatchObject({ code: "address" });
    await expect(assertPublic(url, at())).rejects.toMatchObject({ code: "address" });
    await expect(assertPublic(url, async () => { throw new Error("ENOTFOUND"); })).rejects.toMatchObject({ code: "missing" });
  });
});

describe("limits", () => {
  it("fit Cloudflare's free ten minutes a day", () => { expect(LIMITS.perDay * LIMITS.time).toBeLessThanOrEqual(10 * 60_000); });
  it("hold per visitor, at once and per day", () => {
    let t = Date.UTC(2027, 0, 1);
    const gate = createGate({ ...LIMITS, perDay: 6 }, () => t);
    const a = gate.enter("a"), b = gate.enter("b");
    expect(() => gate.enter("c")).toThrow(/used up|at once/);
    a(); a(); b();
    for (let i = 0; i < 3; i++) gate.enter("a")();
    expect(() => gate.enter("a")).toThrow(/few in a row/);
    gate.enter("d")();
    expect(() => gate.enter("e")).toThrow(/used up/);
    t += 24 * 3600_000;
    gate.enter("a")();
  });
  it("gives up on time, and still closes a browser that arrives late", async () => {
    let closed = 0;
    const late = new Promise<any>(r => setTimeout(() => r({ close: async () => { closed++; } }), 80));
    await expect(capture(readAddress("a.com"), { connect: () => late, resolve: at("8.8.8.8"), limits: { ...LIMITS, time: 30 } } as any)).rejects.toMatchObject({ code: "slow" });
    await late; await new Promise(r => setTimeout(r, 5));
    expect(closed).toBe(1);
  });
  it("has no browser without keys, and never launches one on the server", async () => {
    await expect(connectBrowser({} as any)).rejects.toMatchObject({ code: "off" });
    await expect(connectBrowser({ OUTCRAFT_BROWSER: "/bin/false", VERCEL: "1" } as any)).rejects.toMatchObject({ code: "off" });
  });
});

describe("the function", () => {
  const call = async (headers: Record<string, string>, body: unknown, method = "POST", options: any = { connect: () => connectBrowser({} as any), resolve: at("8.8.8.8") }) => {
    const out: any = new EventEmitter();
    out.headers = {}; out.setHeader = (k: string, v: string) => { out.headers[k.toLowerCase()] = v; }; out.end = (v: any) => { out.body = v; };
    await captureHandler(options)({ method, headers, body, socket: { remoteAddress: "1.2.3.4" } } as any, out);
    return { status: out.statusCode, headers: out.headers, ...JSON.parse(out.body) };
  };
  const ours = { "content-type": "application/json", origin: "https://x.com", host: "x.com", "sec-fetch-site": "same-origin" };
  it("answers only our own page", async () => {
    expect((await call(ours, {}, "GET")).status).toBe(405);
    expect((await call({ ...ours, origin: "https://evil.com", "sec-fetch-site": "cross-site" }, { url: "a.com" })).code).toBe("origin");
    expect((await call({ "content-type": "application/json", origin: "https://evil.com", host: "x.com" }, { url: "a.com" })).code).toBe("origin");
    expect((await call({ "content-type": "application/json", host: "x.com" }, { url: "a.com" })).code).toBe("origin");
    expect((await call({ ...ours, "content-type": "text/plain" }, { url: "a.com" })).code).toBe("origin");
  });
  it("says plainly what is wrong and keeps nothing", async () => {
    const off = await call(ours, { url: "a.com" });
    expect(off).toMatchObject({ status: 503, code: "off" });
    expect(off.headers["cache-control"]).toBe("no-store");
    for (const body of [null, {}, { url: 5 }, "not json", { url: "127.0.0.1" }]) expect((await call(ours, body)).code).toBe("address");
  });
});

describe("cutting a page picture up", () => {
  const paint = (w: number, h: number, rects: [number, number, number, number, [number, number, number]][]) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (const [x, y, rw, rh, c] of rects) for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) data.set([...c, 255], (j * w + i) * 4);
    return { data, width: w, height: h };
  };
  const white: [number, number, number] = [255, 255, 255], blue: [number, number, number] = [20, 90, 200], ink: [number, number, number] = [16, 16, 16];
  it("finds bands, cards and lines, and ignores a rule across the page", () => {
    const bands = slice(paint(320, 300, [[0, 0, 320, 100, blue], [0, 100, 320, 200, white], [0, 150, 320, 1, ink], [40, 40, 120, 8, white], [30, 180, 100, 60, ink], [180, 180, 100, 60, ink], [40, 270, 60, 4, ink]]));
    expect(bands.map(b => [b.y, b.h, b.color])).toEqual([[0, 100, blue], [100, 200, white]]);
    expect(bands[0]!.blocks).toEqual([{ x: 40, y: 40, w: 120, h: 8, solid: false }]);
    expect(bands[1]!.blocks.filter(b => b.solid)).toEqual([{ x: 30, y: 180, w: 100, h: 60, solid: true }, { x: 180, y: 180, w: 100, h: 60, solid: true }]);
  });
  it("copes with an empty page and with noise", () => {
    expect(slice(paint(320, 200, [[0, 0, 320, 200, white]]))[0]!.blocks).toEqual([]);
    const noise = paint(320, 900, []); for (let i = 0; i < noise.data.length; i++) noise.data[i] = (Math.imul(i, 2654435761) >>> 24);
    const bands = slice(noise);
    expect(bands.reduce((n, b) => n + b.h, 0)).toBe(900);
    expect(bands.flatMap(b => b.blocks).length).toBeLessThanOrEqual(110);
  });
});
