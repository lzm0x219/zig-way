import { setGlobalProxyFromEnv } from "node:http";
import { setTimeout } from "node:timers/promises";

let configured = false;

export async function downloadOfficialFile(url) {
  if (!configured) {
    setGlobalProxyFromEnv();
    configured = true;
  }
  for (let attempt = 1; ; attempt++) {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), 60_000);
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "zig-web snapshot" },
        signal: controller.signal,
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`HTTP ${response.status}`);
      }
      const chunks = [];
      timer.refresh();
      for await (const chunk of response.body) {
        chunks.push(chunk);
        timer.refresh();
      }
      return Buffer.concat(chunks);
    } catch (error) {
      if (attempt === 3) throw new Error(`${url}: ${error.message}`, { cause: error });
      await setTimeout(400 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function mapDownloads(items, operation, concurrency = 8) {
  const queue = items.entries();
  const results = [];
  let failure;
  const worker = async () => {
    for (const [index, item] of queue) {
      if (failure) break;
      try {
        results[index] = await operation(item);
      } catch (error) {
        failure ??= error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  if (failure) throw failure;
  return results;
}
