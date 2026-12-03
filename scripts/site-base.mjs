const invalidMessage =
  "SITE_BASE must be an absolute path such as /zig-way/ and cannot include a query or fragment";

export function readSiteBase(value = process.env.SITE_BASE) {
  const text = value?.trim();
  if (!text) return "/";
  if (!text.startsWith("/") || text.startsWith("//")) throw new Error(invalidMessage);

  const url = new URL(text, "https://zig-way.invalid");
  if (url.origin !== "https://zig-way.invalid" || url.search || url.hash) {
    throw new Error(invalidMessage);
  }
  if (url.pathname.split("/").includes("..")) throw new Error(invalidMessage);

  return url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
}

export function withSiteBase(path, base = readSiteBase()) {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  const prefix = base === "/" ? "" : base.slice(0, -1);
  if (!prefix || path === prefix || path.startsWith(`${prefix}/`)) return path;
  return `${prefix}${path}`;
}

export function prefixRootUrls(html, base) {
  const prefix = base === "/" ? "" : base.slice(0, -1);
  if (!prefix) return html;
  const prefixUrl = (value) => {
    if (!value.startsWith("/") || value.startsWith("//")) return value;
    if (value === prefix || value.startsWith(`${prefix}/`)) return value;
    return `${prefix}${value}`;
  };
  return html
    .replace(/\b(href|src|poster|action)=(["'])(\/(?!\/)[^"']*)\2/g, (_, name, quote, value) => {
      return `${name}=${quote}${prefixUrl(value)}${quote}`;
    })
    .replace(/\bsrcset=(["'])([^"']*)\1/g, (_, quote, value) => {
      const entries = value
        .split(",")
        .map((entry) => {
          const match = entry.trim().match(/^(\S+)([\s\S]*)$/);
          return match ? `${prefixUrl(match[1])}${match[2]}` : entry.trim();
        })
        .join(", ");
      return `srcset=${quote}${entries}${quote}`;
    });
}
