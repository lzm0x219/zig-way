import type { APIContext } from "astro";
import { defaultLocale } from "../../lib/locales";
import { createOfficialEditorialFeed } from "../../lib/official-editorial-rss";
import { editorialSections, type EditorialSection } from "../../lib/official-feed-paths";

export function getStaticPaths() {
  return editorialSections.map((section) => ({
    params: { section },
    props: { section },
  }));
}

export async function GET(context: APIContext) {
  const { section } = context.props as { section: EditorialSection };
  return createOfficialEditorialFeed(context, defaultLocale, section);
}
