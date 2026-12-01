import { createHash } from "node:crypto";
import { homeCopy } from "./home-copy";
import { defaultLocale, type Locale } from "./locales";

interface LearnCopy {
  title: string;
  summary: string;
  verifyTitle: string;
  verifyDescription: string;
  examplesTitle: string;
  toolsTitle: string;
  toolsDescription: string;
  toolsLink: string;
  helloTitle: string;
  helloDescription: string;
}

export const learnCopy = {
  en: {
    toolsTitle: "Recommended tools",
    toolsDescription:
      "Choose an editor with Zig syntax highlighting. ZLS adds completion and diagnostics.",
    toolsLink: "Zig tool directory",
    helloTitle: "Run Hello World",
    helloDescription: "Save this program as hello.zig, then run it from the terminal.",
    title: "Learn Zig",
    summary:
      "Choose a version, create and test your first project, then explore the language through runnable examples.",
    verifyTitle: "Verify the installation",
    verifyDescription:
      "Extract the archive for your system and add the directory containing the Zig executable to PATH. Then run this command.",
    examplesTitle: "Explore the examples",
  },
  "zh-CN": {
    toolsTitle: "推荐工具",
    toolsDescription: "用支持 Zig 语法高亮的编辑器编写代码。安装 ZLS 可启用补全和诊断。",
    toolsLink: "Zig 工具目录",
    helloTitle: "运行 Hello World",
    helloDescription: "把下面的程序保存为 hello.zig，然后在终端运行。",
    title: "学习 Zig",
    summary: "选好版本，创建并测试第一个项目，再通过可运行的示例了解 Zig。",
    verifyTitle: "确认安装",
    verifyDescription:
      "下载适合你系统的压缩包并解压，将 Zig 可执行文件所在的目录加入 PATH，然后运行这条命令。",
    examplesTitle: "继续看示例",
  },
} satisfies Record<Locale, LearnCopy>;

const { releases, projectFlow, buildModes, capabilities } = homeCopy.en;
export const englishLearnRevision = createHash("sha256")
  .update(JSON.stringify({ learn: learnCopy.en, releases, projectFlow, buildModes, capabilities }))
  .digest("hex");

const initialRevision = "7d4c891a8bfb41e07e5f90af2ebd3e12389b996bc07deb5608f7df0b011be694";
const reviewedLearnRevisions = {
  "zh-CN": initialRevision,
} satisfies Record<Exclude<Locale, typeof defaultLocale>, string>;

export function learnTranslationNeedsReview(locale: Locale) {
  return locale !== defaultLocale && reviewedLearnRevisions[locale] !== englishLearnRevision;
}
