import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

const root = resolve(import.meta.dirname, "..");
const output = join(root, "public", "upstream");
const manifest = JSON.parse(
  await readFile(join(root, "src", "content", "official", "manifest.json"), "utf8"),
);
const force = process.argv.includes("--force");
const headers = { "user-agent": "Zig Web upstream asset sync" };
const standardLibraryViewerCss = await readFile(
  join(root, "scripts", "upstream", "std-viewer.css"),
  "utf8",
);
const performanceViewerCss = await readFile(
  join(root, "scripts", "upstream", "perf-viewer.css"),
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

const exists = async (path) => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};

function createLimiter(concurrency) {
  let active = 0;
  let failure;
  const waiting = [];
  const release = () => {
    const next = waiting.shift();
    if (next) next();
    else active--;
  };
  return async (task) => {
    if (active < concurrency) active++;
    else await new Promise((resolve) => waiting.push(resolve));
    try {
      if (failure) throw failure;
      return await task();
    } catch (error) {
      failure ??= error;
      throw error;
    } finally {
      release();
    }
  };
}

const limitHttp = createLimiter(8);

const requestTimeout = 45_000;
const refreshInterval = 24 * 60 * 60 * 1000;

const retryDelay = (attempt) => new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));

async function request(url, extraHeaders = {}) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { ...headers, ...extraHeaders },
        signal: AbortSignal.timeout(requestTimeout),
      });
      if (response.status === 404) return undefined;
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await retryDelay(attempt);
    }
  }
  throw new Error(`${url}: ${lastError?.message ?? lastError}`, { cause: lastError });
}

async function requestText(url) {
  return limitHttp(async () => {
    const response = await request(url);
    return response?.text();
  });
}

async function download(url, destination) {
  return limitHttp(async () => {
    await mkdir(dirname(destination), { recursive: true });
    const temporary = `${destination}.part`;
    const fresh = await stat(destination)
      .then(({ mtimeMs }) => Date.now() - mtimeMs < refreshInterval)
      .catch(() => false);
    if (fresh && !force) {
      await rm(temporary, { force: true });
      return true;
    }
    const existing = await stat(temporary)
      .then(({ size }) => size)
      .catch(() => 0);
    try {
      const response = await request(url, existing > 0 ? { range: `bytes=${existing}-` } : {});
      if (!response) return false;
      if (response.status === 416) {
        await rm(temporary, { force: true });
        throw new Error(`${url}: resumable download is stale`);
      }
      const resume = existing > 0 && response.status === 206;
      await pipeline(
        Readable.fromWeb(response.body),
        createWriteStream(temporary, { flags: resume ? "a" : "w" }),
      );
      await rm(destination, { force: true });
      await rename(temporary, destination);
      return true;
    } catch (error) {
      const kept = await stat(destination)
        .then(() => true)
        .catch(() => false);
      if (!kept) throw error;
      console.warn(`Keeping existing ${destination} after download failure: ${error.message}`);
      return true;
    }
  });
}

async function gzipLocal(source, destination) {
  await mkdir(dirname(destination), { recursive: true });
  const temporary = `${destination}.part`;
  await pipeline(createReadStream(source), createGzip({ level: 9 }), createWriteStream(temporary));
  await rm(destination, { force: true });
  await rename(temporary, destination);
}

