import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";

import sitemap from "@astrojs/sitemap";

import { defaultLocale, locales, localeTags } from "./src/lib/locales.ts";

const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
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
      ]
    : [],
});
