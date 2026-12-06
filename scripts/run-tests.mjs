// Runs every src/**/*.test.ts with tsx (node --import tsx), one process per file.
//
// The tests are plain scripts: they print their own results and throw at the end
// when something failed, so a non-zero exit code is the failure signal. Each file
// gets its own process because some of them install globals (sessionStorage)
// before importing the module under test.
//
// Exit code: 0 when every file passed, 1 when any failed or none were found.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath, not .pathname: .pathname keeps %20 and percent-encoded CJK, so a checkout
// under a path with spaces or Chinese characters would fail with ENOENT.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");

function findTests(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findTests(path);
    return entry.isFile() && entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

const files = findTests(SRC).sort();
if (files.length === 0) {
  console.error("no *.test.ts files found under src/");
  process.exit(1);
}

const failed = [];
for (const file of files) {
  const name = relative(ROOT, file);
  console.log(`\n=== ${name}`);
  // node --import tsx instead of node_modules/.bin/tsx: the .bin shim is a .cmd file on
  // Windows, which spawnSync cannot start without a shell.
  const run = spawnSync(process.execPath, ["--import", "tsx", file], { cwd: ROOT, stdio: "inherit" });
  if (run.error) console.error(`could not start tsx: ${run.error.message}`);
  if (run.status !== 0) failed.push(name);
}

console.log(`\n${files.length - failed.length}/${files.length} test files passed`);
if (failed.length > 0) {
  console.error(`failed:\n  ${failed.join("\n  ")}`);
  process.exit(1);
}
