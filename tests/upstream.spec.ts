import { expect, test } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const viewers = [
  {
    path: "/documentation/0.6.0/std/",
    text: "These docs are experimental",
  },
  {
    path: "/documentation/0.17.1/std/",
    text: "Compile-time known settings overridable by the root source file.",
  },
  {
    path: "/documentation/master/std/",
    text: "Compile-time known settings overridable by the root source file.",
  },
  {
    path: "/zh-CN/documentation/0.10.1/std/",
    text: "This is a beta autodoc build",
  },
  {
    path: "/perf/",
    text: "Primary Measurement:",
  },
  {
    path: "/zh-CN/perf/",
    text: "Primary Measurement:",
  },
];

for (const viewer of viewers) {
  test(`${viewer.path} loads the local upstream viewer`, async ({ page }) => {
    const externalRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith("https://ziglang.org/")) externalRequests.push(request.url());
    });

    await page.goto(viewer.path);

    const frame = page.frameLocator("[data-upstream-viewer]");
    await expect(frame.locator("body")).toContainText(viewer.text, { timeout: 60_000 });
    await expect(page.locator("[data-upstream-viewer]")).toHaveAttribute("src", /^\/upstream\//);

    expect(externalRequests).toEqual([]);
  });
}

test("no generated page embeds the official site", async () => {
  const entries = await readdir("dist", { recursive: true, withFileTypes: true });
  const externalFrames: string[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
    const file = join(entry.parentPath, entry.name);
    const html = await readFile(file, "utf8");
    if (/<iframe[^>]+src=["']https:\/\/ziglang\.org/.test(html)) externalFrames.push(file);
  }

  expect(externalFrames).toEqual([]);
});

test("standard library versions switch locally", async ({ page }) => {
  await page.goto("/zh-CN/documentation/0.17.1/std/");
  await page.locator("[data-viewer-versions] summary").click();

  const links = page.locator("[data-viewer-versions] a");
  await expect(links).toHaveCount(21);
  await expect(page.locator("[data-viewer-versions] a[aria-current='page']")).toHaveText(
    /0\.17\.1/,
  );

  const hrefs = await links.evaluateAll((items) => items.map((item) => item.getAttribute("href")));
  expect(hrefs.every((href) => href?.startsWith("/zh-CN/documentation/"))).toBe(true);
});

test("the upstream viewer follows the site theme", async ({ page }) => {
  await page.goto("/documentation/0.17.1/std/");
  await page.evaluate(() => localStorage.setItem("zig-web-theme", "dark"));
  await page.reload();

  const viewer = page.frameLocator("[data-upstream-viewer]");
  await expect(viewer.locator("html")).toHaveAttribute("data-site-theme", "dark");
});

test("localized articles preserve chapter links and load media from the snapshot", async ({
  page,
}) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
  );
  await page.goto("/zh-CN/devlog/2024/");
  const image = page.locator('[data-article-body] img[src^="/upstream/media/"]').first();
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
  const link = page.locator(
    '[data-article-body] a[href="/zh-CN/documentation/master/#Result-Types"]',
  );
  await expect(link.first()).toBeVisible();
  await link.first().click();
  await expect(page.locator('[id="Result-Types"]')).toBeVisible();
});

test("upstream assets contain no official URLs", async () => {
  const entries = await readdir("dist/upstream", { recursive: true, withFileTypes: true });
  const references: string[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !/\.(?:css|html|js)$/.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    const source = await readFile(file, "utf8");
    if (source.includes("https://ziglang.org")) references.push(file);
  }

  expect(references).toEqual([]);
});
