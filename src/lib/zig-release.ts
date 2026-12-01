const zigOrigin = "https://ziglang.org";
const indexUrl = new URL("/download/index.json", zigOrigin);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function officialUrl(value: unknown): string | undefined {
  const url = typeof value === "string" ? URL.parse(value) : null;
  return url?.origin === zigOrigin ? url.href : undefined;
}

function compareVersions(a: string, b: string) {
  const [aMajor = 0, aMinor = 0, aPatch = 0] = a.split(".").map(Number);
  const [bMajor = 0, bMinor = 0, bPatch = 0] = b.split(".").map(Number);
  return bMajor - aMajor || bMinor - aMinor || bPatch - aPatch;
}

async function loadReleaseEntries() {
  const response = await fetch(indexUrl, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`Could not read the official Zig release index (HTTP ${response.status}).`);
  }

  const data: unknown = await response.json();
  if (!isObject(data)) {
    throw new Error("Expected a version map in the Zig release index.");
  }

  const stable = Object.entries(data)
    .filter(([version]) => /^\d+\.\d+\.\d+$/.test(version))
    .sort(([a], [b]) => compareVersions(a, b));

  return { stable, development: data.master };
}

let releaseEntries: ReturnType<typeof loadReleaseEntries> | undefined;

function getReleaseEntries() {
  releaseEntries ??= loadReleaseEntries().catch((error: unknown) => {
    releaseEntries = undefined;
    throw error;
  });
  return releaseEntries;
}

export async function getCurrentReleases() {
  const {
    stable: [latest],
    development,
  } = await getReleaseEntries();
  if (!latest || !isObject(latest[1])) {
    throw new Error("No stable release found in the official Zig release index.");
  }

  const [version, release] = latest;
  const docs = officialUrl(release.docs);
  if (!docs) {
    throw new Error("Expected a link to ziglang.org for the latest Zig documentation.");
  }

  const master = isObject(development) ? development : undefined;
  const masterDocs = officialUrl(master?.docs);

  return {
    stable: {
      version,
      docs,
      notes: officialUrl(release.notes),
      stdDocs: officialUrl(release.stdDocs),
    },
    development:
      typeof master?.version === "string" && master.version.length > 0 && masterDocs
        ? { version: master.version, docs: masterDocs, stdDocs: officialUrl(master.stdDocs) }
        : undefined,
  };
}

export async function getStableReleaseHistory() {
  const { stable: entries } = await getReleaseEntries();

  return entries
    .flatMap(([version, release]) => {
      if (!isObject(release) || typeof release.date !== "string") return [];

      const docs = officialUrl(release.docs);
      const pubDate = new Date(release.date);
      if (!docs || Number.isNaN(pubDate.getTime())) return [];

      return [{ version, docs, pubDate }];
    })
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
}
