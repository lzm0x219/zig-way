import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";

import sitemap from "@astrojs/sitemap";
import llms from "astro-llms-md";

import { defaultLocale, locales, localeTags, translatedLocales } from "./src/lib/locales.ts";

const site = process.env.SITE_URL || undefined;

const llmsPages = [
  "index.html",
  "learn",
  "perf",
  ...translatedLocales.flatMap((locale) => [
    `${locale}/index.html`,
    `${locale}/learn`,
    `${locale}/perf`,
  ]),
];

export default defineConfig({
  site,
  publicDir: process.env.ZIG_WEB_SNAPSHOT_PUBLIC,
  outDir: process.env.ZIG_WEB_SNAPSHOT_DIST,
  trailingSlash: "always",
  devToolbar: { enabled: false },

  i18n: {
    defaultLocale,
    locales,
    routing: { prefixDefaultLocale: false },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  integrations: site
    ? [
        sitemap({
          filter: (url) => new URL(url).pathname !== "/documentation/",
          i18n: { defaultLocale, locales: localeTags },
        }),
        llms({
          name: "zig-web",
          description: "Independent multilingual community site for the Zig programming language",
          include: llmsPages,
          excludeSelectors: ["nav", "aside", "footer", "form", "[aria-hidden='true']", "[hidden]"],
        }),
      ]
    : [],
});
