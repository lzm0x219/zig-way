import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { XMLParser } from "fast-xml-parser";
import { homeCopy } from "./home-copy";
import { defaultLocale, type Locale } from "./locales";
import { localOfficialUrl } from "./official-content";
import { editorialFeedPath, type EditorialSection } from "./official-feed-paths";
import { translatedOfficialText } from "./official-translations";
import { pagePath } from "./site-paths";

interface SourceItem {
  title: string;
  link: string;
  pubDate: string;
  description?: string;
}

const minutesNames: Record<Locale, string> = {
  en: "ZSF Board Meeting Minutes",
  "zh-CN": "Zig 软件基金会董事会会议纪要",
};

const parser = new XMLParser({
  isArray: (_, path) => path === "rss.channel.item",
  parseTagValue: false,
  stopNodes: ["rss.channel.item.description"],
  processEntities: { maxEntitySize: 100, maxTotalExpansions: 1000 },
});
const sourceFeeds = new Map<EditorialSection, Promise<SourceItem[]>>();
const feedSources = import.meta.glob<string>("../content/official/feeds/**/index.xml", {
  eager: true,
  import: "default",
  query: "?raw",
});

const xmlEntities: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };

function decodeXmlText(value: string) {
  return value.replace(/&(amp|apos|gt|lt|quot);/g, (_, name: string) => xmlEntities[name]);
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function readFeed(section: EditorialSection) {
  const existing = sourceFeeds.get(section);
  if (existing) return existing;
  const source = feedSources[`../content/official/feeds${editorialFeedPath(section)}`];
  const promise = Promise.resolve(source).then((xml) => {
    if (xml === undefined) throw new Error(`Missing official feed: ${section}`);
    const items: unknown = parser.parse(xml).rss?.channel?.item;
    if (
      !Array.isArray(items) ||
      !items.every(
        (item) =>
          typeof item.title === "string" &&
          typeof item.link === "string" &&
          typeof item.pubDate === "string",
      )
    )
      throw new Error(`Invalid official feed: ${section}`);
    return items as SourceItem[];
  });
  sourceFeeds.set(section, promise);
  return promise;
}

export async function createOfficialEditorialFeed(
  context: APIContext,
  locale: Locale,
  section: EditorialSection,
) {
  const copy = homeCopy[locale].communitySection;
  const title = section === "zsf/meeting-minutes" ? minutesNames[locale] : copy[section];
  const origin = context.site ?? context.url;
  const items = await readFeed(section);
  return rss({
    title,
    description: title,
    site: new URL(pagePath(locale, section), origin),
    customData: `<language>${locale}</language>`,
    items: items.map(({ title, link, pubDate, description }) => ({
      title: translatedOfficialText(title, locale),
      link: new URL(localOfficialUrl(link, locale), origin).href,
      pubDate: new Date(pubDate),
      ...(locale === defaultLocale
        ? {
            customData: `<guid>${escapeXml(link)}</guid>`,
            ...(description !== undefined ? { description: decodeXmlText(description) } : {}),
          }
        : {}),
    })),
  });
}
