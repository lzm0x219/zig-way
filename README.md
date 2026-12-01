<p align="right"><sub><a href="./README.zh-CN.md">简体中文</a></sub></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="zig-web — a clearer way into Zig">
</p>

<p align="center">
  <img src="./assets/readme/preview-en.png" width="100%" alt="zig-web English homepage">
</p>

Zig's official material is deep and mostly available in English. zig-web is an independent
community project that adds a multilingual reading layer and a clear path from first install to a
working project. It is not an official Zig site; Zig's own documentation remains authoritative.

## What's inside

- **A clear path from install to first project** — choose a version, install Zig, create a project,
  and run it.
- **Reference and runnable examples** — browse the standard library, release channels, and small
  Zig programs.
- **A reading experience built for focus** — light, dark, and system themes; responsive layouts;
  works without JavaScript.

## Development

Install the pinned toolchain with [mise](https://mise.jdx.dev), then start the local site:

```sh
mise install
pnpm install
mise run dev
```

Production builds require `SITE_URL`, the public origin used for canonical links, the sitemap, and feeds:

```sh
export SITE_URL=https://example.org
pnpm build
pnpm verify:build
```

- `mise run check` runs lint, formatting, Astro types, and Zig tests.
- `mise run examples` compiles and runs the Zig examples.
- `mise run test` runs browser tests and needs Google Chrome.
- `mise run sync:official` refreshes official Zig content. `ZIG_WEB_OFFICIAL_CACHE` and
  `ZIG_WEB_OFFICIAL_REVISION` can point it at an offline snapshot.
- `TRANSLATION_FEEDBACK_URL` sets where readers send translation feedback.

If the Zig release index cannot be fetched during a build, the site falls back to the committed
`public/download/index.json` snapshot and prints a warning.

---

Released under the [MIT License](./LICENSE). Independent community project, not affiliated with or
endorsed by the Zig project or the Zig Software Foundation. Zig artwork follows its
[official licenses](https://github.com/ziglang/logo): mascots CC BY 4.0; wordmark and symbol
CC BY-SA 4.0.
