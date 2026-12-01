import { getRelativeLocaleUrl } from "astro:i18n";
import { defaultLocale, type Locale } from "./locales";

export function pagePath(locale: Locale, path?: string) {
  return getRelativeLocaleUrl(locale, path, { normalizeLocale: false });
}

export function officialZigHome(locale: Locale) {
  return new URL(locale === defaultLocale ? "/" : `${locale}/`, "https://ziglang.org/");
}

export const officialCommunityUrl = "https://ziglang.org/community/";
