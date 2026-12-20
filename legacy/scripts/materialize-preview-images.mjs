import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

export async function materializePreviewImages(root, dist) {
  const folder = new URL("data/preview-image-packs/", root);
  const packs = (await readdir(folder)).filter(name => /^pack-\d+\.json$/.test(name)).sort();
  const output = new URL("posters/", dist);
  await mkdir(output, { recursive: true });
  const seen = new Set();
  for (const pack of packs) {
    const images = JSON.parse(await readFile(new URL(pack, folder), "utf8"));
    for (const [name, encoded] of Object.entries(images)) {
      if (!/^fixture-[0-9a-f]{16}\.webp$/.test(name) || seen.has(name) ||
          typeof encoded !== "string" || encoded.length > 32000)
        throw new Error("Invalid preview image entry: " + name);
      const bytes = Buffer.from(encoded, "base64");
      const expected = createHash("sha256").update(bytes).digest("hex").slice(0,16);
      if (name !== `fixture-${expected}.webp` || bytes.toString("ascii",0,4) !== "RIFF" ||
          bytes.toString("ascii",8,12) !== "WEBP")
        throw new Error("Corrupt preview image: " + name);
      seen.add(name);
      await writeFile(new URL(name, output), bytes);
    }
  }
}
