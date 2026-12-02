import { readFile, readdir } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import { checkOfficialSite } from "./verify-official-site.mjs";
import { readSiteOrigin } from "./site-url.mjs";

const dist = resolve(
  process.env.ZIG_WEB_SNAPSHOT_DIST ?? resolve(import.meta.dirname, "..", "dist"),
);
const feedNames = new Set(["index.xml", "rss.xml"]);
const textExtensions = new Set([".html", ".md", ".txt", ".xml"]);
const maxPrinted = 10;

const label = (name) => `dist/${name}`;
const readText = (name) => readFile(join(dist, name), "utf8").catch(() => "");
const isOnOrigin = (value, origin) => value?.startsWith(`${origin}/`) === true;

const parseAttributes = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]),
  );

async function checkCanonical(origin) {
  const canonical = `<link rel="canonical" href="${origin}/">`;
  const html = await readText("index.html");
  return html.includes(canonical) ? [] : [`${label("index.html")}: missing ${canonical}`];
}

async function checkAlternates(origin) {
  const html = await readText("index.html");
  return (html.match(/<link\b[^>]*>/g) ?? [])
    .map(parseAttributes)
    .filter(({ rel, hreflang }) => rel === "alternate" && hreflang !== undefined)
    .filter(({ href }) => !isOnOrigin(href, origin))
    .map(
      ({ hreflang, href }) =>
        `${label("index.html")}: hreflang ${hreflang} href ${href ?? "(none)"} is not on ${origin}`,
    );
}

async function checkFeeds(origin, names) {
  const failures = [];
  for (const name of names.filter((path) => feedNames.has(basename(path)))) {
    const xml = await readText(name);
    const channelLink = xml.split("<item>")[0].match(/<link>([^<]*)<\/link>/)?.[1];
    if (xml.includes("localhost")) failures.push(`${label(name)}: contains localhost`);
    if (!isOnOrigin(channelLink, origin)) {
      failures.push(`${label(name)}: channel link ${channelLink ?? "(none)"} is not on ${origin}`);
    }
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const itemLink = item.match(/<link>([^<]*)<\/link>/)?.[1];
      if (!isOnOrigin(itemLink, origin)) {
        failures.push(`${label(name)}: item link ${itemLink ?? "(none)"} is not on ${origin}`);
      }
    }
  }
  return failures;
}

async function checkSitemaps(origin, names) {
  const failures = names.includes("sitemap-index.xml")
    ? []
    : [`${label("sitemap-index.xml")}: missing`];
  for (const name of names.filter((path) => /^sitemap-[^/]+\.xml$/.test(path))) {
    const xml = await readText(name);
    for (const [, loc] of xml.matchAll(/<loc>([^<]*)<\/loc>/g)) {
      if (!isOnOrigin(loc, origin))
        failures.push(`${label(name)}: <loc> ${loc} is not on ${origin}`);
    }
  }
  return failures;
}

async function checkLlms(names) {
  const manifest = await readFile(resolve(import.meta.dirname, "..", "package.json"), "utf8").catch(
    () => "",
  );
  if (!manifest.includes("astro-llms-md")) return [];
  return ["llms.txt", "llms-full.txt"]
    .filter((name) => !names.includes(name))
    .map((name) => `${label(name)}: missing`);
}

async function checkLocalhost(names) {
  const failures = [];
  for (const name of names.filter((path) => textExtensions.has(extname(path)))) {
    if ((await readText(name)).includes("localhost:4321")) {
      failures.push(`${label(name)}: contains localhost:4321`);
    }
  }
  return failures;
}

async function verifyBuild(origin) {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true }).catch(() => []);
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)));
  const groups = [
    await checkCanonical(origin),
    await checkAlternates(origin),
    await checkFeeds(origin, names),
    await checkSitemaps(origin, names),
    await checkLlms(names),
    await checkLocalhost(names),
    await checkOfficialSite(dist, names, origin),
  ];
  const failures = groups.flat();

  if (failures.length === 0) {
    console.log(`verify:build passed for ${origin}`);
    return;
  }

  const firstProblems = groups.flatMap((group) => group.slice(0, 1));
  const otherProblems = groups.flatMap((group) => group.slice(1));
  const shown = [...firstProblems, ...otherProblems].slice(0, maxPrinted);
  console.error(`verify:build failed for ${origin} with ${failures.length} problems:`);
  for (const failure of shown) console.error(`- ${failure}`);
  if (failures.length > shown.length) {
    console.error(`- ...and ${failures.length - shown.length} more`);
  }
  process.exitCode = 1;
}

const { origin, error } = readSiteOrigin(process.env.SITE_URL);

if (error) {
  console.error(error);
  process.exitCode = 1;
} else {
  await verifyBuild(origin);
}
