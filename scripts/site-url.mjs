const requiredMessage =
  "SITE_URL is required for builds, for example: SITE_URL=https://example.org pnpm build";
const invalidMessage = "SITE_URL must be an origin such as https://example.org";

export function readSiteOrigin(value) {
  const text = value?.trim();
  if (!text) return { error: requiredMessage };

  let url;
  try {
    url = new URL(text);
  } catch {
    return { error: invalidMessage };
  }

  const isOrigin =
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === "";
  return isOrigin ? { origin: url.origin } : { error: invalidMessage };
}
