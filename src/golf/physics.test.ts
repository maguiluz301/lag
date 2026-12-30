import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fly, type Launch } from "./physics.ts";

const BASE: Launch = {
  ballSpeedMph: 110,
  launchDeg: 16,
  startDeg: 0,
  backspinRpm: 5500,
  sidespinRpm: 0,
  headwindMph: 0,
  crosswindMph: 0,
  firm: 0.55,
  tee: false,
};

function finiteFlight(result: ReturnType<typeof fly>) {
  for (const key of ["carryM", "totalM", "offlineM", "apexM", "descent", "hang"] as const) {
    assert.equal(Number.isFinite(result[key]), true, `${key} should be finite`);
  }
  assert.ok(result.points.length > 2, "flight should record a path");
  for (const p of result.points) {
    assert.equal(Number.isFinite(p.t + p.x + p.y + p.z), true, "flight point should be finite");
  }
  assert.equal(Number.isFinite(result.landing.x + result.landing.z), true);
}

describe("fly", () => {
  it("returns a finite landing for a typical iron launch", () => {
    const result = fly(BASE);
    finiteFlight(result);
    assert.ok(result.carryM > 80 && result.carryM < 240, `carry ${result.carryM}`);
    assert.ok(result.apexM > 8 && result.apexM < 50, `apex ${result.apexM}`);
    assert.ok(result.hang > 2 && result.hang < 10, `hang ${result.hang}`);
    assert.ok(result.totalM + 1e-9 >= result.carryM, "total includes roll after carry");
    assert.equal(result.landing.y, 0);
  });

  it("headwind reduces carry and makes the same spin climb and hang longer", () => {
    const still = fly(BASE);
    const into = fly({ ...BASE, headwindMph: 12 });
    finiteFlight(into);
    assert.ok(into.carryM < still.carryM, `headwind carry ${into.carryM} vs still ${still.carryM}`);
    assert.ok(into.apexM > still.apexM, `headwind apex ${into.apexM} vs still ${still.apexM}`);
    assert.ok(into.hang > still.hang, `headwind hang ${into.hang} vs still ${still.hang}`);
  });

  it("positive sidespin bends the ball to the right-handed fade side", () => {
    const fade = fly({ ...BASE, sidespinRpm: 900 });
    const draw = fly({ ...BASE, sidespinRpm: -900 });
    assert.ok(fade.offlineM > 2, `fade offline ${fade.offlineM}`);
    assert.ok(draw.offlineM < -2, `draw offline ${draw.offlineM}`);
  });

  it("positive start direction sends the ball to the right of the target", () => {
    const right = fly({ ...BASE, startDeg: 5 });
    const left = fly({ ...BASE, startDeg: -5 });
    assert.ok(right.offlineM > 5, `start-right offline ${right.offlineM}`);
    assert.ok(left.offlineM < -5, `start-left offline ${left.offlineM}`);
  });

  it("positive crosswind pushes the ball toward the fade side", () => {
    const still = fly(BASE);
    const cross = fly({ ...BASE, crosswindMph: 12 });
    assert.ok(
      cross.offlineM > still.offlineM + 2,
      `crosswind offline ${cross.offlineM} vs still ${still.offlineM}`,
    );
  });

  it("firmer turf adds roll without changing carry", () => {
    const soft = fly({ ...BASE, firm: 0 });
    const firm = fly({ ...BASE, firm: 1 });
    assert.ok(Math.abs(soft.carryM - firm.carryM) < 1e-9);
    assert.ok(firm.totalM > soft.totalM, `firm total ${firm.totalM} vs soft ${soft.totalM}`);
  });
});
