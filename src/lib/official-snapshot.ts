import { join } from "node:path";

export function officialArticleFile(...segments: string[]) {
  const directory = process.env.ZIG_WEB_SNAPSHOT_ARTICLES;
  if (!directory) throw new Error("Load the official snapshot through pnpm dev or pnpm build.");
  return join(directory, ...segments);
}
