import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { downloadOfficialFile, mapDownloads } from "./official-download.mjs";

const standardLibraryViewerCss = await readFile(
  new URL("./upstream/std-viewer.css", import.meta.url),
  "utf8",
);
const performanceViewerCss = await readFile(
  new URL("./upstream/perf-viewer.css", import.meta.url),
  "utf8",
);
const standardLibraryCssHref = "/upstream/std/viewer.css";
const themeScript = `<script data-zig-web-theme>
(() => {
  const key = "zig-web-theme";
  const root = document.documentElement;
  const apply = () => {
    let stored;
    try {
      stored = localStorage.getItem(key);
    } catch {}
    const theme =
      stored === "dark" || stored === "light"
        ? stored
        : matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    root.dataset.siteTheme = theme;
    root.style.colorScheme = theme;
  };
  apply();
  addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) apply();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
})();
</script>`;

async function download(url, destination) {
  const data = await downloadOfficialFile(url);
  if (!data.length) throw new Error(`Empty official viewer asset: ${url}`);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, data);
  return data;
}

async function gzipLocal(source, destination) {
  const compressed = gzipSync(await readFile(source), { level: 9 });
  compressed[9] = 255;
  await writeFile(destination, compressed);
}

function localAssets(html) {
  const assets = new Set();
  for (const match of html.matchAll(
    /<(?:script|link|img)\b[^>]*?\s(?:src|href)=["']?([^"'\s>]+)/gi,
  )) {
    const value = match[1];
    if (
      value.startsWith("data:") ||
      value.startsWith("#") ||
      value.startsWith("/") ||
      /^https?:/.test(value)
    ) {
      continue;
    }
    assets.add(value);
  }
  return assets;
}

function patchSourceArchiveOrder(script) {
  return script
    .replace('fetch("sources.tar")', 'fetch("sources.tar.gz")')
    .replace(
      "return response.arrayBuffer();",
      'return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();',
    )
    .replaceAll("https://ziglang.org/documentation/", "/documentation/");
}

const loadScript = (source) => `<script src="${source.replaceAll('"', "&quot;")}"></script>`;

function injectStandardLibraryViewer(html) {
  let next = html;
  if (!next.includes("data-zig-web-theme")) {
    next = next.replace("</head>", `${themeScript}\n</head>`);
  }
  if (!next.includes(standardLibraryCssHref)) {
    next = next.replace(
      "</head>",
      `<link rel="stylesheet" href="${standardLibraryCssHref}">\n</head>`,
    );
  }
  return next;
}

function dataBoot(scripts) {
  return `const scripts = ${JSON.stringify(scripts)};
const load = (source) =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load " + source));
    document.head.append(script);
  });

(async () => {
  const response = await fetch("data.js.gz");
  if (!response.ok) throw new Error("Could not load documentation data");
  const source = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).text();
  const objectUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    await load(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  for (const script of scripts) await load(script);
})().catch((error) => {
  console.error(error);
  document.body.insertAdjacentHTML(
    "afterbegin",
    '<pre style="padding:1rem;background:#fee;color:#900">' + error.message + "</pre>",
  );
});
`;
}

async function syncStandardLibrary(library, output) {
  if (!/^(?:master|\d+\.\d+\.\d+)$/.test(library.version))
    throw new Error(`Invalid Zig standard-library version: ${library.version}`);
  const directory = join(output, "std", library.version);
  await mkdir(directory, { recursive: true });
  let html = (await downloadOfficialFile(library.url)).toString("utf8");
  if (!/<\/head>/i.test(html)) throw new Error(`Invalid standard library page: ${library.url}`);
  const assets = localAssets(html);
  for (const asset of assets) {
    if (asset.includes("..") || asset.includes("\\") || asset.startsWith("//"))
      throw new Error(`Unexpected viewer asset: ${asset}`);
    await download(new URL(asset, library.url), join(directory, asset));
  }
  if (assets.has("main.js")) {
    const main = join(directory, "main.js");
    const script = await readFile(main, "utf8");
    for (const asset of ["main.wasm", "sources.tar", "data.js"]) {
      if (script.includes(asset) && !assets.has(asset)) {
        await download(new URL(asset, library.url), join(directory, asset));
        assets.add(asset);
      }
    }
    await writeFile(main, patchSourceArchiveOrder(script));
  }

  const dataScripts = [...html.matchAll(/<script[^>]*\bsrc=["']?data\.js["']?[^>]*><\/script>/g)];
  const scripts = [...html.matchAll(/<script[^>]*\bsrc=["']?([^"'\s>]+)["']?[^>]*><\/script>/g)]
    .map((match) => match[1])
    .filter((source) => source !== "data.js");

  if (dataScripts.length && assets.has("data.js")) {
    await gzipLocal(join(directory, "data.js"), join(directory, "data.js.gz"));
    await rm(join(directory, "data.js"), { force: true });
    await writeFile(join(directory, "boot.js"), dataBoot(scripts));
    html = html.replace(/<script[^>]*><\/script>/g, "");
    html = html.replace("</body>", `${loadScript("boot.js")}\n  </body>`);
  }

  if (assets.has("sources.tar")) {
    await gzipLocal(join(directory, "sources.tar"), join(directory, "sources.tar.gz"));
    await rm(join(directory, "sources.tar"), { force: true });
    html = html.replace(
      /<link rel="preload" as="fetch" type="application\/x-tar" crossorigin href="sources\.tar">/,
      '<link rel="preload" as="fetch" crossorigin href="sources.tar.gz">',
    );
  }

  html = html.replaceAll('href="https://ziglang.org/learn/"', 'href="/learn/"');
  await writeFile(join(directory, "index.html"), injectStandardLibraryViewer(html));
}

function perfDocument(html) {
  const content = (html.match(/<div id=content[\s\S]*<\/body>/)?.[0] ?? html)
    .replace(/<link[^>]+href=["']?https:\/\/ziglang\.org\/[^>]*>/gi, "")
    .replace("</body>", "");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>Zig performance tracking</title>
    ${themeScript}
    <style>
${performanceViewerCss}
    </style>
  </head>
  <body>
    ${content}
  </body>
</html>
`;
}

async function syncPerformance(output) {
  const directory = join(output, "perf");
  await mkdir(directory, { recursive: true });
  const pageUrl = "https://ziglang.org/perf/";
  const html = (await downloadOfficialFile(pageUrl)).toString("utf8");
  if (!html.includes("perf.js")) throw new Error("Invalid Zig performance viewer.");
  for (const asset of ["perf.js", "d3-7.1.1.min.js", "benchmarks.json", "records.csv"]) {
    await download(new URL(asset, pageUrl), join(directory, asset));
  }
  await writeFile(join(directory, "index.html"), perfDocument(html));
}

export async function syncUpstreamAssets(standardLibraries, output) {
  await mkdir(join(output, "std"), { recursive: true });
  await writeFile(join(output, "std", "viewer.css"), standardLibraryViewerCss);
  await mapDownloads(standardLibraries, (library) => syncStandardLibrary(library, output));
  await syncPerformance(output);
}
