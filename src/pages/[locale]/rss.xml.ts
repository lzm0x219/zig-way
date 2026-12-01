import type { APIRoute } from "astro";
import { translatedLocales, type Locale } from "../../lib/locales";
import { createZigReleaseFeed } from "../../lib/zig-rss";

export function getStaticPaths() {
  return translatedLocales.map((locale) => ({ params: { locale }, props: { locale } }));
}

export const GET: APIRoute<{ locale: Locale }> = (context) =>
  createZigReleaseFeed(context, context.props.locale);
