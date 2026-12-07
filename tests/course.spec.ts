import { expect, test, type Page } from "@playwright/test";

import { selectTheme } from "./helpers";

// Worst WCAG contrast inside the lesson's highlighted code, measured against the
// surface the block actually sits on. Shiki paints token colours inline and only
// swaps to the dark palette through `--shiki-dark`, so a missing CSS rule shows
// up here as unreadable text rather than as a visual diff.
const codeContrast = (page: Page) =>
  page.evaluate(() => {
    const parse = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
    const luminance = (color: number[]) => {
      const [r, g, b] = color.map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: number[], b: number[]) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    const surfaceOf = (element: Element) => {
      for (let node = element.parentElement; node; node = node.parentElement) {
        const background = getComputedStyle(node).backgroundColor;
        if (!background.startsWith("rgba(0, 0, 0, 0")) return parse(background);
      }
      return parse(getComputedStyle(document.body).backgroundColor);
    };

    let worst = { ratio: Infinity, text: "" };
    let tokens = 0;
    for (const block of document.querySelectorAll(".course-code .astro-code")) {
      const surface = surfaceOf(block);
      for (const token of block.querySelectorAll("span")) {
        if (!token.textContent?.trim()) continue;
        tokens += 1;
        const ratio = contrast(parse(getComputedStyle(token).color), surface);
        if (ratio < worst.ratio) worst = { ratio, text: token.textContent.trim().slice(0, 24) };
      }
    }
    return { tokens, ...worst };
  });

test.describe("learn course", () => {
  test("index exposes the full curriculum", async ({ page }) => {
    await page.goto("/zh-CN/learn/course/");

    await expect(page.getByRole("heading", { level: 1, name: "Zig 从零到主力语言" })).toBeVisible();
    await expect(page.locator("a.course-lesson-row")).toHaveCount(33);
    await expect(page.getByRole("heading", { name: "12 天压缩路线" })).toBeVisible();
    await expect(page.getByRole("link", { name: /从第 1 课开始/ })).toBeVisible();
  });

  test("lesson navigation, code and quiz work", async ({ page }) => {
    await page.goto("/zh-CN/learn/course/01-zig-program-anatomy/");

    await expect(
      page.getByRole("heading", { level: 1, name: "一个 Zig 程序由什么组成" }),
    ).toBeVisible();
    await expect(page.locator(".course-code").first()).toBeVisible();

    const question = page.locator(".course-quiz-question").first();
    await question.getByRole("button", { name: "不可改值" }).click();
    await expect(question.locator(".course-quiz-feedback")).toContainText("对了");

    await page.locator(".course-pagination-next").click();
    await expect(page).toHaveURL(/02-integers-floats-casts\/$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "整数、浮点、溢出与类型转换" }),
    ).toBeVisible();
  });

  test("reference pages use the same shell", async ({ page }) => {
    await page.goto("/zh-CN/learn/reference/");

    await expect(page.getByRole("heading", { level: 1, name: "速查与术语" })).toBeVisible();
    await page.getByRole("link", { name: /标准库地图/ }).click();

    await expect(page.getByRole("heading", { level: 1, name: "标准库地图" })).toBeVisible();
    await expect(page.locator(".course-code").first()).toBeVisible();
  });

  test("highlighted code stays legible in both themes", async ({ page }) => {
    await page.goto("/zh-CN/learn/course/02-integers-floats-casts/");

    for (const theme of ["light", "dark"] as const) {
      await selectTheme(page, theme);
      const { tokens, ratio, text } = await codeContrast(page);

      expect(tokens).toBeGreaterThan(100);
      expect(ratio, `${theme} theme, faintest token: ${text}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("mobile course page has no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/zh-CN/learn/course/01-zig-program-anatomy/");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);
  });
});
