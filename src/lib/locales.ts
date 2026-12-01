export const defaultLocale = "en";

export const localeNames = {
  en: "English",
  "zh-CN": "简体中文",
} as const;

export type Locale = keyof typeof localeNames;
export const locales = Object.keys(localeNames) as Locale[];
export const translatedLocales = locales.filter((locale) => locale !== defaultLocale);
export const localeTags = Object.fromEntries(locales.map((locale) => [locale, locale]));
