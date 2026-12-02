import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  archiveName,
  cacheDirectory,
  lockPath,
  partNames,
  prepareSnapshot,
  readJson,
  readSnapshotLock,
  replaceFile,
  root,
  verifyArchive,
} from "./official-content-store.mjs";

function ghRelease(lock, command, ...args) {
  return execFileSync(
    "gh",
    ["release", command, lock.release, "--repo", lock.repository, ...args],
    {
      encoding: "utf8",
    },
  );
}

function releasedAssets(lock) {
  const release = JSON.parse(ghRelease(lock, "view", "--json", "isDraft,assets"));
  if (release.isDraft) throw new Error("The content release must already be public.");
  return new Map(release.assets.map((asset) => [asset.name, asset]));
}

async function validateCandidate(candidate, lock, candidateLockPath) {
  for (const name of partNames) {
    const part = lock[name];
    verifyArchive(await readFile(join(candidate, archiveName(name, part))), name, part);
  }
  const snapshot = await prepareSnapshot(lock, { archives: candidate });
  const manifest = await readJson(join(snapshot.articles, "manifest.json"));
  if (manifest.revision !== lock.sourceRevision)
    throw new Error("Snapshot source revision changed.");

  const cache = cacheDirectory();
  await mkdir(cache, { recursive: true });
  const preview = await mkdtemp(join(cache, ".preview-"));
  try {
    const env = {
      ...process.env,
      SITE_URL: process.env.SITE_URL || "https://zig-web.example.org",
      ZIG_WEB_CONTENT_LOCK: candidateLockPath,
      ZIG_WEB_SNAPSHOT_ARTICLES: snapshot.articles,
      ZIG_WEB_SNAPSHOT_DIST: join(preview, "site"),
    };
    const run = (file, args) => execFileSync(file, args, { cwd: root, env, stdio: "inherit" });
    run(process.execPath, ["scripts/official-translation.mjs", "check"]);
    run("pnpm", ["build"]);
    run("pnpm", ["verify:build"]);
  } finally {
    await rm(preview, { recursive: true, force: true });
  }
}

async function assertActiveSnapshot(target, previous) {
  if (!previous.equals(await readFile(target)))
    throw new Error("Active snapshot changed during publication.");
}

async function activateSnapshot(target, previous, next) {
  const guard = target + ".activating";
  try {
    await mkdir(guard);
  } catch (error) {
    if (error.code === "EEXIST")
      throw new Error(`Official snapshot activation is locked: ${guard}`, { cause: error });
    throw error;
  }
  try {
    await assertActiveSnapshot(target, previous);
    if (!previous.equals(next)) await replaceFile(target, next);
  } finally {
    await rmdir(guard);
  }
}

export async function publishSnapshot(candidate, lock, target, { validate, assets, upload }) {
  const previous = await readFile(target);
  await validate?.();
  await assertActiveSnapshot(target, previous);
  const next = Buffer.from(JSON.stringify(lock, null, 2) + "\n");
  const publications = partNames.map((name) => {
    const part = lock[name];
    return { file: archiveName(name, part), part };
  });
  let existing = await assets();
  for (const { file } of publications) {
    if (!existing.has(file)) await upload(join(candidate, file));
  }
  existing = await assets();
  for (const { file, part } of publications) {
    const asset = existing.get(file);
    if (asset?.digest !== `sha256:${part.sha256}` || asset?.size !== part.bytes) {
      throw new Error(`Published official archive failed verification: ${file}`);
    }
  }
  await activateSnapshot(target, previous, next);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const paths = args.filter((arg) => arg !== "--check");
  if (paths.length !== 1)
    throw new Error("Usage: pnpm content:publish [--check] <candidate-directory>");
  const candidate = resolve(paths[0]);
  const candidateLockPath = join(candidate, "content.lock.json");
  const lock = await readSnapshotLock(candidateLockPath);
  const validate = () => validateCandidate(candidate, lock, candidateLockPath);
  if (args.includes("--check")) {
    await validate();
  } else {
    await publishSnapshot(candidate, lock, lockPath, {
      validate,
      assets: () => releasedAssets(lock),
      upload: (file) => ghRelease(lock, "upload", file),
    });
    console.log(`Activated official snapshot ${lock.sourceRevision}`);
  }
}
