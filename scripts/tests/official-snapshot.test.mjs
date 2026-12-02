import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import test from "node:test";
import { archiveName, packCandidate, prepareSnapshot } from "../official-content-store.mjs";
import { publishSnapshot } from "../publish-official-content.mjs";

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "zig-web-snapshot-"));
  const candidate = join(directory, "candidate");
  for (const name of ["articles", "assets"]) {
    const part = join(candidate, name);
    await mkdir(part, { recursive: true });
    await writeFile(join(part, "data"), name);
  }
  const lock = await packCandidate(candidate, "a".repeat(40));
  return { directory, candidate, lock };
}

test("snapshot parts are repeatable and corrupt cache entries are replaced", async () => {
  const { directory, candidate, lock } = await fixture();
  const previousCache = process.env.ZIG_WEB_OFFICIAL_CONTENT;
  process.env.ZIG_WEB_OFFICIAL_CONTENT = join(directory, "cache");
  try {
    assert.deepEqual(await packCandidate(candidate, lock.sourceRevision), lock);
    const first = await prepareSnapshot(lock, { archives: candidate });
    await unlink(join(first.articles, "data"));
    const restored = await prepareSnapshot(lock);
    assert.equal(await readFile(join(restored.articles, "data"), "utf8"), "articles");
    assert.equal(restored.assets, first.assets);
    assert.notEqual(restored.articles, first.articles);
  } finally {
    if (previousCache === undefined) delete process.env.ZIG_WEB_OFFICIAL_CONTENT;
    else process.env.ZIG_WEB_OFFICIAL_CONTENT = previousCache;
    await rm(directory, { recursive: true, force: true });
  }
});

test("failed uploads and failed remote verification preserve the active lock", async () => {
  const { directory, candidate, lock } = await fixture();
  const target = join(directory, "active.json");
  await writeFile(target, "previous lock");
  const assets = new Map();
  const published = (name) => ({
    digest: `sha256:${lock[name].sha256}`,
    size: lock[name].bytes,
  });
  const articleAsset = archiveName("articles", lock.articles);
  const viewerAsset = archiveName("assets", lock.assets);
  try {
    await assert.rejects(
      publishSnapshot(candidate, lock, target, {
        assets: () => assets,
        upload: (file) => {
          if (basename(file) === viewerAsset) throw new Error("upload failed");
          assets.set(articleAsset, published("articles"));
        },
      }),
      /upload failed/,
    );
    assert.equal(await readFile(target, "utf8"), "previous lock");
    await assert.rejects(
      publishSnapshot(candidate, lock, target, {
        assets: () => assets,
        upload: () => assets.set(viewerAsset, { ...published("assets"), digest: "bad" }),
      }),
      /failed verification/,
    );
    assert.equal(await readFile(target, "utf8"), "previous lock");
    assets.set(viewerAsset, published("assets"));
    await assert.rejects(
      publishSnapshot(candidate, lock, target, {
        assets: async () => {
          await writeFile(target, "separately activated lock");
          return assets;
        },
        upload: () => assert.fail("existing assets must be reused"),
      }),
      /changed during publication/,
    );
    assert.equal(await readFile(target, "utf8"), "separately activated lock");
    await publishSnapshot(candidate, lock, target, {
      assets: () => assets,
      upload: () => assert.fail("existing assets must be reused"),
    });
    assert.deepEqual(JSON.parse(await readFile(target, "utf8")), lock);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test(
  "different snapshots published from the same baseline cannot both activate",
  { timeout: 5_000 },
  async () => {
    const { directory, candidate, lock } = await fixture();
    const target = join(directory, "active.json");
    const contenders = [lock, { ...lock, sourceRevision: "b".repeat(40) }];
    const assets = new Map(
      ["articles", "assets"].map((name) => [
        archiveName(name, lock[name]),
        { digest: `sha256:${lock[name].sha256}`, size: lock[name].bytes },
      ]),
    );
    const verified = Promise.withResolvers();
    let verifications = 0;
    try {
      await writeFile(target, "previous lock");
      const results = await Promise.allSettled(
        contenders.map((contender) => {
          let requests = 0;
          return publishSnapshot(candidate, contender, target, {
            assets: async () => {
              if (++requests === 2) {
                if (++verifications === contenders.length) verified.resolve();
                await verified.promise;
              }
              return assets;
            },
            upload: () => assert.fail("existing assets must be reused"),
          });
        }),
      );
      const winner = results.findIndex(({ status }) => status === "fulfilled");
      assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1);
      const rejected = results.find(({ status }) => status === "rejected");
      assert.match(rejected.reason.message, /activation is locked|changed during publication/);
      assert.deepEqual(JSON.parse(await readFile(target, "utf8")), contenders[winner]);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);

test("a change during candidate validation stops publication before any remote work", async () => {
  const { directory, candidate, lock } = await fixture();
  const target = join(directory, "active.json");
  try {
    await writeFile(target, "previous lock");
    await assert.rejects(
      publishSnapshot(candidate, lock, target, {
        validate: () => writeFile(target, "newly activated lock"),
        assets: () => assert.fail("stale candidates must not make remote requests"),
        upload: () => assert.fail("stale candidates must not upload"),
      }),
      /changed during publication/,
    );
    assert.equal(await readFile(target, "utf8"), "newly activated lock");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
