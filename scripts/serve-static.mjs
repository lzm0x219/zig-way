import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { readSiteBase } from "./site-base.mjs";

const root = resolve("dist");
const port = Number(process.env.PORT ?? 4399);
const host = "127.0.0.1";
const siteBase = readSiteBase(process.env.SITE_BASE);
const basePrefix = siteBase === "/" ? "" : siteBase.slice(0, -1);

const contentTypes = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".wasm": "application/wasm",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

const isFile = async (path) => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};

const isDirectory = async (path) => {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
};

const sendFile = (request, response, path, status = 200) => {
  response.writeHead(status, {
    "Cache-Control": extname(path) === ".html" ? "no-store" : "public, max-age=3600",
    "Content-Type": contentTypes[extname(path)] ?? "application/octet-stream",
  });

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(path).pipe(response);
};

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end();
    return;
  }

  if (basePrefix) {
    if (pathname === "/") {
      response.writeHead(302, { Location: siteBase });
      response.end();
      return;
    }
    if (pathname === basePrefix) {
      response.writeHead(301, { Location: siteBase });
      response.end();
      return;
    }
    if (!pathname.startsWith(`${basePrefix}/`)) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }
    pathname = pathname.slice(basePrefix.length);
  }

  const filePath = normalize(join(root, pathname));
  if (filePath !== root && !filePath.startsWith(root + sep)) {
    response.writeHead(403);
    response.end();
    return;
  }

  if (await isFile(filePath)) {
    sendFile(request, response, filePath);
    return;
  }

  if (await isDirectory(filePath)) {
    if (!pathname.endsWith("/")) {
      response.writeHead(301, { Location: `${basePrefix}${pathname}/` });
      response.end();
      return;
    }
    const indexPath = join(filePath, "index.html");
    if (await isFile(indexPath)) {
      sendFile(request, response, indexPath);
      return;
    }
  }

  const notFoundPath = join(root, "404.html");
  if (await isFile(notFoundPath)) {
    sendFile(request, response, notFoundPath, 404);
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Not found");
});

server.listen(port, host, () => {
  console.log(`Serving dist on http://${host}:${port}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
