import { getRelativeLocaleUrl } from "astro:i18n";
import { defaultLocale, type Locale } from "./locales";

const base = import.meta.env.BASE_URL;
const basePrefix = base === "/" ? "" : base.replace(/\/$/, "");

export function withBase(path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  if (!basePrefix || path === basePrefix || path.startsWith(`${basePrefix}/`)) return path;
  return `${basePrefix}${path}`;
}

export function withoutBase(path: string) {
  if (!basePrefix || !path.startsWith(basePrefix)) return path;
  if (path === basePrefix) return "/";
  return path.startsWith(`${basePrefix}/`) ? path.slice(basePrefix.length) : path;
}

export function pagePath(locale: Locale, path?: string) {
  return withBase(getRelativeLocaleUrl(locale, path, { normalizeLocale: false }));
}

export function officialZigHome(locale: Locale) {
  return new URL(locale === defaultLocale ? "/" : `${locale}/`, "https://ziglang.org/");
}

export const officialCommunityUrl = "https://ziglang.org/community/";
