import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { setGlobalProxyFromEnv } from "node:http";
import { dirname, join, resolve } from "node:path";
import { defaultTreeAdapter, parse, parseFragment, serialize } from "parse5";
import { markupIds } from "../src/lib/official-markup.mjs";
import { archiveFinancialCharts } from "./official-financial-charts.mjs";
import {
  packCandidate,
  pageFileName,
  prepareArticles,
  readJson,
  root,
} from "./official-content-store.mjs";
import { snapshotMedia } from "./official-media.mjs";
import { syncUpstreamAssets } from "./sync-upstream-assets.mjs";

const origin = "https://ziglang.org";
const repository = "https://codeberg.org/ziglang/ziglang.org";
const api = "https://codeberg.org/api/v1/repos/ziglang/ziglang.org";
const cacheDirectory = process.env.ZIG_WEB_OFFICIAL_CACHE;
const cachedRevision = process.env.ZIG_WEB_OFFICIAL_REVISION;
const supplementalPaths = JSON.parse(
  await readFile(new URL("./official-extra-routes.json", import.meta.url), "utf8"),
);
const resourcePaths = [
  "/download/index.json",
  "/news/index.xml",
  "/devlog/index.xml",
  "/zsf/meeting-minutes/index.xml",
  "/funding.json",
  "/.well-known/funding-manifest-urls",
];
const feedPaths = resourcePaths.filter((path) => path.endsWith(".xml"));

const tags = new Set(
  "a abbr address article aside audio b blockquote br caption cite code col colgroup dd del details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd li mark nav ol p picture pre q s samp section small source span strong sub summary sup table tbody td th thead tfoot time tr u ul var video".split(
    " ",
  ),
);
const discarded = new Set([
  "script",
  "style",
  "link",
  "meta",
  "noscript",
  "object",
  "embed",
  "template",
  "input",
  "button",
  "select",
]);
const cosmeticAttributes = new Set([
  "align",
  "bgcolor",
  "border",
  "cellpadding",
  "cellspacing",
  "color",
  "face",
  "frameborder",
  "marginheight",
  "marginwidth",
  "style",
  "valign",
]);
const issues = [];
const reportIssue = (path, kind, value) => issues.push({ path, kind, value });
const attributes = new Set(
  "id title lang dir alt width height colspan rowspan scope headers abbr start reversed value datetime open controls muted loop playsinline loading decoding type sizes media aria-label aria-labelledby aria-describedby aria-hidden role".split(
    " ",
  ),
);
const htmlNamespace = "http://www.w3.org/1999/xhtml";

const relocatedAnchors = new Map([
  ["/documentation/master/#Build-Mode", "/documentation/master/#Optimization-Mode"],
  ["/documentation/master/#Debug", "/documentation/master/#debug"],
  ["/documentation/master/#ReleaseSafe", "/documentation/master/#safe"],
  ["/documentation/master/#ReleaseFast", "/documentation/master/#fast"],
  ["/documentation/master/#ReleaseSmall", "/documentation/master/#small"],
  ["/documentation/master/#Undefined-Behavior", "/documentation/master/#Illegal-Behavior"],
  ["/documentation/master/#cImport", "/documentation/0.16.0/#cImport"],
  ["/documentation/0.2.0/#builtin-tagName", "/documentation/0.2.0/#tagName"],
  ["/documentation/0.2.0/#builtin-TagType", "/documentation/0.2.0/#TagType"],
  ["/documentation/0.2.0/#builtin-noInlineCall", "/documentation/0.2.0/#noInlineCall"],
  [
    "/documentation/0.11.0/#Reuslt-Location-Semantics",
    "/documentation/0.11.0/#Result-Location-Semantics",
  ],
  ["/zsf/#mission-statement", "/zsf/#mission"],
  ["/zsf/#board-members", "/zsf/#board"],
  ["/news/2024-financials/#income", "/news/2024-financials/#chart-categorized-income"],
  ["/official/#Support-Table", "/intro/platform-support/#support-table"],
]);

const releaseLabels = ["Language reference", "Standard library", "Release notes", "Downloads"];

const hash = (value) => createHash("sha256").update(value).digest("hex");
const attr = (node, name) => node.attrs?.find((entry) => entry.name === name)?.value;
function find(node, predicate) {
  if (predicate(node)) return node;
  for (const child of node.childNodes ?? []) {
    const item = find(child, predicate);
    if (item) return item;
  }
}

