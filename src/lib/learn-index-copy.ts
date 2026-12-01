import { createHash } from "node:crypto";
import { homeCopy } from "./home-copy";
import { learnCopy } from "./learn-copy";
import { defaultLocale, type Locale } from "./locales";

interface Topic {
  title: string;
  description: string;
}

interface LearnIndexCopy {
  summary: string;
  chaptersTitle: string;
  resourcesTitle: string;
  gettingStarted: string;
  overview: string;
  platforms: Topic;
  buildSystem: Topic;
  examples: Topic;
  comparison: Topic;
  tools: Topic;
  book: Topic;
  zigGuide: string;
  ziglings: string;
  exercism: string;
}

export const learnIndexCopy = {
  en: {
    summary:
      "Start with setup, or browse Zig’s language, supported platforms, build system, and examples.",
    chaptersTitle: "Introduction",
    resourcesTitle: "Third-party resources",
    gettingStarted: "Install Zig, set up an editor, and run your first program.",
    overview: "Explore Zig’s features from a systems programming perspective.",
    platforms: {
      title: "Platform support",
      description: "Check the support levels for the machines you want to target.",
    },
    buildSystem: {
      title: "Zig build system",
      description: "Learn how to describe targets, steps, and dependencies in Zig.",
    },
    examples: {
      title: "Code examples",
      description: "See what Zig code looks like in small examples.",
    },
    comparison: {
      title: "Why Zig?",
      description: "An introduction to Zig for programmers coming from C++, D, or Rust.",
    },
    tools: {
      title: "Tools",
      description: "Find editor integrations, language servers, and other developer tools.",
    },
    book: {
      title: "Project-based introduction to Zig",
      description: "Work through an open introductory book organized around projects.",
    },
    zigGuide: "A structured guide to the language and standard library.",
    ziglings: "Learn by fixing small Zig programs.",
    exercism: "Practice Zig with exercises and request mentor feedback.",
  },
  "zh-CN": {
    summary: "从快速入门开始，也可以按主题查阅语言、平台、构建和示例。",
    chaptersTitle: "入门",
    resourcesTitle: "第三方资源",
    gettingStarted: "安装 Zig，配置编辑器，运行第一个程序。",
    overview: "从系统编程的角度了解 Zig 的语言特性。",
    platforms: {
      title: "平台支持",
      description: "查看编译器和标准库在不同目标平台上的支持情况。",
    },
    buildSystem: {
      title: "Zig 构建系统",
      description: "了解如何用 Zig 定义构建目标、步骤和依赖。",
    },
    examples: {
      title: "代码示例",
      description: "通过短小的代码片段了解 Zig 的写法。",
    },
    comparison: {
      title: "为什么选择 Zig",
      description: "写给 C++、D 和 Rust 开发者的 Zig 介绍。",
    },
    tools: {
      title: "工具与编辑器",
      description: "查找编辑器集成、语言服务器和其他开发工具。",
    },
    book: {
      title: "项目式 Zig 入门书",
      description: "通过一个个项目学习 Zig 的开放入门书。",
    },
    zigGuide: "按主题学习 Zig 语言和标准库。",
    ziglings: "通过修复短小的 Zig 程序学习语言。",
    exercism: "完成 Zig 编程练习，并可请求导师反馈。",
  },
} satisfies Record<Locale, LearnIndexCopy>;

const { gettingStarted, languageOverview } = homeCopy.en;
export const englishLearnIndexRevision = createHash("sha256")
  .update(
    JSON.stringify({
      title: learnCopy.en.title,
      gettingStarted,
      languageOverview,
      index: learnIndexCopy.en,
    }),
  )
  .digest("hex");

const initialRevision = "62fe783f42350e351bb4008fe675044fb5834d9ceda40e20a0d69f1a6c9dd217";
const reviewedLearnIndexRevisions = {
  "zh-CN": initialRevision,
} satisfies Record<Exclude<Locale, typeof defaultLocale>, string>;

export function learnIndexTranslationNeedsReview(locale: Locale) {
  return (
    locale !== defaultLocale && reviewedLearnIndexRevisions[locale] !== englishLearnIndexRevision
  );
}
