import { mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const tempDir = path.join(projectRoot, ".vitest-temp", `run-${process.pid}`);
const env = { ...process.env };

if (isWindows) {
  mkdirSync(tempDir, { recursive: true });
  env.TEMP = tempDir;
  env.TMP = tempDir;
  env.TMPDIR = tempDir;
}

const vitestCli = path.join(projectRoot, "node_modules", "vitest", "vitest.mjs");
const args = [vitestCli, "run", ...(isWindows ? ["--maxWorkers=1", "--no-file-parallelism"] : []), ...process.argv.slice(2)];

try {
  const result = spawnSync(process.execPath, args, {
    cwd: projectRoot,
    env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} catch (error) {
  console.error("Failed to start Vitest:", error);
  process.exitCode = 1;
} finally {
  if (isWindows) {
    rmSync(tempDir, { recursive: true, force: true });
  }
}
