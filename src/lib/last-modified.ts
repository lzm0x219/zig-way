import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import type { Locale } from "./locales";

const root = process.cwd();
const timestamps = new Map<string, number | undefined>();
let gitHistory: boolean | undefined;

function hasGitHistory() {
  if (gitHistory === undefined) {
    try {
      execFileSync("git", ["rev-parse", "--verify", "HEAD"], {
        cwd: root,
        stdio: "ignore",
      });
      gitHistory = true;
    } catch {
      gitHistory = false;
    }
  }
  return gitHistory;
}

function sourceTimestamp(file: string) {
  if (!timestamps.has(file)) {
    let timestamp: number | undefined;
    if (hasGitHistory()) {
      try {
        const commitDate = execFileSync("git", ["log", "-1", "--format=%cI", "--", file], {
          cwd: root,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        if (commitDate) timestamp = Date.parse(commitDate);
      } catch {}
    }
    if (timestamp === undefined || Number.isNaN(timestamp)) {
      try {
        timestamp = statSync(join(root, file)).mtimeMs;
      } catch {}
    }
    timestamps.set(file, timestamp);
  }
  return timestamps.get(file);
}

export function lastModified(...files: string[]) {
  const values = files.flatMap((file) => {
    const timestamp = sourceTimestamp(file);
    return timestamp === undefined ? [] : [timestamp];
  });
  return values.length ? new Date(Math.max(...values)) : undefined;
}

export const lastUpdatedLabels: Record<Locale, string> = {
  en: "Last updated",
  "zh-CN": "最后更新",
};

export function formatLastModified(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
}
