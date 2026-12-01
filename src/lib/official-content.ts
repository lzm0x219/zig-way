import manifest from "../content/official/manifest.json";
import { defaultLocale, locales, type Locale } from "./locales";
import { editorialFeedPaths } from "./official-feed-paths";
import { isTechnicalArchive } from "./official-page-scope";
import { officialTranslationLocales, translatedOfficialText } from "./official-translations";

type OfficialPage = (typeof manifest.pages)[number] & {
  locale: Locale;
  englishReference?: true;
};

const sourcePages = manifest.pages.filter(
  ({ locale }) => locale === defaultLocale,
) as OfficialPage[];
const pageMarkup = import.meta.glob<string>("../content/official/pages/*.html", {
  eager: true,
  import: "default",
  query: "?raw",
});
const pageAnchors = new Map(
  sourcePages.map((page) => {
    const markup = pageMarkup[`../content/official/pages/${page.file}`] ?? "";
    const anchors = new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
    return [page.path, anchors];
  }),
);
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
  const requestedAnchor = decodeURIComponent(url.hash.slice(1));
  if (requestedAnchor && !pageAnchors.get(variant.path)?.has(requestedAnchor)) {
    const source = officialVersions(group).find((page) => page.locale === defaultLocale);
    if (source && pageAnchors.get(source.path)?.has(requestedAnchor)) {
      return source.path + url.search + url.hash;
    }
  }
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
  if (!href.startsWith("/") || href.startsWith("//")) return undefined;
  return locales.find((locale) => href.startsWith(`/${locale}/`)) ?? defaultLocale;
}

export function localOfficialUrl(href: string, locale: Locale = defaultLocale) {
  const url = URL.parse(href);
  if (url?.origin !== "https://ziglang.org") return href;
  const local = officialPagePath(url.pathname);
  if (!local) return href;
  const destination = local + url.search + url.hash;
  return locale === defaultLocale ? destination : localizeOfficialPath(destination, locale);
}

export function localizeOfficialArticle(html: string, locale: Locale) {
  return html.replace(/ href="([^"]+)"/g, (match, href: string) => {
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
      return match;
    }
    const local = officialPagePath(pathname);
    if (!local) return match;
    const destination = local + suffix;
    return ` href="${locale === defaultLocale ? destination : localizeOfficialPath(destination, locale)}"`;
  });
}

export const officialSourceLabels: Record<Locale, string> = {
  en: "Official source",
  "zh-CN": "官网原文",
};
