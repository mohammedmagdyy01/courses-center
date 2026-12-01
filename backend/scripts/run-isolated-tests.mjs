import { readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const testsRoot = resolve(projectRoot, "tests");

async function findIsolatedTests(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return findIsolatedTests(path);
    if (entry.isFile() && entry.name.endsWith(".test.ts") && !entry.name.endsWith(".integration.test.ts")) {
      return [path];
    }
    return [];
  }));
  return nested.flat(Infinity);
}

const testFiles = (await findIsolatedTests(testsRoot)).sort();
if (testFiles.length === 0) {
  throw new Error("No isolated test files were found");
}

const result = spawnSync(process.execPath, ["--import", "tsx", "--test", ...testFiles], {
  cwd: projectRoot,
  env: { ...process.env, NODE_ENV: "test" },
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
