/**
 * Run every suite even if an earlier one fails, so a pre-existing failure
 * cannot hide the golf-model tests. Exit non-zero if any suite failed.
 */
import { spawnSync } from "node:child_process";

function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  return result.status ?? 1;
}

const suites = [
  ["--test", "scripts/**/*.test.mjs"],
  [
    "--experimental-strip-types",
    "--test",
    "src/lib/app-data/app-data.test.ts",
    "src/lib/app-data/readiness-schedule.test.ts",
    "src/lib/auth/gate-identity.test.ts",
    "src/lib/auth/sign-in-gate.test.ts",
    "src/lib/preview-path-prefix.test.ts",
  ],
  [
    "--experimental-strip-types",
    "--import",
    "./scripts/register-golf-ts-resolve.mjs",
    "--test",
    "src/golf/model.test.ts",
    "src/golf/physics.test.ts",
  ],
];

let failed = 0;
for (const args of suites) {
  const status = run(args);
  if (status !== 0) failed = status;
}
process.exit(failed);
