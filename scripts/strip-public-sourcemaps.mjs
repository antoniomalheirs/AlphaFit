import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = path.join(projectRoot, "public");

async function removeSourceMaps(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return 0;
    throw error;
  }

  let removed = 0;
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      removed += await removeSourceMaps(entryPath);
    } else if (entry.isFile() && entry.name.endsWith(".map")) {
      await rm(entryPath);
      removed += 1;
    }
  }
  return removed;
}

const removed = await removeSourceMaps(publicRoot);
console.info(`[build] Removed ${removed} public source map${removed === 1 ? "" : "s"}.`);
