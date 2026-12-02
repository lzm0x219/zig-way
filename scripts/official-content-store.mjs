import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { downloadOfficialFile } from "./official-download.mjs";

export const root = resolve(import.meta.dirname, "..");
export const lockPath = join(root, "src", "content", "official", "content.lock.json");
export const partNames = ["articles", "assets"];

const indexFile = ".contents.json";
const digestPattern = /^[0-9a-f]{64}$/;
const releaseRepository = process.env.ZIG_WEB_CONTENT_REPOSITORY ?? "lzm0x219/zig-web";
const releaseTag = process.env.ZIG_WEB_CONTENT_RELEASE ?? "official-content-2c3df3e8af";

export function cacheDirectory() {
  return resolve(process.env.ZIG_WEB_OFFICIAL_CONTENT ?? join(root, ".cache", "official"));
}

export function activeLockPath() {
  return resolve(process.env.ZIG_WEB_CONTENT_LOCK ?? lockPath);
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function sha256(data) {
  return createHash("sha256").update(data).digest("hex");
}

export function pageFileName(path) {
  return (
    (path
      .split("/")
      .map((segment) => segment.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, ""))
      .filter(Boolean)
      .join("/")
      .replace(/\.html$/, "") || "index") + ".html"
  );
}

export async function replaceFile(path, data) {
  const parent = dirname(path);
  await mkdir(parent, { recursive: true });
  const temporary = await mkdtemp(join(parent, ".write-"));
  try {
    const file = join(temporary, "file");
    await writeFile(file, data);
    await rename(file, path);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

export async function readSnapshotLock(path = activeLockPath()) {
  const lock = await readJson(path);
  if (
    lock.version !== 2 ||
    !/^[0-9a-f]{40}$/.test(lock.sourceRevision) ||
    !/^[\w.-]+\/[\w.-]+$/.test(lock.repository) ||
    !/^[\w.-]+$/.test(lock.release) ||
    !partNames.every((name) => {
      const part = lock[name];
      return (
        part &&
        digestPattern.test(part.sha256) &&
        digestPattern.test(part.indexSha256) &&
        Number.isSafeInteger(part.bytes) &&
        part.bytes > 0
      );
    })
  ) {
    throw new Error(`Invalid official snapshot lock: ${path}`);
  }
  return lock;
}

export function archiveName(name, part) {
  return `official-${name}-${part.sha256}.tar.gz`;
}

export function archiveUrl(lock, name) {
  return `https://github.com/${lock.repository}/releases/download/${lock.release}/${archiveName(name, lock[name])}`;
}

async function fileList(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .flatMap((entry) => {
      if (entry.isDirectory()) return [];
      if (!entry.isFile()) throw new Error(`Unexpected snapshot entry: ${entry.name}`);
      return [join(entry.parentPath, entry.name).slice(directory.length + 1)];
    })
    .sort();
}

function tarEntry(path, data) {
  const blockSize = 512;
  const header = Buffer.alloc(blockSize);
  const fitsName = Buffer.byteLength(path) <= 100;
  const split = path.lastIndexOf("/", 155);
  const name = fitsName ? path : path.slice(split + 1);
  const prefix = fitsName ? "" : path.slice(0, split);
  if (
    (!fitsName && split === -1) ||
    Buffer.byteLength(name) > 100 ||
    Buffer.byteLength(prefix) > 155
  )
    throw new Error(`Official content archive path is too long: ${path}`);

  const octal = (value, width) => value.toString(8).padStart(width - 1, "0") + "\0";
  header.write(name, 0, 100);
  header.write(octal(0o644, 8), 100);
  header.write(octal(0, 8), 108);
  header.write(octal(0, 8), 116);
  header.write(octal(data.length, 12), 124);
  header.write(octal(0, 12), 136);
  header.fill(32, 148, 156);
  header.write("0", 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  header.write(prefix, 345, 155);
  const checksum = header.reduce((sum, byte) => sum + byte, 0);
  header.write(octal(checksum, 7) + " ", 148);
  return [header, data, Buffer.alloc((blockSize - (data.length % blockSize)) % blockSize)];
}

async function packPart(name, candidate) {
  const directory = join(candidate, name);
  const entries = [];
  const files = [];
  for (const path of await fileList(directory)) {
    if (path === indexFile || path.includes("\\"))
      throw new Error(`Unexpected snapshot path: ${path}`);
    const contents = await readFile(join(directory, path));
    entries.push(...tarEntry(path, contents));
    files.push([path, sha256(contents)]);
  }
  const index = Buffer.from(JSON.stringify(files) + "\n");
  entries.push(...tarEntry(indexFile, index), Buffer.alloc(1024));
  const data = gzipSync(Buffer.concat(entries), { level: 9 });
  data[9] = 255;
  const part = { sha256: sha256(data), bytes: data.length, indexSha256: sha256(index) };
  await writeFile(join(candidate, archiveName(name, part)), data);
  return part;
}

export async function packCandidate(candidate, sourceRevision) {
  const lock = { version: 2, sourceRevision, repository: releaseRepository, release: releaseTag };
  for (const name of partNames) lock[name] = await packPart(name, candidate);
  await replaceFile(join(candidate, "content.lock.json"), JSON.stringify(lock, null, 2) + "\n");
  return lock;
}

async function verifyPart(directory, part) {
  const index = await readFile(join(directory, indexFile));
  if (sha256(index) !== part.indexSha256) throw new Error("Official snapshot inventory changed.");
  const inventory = new Map(JSON.parse(index.toString("utf8")));
  const paths = (await fileList(directory)).filter((path) => path !== indexFile);
  if (paths.length !== inventory.size) throw new Error("Official snapshot file count changed.");
  for (const path of paths) {
    if (sha256(await readFile(join(directory, path))) !== inventory.get(path))
      throw new Error(`Official snapshot file failed validation: ${path}`);
  }
}

export function verifyArchive(data, name, part) {
  if (data.length !== part.bytes || sha256(data) !== part.sha256)
    throw new Error(`Official snapshot archive failed validation: ${name}`);
}

async function verifiedArchive(path, name, part) {
  const data = await readFile(path);
  verifyArchive(data, name, part);
  return data;
}

async function preparePart(lock, name, { download, archives }) {
  const part = lock[name];
  const parts = join(cacheDirectory(), "parts");
  const pointer = join(parts, part.sha256);
  const installed = await realpath(pointer).catch(() => undefined);
  if (
    installed &&
    (await verifyPart(installed, part)
      .then(() => true)
      .catch(() => false))
  ) {
    return installed;
  }

  const file = archiveName(name, part);
  const local = join(cacheDirectory(), "archives", file);
  let data = archives
    ? await verifiedArchive(join(archives, file), name, part)
    : await verifiedArchive(local, name, part).catch(() => undefined);
  if (!data) {
    if (!download) throw new Error(`Missing verified official ${name}. Run pnpm content:fetch.`);
    console.log(`Downloading ${file}…`);
    data = await downloadOfficialFile(archiveUrl(lock, name));
    verifyArchive(data, name, part);
  }

  await mkdir(parts, { recursive: true });
  const temporary = await mkdtemp(join(parts, ".install-"));
  const directory = join(temporary, "files");
  try {
    const archive = join(temporary, "archive.tar.gz");
    await mkdir(directory);
    await writeFile(archive, data);
    execFileSync("tar", ["-xzf", archive, "-C", directory]);
    await verifyPart(directory, part);
    const ready = await realpath(directory);
    await rm(archive);
    await replaceFile(local, data);
    const link = join(temporary, "link");
    await symlink(join(basename(temporary), "files"), link, "dir");
    await rename(link, pointer);
    return ready;
  } catch (error) {
    await rm(temporary, { recursive: true, force: true });
    throw error;
  }
}

export async function prepareSnapshot(lock, options = {}) {
  const snapshot = {};
  for (const name of partNames) snapshot[name] = await preparePart(lock, name, options);
  return snapshot;
}

export async function prepareArticles() {
  if (process.env.ZIG_WEB_SNAPSHOT_ARTICLES) return process.env.ZIG_WEB_SNAPSHOT_ARTICLES;
  return preparePart(await readSnapshotLock(), "articles", {});
}