function localAssets(html) {
  const assets = new Set();
  for (const match of html.matchAll(/(?:src|href)=["']?([^"'\s>]+)/g)) {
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

async function refreshStandardLibraryViewer(directory) {
  const page = join(directory, "index.html");
  if (!(await exists(page))) return;

  const html = await readFile(page, "utf8");
  const updated = injectStandardLibraryViewer(html);
  if (updated !== html) await writeFile(page, updated);

  const main = join(directory, "main.js");
  if (!(await exists(main))) return;

  const script = await readFile(main, "utf8");
  const patched = patchSourceArchiveOrder(script);
  if (patched !== script) await writeFile(main, patched);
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

async function syncStandardLibrary(library) {
  const directory = join(output, "std", library.version);
  const marker = join(directory, ".complete");
  if (!force && library.version !== "master" && (await exists(marker))) {
    await refreshStandardLibraryViewer(directory);
    return;
  }

  await mkdir(directory, { recursive: true });
  let html;
  try {
    html = await requestText(library.url);
  } catch (error) {
    if (await exists(join(directory, "index.html"))) {
      console.warn(
        `Keeping existing standard library ${library.version} after sync failure: ${error.message}`,
      );
      await refreshStandardLibraryViewer(directory);
      return;
    }
    throw error;
  }
  if (html === undefined) throw new Error(`${library.url}: page not found`);
  const assets = localAssets(html);
  for (const asset of ["main.wasm", "sources.tar", "data.js"]) assets.add(asset);

  const downloads = new Map();
  for (const asset of assets) {
    if (asset.includes("..") || asset.startsWith("//")) continue;
    downloads.set(join(directory, asset), new URL(asset, library.url).href);
  }
  try {
    await Promise.all([...downloads].map(([destination, url]) => download(url, destination)));
  } catch (error) {
    if (await exists(join(directory, "index.html"))) {
      console.warn(
        `Keeping existing standard library ${library.version} after asset failure: ${error.message}`,
      );
      await refreshStandardLibraryViewer(directory);
      return;
    }
    throw error;
  }

  const dataScripts = [...html.matchAll(/<script[^>]*\bsrc=["']?data\.js["']?[^>]*><\/script>/g)];
  const scripts = [...html.matchAll(/<script[^>]*\bsrc=["']?([^"'\s>]+)["']?[^>]*><\/script>/g)]
    .map((match) => match[1])
    .filter((source) => source !== "data.js");

  if (dataScripts.length && (await exists(join(directory, "data.js")))) {
    await gzipLocal(join(directory, "data.js"), join(directory, "data.js.gz"));
    await rm(join(directory, "data.js"), { force: true });
    await writeFile(join(directory, "boot.js"), dataBoot(scripts));
    html = html.replace(/<script[^>]*><\/script>/g, "");
    html = html.replace("</body>", `${loadScript("boot.js")}\n  </body>`);
  }

  if (await exists(join(directory, "sources.tar"))) {
    await gzipLocal(join(directory, "sources.tar"), join(directory, "sources.tar.gz"));
    await rm(join(directory, "sources.tar"), { force: true });
    html = html.replace(
      /<link rel="preload" as="fetch" type="application\/x-tar" crossorigin href="sources\.tar">/,
      '<link rel="preload" as="fetch" crossorigin href="sources.tar.gz">',
    );
  }

  const main = join(directory, "main.js");
  if (await exists(main)) {
    const script = await readFile(main, "utf8");
    const patched = patchSourceArchiveOrder(script);
    if (patched !== script) await writeFile(main, patched);
  }

  html = html.replaceAll('href="https://ziglang.org/learn/"', 'href="/learn/"');
  await writeFile(join(directory, "index.html"), injectStandardLibraryViewer(html));
  await writeFile(marker, `${library.url}\n${new Date().toISOString()}\n`);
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

async function syncPerformance() {
  const directory = join(output, "perf");
  await mkdir(directory, { recursive: true });
  const pageUrl = "https://ziglang.org/perf/";
  let html;
  try {
    html = await requestText(pageUrl);
  } catch (error) {
    if (await exists(join(directory, "index.html"))) {
      console.warn(`Keeping existing performance snapshot after sync failure: ${error.message}`);
      return;
    }
    throw error;
  }
  if (html === undefined) throw new Error(`${pageUrl}: page not found`);
  try {
    await Promise.all(
      ["perf.js", "d3-7.1.1.min.js", "benchmarks.json", "records.csv"].map((asset) =>
        download(new URL(asset, pageUrl).href, join(directory, asset)),
      ),
    );
  } catch (error) {
    if (await exists(join(directory, "index.html"))) {
      console.warn(`Keeping existing performance snapshot after asset failure: ${error.message}`);
      return;
    }
    throw error;
  }
  await writeFile(join(directory, "index.html"), perfDocument(html));
}

await mkdir(join(output, "std"), { recursive: true });
await writeFile(join(output, "std", "viewer.css"), standardLibraryViewerCss);

await Promise.all([
  ...manifest.standardLibraries.map(async (library) => {
    await syncStandardLibrary(library);
    console.log(`Standard library ${library.version}… done`);
  }),
  syncPerformance().then(() => console.log("Performance data… done")),
]);