function text(node) {
  if (node.nodeName === "#text") return node.value;
  return (node.childNodes ?? []).map(text).join("");
}

function collectChartScripts(node) {
  if (node.tagName === "script") {
    const script = text(node);
    return /new Chartist\.(?:PieChart|LineChart)\(/.test(script) ? [script] : [];
  }
  return (node.childNodes ?? []).flatMap(collectChartScripts);
}

function cleanText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function element(tag, children, content) {
  const node = defaultTreeAdapter.createElement(tag, htmlNamespace, []);
  if (content !== undefined) defaultTreeAdapter.insertText(node, content);
  for (const child of children) defaultTreeAdapter.appendChild(node, child);
  return node;
}

function releaseLink(url, label) {
  const node = element("a", [], label);
  node.attrs.push({ name: "href", value: url });
  return node;
}

function addReleaseHistory(body, releaseIndex) {
  const history = find(body, (node) => attr(node, "id") === "history");
  if (!history) throw new Error("Could not find the release history.");
  const [reference, standardLibrary, notes, downloads] = releaseLabels;
  const list = element("ul", []);
  for (const [version, release] of Object.entries(releaseIndex)) {
    const id = `release-${version}`;
    if (!/^\d+\.\d+\.\d+$/.test(version) || find(body, (node) => attr(node, "id") === id)) continue;
    const links = [
      [release.docs, reference],
      [release.stdDocs, standardLibrary],
      [release.notes, notes],
    ].filter(([url]) => typeof url === "string");
    const artifacts = Object.entries(release).filter(
      ([, value]) => typeof value?.tarball === "string",
    );
    const item = element("li", [
      element("strong", [], version),
      element("time", [], release.date ? ` · ${release.date}` : ""),
      ...(links.length
        ? [
            element(
              "ul",
              links.map(([url, label]) => element("li", [releaseLink(url, label)])),
            ),
          ]
        : []),
      ...(artifacts.length
        ? [
            element("details", [
              element("summary", [], downloads),
              element(
                "ul",
                artifacts.map(([target, value]) =>
                  element("li", [releaseLink(value.tarball, target)]),
                ),
              ),
            ]),
          ]
        : []),
    ]);
    item.attrs.push({ name: "id", value: id });
    defaultTreeAdapter.appendChild(list, item);
  }
  defaultTreeAdapter.appendChild(history, list);
}

function normalizePath(path) {
  if (path.endsWith("/index.html")) return path.slice(0, -"index.html".length);
  return path.endsWith("/") || /\.[\p{L}\d]+$/u.test(path.split("/").at(-1)) ? path : path + "/";
}

function localPath(path) {
  const prefix = path.match(/^\/[a-z]{2}-[A-Z]{2}\//)?.[0] ?? "/";
  if (path === prefix) return prefix + "official/";
  if (path.startsWith("/learn/")) return "/official" + path;
  if (path.endsWith(".html")) return path.slice(0, -5) + "/";
  return path;
}

function sourceRoutes(tree) {
  const routes = new Map();
  for (const { path, type } of tree) {
    if (type !== "blob") continue;
    const content = /^content\/([^/]+)\/(.+)\.smd$/.exec(path);
    if (content) {
      const [, language, name] = content;
      const locale = language === "en-US" ? "en" : language;
      if (locale !== "en") continue;
      const folder = name === "index" ? "" : name.replace(/\/index$/, "") + "/";
      routes.set("/" + folder, { locale, source: path });
    } else if (/^src\/.+\.html$/.test(path)) {
      routes.set(normalizePath(path.slice(3)), { locale: "en", source: path });
    }
  }
  routes.set("/documentation/master/", {
    locale: "en",
    source: "Zig master generated documentation",
  });
  routes.set("/learn/", { locale: "en", source: "Published legacy learning page" });
  for (const path of supplementalPaths) {
    if (path === "/documentation/" || path === "/perf/") continue;
    if (!routes.has(path)) routes.set(path, { locale: "en", source: "Published legacy URL" });
  }
  return routes;
}

async function request(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(25_000),
        headers: { "user-agent": "Zig Web official content sync" },
      });
      if (response.ok || response.status === 404) return response;
      throw new Error(`${url}: HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

async function getJson(url) {
  const response = await request(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

if (!cacheDirectory) setGlobalProxyFromEnv();
const revision = cacheDirectory
  ? cachedRevision
  : (await getJson(`${api}/branches/main`)).commit.id;
if (!revision || !/^[0-9a-f]{40}$/.test(revision))
  throw new Error("Missing official Git revision.");
const tree = cacheDirectory
  ? JSON.parse(await readFile(join(cacheDirectory, "tree.json"), "utf8"))
  : await getJson(`${api}/git/trees/${revision}?recursive=true`);
if (!Array.isArray(tree.tree) || tree.truncated)
  throw new Error("Official source tree is incomplete.");
const inventory = sourceRoutes(tree.tree);
const cached = cacheDirectory
  ? JSON.parse(await readFile(join(cacheDirectory, "crawl.json"), "utf8"))
  : null;
const resources = await Promise.all(
  resourcePaths.map(async (path) => {
    if (cacheDirectory) {
      return { path, data: await readFile(join(cacheDirectory, "assets", path.slice(1))) };
    }
    const response = await request(origin + path);
    if (!response.ok) throw new Error(`Missing official resource: ${path}`);
    return { path, data: Buffer.from(await response.arrayBuffer()) };
  }),
);
for (const { path, data } of resources) {
  if (path.endsWith(".json")) JSON.parse(data.toString());
  if (path.endsWith(".xml") && !/<(?:rss|feed)(?:\s|>)/.test(data.toString())) {
    throw new Error(`Expected a feed at ${path}`);
  }
}
const releaseIndex = JSON.parse(resources.find(({ path }) => path === "/download/index.json").data);
for (const release of Object.values(releaseIndex)) {
  const notes = typeof release.notes === "string" ? URL.parse(release.notes) : null;
  if (notes?.origin === origin && !inventory.has(notes.pathname)) {
    inventory.set(notes.pathname, { locale: "en", source: "Official release index" });
  }
}
const standardLibraries = Object.entries(releaseIndex).flatMap(([version, release]) => {
  const url = typeof release.stdDocs === "string" ? URL.parse(release.stdDocs) : null;
  if (url?.origin !== origin || !/^\/documentation\/[^/]+\/std\/$/.test(url.pathname)) return [];
  return [{ version, path: url.pathname, url: url.href }];
});

function parsePage(path, html, url) {
  const document = parse(html);
  const body =
    find(document, (node) => attr(node, "id") === "content") ??
    find(document, (node) => node.tagName === "body");
  if (!body) throw new Error(`No article body found for ${path}`);
  const titleNode =
    find(body, (node) => node.tagName === "h1") ??
    find(document, (node) => node.tagName === "title");
  const title = cleanText(titleNode ? text(titleNode) : path);
  const descriptionNode = find(
    body,
    (node) => node.tagName === "p" && cleanText(text(node)).length >= 28,
  );
  const description = descriptionNode ? cleanText(text(descriptionNode)).slice(0, 180) : title;
  return {
    body,
    title,
    description,
    url,
    heading: titleNode?.tagName === "h1" ? titleNode : undefined,
  };
}

const pages = new Map();
const unavailable = [];
const previousDirectory = await prepareArticles().catch(() => undefined);
const previousManifest = previousDirectory
  ? await readJson(join(previousDirectory, "manifest.json"))
  : { pages: [] };
const previousPages = new Map(previousManifest.pages.map((page) => [page.path, page]));
const sources = [...inventory];
for (let offset = 0; offset < sources.length; offset += 14) {
  const batch = await Promise.all(
    sources.slice(offset, offset + 14).map(async ([path, entry]) => {
      if (cached) {
        const result = cached[path];
        if (!result?.file) return { path, ...entry, status: result?.status };
        const html = await readFile(join(cacheDirectory, "rendered", result.file), "utf8");
        return { path, ...entry, article: parsePage(path, html, result.url) };
      }
      const response = await request(origin + path);
      if (!response.ok) return { path, ...entry, status: response.status };
      return { path, ...entry, article: parsePage(path, await response.text(), response.url) };
    }),
  );
  for (const row of batch) {
    if (row.article) pages.set(row.path, row);
    else unavailable.push(row);
  }
}
if (unavailable.length) {
  throw new Error(
    "Missing official pages:\n" +
      unavailable.map(({ path, status }) => `${path}: ${status}`).join("\n"),
  );
}

const routes = Object.fromEntries([...pages.keys()].map((path) => [path, localPath(path)]));
for (const { path } of [...resources, ...standardLibraries]) routes[path] = path;
routes["/documentation/"] = "/documentation/master/";
routes["/perf/"] = "/perf/";

function safeUrl(value, base, link) {
  if (link && value.startsWith("#")) return value;
  if (link && /^(mailto|tel):/i.test(value)) return value;
  const isBareHost = link && /^(?:www\.[^/]+|derekcollison\.net|mknight\.io)(?:\/|$)/i.test(value);
  const url = URL.parse(isBareHost ? "https://" + value : value, base);
  if (!url || !["https:", "http:"].includes(url.protocol)) return;
  if (link && url.hostname === "ziglang.org") {
    const path = url.pathname.replace(/^\/documentatino\//, "/documentation/");
    const normalized = normalizePath(path);
    const route =
      routes[path] ??
      routes[normalized] ??
      routes[normalized + "/"] ??
      (normalized.startsWith("/learn/platform-support/") &&
        routes[normalized.replace("/learn/", "/intro/")]);
    if (route) {
      const relocated = relocatedAnchors.get(route + url.hash);
      if (relocated) {
        const [target, anchor] = relocated.split("#");
        return target + url.search + "#" + anchor;
      }
      return route + url.search + url.hash;
    }
  }
  return url.href;
}

function cleanChildren(parent, base, heading) {
  const clean = [];
  for (const node of parent.childNodes ?? []) {
    if (node.nodeName === "#text") {
      clean.push(node);
      continue;
    }
    if (node.nodeName === "#comment") continue;
    if (node.tagName === "script") {
      const recording = /^https:\/\/asciinema\.org\/a\/([A-Za-z0-9]+)\.js$/.exec(
        attr(node, "src") ?? "",
      );
      if (recording)
        clean.push(
          releaseLink(`https://asciinema.org/a/${recording[1]}`, "Watch the terminal recording"),
        );
    }
    if (discarded.has(node.tagName) || attr(node, "id") === "back") continue;
    if (node.tagName === "iframe") {
      const href = safeUrl(attr(node, "src") ?? "", base, true);
      if (href) {
        const anchor = defaultTreeAdapter.createElement("a", htmlNamespace, [
          { name: "href", value: href },
        ]);
        defaultTreeAdapter.insertText(anchor, attr(node, "title") ?? href);
        clean.push(anchor);
      }
      continue;
    }

    cleanChildren(node, base, heading);
    if (node.tagName === "main") node.tagName = node.nodeName = "section";
    if (node.tagName === "h1" && node !== heading) node.tagName = node.nodeName = "h2";
    if (!tags.has(node.tagName)) {
      reportIssue(base, "unknown-tag", node.tagName);
      clean.push(...(node.childNodes ?? []));
      continue;
    }
    node.attrs = (node.attrs ?? []).flatMap(({ name, value }) => {
      if (attributes.has(name)) return [{ name, value }];
      if (name === "class") {
        const supported = value
          .split(/\s+/)
          .filter((entry) => entry.startsWith("tok-") || /^fn-(?:ref|backref)$/.test(entry));
        return supported.length ? [{ name, value: supported.join(" ") }] : [];
      }
      if (name === "href" || name === "src" || name === "poster") {
        const url = safeUrl(value, base, name === "href");
        return url ? [{ name, value: url }] : [];
      }
      if (name === "srcset") {
        const entries = value.split(",").flatMap((candidate) => {
          const [src, size] = candidate.trim().split(/\s+/, 2);
          const url = safeUrl(src, base, false);
          return url ? [url + (size ? ` ${size}` : "")] : [];
        });
        return entries.length ? [{ name, value: entries.join(", ") }] : [];
      }
      const changesDefaultBehavior =
        (node.tagName === "a" && (name === "rel" || name === "target")) ||
        (node.tagName === "video" && name === "autoplay");
      if (!changesDefaultBehavior && !cosmeticAttributes.has(name) && !name.startsWith("data-"))
        reportIssue(base, "dropped-attribute", `${node.tagName}[${name}]`);
      return [];
    });
    if (node.tagName === "table") {
      const scroll = defaultTreeAdapter.createElement("div", htmlNamespace, [
        { name: "class", value: "official-table" },
      ]);
      defaultTreeAdapter.appendChild(scroll, node);
      clean.push(scroll);
    } else {
      clean.push(node);
    }
  }
  parent.childNodes = clean;
}

