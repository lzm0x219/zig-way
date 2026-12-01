import { expect, test, type Page } from "@playwright/test";

import { selectTheme, THEME_COLORS, themeColor } from "./helpers";

const routes = ["/", "/learn/", "/documentation/", "/download/", "/zh-CN/"];

const wordmark = (page: Page, name: "light" | "dark") =>
  page.locator(`.wordmark img[src="/zig-wordmark${name === "dark" ? "-dark" : ""}.svg"]`);

const expectNoHorizontalOverflow = async (page: Page) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    ),
  ).toBe(true);
};

test.describe("theme coverage", () => {
  for (const route of routes) {
    test(`${route} supports light and dark themes`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto(route);

      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
      await expect(page.locator("html")).toHaveCSS("background-color", "rgb(250, 249, 244)");
      await expect(page.locator("html")).toHaveCSS("color", "rgb(25, 27, 22)");
      await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.light);
      await expect(wordmark(page, "light")).toBeVisible();
      await expect(wordmark(page, "dark")).toBeHidden();

      await selectTheme(page, "dark");

      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
      await expect(page.locator("html")).toHaveCSS("background-color", "rgb(26, 26, 30)");
      await expect(page.locator("html")).toHaveCSS("color", "rgb(242, 240, 237)");
      await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
      await expect(wordmark(page, "light")).toBeHidden();
      await expect(wordmark(page, "dark")).toBeVisible();
    });
  }
});

test("keeps the theme across locales", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await selectTheme(page, "dark");

  await page.goto("/zh-CN/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
});

test("localizes the theme menu", async ({ page }) => {
  await page.goto("/zh-CN/");

  const summary = page.locator("[data-theme-picker] summary");
  await expect(summary).toHaveAttribute("aria-label", "主题: 跟随系统");

  await summary.click();

  await expect(page.locator('[data-theme-option][value="light"]')).toHaveAttribute(
    "data-theme-label",
    "日间",
  );
  await expect(page.locator('[data-theme-option][value="dark"]')).toHaveAttribute(
    "data-theme-label",
    "夜间",
  );
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 320, height: 844 } });

  for (const route of ["/", "/learn/", "/documentation/"]) {
    test(`${route} has no horizontal overflow in either theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto(route);

      await expectNoHorizontalOverflow(page);

      await selectTheme(page, "dark");

      await expectNoHorizontalOverflow(page);
    });
  }
});

test.describe("tablet layout", () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  for (const route of ["/", "/learn/", "/documentation/"]) {
    test(`${route} has no horizontal overflow in either theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto(route);

      await expectNoHorizontalOverflow(page);

      await selectTheme(page, "dark");

      await expectNoHorizontalOverflow(page);
    });
  }
});
