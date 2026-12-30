import { CLUBS } from "./clubs";
import { bodyFace, measureDelivery } from "./kinematics";
import { fly } from "./physics";
import type { Choices, Derived, Handed } from "./types";
import { clamp } from "./vec";

export function strikeLabel(v: number, h: number): string {
  const vert = v > 0.28 ? "high" : v < -0.28 ? "low" : "middle";
  const hor = h > 0.28 ? "toe" : h < -0.28 ? "heel" : "";
  if (vert === "middle" && !hor) return "center";
  if (vert === "middle") return hor;
  return hor ? `${vert}-${hor}` : vert;
}

export function shapeName(start: number, curve: number): string {
  const s = Math.abs(start) < 1.7 ? 0 : start > 0 ? 1 : -1;
  const big = Math.abs(curve) >= 6.5;
  const c = Math.abs(curve) < 1.7 ? 0 : curve > 0 ? 1 : -1;
  if (s === 0 && c === 0) return "Straight";
  if (s === 0 && c < 0) return big ? "Hook" : "Draw";
  if (s === 0 && c > 0) return big ? "Slice" : "Fade";
  if (s > 0 && c === 0) return "Push";
  if (s < 0 && c === 0) return "Pull";
  if (s > 0 && c < 0) return big ? "Push-hook" : "Push-draw";
  if (s < 0 && c > 0) return big ? "Pull-slice" : "Pull-fade";
  if (s > 0 && c > 0) return big ? "Slice" : "Push-fade";
  if (s < 0 && c < 0) return big ? "Hook" : "Pull-hook";
  return "Curve";
}

function speedOf(c: Choices, early: number): number {
  const club = CLUBS[c.club];
  const turnF = 0.84 + 0.2 * clamp(c.turn, 0.3, 1);
  const seq = clamp(c.hips, 0, 1) * (0.58 + clamp(c.lag, 0, 1) * 0.42);
  const seqF = 0.9 + 0.18 * seq;
  let tempoF = 1;
  if (c.tempo < 0.85) tempoF = 0.97;
  if (c.tempo > 1.18) tempoF = 0.94;
  const stanceF = 1 - Math.max(0, Math.abs(c.stance) - 0.65) * 0.05;
  return club.speed * turnF * seqF * tempoF * stanceF * (1 - early * 0.07);
}

export function derive(c: Choices): Derived {
  const club = CLUBS[c.club];
  const measured = measureDelivery(c);
  const pathDeg = measured.pathDeg;
  const attackDeg = measured.attackDeg;
  const faceDeg = bodyFace(c, pathDeg);
  const faceToPath = faceDeg - pathDeg;
  const shaftLean = measured.shaftLean;
  const dynamicLoft = clamp(
    club.loft - shaftLean * 0.62 + Math.max(0, attackDeg) * 0.55 - c.grip * 0.45,
    Math.max(6, club.loft * 0.55),
    club.loft + 14,
  );
  const spinLoft = clamp(dynamicLoft - attackDeg, 4, 60);
  const early = measured.earlyExt;
  const clubSpeed = speedOf(c, early);
  let strikeV = early * 0.65 + (c.lag < 0.3 ? 0.2 : 0);
  if (attackDeg < -6.5 && c.ball < -0.25) strikeV -= 0.4;
  strikeV = clamp(strikeV, -1, 1);
  const strikeH = clamp((pathDeg < -3 ? -0.3 : pathDeg > 4 ? 0.12 : 0) - c.grip * 0.04, -1, 1);
  const off = Math.min(1, Math.hypot(strikeH, strikeV));
  const smash = clamp(
    club.smash - Math.max(0, spinLoft - club.loft * 0.8) * 0.0042 - off * 0.1,
    1.08,
    club.smash,
  );
  const ballSpeed = clubSpeed * smash;
  const launch = clamp(dynamicLoft * 0.8 + attackDeg * 0.32 + (club.tee ? 0.6 : 0), 5, 42);
  let backspin = clubSpeed * spinLoft * club.spinK * (1 - strikeV * 0.14);
  backspin = clamp(backspin, 350, 14000);
  let sidespin = faceToPath * clubSpeed * 4.4 - strikeH * clubSpeed * 5.5;
  sidespin = clamp(sidespin, -6000, 6000);
  const startDeg = faceDeg * 0.78 + pathDeg * 0.22;
  const flight = fly({
    ballSpeedMph: ballSpeed,
    launchDeg: launch,
    startDeg,
    backspinRpm: backspin,
    sidespinRpm: sidespin,
    headwindMph: c.wind,
    crosswindMph: c.cross,
    firm: c.firm,
    tee: club.tee,
  });
  const curveM =
    flight.offlineM - flight.carryM * Math.tan(startDeg * (Math.PI / 180));
  const curveDeg = Math.atan2(curveM, Math.max(1, flight.carryM)) * (180 / Math.PI);
  const repeat = clamp(
    1 -
      Math.abs(c.tempo - 1) * 0.28 -
      (c.lag < 0.32 ? 0.18 : 0) -
      (c.lie === "flat" ? 0 : 0.14) -
      Math.abs(c.grip) * 0.035 -
      early * 0.16 -
      (Math.abs(c.wind) + Math.abs(c.cross)) * 0.008,
    0.15,
    0.98,
  );
  return {
    pathDeg,
    faceDeg,
    attackDeg,
    dynamicLoft,
    shaftLean,
    clubSpeed,
    ballSpeed,
    smash,
    launch,
    backspin,
    sidespin,
    spinLoft,
    faceToPath,
    startDeg,
    carryM: flight.carryM,
    totalM: flight.totalM,
    offlineM: flight.offlineM,
    curveDeg,
    apexM: flight.apexM,
    descent: flight.descent,
    hang: flight.hang,
    shape: shapeName(startDeg, curveDeg),
    lowAheadCm: measured.lowAheadCm,
    strikeV,
    strikeH,
    earlyExt: early,
    repeat,
    flight: flight.points,
    landing: flight.landing,
  };
}

export function worldX(simX: number, handed: Handed): number {
  return handed === "left" ? -simX : simX;
}

const M_TO_YD = 1.0936133;

export function lenText(meters: number, units: "yd" | "m"): string {
  const n = units === "yd" ? meters * M_TO_YD : meters;
  return `${Math.round(n)}`;
}

export function lenUnit(units: "yd" | "m"): string {
  return units === "yd" ? "yd" : "m";
}

export function offlineText(simMeters: number, handed: Handed, units: "yd" | "m"): string {
  const world = worldX(simMeters, handed);
  const n = units === "yd" ? world * M_TO_YD : world;
  const mag = Math.abs(n);
  if (mag < 1.2) return "on line";
  const side = n > 0 ? "right" : "left";
  return `${Math.round(mag)} ${lenUnit(units)} ${side}`;
}
