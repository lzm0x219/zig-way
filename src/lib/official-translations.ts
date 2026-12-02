import { readFileSync } from "node:fs";
import { join } from "node:path";
import { translatedLocales, type Locale } from "./locales";
import { translateOfficialMarkup, translateOfficialString } from "./official-translation-markup";

export interface TranslationFile {
  locale: Locale;
  pages: Record<string, string>;
}

const directory = process.env.ZIG_WEB_SNAPSHOT_TRANSLATIONS;
const dictionaries: TranslationFile[] = directory
  ? translatedLocales.map((locale) =>
      JSON.parse(readFileSync(join(directory, `${locale}.json`), "utf8")),
    )
  : [];

const authored = import.meta.glob<Record<string, string>>("../content/official-locales/*.json", {
  eager: true,
  import: "default",
});
const dictionariesByLocale = new Map(
  dictionaries.map(({ locale }) => [
    locale,
    {
      units: new Map(Object.entries(authored[`../content/official-locales/${locale}.json`] ?? {})),
    },
  ]),
);

export function officialTranslationLocales(path: string, revision: string) {
  return dictionaries.flatMap(({ locale, pages }) => (pages[path] === revision ? [locale] : []));
}

export function translatedOfficialText(value: string, locale: Locale) {
  const dictionary = dictionariesByLocale.get(locale);
  return dictionary ? translateOfficialString(value, dictionary.units, locale) : value;
}

export function translatedOfficialMarkup(html: string, locale: Locale) {
  const dictionary = dictionariesByLocale.get(locale);
  return dictionary ? translateOfficialMarkup(html, dictionary.units, locale) : html;
}