const metadata = [];
const bodies = new Map();
const anchors = {};
for (const { path, locale, source, article } of pages.values()) {
  const charts = path.match(/^\/news\/\d{4}-financials\/$/)
    ? archiveFinancialCharts(collectChartScripts(article.body))
    : [];
  if (path.replace(/^\/[a-z]{2}-[A-Z]{2}\//, "/") === "/download/")
    addReleaseHistory(article.body, releaseIndex);
  if (path === "/zsf/") {
    const donation = find(
      article.body,
      (node) => node.tagName === "h2" && text(node) === "Additional donation methods supported",
    );
    if (donation)
      donation.attrs.push({ name: "id", value: "additional-donation-methods-supported" });
  }
  cleanChildren(article.body, article.url, article.heading);
  for (const { id, html } of charts) {
    const target = find(article.body, (node) => attr(node, "id") === id);
    if (!target) throw new Error(`Missing chart container ${id} in ${path}`);
    for (const child of parseFragment(html).childNodes) {
      defaultTreeAdapter.appendChild(target, child);
    }
  }
  const html = serialize(article.body).trim();
  const pageRevision = hash(html);
  const localPath = routes[path];
  const file = pageFileName(localPath);
  const group = path.replace(/^\/[a-z]{2}-[A-Z]{2}\//, "/");
  if (!html) throw new Error(`Empty article: ${path}`);
  if (bodies.has(file)) throw new Error(`Duplicate official article filename: ${file}`);
  bodies.set(file, html);
  const ids = [...markupIds(parseFragment(html))];
  if (ids.length) anchors[localPath] = ids;
  const previous = previousPages.get(localPath);
  metadata.push({
    path: localPath,
    upstreamPath: path,
    url: article.url,
    group,
    locale,
    source,
    title: article.title,
    description: article.description,
    hasHeading: Boolean(article.heading),
    revision: pageRevision,
    updated:
      previous?.revision === pageRevision && previous.updated
        ? previous.updated
        : new Date().toISOString(),
    file,
  });
}
if (new Set(metadata.map((row) => row.path)).size !== metadata.length)
  throw new Error("Duplicate local page paths.");
metadata.sort((a, b) => a.path.localeCompare(b.path, "en"));

const nextPaths = new Set(metadata.map(({ path }) => path));
const removedPages = previousManifest.pages.filter(({ path }) => !nextPaths.has(path));
if (removedPages.length) {
  throw new Error(
    `Previously published routes are missing: ${removedPages.map(({ path }) => path).join(", ")}`,
  );
}
const previousAnchors = previousDirectory
  ? await readJson(join(previousDirectory, "anchors.json"))
  : {};
for (const page of metadata) {
  const current = new Set(anchors[page.path] ?? []);
  for (const id of previousAnchors[page.path] ?? []) {
    if (!current.has(id)) reportIssue(page.path, "removed-anchor", id);
  }
}
const output = resolve(root, "output");
await mkdir(output, { recursive: true });
const candidate = await mkdtemp(join(output, "official-snapshot-"));
if (issues.length) {
  const report = join(candidate, "official-sync-issues.json");
  await writeFile(report, JSON.stringify(issues, null, 2) + "\n");
  console.warn(`${issues.length} extractor warnings: ${report}`);
  if (process.argv.includes("--strict"))
    throw new Error(`Strict sync failed with ${issues.length} extractor warnings.`);
}

const articles = join(candidate, "articles");
const assets = join(candidate, "assets");
try {
  for (const [file, html] of bodies) {
    const path = join(articles, "pages", file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, html);
  }
  for (const { path, data } of resources) {
    const file = join(articles, feedPaths.includes(path) ? "feeds" : "public", path.slice(1));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, data);
  }
  const manifest = { revision, repository, pages: metadata, resourcePaths, standardLibraries };
  const media = await snapshotMedia(candidate, manifest);
  await syncUpstreamAssets(standardLibraries, join(assets, "public", "upstream"));
  await writeFile(
    join(articles, "manifest.json"),
    JSON.stringify({ ...manifest, media }, null, 2) + "\n",
  );
  await writeFile(join(articles, "anchors.json"), JSON.stringify(anchors) + "\n");
  await packCandidate(candidate, revision);
} finally {
  await Promise.all([articles, assets].map((path) => rm(path, { recursive: true, force: true })));
}
console.log(`Prepared ${metadata.length} pages in ${candidate}`);
console.log(`Validate with pnpm content:publish --check "${candidate}"`);
