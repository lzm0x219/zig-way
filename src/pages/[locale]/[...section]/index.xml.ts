import type { APIContext } from "astro";
import { translatedLocales, type Locale } from "../../../lib/locales";
import { createOfficialEditorialFeed } from "../../../lib/official-editorial-rss";
import { editorialSections, type EditorialSection } from "../../../lib/official-feed-paths";

export function getStaticPaths() {
  return translatedLocales.flatMap((locale) =>
    editorialSections.map((section) => ({
      params: { locale, section },
      props: { locale, section },
    })),
  );
}

export async function GET(context: APIContext) {
  const { locale, section } = context.props as { locale: Locale; section: EditorialSection };
  return createOfficialEditorialFeed(context, locale, section);
}
