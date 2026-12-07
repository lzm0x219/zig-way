# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Multilingual readers who want to understand Zig or start using it, together with existing Zig developers who need a fast entry point to learning material, releases, and community resources.

## Product Purpose

An independent, non-official Zig community site that turns official Zig material into readable native-language entry points, a hands-on onboarding path, examples, and current release and community navigation.

Success metrics are not yet defined. The working goal is that a reader can move from first interest to a running first project without leaving their language for basic orientation.

## Positioning

An independent editorial layer over official Zig content. It curates and localizes source material for readers, while keeping provenance visible and avoiding any claim of official affiliation.

## Operating Context

The site is a statically generated multilingual publication. An explicit sync prepares a versioned snapshot of official articles, version data, and viewer assets with source URLs and revisions. Builds consume the pinned snapshot. Translations are authored in this repository and reviewed through a feedback template or a configured feedback URL. Readers can switch languages while staying on the same page where a translation exists.

## Capabilities and Constraints

- Two locales: English and Simplified Chinese.
- Static site with no application backend or user accounts.
- English is the default locale; localized homepages and learning pages are authored per locale.
- Official content is synced from Zig sources; official localized page variants are not reused.
- The site includes a learning guide, a 33-lesson Chinese course with runnable Zig examples, reference pages, version and documentation links, RSS feeds, sitemap output, light/dark/system themes, and responsive layouts.
- Release information comes from the pinned snapshot of the official Zig release index.

## Brand Commitments

- The product is independent and must not present itself as the official Zig website.
- It uses the official Zig wordmark, symbol, and mascots under their published licenses; sponsor marks identify the Zig Software Foundation's corporate sponsors.
- Product voice and personality guidelines are not yet established.

## Evidence on Hand

- `content.lock.json` pins the article and asset archives published as release assets. The
  article manifest and both archives are available locally under `.cache/official/`.
- Authored translations are stored in `src/content/official-locales/`. The build derives its
  translation index from the authored translations and the locked articles.
- Zig examples: `examples/`.
- Brand and artwork licensing details: `README.md`, `public/licenses/`.
- Browser regression tests: `tests/`.
- No user accounts, customer testimonials, proprietary community data, or product analytics are present.

## Product Principles

1. Stay independent and never imply official affiliation.
2. Meet readers in their language and preserve their place when they switch locales.
3. Keep imported material traceable to its official source.
4. Stay static, fast, and deployable without a backend.
5. Make the path from orientation to a first running Zig project clear.
