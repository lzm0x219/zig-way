import type { Locale } from "./locales";

export const themeCopy = {
  en: {
    label: "Color theme",
    system: "Follow system",
    light: "Light",
    dark: "Dark",
  },
  "zh-CN": {
    label: "主题",
    system: "跟随系统",
    light: "日间",
    dark: "夜间",
  },
} satisfies Record<Locale, { label: string; system: string; light: string; dark: string }>;
