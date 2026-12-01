import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getRelativeLocaleUrl } from "astro:i18n";
import { homeCopy } from "./home-copy";
import type { Locale } from "./locales";
import { localOfficialUrl } from "./official-content";
import { getStableReleaseHistory } from "./zig-release";

export async function createZigReleaseFeed(context: APIContext, locale: Locale) {
  const releases = await getStableReleaseHistory();
  const homePath = getRelativeLocaleUrl(locale, undefined, { normalizeLocale: false });

  return rss({
    ...homeCopy[locale].rss,
    site: new URL(homePath, context.site ?? context.url),
    customData: `<language>${locale}</language>`,
    items: releases.map(({ version, docs, pubDate }) => ({
      title: `Zig ${version}`,
      link: new URL(localOfficialUrl(docs, locale), context.site ?? context.url).href,
      pubDate,
    })),
  });
}
