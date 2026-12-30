/**
 * Teaching-model checks for derive(). Yardages here are model outputs, not
 * launch-monitor measurements.
 *
 * Refresh the snapshot only after an intentional model change:
 *   npm run update:golf-baseline
 * A normal `npm test` run never rewrites src/golf/shot-baseline.json.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { explain } from "./explain.ts";
import { derive, offlineText, shapeName, worldX } from "./model.ts";
import { baseChoices, LESSONS, STUDIES } from "./presets.ts";
import type { Choices, Derived } from "./types.ts";

const BASELINE_PATH = join(dirname(fileURLToPath(import.meta.url)), "shot-baseline.json");

/** Explicit snapshot tolerances. Shape is matched exactly. */
const TOL = {
  faceDeg: 0.05,
  pathDeg: 0.05,
  attackDeg: 0.05,
  clubSpeed: 0.05,
  carryM: 0.05,
  offlineM: 0.05,
} as const;

type ShotSnap = {
  faceDeg: number;
  pathDeg: number;
  attackDeg: number;
  clubSpeed: number;
  carryM: number;
  offlineM: number;
  shape: string;
};

type Baseline = {
  lessons: Record<string, ShotSnap>;
  studies: Record<string, ShotSnap>;
};

const baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8")) as Baseline;

const NUMERIC_DERIVED: (keyof Derived)[] = [
  "pathDeg",
  "faceDeg",
  "attackDeg",
  "dynamicLoft",
  "shaftLean",
  "clubSpeed",
  "ballSpeed",
  "smash",
  "launch",
  "backspin",
  "sidespin",
  "spinLoft",
  "faceToPath",
  "startDeg",
  "carryM",
  "totalM",
  "offlineM",
  "curveDeg",
  "apexM",
  "descent",
  "hang",
  "lowAheadCm",
  "strikeV",
  "strikeH",
  "earlyExt",
  "repeat",
];

function shot(partial: Partial<Choices> = {}) {
  return derive(baseChoices(partial));
}

function assertFiniteShot(d: Derived, label: string) {
  for (const key of NUMERIC_DERIVED) {
    const value = d[key];
    assert.equal(typeof value, "number", `${label} ${key} should be a number`);
    assert.equal(Number.isFinite(value), true, `${label} ${key} is ${String(value)}`);
  }
  assert.equal(typeof d.shape, "string");
  assert.ok(d.shape.length > 0, `${label} shape`);
  assert.ok(d.flight.length > 2, `${label} flight path`);
  for (const p of d.flight) {
    assert.equal(Number.isFinite(p.t + p.x + p.y + p.z), true, `${label} flight point`);
  }
}

function assertPlausible(d: Derived, label: string) {
  assert.ok(d.faceDeg >= -16 && d.faceDeg <= 16, `${label} face ${d.faceDeg}`);
  assert.ok(d.pathDeg >= -14 && d.pathDeg <= 14, `${label} path ${d.pathDeg}`);
  assert.ok(d.attackDeg >= -16 && d.attackDeg <= 16, `${label} attack ${d.attackDeg}`);
  assert.ok(d.clubSpeed >= 45 && d.clubSpeed <= 120, `${label} club speed ${d.clubSpeed}`);
  assert.ok(d.carryM >= 50 && d.carryM <= 260, `${label} carry ${d.carryM}`);
  assert.ok(d.offlineM >= -80 && d.offlineM <= 80, `${label} offline ${d.offlineM}`);
  assert.ok(d.launch >= 5 && d.launch <= 42, `${label} launch ${d.launch}`);
  assert.ok(d.smash >= 1.08 && d.smash <= 1.5, `${label} smash ${d.smash}`);
  assert.ok(d.apexM > 4 && d.apexM < 55, `${label} apex ${d.apexM}`);
  assert.ok(d.totalM + 1e-9 >= d.carryM, `${label} total ${d.totalM} vs carry ${d.carryM}`);
}

