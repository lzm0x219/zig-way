export function isTechnicalArchive(path: string) {
  return path.startsWith("/documentation/") || /^\/download\/[^/]+\//.test(path);
}
