import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "parse5";
import { mapEmbeddedMedia, markupIds, visitMarkup } from "../src/lib/official-markup.mjs";
import { translatedLocales } from "../src/lib/locales.ts";
import { prepareArticles, readJson } from "./official-content-store.mjs";

export async function checkOfficialSite(dist, files, origin, base = "/") {
  const manifest = await readJson(join(await prepareArticles(), "manifest.json"));
  const names = new Set(files);
  const documents = new Map();
  const anchors = new Map();
  const failures = [];
  const viewers = new Set(["/perf/", ...manifest.standardLibraries.map(({ path }) => path)]);
  const basePrefix = base === "/" ? "" : base.slice(0, -1);

  const withBase = (path) => `${basePrefix}${path}`;
  const withoutBase = (pathname) => {
    if (!pathname.startsWith(basePrefix)) return undefined;
    const local = pathname.slice(basePrefix.length);
    return local || "/";
  };

  function publicFile(pathname) {
    const local = withoutBase(pathname);
    if (local === undefined) return undefined;
    const path = decodeURIComponent(local.replace(/^\//, ""));
    for (const file of [path, path.replace(/\/$/, "") + "/index.html"]) {
      if (names.has(file)) return file;
    }
    if (local === "/" && names.has("index.html")) return "index.html";
    return undefined;
  }

  function document(file) {
    if (!documents.has(file)) {
      documents.set(
        file,
        readFile(join(dist, file), "utf8").then((html) => parse(html)),
      );
    }
    return documents.get(file);
  }

  for (const { path } of manifest.pages) {
    const routes = [path, ...translatedLocales.map((locale) => `/${locale}${path}`)].map(withBase);
    for (const route of routes) {
      const file = publicFile(route);
      if (!file) {
        failures.push(`${route}: missing page`);
        continue;
      }
      const doc = await document(file);
      const links = [];
      const pageUrl = new URL(route, origin);
      visitMarkup(doc, (node) => {
        if (!node.attrs?.some(({ name }) => name === "data-article-body")) return;
        visitMarkup(node, (element) => {
          if (element.tagName !== "a") return;
          const href = element.attrs.find(({ name }) => name === "href")?.value;
          if (href) links.push(href);
        });
        mapEmbeddedMedia(node, (media) => {
          const url = new URL(media, pageUrl);
          if (url.origin !== origin || !publicFile(url.pathname)) {
            failures.push(`${route}: missing local media ${media}`);
          }
          return media;
        });
      });
      for (const href of new Set(links)) {
        try {
          const url = new URL(href, pageUrl);
          if (url.origin !== origin) continue;
          const target = publicFile(url.pathname);
          const anchor = decodeURIComponent(url.hash.slice(1));
          const localPath = withoutBase(url.pathname);
          if (!target) failures.push(`${route}: missing local link ${href}`);
          else if (
            anchor &&
            target.endsWith(".html") &&
            localPath !== undefined &&
            !viewers.has(localPath.replace(/^\/[a-z]{2}-[A-Z]{2}(?=\/)/, ""))
          ) {
            if (!anchors.has(target)) anchors.set(target, markupIds(await document(target)));
            if (!anchors.get(target).has(anchor)) failures.push(`${route}: missing anchor ${href}`);
          }
        } catch {
          failures.push(`${route}: invalid link ${href}`);
        }
      }
    }
  }

  const viewerPaths = manifest.standardLibraries.map(({ version }) => `/upstream/std/${version}/`);
  for (const viewer of [...viewerPaths, "/upstream/perf/"]) {
    if (!publicFile(withBase(viewer))) failures.push(`${viewer}: missing viewer`);
  }
  for (const path of Object.values(manifest.media)) {
    if (!publicFile(withBase(path))) failures.push(`${path}: missing published media`);
  }
  return failures;
}
