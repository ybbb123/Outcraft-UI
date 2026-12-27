// Which addresses a stranger may ask our browser to open: the public web, and nothing else.
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const closed = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) closed.addSubnet(net, bits, "ipv4");
// Of IPv6 only 2000::/3 is public. Inside it these are set aside, or can carry a private IPv4 address.
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) closed.addSubnet(net, bits, "ipv6");
const open6 = new BlockList();
open6.addSubnet("2000::", 3, "ipv6");

export function isPublicIp(ip) {
  const kind = isIP(ip);
  if (kind === 4) return !closed.check(ip, "ipv4");
  if (kind === 6) return !ip.includes("%") && open6.check(ip, "ipv6") && !closed.check(ip, "ipv6");
  return false;
}

/** A problem worth telling the visitor about. `code` is for the page, `message` is for the person. */
export class Refusal extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

const PRIVATE_NAME = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|private|test|invalid|example|onion|arpa)$/;

/** Reads what someone typed. No scheme means https. Throws a Refusal for anything that is not a plain web address. */
export function readAddress(typed) {
  const text = typeof typed === "string" ? typed.trim() : "";
  const wrong = () => new Refusal(400, "address", "That doesn’t look like a web address. Try something like yoursite.com.");
  if (!text || text.length > 2000 || /[\s\\]/.test(text)) throw wrong();
  let url;
  try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^/:]+:\d+(\/|$)/.test(text) ? text : `https://${text}`); } catch { throw wrong(); }
  checkShape(url);
  url.hash = "";
  return url;
}

function checkShape(url) {
  const closedDoor = why => new Refusal(400, "address", why);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw closedDoor("Only http and https addresses work here.");
  if (url.username || url.password) throw closedDoor("Leave the user name and password out of the address.");
  if (url.port) throw closedDoor("Addresses with a port number don’t work here.");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  // URL has already turned 127.1, 0x7f000001 and the like into plain numbers.
  if (host.startsWith("[") || isIP(host) || !host.includes(".") || PRIVATE_NAME.test(host)) {
    throw closedDoor("Only public websites work here. For a private or local one, use a screenshot.");
  }
}

/** Looks the name up and insists that every address behind it is public. */
export async function assertPublic(url, resolve = lookup) {
  checkShape(url);
  let found;
  try { found = await resolve(url.hostname, { all: true, verbatim: true }); }
  catch { throw new Refusal(422, "missing", "We couldn’t find that website. Check the spelling."); }
  if (!found.length || !found.every(a => isPublicIp(a.address))) {
    throw new Refusal(400, "address", "Only public websites work here. For a private or local one, use a screenshot.");
  }
}
