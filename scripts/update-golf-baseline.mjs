/**
 * Rewrite src/golf/shot-baseline.json from the current teaching model.
 *
 * This is the only supported way to refresh the snapshot. `npm test` never
 * writes that file. Run this only after an intentional model change:
 *
 *   npm run update:golf-baseline
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { derive } from "../src/golf/model.ts";
import { LESSONS, STUDIES } from "../src/golf/presets.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src/golf/shot-baseline.json");

function round(n) {
  return Math.round(n * 1e6) / 1e6;
}

function snapshot(choices) {
  const d = derive(choices);
  return {
    faceDeg: round(d.faceDeg),
    pathDeg: round(d.pathDeg),
    attackDeg: round(d.attackDeg),
    clubSpeed: round(d.clubSpeed),
    carryM: round(d.carryM),
    offlineM: round(d.offlineM),
    shape: d.shape,
  };
}

function collect(entries) {
  const out = {};
  for (const entry of entries) out[entry.id] = snapshot(entry.choices);
  return out;
}

const baseline = {
  note: "Teaching-model snapshot of derive() for every lesson and study. Not a launch-monitor measurement. Refresh only with npm run update:golf-baseline.",
  lessons: collect(LESSONS),
  studies: collect(STUDIES),
};

writeFileSync(OUT, `${JSON.stringify(baseline, null, 2)}\n`);
console.log(`Wrote ${OUT}`);
console.log(`Lessons: ${LESSONS.map((l) => l.id).join(", ")}`);
console.log(`Studies: ${STUDIES.map((s) => s.id).join(", ")}`);
