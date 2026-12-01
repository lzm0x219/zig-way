import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isTechnicalArchive } from "../src/lib/official-page-scope.ts";
import { articleTranslationKeys } from "../src/lib/official-translation-markup.ts";
import { translatedLocales } from "../src/lib/locales.ts";

const input = "src/content/official";
const sourceDirectory = "src/content/official-locales";
const output = "src/content/official-translations";
const workspace = "output/official-translations";
const command = process.argv[2];
const allSources = process.argv.includes("--all");
if (!["export", "build", "check", "check-all"].includes(command)) {
  throw new Error("Choose export, build, check, or check-all.");
}

const manifest = JSON.parse(await readFile(join(input, "manifest.json"), "utf8"));
const newestReference = manifest.standardLibraries
  .find(({ version }) => version !== "master")
  ?.path.replace(/std\/$/, "");
const entries = manifest.pages.filter(({ locale }) => locale === "en");

function priority({ path }) {
  if (
    ["/community/", "/code-of-conduct/", "/news/", "/devlog/", "/intro/platform-support/"].includes(
      path,
    )
  )
    return 0;
  if (path === newestReference || path === "/documentation/master/") return 1;
  if (/^\/(?:intro|news|devlog|zsf)\//.test(path)) return 2;
  if (path.startsWith("/official/")) return 3;
  if (path.startsWith("/documentation/")) return 4;
  return 5;
}

const sources = entries.sort((a, b) => priority(a) - priority(b));
const pages = [];
const queues = new Map(translatedLocales.map((locale) => [locale, new Set()]));
for (const source of sources) {
  const markup = await readFile(join(input, "pages", source.file), "utf8");
  const keys = [...articleTranslationKeys(markup, [source.title])];
  pages.push({ path: source.path, revision: source.revision, keys });
  if (command !== "export" || allSources || !isTechnicalArchive(source.path)) {
    for (const queue of queues.values()) {
      for (const key of keys) queue.add(key);
    }
  }
}

async function readJsonOrEmpty(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

if (command === "export") await mkdir(workspace, { recursive: true });
if (command === "build") await mkdir(output, { recursive: true });
for (const [locale, keys] of queues) {
  const target = join(output, `${locale}.json`);
  const authored = await readJsonOrEmpty(join(sourceDirectory, `${locale}.json`));
  const units = new Map(Object.entries(authored));
  if (command === "export") {
    const queue = [...keys].filter((key) => !units.has(key));
    await writeFile(join(workspace, `${locale}.queue.json`), JSON.stringify(queue) + "\n");
    console.log(
      `${locale} ${queue.length} untranslated segments (${allSources ? "all sources" : "editorial content"})`,
    );
  } else if (command === "check" || command === "check-all") {
    const existing = await readJsonOrEmpty(target);
    const scope =
      command === "check-all" ? pages : pages.filter(({ path }) => !isTechnicalArchive(path));
    const scopeKeys = new Set(scope.flatMap(({ keys: pageKeys }) => pageKeys));
    const missing = [...scopeKeys].filter((key) => !units.has(key));
    const missingPages = scope.filter(
      ({ path, revision, keys: pageKeys }) =>
        existing.pages?.[path] !== revision || pageKeys.some((key) => !units.has(key)),
    );
    const scopeLabel =
      command === "check-all" ? "all sources" : "editorial content, excluding technical archives";
    console.log(
      `${locale} ${missing.length} missing segments, ${missingPages.length} incomplete pages (${scopeLabel})`,
    );
    if (missing.length || missingPages.length) {
      process.exitCode = 1;
      console.error(
        missingPages
          .slice(0, 5)
          .map(({ path }) => path)
          .join(", "),
      );
    }
  } else {
    for (const [key, value] of units) {
      if (typeof value !== "string" || !value.trim())
        throw new Error(`Empty translation for ${locale}: ${key}`);
    }
    const completed = Object.fromEntries(
      pages.flatMap(({ path, revision, keys }) => {
        return keys.every((key) => units.has(key)) ? [[path, revision]] : [];
      }),
    );
    await writeFile(target + ".next", JSON.stringify({ locale, pages: completed }, null, 2) + "\n");
    await rename(target + ".next", target);
    console.log(
      `${locale} ${Object.keys(completed).length} complete pages, ${units.size} authored translations`,
    );
  }
}

if (command === "build") {
  const activeLocales = new Set(translatedLocales);
  for (const entry of await readdir(output, { withFileTypes: true })) {
    const match = /^([a-z]{2,3}(?:-[a-z0-9]{2,8})*)\.json$/i.exec(entry.name);
    if (entry.isFile() && match && !activeLocales.has(match[1])) {
      await unlink(join(output, entry.name));
    }
  }
}
