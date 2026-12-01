import { expect, test, type Page } from "@playwright/test";

const picker = (page: Page) => page.locator("[data-theme-picker]");
const summary = (page: Page) => picker(page).locator("summary");
const option = (page: Page, value: "system" | "light" | "dark") =>
  page.locator(`[data-theme-option][value="${value}"]`);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
});

test("opens with the keyboard and stays open while arrowing", async ({ page }) => {
  await summary(page).focus();
  await page.keyboard.press("Enter");
  await expect(picker(page)).toHaveJSProperty("open", true);

  await page.keyboard.press("Tab");
  await expect(option(page, "system")).toBeFocused();
  await page.keyboard.press("ArrowDown");

  await expect(option(page, "light")).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(picker(page)).toHaveJSProperty("open", true);

  await page.keyboard.press("Escape");
  await expect(picker(page)).toHaveJSProperty("open", false);
  await expect(summary(page)).toBeFocused();
});

test("closes after a mouse selection and returns focus", async ({ page }) => {
  await summary(page).click();
  await picker(page)
    .locator("label")
    .filter({ has: option(page, "dark") })
    .click();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(picker(page)).toHaveJSProperty("open", false);
  await expect(summary(page)).toBeFocused();
});

test("closes when clicking outside", async ({ page }) => {
  await summary(page).click();
  await expect(picker(page)).toHaveJSProperty("open", true);

  await page.mouse.click(5, 300);

  await expect(picker(page)).toHaveJSProperty("open", false);
});

test("closes when focus leaves the menu", async ({ page }) => {
  await summary(page).click();
  await expect(picker(page)).toHaveJSProperty("open", true);

  await page.locator("main a").first().focus();

  await expect(picker(page)).toHaveJSProperty("open", false);
});

test("announces the current choice", async ({ page }) => {
  await expect(summary(page)).toHaveAttribute("aria-label", "Color theme: Follow system");

  await summary(page).click();
  await picker(page)
    .locator("label")
    .filter({ has: option(page, "dark") })
    .click();

  await expect(summary(page)).toHaveAttribute("aria-label", "Color theme: Dark");
});
