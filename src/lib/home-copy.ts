import { createHash } from "node:crypto";
import { en } from "../content/en";
import type { HomeCopy } from "../content/en";
import { zhCN } from "../content/zh-cn";
import { defaultLocale, type Locale } from "./locales";

export const homeCopy = {
  en,
  "zh-CN": zhCN,
} satisfies Record<Locale, HomeCopy>;

export const englishHomeRevision = createHash("sha256").update(JSON.stringify(en)).digest("hex");

const initialRevision = "e9c94e2d41a7e669cc958dd0ac1ecc5e82046107f3570dcaf75638949ae16bf5";
const reviewedHomeRevisions = {
  "zh-CN": initialRevision,
} satisfies Record<Exclude<Locale, typeof defaultLocale>, string>;

export function translationNeedsReview(locale: Locale) {
  return locale !== defaultLocale && reviewedHomeRevisions[locale] !== englishHomeRevision;
}

export function homeExampleLinks(copy: HomeCopy, homePath = "") {
  return [
    { href: `${homePath}#example`, ...copy.capabilities.compileTime },
    { href: `${homePath}#memory-example`, ...copy.capabilities.memory },
    { href: `${homePath}#c-interop-example`, ...copy.capabilities.cInterop },
    { href: `${homePath}#cross-compile`, ...copy.capabilities.crossCompile },
  ];
}
