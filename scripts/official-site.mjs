import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  cacheDirectory,
  prepareSnapshot,
  readSnapshotLock,
  root,
} from "./official-content-store.mjs";
import { prefixRootUrls, readSiteBase } from "./site-base.mjs";

const [command, ...args] = process.argv.slice(2);
if (command !== "build" && command !== "dev") throw new Error("Choose build or dev.");
const background =
  command === "dev" && args.some((arg) => arg === "--background" || arg === "--background=true");
const siteBase = readSiteBase(process.env.SITE_BASE);

function run(file, arguments_, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, arguments_, { cwd: root, env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (status) => resolve(status ?? 1));
  });
}

async function prefixPublicHtml(directory) {
  if (siteBase === "/") return;
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name);
        const html = await readFile(file, "utf8");
        const prefixed = prefixRootUrls(html, siteBase);
        if (prefixed !== html) await writeFile(file, prefixed);
      }),
  );
}

const snapshot = await prepareSnapshot(await readSnapshotLock());
const cache = cacheDirectory();
await mkdir(cache, { recursive: true });
const workspace = await mkdtemp(join(cache, ".site-"));
try {
  const publicDir = join(workspace, "public");
  await mkdir(publicDir);
  const authoredPublic = join(root, "public");
  for (const entry of await readdir(authoredPublic)) {
    if (entry !== "upstream") {
      await cp(join(authoredPublic, entry), join(publicDir, entry), { recursive: true });
    }
  }
  for (const directory of Object.values(snapshot)) {
    const files = join(directory, "public");
    await cp(files, publicDir, { recursive: true, mode: constants.COPYFILE_FICLONE });
  }
  await prefixPublicHtml(publicDir);
  const env = {
    ...process.env,
    ASTRO_DEV_BACKGROUND: "0",
    ZIG_WEB_SNAPSHOT_ARTICLES: snapshot.articles,
    ZIG_WEB_SNAPSHOT_TRANSLATIONS: join(workspace, "translations"),
    ZIG_WEB_SNAPSHOT_PUBLIC: publicDir,
  };
  const translated = await run(
    process.execPath,
    ["scripts/official-translation.mjs", "build"],
    env,
  );
  process.exitCode = translated || (await run("astro", [command, ...args], env));
} finally {
  if (!background || process.exitCode !== 0) await rm(workspace, { recursive: true, force: true });
}
