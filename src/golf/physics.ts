import type { FlightPoint } from "./types";

const R = 0.02135;
const AREA = Math.PI * R * R;
const MASS = 0.04593;
const RHO = 1.18;
const G = 9.81;
const CD = 0.21;
const CL_K = 1.05;

export type Launch = {
  ballSpeedMph: number;
  launchDeg: number;
  startDeg: number;
  backspinRpm: number;
  sidespinRpm: number;
  headwindMph: number;
  crosswindMph: number;
  firm: number;
  tee: boolean;
};

export type FlightResult = {
  points: FlightPoint[];
  carryM: number;
  totalM: number;
  offlineM: number;
  apexM: number;
  descent: number;
  hang: number;
  landing: FlightPoint;
};

function mag(x: number, y = 0, z = 0) {
  return Math.hypot(x, y, z);
}

/**
 * Educational ball flight. Drag plus a Magnus term, calibrated so an
 * athletic-amateur driver and 7-iron land in a familiar range.
 * Not a launch monitor.
 */
export function fly(launch: Launch): FlightResult {
  const mph = 0.44704;
  const v0 = Math.max(8, launch.ballSpeedMph) * mph;
  const launchA = launch.launchDeg * (Math.PI / 180);
  const startA = launch.startDeg * (Math.PI / 180);
  let x = 0;
  let y = launch.tee ? 0.08 : 0.03;
  let z = 0;
  let vx = v0 * Math.cos(launchA) * Math.sin(startA);
  let vy = v0 * Math.sin(launchA);
  let vz = v0 * Math.cos(launchA) * Math.cos(startA);
  const windX = launch.crosswindMph * mph;
  const windZ = -launch.headwindMph * mph;
  const omegaBack = Math.max(0, launch.backspinRpm) * (Math.PI / 30);
  const omegaSide = launch.sidespinRpm * (Math.PI / 30);
  const dt = 0.012;
  const points: FlightPoint[] = [{ t: 0, x, y, z }];
  let apex = y;
  let carryM = 0;
  let offlineM = 0;
  let descent = 0;
  let hang = 0;
  let landed = false;

  for (let i = 0; i < 1400; i++) {
    const vax = vx - windX;
    const vay = vy;
    const vaz = vz - windZ;
    const v = mag(vax, vay, vaz) || 1e-4;
    const Fd = 0.5 * CD * RHO * AREA * v * v;
    let ax = (-Fd * vax) / v / MASS;
    let ay = -G + (-Fd * vay) / v / MASS;
    let az = (-Fd * vaz) / v / MASS;
    const omega = mag(omegaBack, omegaSide);
    const spinRatio = (R * omega) / v;
    const Cl = Math.min(0.28, CL_K * spinRatio);
    const Fl = 0.5 * Cl * RHO * AREA * v * v;
    const ox = -omegaBack;
    const oy = omegaSide;
    const oz = 0;
    const cx = oy * vaz - oz * vay;
    const cy = oz * vax - ox * vaz;
    const cz = ox * vay - oy * vax;
    const cm = mag(cx, cy, cz) || 1;
    const liftA = omega > 1 ? Fl / MASS : 0;
    ax += (liftA * cx) / cm;
    ay += (liftA * cy) / cm;
    az += (liftA * cz) / cm;
    if (!Number.isFinite(ax + ay + az)) break;
    vx += ax * dt;
    vy += ay * dt;
    vz += az * dt;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    const t = (i + 1) * dt;
    if (y > apex) apex = y;
    if (y <= 0 && vy < 0 && z > 0.4) {
      y = 0;
      points.push({ t, x, y, z });
      carryM = Math.max(0, z);
      offlineM = x;
      const horiz = mag(vx, 0, vz) || 1e-4;
      descent = Math.atan2(-vy, horiz) * (180 / Math.PI);
      hang = t;
      landed = true;
      const retained =
        (0.2 + launch.firm * 0.42) * Math.max(0.2, Math.cos((descent * Math.PI) / 180));
      const vRoll = horiz * retained;
      const decel = 1.7 + (1 - launch.firm) * 4;
      const roll = (vRoll * vRoll) / (2 * decel);
      x += (vx / horiz) * roll;
      z += (vz / horiz) * roll;
      points.push({ t: t + 0.35, x, y: 0, z });
      break;
    }
    if (i % 2 === 0) points.push({ t, x, y: Math.max(0, y), z });
    if (t > 12) break;
  }

  if (!landed) {
    carryM = Math.max(0, z);
    offlineM = x;
    hang = points[points.length - 1]?.t ?? 0;
  }

  const totalM = Math.max(0, z);
  return {
    points,
    carryM,
    totalM,
    offlineM,
    apexM: apex,
    descent,
    hang,
    landing: { t: hang, x, y: 0, z },
  };
}
