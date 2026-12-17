import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { localizePreview } from "../site/preview-fixtures.mjs";

test("demo artwork works without a publisher or stock image host", async () => {
  const source = await readFile(new URL("../data/html-demos.json.gz.b64", import.meta.url), "utf8");
  const examples = JSON.parse(gunzipSync(Buffer.from(source, "base64")));
  for (const [id, original] of Object.entries(examples)) {
    const local = localizePreview(id, original);
    assert.doesNotMatch(local, /<(?:img|sl-animated-image)\b[^>]*\bsrc=(["'])https?:\/\//i, id);
    assert.equal((local.match(/<(?:img|sl-animated-image)\b/g) ?? []).length,
      (original.match(/<(?:img|sl-animated-image)\b/g) ?? []).length, id);
  }
  const comparison = localizePreview("shoelace/image-comparer", examples["shoelace/image-comparer"]);
  const artwork = [...comparison.matchAll(/src="(data:image\/svg\+xml[^"]+)"/g)].map(match => match[1]);
  assert.equal(artwork.length, 2);
  assert.notEqual(artwork[0], artwork[1]);
  const gif = await readFile(new URL("../site/demos/media/preview-signal.gif", import.meta.url));
  assert.equal(gif.subarray(0, 6).toString(), "GIF89a");
});
