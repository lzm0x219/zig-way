import { readFile, readdir } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import { checkOfficialSite } from "./verify-official-site.mjs";
import { readSiteBase } from "./site-base.mjs";
import { readSiteOrigin } from "./site-url.mjs";

const dist = resolve(
  process.env.ZIG_WEB_SNAPSHOT_DIST ?? resolve(import.meta.dirname, "..", "dist"),
);
const feedNames = new Set(["index.xml", "rss.xml"]);
const textExtensions = new Set([".html", ".md", ".txt", ".xml"]);
const maxPrinted = 10;
const base = readSiteBase(process.env.SITE_BASE);

const label = (name) => `dist/${name}`;
const readText = (name) => readFile(join(dist, name), "utf8").catch(() => "");
const isOnSite = (value, siteRoot) => value?.startsWith(siteRoot) === true;

const parseAttributes = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]),
  );

async function checkCanonical(siteRoot) {
  const canonical = `<link rel="canonical" href="${siteRoot}">`;
  const html = await readText("index.html");
  return html.includes(canonical) ? [] : [`${label("index.html")}: missing ${canonical}`];
}

async function checkAlternates(siteRoot) {
  const html = await readText("index.html");
  return (html.match(/<link\b[^>]*>/g) ?? [])
    .map(parseAttributes)
    .filter(({ rel, hreflang }) => rel === "alternate" && hreflang !== undefined)
    .filter(({ href }) => !isOnSite(href, siteRoot))
    .map(
      ({ hreflang, href }) =>
        `${label("index.html")}: hreflang ${hreflang} href ${href ?? "(none)"} is not on ${siteRoot}`,
    );
}

async function checkFeeds(siteRoot, names) {
  const failures = [];
  for (const name of names.filter((path) => feedNames.has(basename(path)))) {
    const xml = await readText(name);
    const channelLink = xml.split("<item>")[0].match(/<link>([^<]*)<\/link>/)?.[1];
    if (xml.includes("localhost")) failures.push(`${label(name)}: contains localhost`);
    if (!isOnSite(channelLink, siteRoot)) {
      failures.push(
        `${label(name)}: channel link ${channelLink ?? "(none)"} is not on ${siteRoot}`,
      );
    }
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const itemLink = item.match(/<link>([^<]*)<\/link>/)?.[1];
      if (!isOnSite(itemLink, siteRoot)) {
        failures.push(`${label(name)}: item link ${itemLink ?? "(none)"} is not on ${siteRoot}`);
      }
    }
  }
  return failures;
}

async function checkSitemaps(siteRoot, names) {
  const failures = names.includes("sitemap-index.xml")
    ? []
    : [`${label("sitemap-index.xml")}: missing`];
  for (const name of names.filter((path) => /^sitemap-[^/]+\.xml$/.test(path))) {
    const xml = await readText(name);
    for (const [, loc] of xml.matchAll(/<loc>([^<]*)<\/loc>/g)) {
      if (!isOnSite(loc, siteRoot))
        failures.push(`${label(name)}: <loc> ${loc} is not on ${siteRoot}`);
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

async function checkRootUrls(names) {
  const failures = [];
  const prefix = base === "/" ? "" : base.slice(0, -1);
  const isMissingBase = (value) => {
    if (!value.startsWith("/") || value.startsWith("//")) return false;
    return prefix !== "" && value !== prefix && !value.startsWith(`${prefix}/`);
  };
  for (const name of names.filter((path) => extname(path) === ".html")) {
    const html = await readText(name);
    for (const [, attribute, quote, value] of html.matchAll(
      /\b(href|src|poster|action)=(["'])(\/(?!\/)[^"']*)\2/g,
    )) {
      if (isMissingBase(value))
        failures.push(`${label(name)}: ${attribute} ${quote}${value}${quote}`);
    }
    for (const [, quote, value] of html.matchAll(/\bsrcset=(["'])([^"']*)\1/g)) {
      for (const entry of value.split(",")) {
        const url = entry.trim().split(/\s+/, 1)[0];
        if (isMissingBase(url))
          failures.push(`${label(name)}: srcset entry ${quote}${url}${quote}`);
      }
    }
  }
  return failures;
}

async function verifyBuild(origin) {
  const siteRoot = new URL(base, origin).href;
  const entries = await readdir(dist, { recursive: true, withFileTypes: true }).catch(() => []);
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)));
  const groups = [
    await checkCanonical(siteRoot),
    await checkAlternates(siteRoot),
    await checkFeeds(siteRoot, names),
    await checkSitemaps(siteRoot, names),
    await checkLlms(names),
    await checkLocalhost(names),
    await checkRootUrls(names),
    await checkOfficialSite(dist, names, origin, base),
  ];
  const failures = groups.flat();

  if (failures.length === 0) {
    console.log(`verify:build passed for ${siteRoot}`);
    return;
  }

  const firstProblems = groups.flatMap((group) => group.slice(0, 1));
  const otherProblems = groups.flatMap((group) => group.slice(1));
  const shown = [...firstProblems, ...otherProblems].slice(0, maxPrinted);
  console.error(`verify:build failed for ${siteRoot} with ${failures.length} problems:`);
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
