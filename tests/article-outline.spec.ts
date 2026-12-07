import { expect, test } from "@playwright/test";

const expectNoHorizontalOverflow = async (page: import("@playwright/test").Page) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    ),
  ).toBe(true);
};

test("news and release articles expose a working page outline", async ({ page }) => {
  await page.goto("/news/2025-financials/");

  const outline = page.locator("[data-article-outline]");
  const links = outline.locator('nav a[href^="#"]');

  await expect(outline).toBeVisible();
  await expect(links).toHaveCount(8);
  await expect(links.first()).toHaveAttribute("aria-current", "location");

  const targets = await links.evaluateAll((items) =>
    items.map((item) => {
      const href = item.getAttribute("href");
      return href ? Boolean(document.getElementById(decodeURIComponent(href.slice(1)))) : false;
    }),
  );
  expect(targets.every(Boolean)).toBe(true);
});

test("article outlines collapse and stay within the mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/zh-CN/download/0.15.1/release-notes/");

  const outline = page.locator("[data-article-outline]");
  const summary = outline.locator("summary");

  await expect(summary).toContainText("本页目录");
  await expect(outline).not.toHaveAttribute("open", "");
  await expectNoHorizontalOverflow(page);

  await summary.click();
  await expect(outline).toHaveAttribute("open", "");
  await expect(outline.locator('nav a[href^="#"]').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("language reference exposes local versions and a top-level outline", async ({ page }) => {
  await page.goto("/zh-CN/");
  await page.getByRole("banner").getByRole("link", { name: "语言参考", exact: true }).click();
  await expect(page).toHaveURL(/\/zh-CN\/documentation\/0\.17\.1\/$/);

  const outline = page.locator("[data-article-outline]");
  const picker = page.locator("[data-reference-version-picker]");

  await expect(page.locator(".reference-header h1")).toHaveText("Zig 语言参考");
  await expect(page.locator(".reference-source-note")).toHaveCount(0);
  await expect(page.locator("#Variables")).toContainText("变量");
  await expect(outline.getByRole("link", { name: "变量", exact: true })).toHaveAttribute(
    "href",
    "#Variables",
  );
  for (const keyword of [
    "struct",
    "enum",
    "union",
    "opaque",
    "switch",
    "while",
    "for",
    "if",
    "defer",
    "unreachable",
    "comptime",
  ]) {
    await expect(outline.getByRole("link", { name: keyword, exact: true })).toHaveAttribute(
      "href",
      `#${keyword}`,
    );
  }
  await expect(page.locator("#extern-struct")).toContainText("extern struct");
  await expect(page.locator("#packed-struct")).toContainText("packed struct");
  await expect(page.locator("#Switching-with-Enum-Literals")).toContainText(
    "使用 enum 字面量进行 switch",
  );
  await expect(page.locator("#Inline-Switch-Prongs")).toContainText("inline switch 分支");
  await expect(page.locator("#while-with-Error-Unions")).toContainText("error union");
  await expect(page.locator("#inline-fn")).toContainText("inline fn");
  await expect(page.locator("#Error-Set-Type")).toContainText("error set 类型");
  await expect(page.locator("#Error-Union-Type")).toContainText("error union 类型");
  await expect(page.locator("#Test-Declarations")).toContainText("test 声明");
  await expect(page.locator("#Async-Functions")).toContainText("async 函数");
  await expect(outline).toBeVisible();
  await expect(outline.locator("nav a")).toHaveCount(53);
  await expect(outline.locator("nav a").first()).toHaveAttribute("aria-current", "location");

  await expect(picker.locator("summary")).toContainText("0.17.1");
  await picker.locator("summary").click();

  const versions = picker.locator("nav a");
  expect(await versions.count()).toBeGreaterThan(20);
  await expect(picker.locator('nav a[aria-current="page"]')).toHaveText("0.17.1");

  const destinations = await versions.evaluateAll((items) =>
    items.map((item) => item.getAttribute("href")),
  );
  expect(
    destinations.every(
      (href) => href?.startsWith("/zh-CN/documentation/") && !href.includes("://"),
    ),
  ).toBe(true);
  await expectNoHorizontalOverflow(page);

  await picker.getByRole("link", { name: "master", exact: true }).click();
  await expect(page).toHaveURL(/\/zh-CN\/documentation\/master\/$/);
  await expect(page.locator(".reference-header h1")).toHaveText("Zig 语言参考");
  await expect(page.locator(".reference-source-note")).toHaveCount(0);
  await expect(page.locator("#Operator-Precedence-Flowchart")).toContainText("运算符优先级流程图");
});

test("legacy language reference versions keep the same readable shell", async ({ page }) => {
  await page.goto("/zh-CN/documentation/0.6.0/");

  await expect(page.locator(".reference-header h1")).toHaveText("Zig Language Reference");
  await expect(page.locator(".article-content h1")).toHaveCount(0);
  await expect(page.locator("#navigation")).toHaveCount(0);
  await expect(page.locator("[data-article-outline]")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
