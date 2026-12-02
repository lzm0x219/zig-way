import { dirname } from "node:path";
import { activeLockPath, prepareSnapshot, readSnapshotLock } from "./official-content-store.mjs";

const lockPath = activeLockPath();
const local = process.argv.includes("--local");
const snapshot = await prepareSnapshot(await readSnapshotLock(lockPath), {
  download: !local,
  archives: local ? dirname(lockPath) : undefined,
});
console.log(`Official articles ready at ${snapshot.articles}`);
console.log(`Official assets ready at ${snapshot.assets}`);
