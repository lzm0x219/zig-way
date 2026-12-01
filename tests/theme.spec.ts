import { expect, test } from "@playwright/test";

import { selectTheme, THEME_COLORS, themeColor } from "./helpers";

test("follows the system light theme on first visit", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
  await expect(page.locator('[data-theme-option][value="system"]')).toBeChecked();
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.light);
});

test("follows the system dark theme on first visit", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
  await expect(page.locator('[data-theme-option][value="system"]')).toBeChecked();
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
});

test("switches between system, light and dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await selectTheme(page, "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "dark");
  await expect(page.locator('[data-theme-option][value="dark"]')).toBeChecked();
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
  await expect(page.locator("[data-theme-picker] summary")).toHaveAttribute(
    "aria-label",
    "Color theme: Dark",
  );

  await selectTheme(page, "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.light);

  await selectTheme(page, "system");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
  expect(await page.evaluate(() => localStorage.getItem("zig-web-theme"))).toBe("system");
});

test("keeps the chosen theme after reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await selectTheme(page, "dark");

  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "dark");
  await expect(page.locator('[data-theme-option][value="dark"]')).toBeChecked();
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
});

test("syncs the theme across tabs", async ({ context, page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  const secondPage = await context.newPage();
  await secondPage.emulateMedia({ colorScheme: "light" });
  await secondPage.goto("/");
  await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "light");

  await selectTheme(page, "dark");

  await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(secondPage.locator("html")).toHaveAttribute("data-theme-preference", "dark");
  await expect(themeColor(secondPage)).toHaveAttribute("content", THEME_COLORS.dark);
});

test("reacts to system changes while following the system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "dark" });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.dark);
});

test("ignores system changes after an explicit choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await selectTheme(page, "light");

  await page.emulateMedia({ colorScheme: "dark" });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "light");
  await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.light);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("hides the theme picker and keeps the light theme color", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    await expect(page.locator("[data-theme-picker]")).toBeHidden();
    await expect(themeColor(page)).toHaveAttribute("content", THEME_COLORS.light);
  });
});
