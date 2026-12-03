import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { defaultLocale, locales, type Locale } from "./locales";
import { editorialFeedPaths } from "./official-feed-paths";
import { mapEmbeddedMedia } from "./official-markup.mjs";
import { isTechnicalArchive } from "./official-page-scope";
import { officialArticleFile } from "./official-snapshot";
import { officialTranslationLocales, translatedOfficialText } from "./official-translations";
import { withBase, withoutBase } from "./site-paths";

interface OfficialPage {
  path: string;
  upstreamPath: string;
  url: string;
  group: string;
  locale: Locale;
  title: string;
  description: string;
  hasHeading: boolean;
  revision: string;
  updated: string;
  file: string;
  englishReference?: true;
}

interface OfficialManifest {
  repository: string;
  revision: string;
  pages: OfficialPage[];
  standardLibraries: { version: string; path: string; url: string }[];
  resourcePaths: string[];
  media: Record<string, string>;
}

const manifest: OfficialManifest = JSON.parse(
  readFileSync(officialArticleFile("manifest.json"), "utf8"),
);
const sourcePages = manifest.pages.filter(({ locale }) => locale === defaultLocale);

export function readOfficialArticle(file: string) {
  return readFile(officialArticleFile("pages", file), "utf8");
}
export const officialPages: OfficialPage[] = [
  ...sourcePages,
  ...sourcePages.flatMap((page): OfficialPage[] => {
    if (page.locale !== defaultLocale) return [];
    const translatedLocales = new Set(officialTranslationLocales(page.path, page.revision));
    return locales
      .filter((locale) => locale !== defaultLocale)
      .flatMap((locale) => {
        if (!translatedLocales.has(locale) && !isTechnicalArchive(page.path)) return [];
        const translated = translatedLocales.has(locale);
        return [
          {
            ...page,
            locale,
            path: `/${locale}${page.path}`,
            title: translated ? translatedOfficialText(page.title, locale) : page.title,
            description: translated ? translatedOfficialText(page.title, locale) : page.description,
            ...(translated ? {} : { englishReference: true as const }),
          },
        ];
      });
  }),
];
export const officialRepository = manifest.repository;
export const officialRevision = manifest.revision;
export const officialStandardLibraries = manifest.standardLibraries;
export const officialViewerPaths = new Set([
  "/perf/",
  ...officialStandardLibraries.map(({ path }) => path),
]);

const paths = new Map(sourcePages.map((page) => [page.upstreamPath, page.path]));
for (const page of sourcePages) {
  if (!page.upstreamPath.startsWith("/learn/")) continue;
  const suffix = page.upstreamPath.slice("/learn/".length);
  if (!suffix) {
    paths.set(page.upstreamPath, "/learn/");
    continue;
  }
  if (suffix === "getting-started/") {
    paths.set(page.upstreamPath, "/learn/getting-started/");
    continue;
  }
  const intro = `/intro/${suffix}`;
  const canonical = paths.get(intro) ?? paths.get(intro.replace(/\/$/, ""));
  if (canonical) paths.set(page.upstreamPath, canonical);
}
for (const page of sourcePages) {
  paths.set(page.path, page.path);
  if (!page.path.startsWith("/official/learn/")) continue;
  const suffix = page.path.slice("/official/learn/".length);
  const target =
    suffix === ""
      ? "/learn/"
      : suffix === "getting-started/"
        ? "/learn/getting-started/"
        : (paths.get(`/intro/${suffix}`) ?? paths.get(`/intro/${suffix}`.replace(/\/$/, "")));
  if (target) paths.set(page.path, target);
}
for (const { path } of officialStandardLibraries) paths.set(path, path);
for (const path of manifest.resourcePaths) paths.set(path, path);
paths.set("/documentation/", "/documentation/master/");
paths.set("/perf/", "/perf/");
const groups = new Map<string, OfficialPage[]>();
const groupsByPath = new Map<string, string>();
for (const page of officialPages) {
  groupsByPath.set(page.path, page.group);
  const group = groups.get(page.group);
  if (group) group.push(page);
  else groups.set(page.group, [page]);
}

export function officialVersions(group: string) {
  return groups.get(group) ?? [];
}

export function localizeOfficialPath(href: string, locale: Locale) {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const url = new URL(href, "https://ziglang.org");
  const viewerPath = url.pathname.replace(/^\/[a-z]{2}-[A-Z]{2}\//, "/");
  if (officialViewerPaths.has(viewerPath) || editorialFeedPaths.has(viewerPath)) {
    const prefix = locale === defaultLocale ? "" : `/${locale}`;
    return prefix + viewerPath + url.search + url.hash;
  }
  const group = groupsByPath.get(url.pathname);
  if (!group) return href;
  const variant = officialVersions(group).find((page) => page.locale === locale);
  if (!variant) return href;
  return variant.path + url.search + url.hash;
}

function officialPagePath(pathname: string) {
  const url = new URL(pathname, "https://ziglang.org");
  const path = url.pathname.replace(/\/index\.html$/, "/");
  const prefixed = path.match(/^\/([a-z]{2}-[A-Z]{2})(\/.*)?$/);
  const canonical =
    prefixed && locales.includes(prefixed[1] as Locale) ? (prefixed[2] ?? "/") : path;
  const candidates = [canonical, canonical.replace(/\/$/, ""), `${canonical}/`];
  for (const candidate of candidates) {
    const local = paths.get(candidate);
    if (local) return local;
  }
  return undefined;
}

export function officialLinkLocale(href: string) {
  const path = withoutBase(href);
  if (!path.startsWith("/") || path.startsWith("//")) return undefined;
  return locales.find((locale) => path.startsWith(`/${locale}/`)) ?? defaultLocale;
}

export function localOfficialUrl(href: string, locale: Locale = defaultLocale) {
  const url = URL.parse(href);
  if (url?.origin !== "https://ziglang.org") return href;
  const local = officialPagePath(url.pathname);
  if (!local) return href;
  const destination = local + url.search + url.hash;
  return withBase(
    locale === defaultLocale ? destination : localizeOfficialPath(destination, locale),
  );
}

export function localizeOfficialArticle(html: string, locale: Locale) {
  const fragment = parseFragment(html);
  mapEmbeddedMedia(fragment, (url: string) => {
    const local = manifest.media[url];
    if (!local) throw new Error(`Embedded media missing from official snapshot: ${url}`);
    return withBase(local);
  });
  const localize = (href: string) => {
    const url = URL.parse(href);
    let pathname: string;
    let suffix = "";
    if (url?.origin === "https://ziglang.org") {
      pathname = url.pathname;
      suffix = url.search + url.hash;
    } else if (href.startsWith("/") && !href.startsWith("//")) {
      const parsed = new URL(href, "https://ziglang.org");
      pathname = parsed.pathname;
      suffix = parsed.search + parsed.hash;
    } else {
      return href;
    }
    const local = officialPagePath(pathname);
    if (!local) return href;
    const destination = local + suffix;
    return withBase(
      locale === defaultLocale ? destination : localizeOfficialPath(destination, locale),
    );
  };
  const visit = (node: DefaultTreeAdapterTypes.Node) => {
    if ("attrs" in node) {
      const href = node.attrs.find(({ name }) => name === "href");
      if (href) href.value = localize(href.value);
    }
    if ("childNodes" in node) for (const child of node.childNodes) visit(child);
  };
  visit(fragment);
  return serialize(fragment);
}

export const officialSourceLabels: Record<Locale, string> = {
  en: "Official source",
  "zh-CN": "官网原文",
};
