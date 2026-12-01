import { expect, test } from "@playwright/test";

const locales = ["en", "zh-CN"];

const pagePath = (locale: string, path = "") =>
  locale === "en" ? `/${path}` : `/${locale}/${path}`;

test.describe("internal navigation", () => {
  for (const locale of locales) {
    test(`${locale} header and footer stay on this site`, async ({ page }) => {
      for (const path of ["", "learn/", "learn/getting-started/"]) {
        await page.goto(pagePath(locale, path));

        const external = await page.locator("header a[href], footer a[href]").evaluateAll((links) =>
          links
            .filter((link) => !(link as HTMLElement).hasAttribute("data-official-site"))
            .map((link) => link.getAttribute("href"))
            .filter((href) => href?.startsWith("https://ziglang.org")),
        );

        expect(external).toEqual([]);
      }
    });
  }

  test("localized content links resolve to this site", async ({ page }) => {
    await page.goto("/zh-CN/intro/platform-support/");

    const external = await page
      .locator("main a[href^='https://ziglang.org']")
      .evaluateAll((links) =>
        links
          .map((link) => ({
            href: link.getAttribute("href"),
            text: link.textContent?.trim(),
          }))
          .filter(({ text }) => text !== "官网原文"),
      );

    expect(external).toEqual([]);
  });
});
