import type { Page } from "@playwright/test";

export const THEME_COLORS = {
  light: "#faf9f4",
  dark: "#1a1a1e",
} as const;

export const themeColor = (page: Page) => page.locator('meta[name="theme-color"]');

export const selectTheme = async (page: Page, value: "system" | "light" | "dark") => {
  await page.locator("[data-theme-picker] summary").click();
  await page
    .locator("[data-theme-picker] label")
    .filter({ has: page.locator(`[data-theme-option][value="${value}"]`) })
    .click();
};