function assertNear(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: actual ${actual} vs baseline ${expected} (tol ${tol})`,
  );
}

function assertBaseline(kind: "lessons" | "studies", id: string, d: Derived) {
  const snap = baseline[kind][id];
  assert.ok(snap, `${kind} ${id} is missing from the saved baseline`);
  assertNear(d.faceDeg, snap.faceDeg, TOL.faceDeg, `${kind} ${id} face`);
  assertNear(d.pathDeg, snap.pathDeg, TOL.pathDeg, `${kind} ${id} path`);
  assertNear(d.attackDeg, snap.attackDeg, TOL.attackDeg, `${kind} ${id} attack`);
  assertNear(d.clubSpeed, snap.clubSpeed, TOL.clubSpeed, `${kind} ${id} club speed`);
  assertNear(d.carryM, snap.carryM, TOL.carryM, `${kind} ${id} carry`);
  assertNear(d.offlineM, snap.offlineM, TOL.offlineM, `${kind} ${id} offline`);
  assert.equal(d.shape, snap.shape, `${kind} ${id} shape`);
}

function setDelivery(faceSet: number, pathSet: number, extra: Partial<Choices> = {}) {
  return shot({ faceMode: "set", pathMode: "set", faceSet, pathSet, ...extra });
}

describe("preset coverage", () => {
  it("iterates every lesson in LESSONS", () => {
    assert.ok(LESSONS.length >= 8, "expected the lesson chain to stay populated");
    const ids = LESSONS.map((l) => l.id);
    assert.deepEqual(ids, [...new Set(ids)], "lesson ids should be unique");
    for (const lesson of LESSONS) {
      const d = derive(lesson.choices);
      assertFiniteShot(d, `lesson ${lesson.id}`);
      assertPlausible(d, `lesson ${lesson.id}`);
      assertBaseline("lessons", lesson.id, d);
    }
    assert.deepEqual(Object.keys(baseline.lessons).sort(), [...ids].sort());
  });

  it("iterates every study in STUDIES", () => {
    assert.ok(STUDIES.length >= 7, "expected the study list to stay populated");
    const ids = STUDIES.map((s) => s.id);
    assert.deepEqual(ids, [...new Set(ids)], "study ids should be unique");
    for (const study of STUDIES) {
      const d = derive(study.choices);
      assertFiniteShot(d, `study ${study.id}`);
      assertPlausible(d, `study ${study.id}`);
      assertBaseline("studies", study.id, d);
    }
    assert.deepEqual(Object.keys(baseline.studies).sort(), [...ids].sort());
  });
});

describe("sign conventions and handedness", () => {
  it("treats positive face as open, positive path as in-to-out, and positive curve as fade", () => {
    assert.equal(shapeName(0, 0), "Straight");
    assert.equal(shapeName(0, 3), "Fade");
    assert.equal(shapeName(0, 8), "Slice");
    assert.equal(shapeName(0, -3), "Draw");
    assert.equal(shapeName(0, -8), "Hook");
    assert.equal(shapeName(4, 0), "Push");
    assert.equal(shapeName(-4, 0), "Pull");
    const open = setDelivery(5, 0);
    const closed = setDelivery(-5, 0);
    assert.ok(open.faceDeg > 0 && open.startDeg > 0, "open face starts right");
    assert.ok(closed.faceDeg < 0 && closed.startDeg < 0, "closed face starts left");
    const fade = setDelivery(4, -4);
    const draw = setDelivery(-4, 4);
    assert.ok(fade.faceToPath > 0 && fade.curveDeg > 0, "open to path curves fade-side");
    assert.ok(draw.faceToPath < 0 && draw.curveDeg < 0, "closed to path curves draw-side");
  });

  it("keeps derive() in right-handed sim space and mirrors only the display", () => {
    const right = derive(baseChoices({ grip: -1.2, handed: "right" }));
    const left = derive(baseChoices({ grip: -1.2, handed: "left" }));
    assert.equal(right.faceDeg, left.faceDeg);
    assert.equal(right.pathDeg, left.pathDeg);
    assert.equal(right.offlineM, left.offlineM);
    assert.equal(right.shape, left.shape);
    assert.equal(worldX(right.offlineM, "right"), right.offlineM);
    assert.equal(worldX(right.offlineM, "left"), -right.offlineM);
    assert.match(offlineText(12, "right", "m"), /right/);
    assert.match(offlineText(12, "left", "m"), /left/);
  });
});

describe("lesson relationships", () => {
  it("a stronger grip closes the face and does not change the path", () => {
    const weak = shot({ grip: -1.2 });
    const strong = shot({ grip: 1.2 });
    assert.ok(strong.faceDeg < weak.faceDeg - 2, `strong ${strong.faceDeg} vs weak ${weak.faceDeg}`);
    assert.equal(strong.pathDeg, weak.pathDeg);
    assert.ok(strong.startDeg < weak.startDeg, "closed face starts left of an open face");
  });

  it("a stronger grip on the slice study starts the ball farther left", () => {
    const slice = STUDIES.find((s) => s.id === "slice");
    assert.ok(slice);
    const weak = derive(slice.choices);
    const stronger = derive({ ...slice.choices, grip: 1.5 });
    assert.equal(stronger.pathDeg, weak.pathDeg);
    assert.ok(stronger.faceDeg < weak.faceDeg);
    assert.ok(stronger.startDeg < weak.startDeg);
    assert.ok(weak.pathDeg < -3, "slice path still cuts across");
  });

  it("casting costs speed, loses shaft lean, and adds launch", () => {
    const held = shot({ lag: 0.85 });
    const cast = shot({ lag: 0.12 });
    assert.ok(cast.clubSpeed < held.clubSpeed, `cast speed ${cast.clubSpeed} vs held ${held.clubSpeed}`);
    assert.ok(cast.shaftLean < held.shaftLean, `cast lean ${cast.shaftLean} vs held ${held.shaftLean}`);
    assert.ok(cast.launch > held.launch + 4, `cast launch ${cast.launch} vs held ${held.launch}`);
    assert.ok(cast.dynamicLoft > held.dynamicLoft, "casting adds loft");
    assert.ok(cast.carryM < held.carryM, "casting costs carry on the 7-iron");
    assert.ok(cast.smash < held.smash, "casting stops the iron compressing");
  });

  it("headwind reduces carry; the swing itself does not change", () => {
    const still = shot({ wind: 0 });
    const into = shot({ wind: 12 });
    assert.equal(into.faceDeg, still.faceDeg);
    assert.equal(into.pathDeg, still.pathDeg);
    assert.equal(into.clubSpeed, still.clubSpeed);
    assert.equal(into.attackDeg, still.attackDeg);
    assert.ok(into.carryM < still.carryM, `into ${into.carryM} vs still ${still.carryM}`);
    assert.ok(into.apexM > still.apexM, "into the wind the same spin climbs");
  });

  it("the slice study slices: path across, face open to that path, ball bends right", () => {
    const slice = STUDIES.find((s) => s.id === "slice");
    assert.ok(slice);
    const d = derive(slice.choices);
    assert.equal(d.shape, "Slice");
    assert.ok(d.pathDeg < -3, `slice path ${d.pathDeg} should be out-to-in`);
    assert.ok(d.faceToPath > 3, `slice face-to-path ${d.faceToPath} should be open`);
    assert.ok(d.curveDeg > 6.5, `slice curve ${d.curveDeg}`);
    assert.ok(d.offlineM > 15, `slice offline ${d.offlineM} should finish right`);
    assert.ok(d.startDeg < 0, `slice start ${d.startDeg} should be left of the target`);
    assert.ok(slice.choices.lag < 0.32, "slice study spends the angle early");
    // Lesson 06: "A slice is usually a path going to the draw side and a face open to that path."
    // For a right-handed player the draw side is left of the target, which is the out-to-in path above.
    assert.ok(d.pathDeg < 0, "slice path goes to the right-handed draw side");
  });

  it("moving the ball back steepens the descent; moving it forward shallows attack", () => {
    const back = shot({ ball: -0.7 });
    const mid = shot({ ball: 0 });
    const fwd = shot({ ball: 0.7 });
    assert.ok(back.attackDeg < mid.attackDeg, "ball back is struck while still descending more");
    assert.ok(fwd.attackDeg > mid.attackDeg, "ball forward is struck later in the arc");
    assert.ok(back.lowAheadCm > mid.lowAheadCm);
    assert.ok(fwd.lowAheadCm < mid.lowAheadCm);
  });

  it("the chain 7-iron low point is ahead of the ball; the chain driver is struck on the way up", () => {
    const iron = STUDIES.find((s) => s.id === "chain");
    const driver = STUDIES.find((s) => s.id === "chain-driver");
    assert.ok(iron && driver);
    const ironShot = derive(iron.choices);
    const driverShot = derive(driver.choices);
    assert.ok(ironShot.attackDeg < -1.2, `7-iron attack ${ironShot.attackDeg}`);
    assert.ok(ironShot.lowAheadCm > 1.5, `7-iron low point ${ironShot.lowAheadCm}`);
    assert.ok(driverShot.attackDeg > 1.2, `driver attack ${driverShot.attackDeg}`);
    assert.ok(driverShot.lowAheadCm < -1.5, `driver low point ${driverShot.lowAheadCm}`);
  });

  it("quiet hips with the same turn send the path left; clearing hips bring it from the inside", () => {
    const quiet = shot({ turn: 0.95, hips: 0.22 });
    const clear = shot({ turn: 0.95, hips: 0.8 });
    assert.ok(quiet.pathDeg < 0, `quiet-hip path ${quiet.pathDeg} should be left of target`);
    assert.ok(clear.pathDeg > quiet.pathDeg + 2, `clearing path ${clear.pathDeg} vs quiet ${quiet.pathDeg}`);
    assert.ok(clear.pathDeg > 0, "clearing hips bring the path from the inside");
  });

  it("face starts the ball and the face-to-path gap curves it", () => {
    const square = setDelivery(0, 0);
    const open = setDelivery(6, 0);
    assert.ok(Math.abs(open.startDeg) > Math.abs(square.startDeg) + 2);
    assert.ok(open.startDeg > 0);
    const push = setDelivery(6, 6);
    const draw = setDelivery(-3, 4);
    const slice = setDelivery(4, -5);
    assert.equal(push.shape, "Push");
    assert.ok(draw.curveDeg < -1.7, `draw curve ${draw.curveDeg}`);
    assert.equal(slice.shape, "Slice");
    assert.ok(Math.abs(push.curveDeg) < 1.7, "square to the path stays mostly straight");
  });

  it("a pull can be built by setting face and path together on the 7-iron", () => {
    const pull = setDelivery(-6, -6);
    assert.equal(pull.shape, "Pull");
    assert.ok(pull.startDeg < -1.7);
    assert.ok(Math.abs(pull.curveDeg) < 1.7);
  });

  it("uphill adds loft, launches higher, and moves the ball to the draw side", () => {
    const flat = shot({ lie: "flat" });
    const up = shot({ lie: "uphill" });
    assert.ok(up.dynamicLoft > flat.dynamicLoft + 3, `uphill loft ${up.dynamicLoft}`);
    assert.ok(up.launch > flat.launch + 3);
    assert.ok(up.apexM > flat.apexM + 5);
    assert.ok(up.offlineM < flat.offlineM - 3, "uphill tends to the draw side");
    assert.ok(
      up.carryM < flat.carryM,
      `uphill carry ${up.carryM} m vs flat ${flat.carryM} m; the gap is small on this 7-iron`,
    );
  });

  it("downhill takes loft off, keeps the ball down, and moves it to the fade side", () => {
    const flat = shot({ lie: "flat" });
    const down = shot({ lie: "downhill" });
    assert.ok(down.dynamicLoft < flat.dynamicLoft - 2);
    assert.ok(down.launch < flat.launch - 2);
    assert.ok(down.apexM < flat.apexM - 4);
    assert.ok(down.offlineM > flat.offlineM + 3, "downhill tends to the fade side");
  });

  it("ball above closes the face and curves toward the player; ball below opens and curves away", () => {
    const flat = shot({ lie: "flat" });
    const above = shot({ lie: "above" });
    const below = shot({ lie: "below" });
    assert.ok(above.faceDeg < flat.faceDeg - 1, `above face ${above.faceDeg}`);
    assert.ok(below.faceDeg > flat.faceDeg + 1, `below face ${below.faceDeg}`);
    assert.ok(above.offlineM < flat.offlineM - 5, "above curves toward a right-handed player");
    assert.ok(below.offlineM > flat.offlineM + 5, "below curves away");
  });

  it("standing up from a below-feet lie opens the face farther and leaks speed", () => {
    const held = shot({ lie: "below", lag: 0.7 });
    const stood = shot({ lie: "below", lag: 0.12 });
    assert.ok(stood.earlyExt > held.earlyExt);
    assert.ok(stood.faceDeg > held.faceDeg);
    assert.ok(stood.clubSpeed < held.clubSpeed);
  });

  it("moderate downwind carries farther than still air", () => {
    const still = shot({ wind: 0 });
    const down = shot({ wind: -8 });
    assert.ok(down.carryM > still.carryM, `downwind ${down.carryM} vs still ${still.carryM}`);
    assert.ok(down.apexM < still.apexM, "downwind lands hotter / lower");
  });

  it("positive crosswind moves the finish toward the fade side", () => {
    const still = shot({ cross: 0 });
    const cross = shot({ cross: 15 });
    assert.equal(cross.faceDeg, still.faceDeg);
    assert.equal(cross.pathDeg, still.pathDeg);
    assert.ok(cross.offlineM > still.offlineM + 4, `+15 cross offline ${cross.offlineM} vs still ${still.offlineM}`);
    assert.ok(cross.curveDeg > still.curveDeg, `+15 cross curve ${cross.curveDeg} vs still ${still.curveDeg}`);
    assert.match(offlineText(cross.offlineM, "right", "yd"), /right/);
  });

  it("firm turf changes roll only", () => {
    const soft = shot({ firm: 0 });
    const firm = shot({ firm: 1 });
    assert.equal(soft.carryM, firm.carryM);
    assert.equal(soft.faceDeg, firm.faceDeg);
    assert.ok(firm.totalM > soft.totalM);
  });

  it("rushing opens the face and costs speed", () => {
    const smooth = shot({ tempo: 1 });
    const rushed = shot({ tempo: 1.3 });
    assert.ok(rushed.faceDeg > smooth.faceDeg, "late face is more open");
    assert.ok(rushed.clubSpeed < smooth.clubSpeed);
  });

  it("a larger turn adds club speed when the rest of the chain is unchanged", () => {
    const short = shot({ turn: 0.5 });
    const full = shot({ turn: 1 });
    assert.ok(full.clubSpeed > short.clubSpeed + 4);
  });

  it("nicklaus study is a fade, matching the study note", () => {
    const nicklaus = STUDIES.find((s) => s.id === "nicklaus");
    assert.ok(nicklaus);
    const d = derive(nicklaus.choices);
    assert.equal(d.shape, "Fade");
    assert.ok(d.curveDeg > 1.7);
    assert.ok(d.faceToPath > 0);
  });
});

describe("lesson contradictions kept visible", () => {
  it(
    "CONTRADICTION: lesson 07 says downhill does the opposite of uphill, including carry",
    {
      todo: "Lesson 07: 'Uphill adds loft and tends to send the ball to the draw side, higher and shorter. Downhill does the opposite.' Chain 7-iron downhill carry is shorter than flat, not longer.",
    },
    () => {
      const flat = shot({ lie: "flat" });
      const down = shot({ lie: "downhill" });
      assert.ok(
        down.carryM > flat.carryM,
        `downhill carry ${down.carryM} vs flat ${flat.carryM}; lesson says downhill is the opposite of shorter`,
      );
    },
  );

  it(
    "CONTRADICTION: lesson 07 says uphill is shorter, but the driver goes farther",
    {
      todo: "Lesson 07: uphill is 'higher and shorter'. Chain-driver setup uphill carry is longer than flat.",
    },
    () => {
      const flat = derive(baseChoices({ club: "driver", tilt: 0.65, ball: 0.15, lie: "flat" }));
      const up = derive(baseChoices({ club: "driver", tilt: 0.65, ball: 0.15, lie: "uphill" }));
      assert.ok(up.carryM < flat.carryM, `driver uphill carry ${up.carryM} vs flat ${flat.carryM}`);
    },
  );

  it(
    "CONTRADICTION: lesson 03 says a ball forward of the low point is struck on the way up",
    {
      todo: "Lesson 03 / Ball hint: 'Forward of the low point is struck on the way up.' Chain 7-iron at ball +1 still has negative attack.",
    },
    () => {
      const fwd = shot({ ball: 1 });
      assert.ok(fwd.attackDeg > 0, `7-iron ball +1 attack ${fwd.attackDeg}, lowAheadCm ${fwd.lowAheadCm}`);
    },
  );

  it(
    "CONTRADICTION: explain copy says downwind carries farther, including at strong downwind",
    {
      todo: "explain.ts: 'Downwind, the ball carries farther and lands hotter.' Chain 7-iron at wind -20 carries less than still air.",
    },
    () => {
      const still = shot({ wind: 0 });
      const down = shot({ wind: -20 });
      assert.ok(down.carryM > still.carryM, `wind -20 carry ${down.carryM} vs still ${still.carryM}`);
    },
  );

  it(
    "CONTRADICTION: lesson 06 says set face and path can build a push on the driver this lesson loads",
    {
      todo: "Lesson 06 try: 'set the face and the path yourself. Build a push, a pull, a draw, and a slice.' On the lesson driver, faceSet=pathSet=6 measures a different path and shapes as Slice, not Push.",
    },
    () => {
      const lesson = LESSONS.find((l) => l.id === "facepath");
      assert.ok(lesson);
      const push = derive({
        ...lesson.choices,
        faceMode: "set",
        pathMode: "set",
        faceSet: 6,
        pathSet: 6,
      });
      assert.equal(push.shape, "Push", `driver set 6/6 shaped ${push.shape}, path ${push.pathDeg}, face ${push.faceDeg}`);
    },
  );

  it(
    "CONTRADICTION: +15 crosswind flight bends right, but the Why copy still says hook side",
    {
      todo: "Crosswind hint: 'Positive wind pushes the ball toward a fade.' At cross +15 the chain 7-iron finishes right and the lede says it bends right, while the body still says the face is closed to the path and the ball bends to the hook side.",
    },
    () => {
      const choices = baseChoices({ cross: 15 });
      const d = derive(choices);
      const copy = explain(choices, d);
      assert.ok(d.offlineM > 0, `+15 cross offline ${d.offlineM}`);
      assert.ok(d.curveDeg > 1.2, `+15 cross curve ${d.curveDeg}`);
      assert.equal(
        copy.body.includes("hook side"),
        false,
        `Why body still claims hook side: ${copy.body}`,
      );
      assert.match(copy.lede, /bends right/);
    },
  );

  it(
    "CONTRADICTION: setting driver path does not produce that path",
    {
      todo: "Lesson 06 try and the Path slider say the player can set the path. On a default driver, pathSet 0 measures about -1.45 deg and pathSet 8 measures about 5.51 deg.",
    },
    () => {
      const zero = derive(baseChoices({ club: "driver", pathMode: "set", pathSet: 0 }));
      const eight = derive(baseChoices({ club: "driver", pathMode: "set", pathSet: 8 }));
      assert.ok(Math.abs(zero.pathDeg) < 0.5, `driver pathSet 0 measured ${zero.pathDeg}`);
      assert.ok(Math.abs(eight.pathDeg - 8) < 0.5, `driver pathSet 8 measured ${eight.pathDeg}`);
    },
  );

  it(
    "CONTRADICTION: upright plane on short irons produces a non-physical path",
    {
      todo: "Plane slider allows -1 upright. On 7-iron plane -0.75 and on 9-iron/pw/sw around -0.4, measured path jumps to about -179 deg.",
    },
    () => {
      const seven = shot({ plane: -0.75 });
      const nine = shot({ club: "9i", plane: -0.5 });
      assert.ok(Math.abs(seven.pathDeg) < 20, `7-iron plane -0.75 path ${seven.pathDeg}`);
      assert.ok(Math.abs(nine.pathDeg) < 20, `9-iron plane -0.5 path ${nine.pathDeg}`);
    },
  );
});
