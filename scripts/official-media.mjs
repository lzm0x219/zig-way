import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { parseFragment } from "parse5";
import { mapEmbeddedMedia } from "../src/lib/official-markup.mjs";
import { sha256 } from "./official-content-store.mjs";
import { downloadOfficialFile, mapDownloads } from "./official-download.mjs";

export async function snapshotMedia(candidate, manifest) {
  const sources = new Set();
  for (const page of manifest.pages) {
    const html = await readFile(join(candidate, "articles", "pages", page.file), "utf8");
    mapEmbeddedMedia(parseFragment(html), (value) => {
      const url = URL.parse(value);
      if (url?.origin !== "https://ziglang.org")
        throw new Error(`Unexpected embedded media in ${page.path}: ${value}`);
      sources.add(value);
      return value;
    });
  }
  const directory = join(candidate, "assets", "public", "upstream", "media");
  await mkdir(directory, { recursive: true });
  const entries = await mapDownloads([...sources].sort(), async (source) => {
    const data = await downloadOfficialFile(source);
    const extension = extname(new URL(source).pathname).toLowerCase();
    if (!data.length || !/^\.(?:avif|gif|jpe?g|mp3|mp4|ogg|png|svg|vtt|webm|webp)$/.test(extension))
      throw new Error(`Unsupported official media: ${source}`);
    const file = `${sha256(data)}${extension}`;
    await writeFile(join(directory, file), data);
    return [source, `/upstream/media/${file}`];
  });
  return Object.fromEntries(entries);
}
