import { CLUBS } from "./clubs";
import type { Choices, Lie } from "./types";
import {
  DEG,
  add,
  clamp,
  cross,
  dot,
  len,
  mul,
  norm,
  rotX,
  rotY,
  rotZ,
  rotateAround,
  sub,
  v,
  type V3,
} from "./vec";

export const IMPACT_T = 0.74;

export type Pose = {
  pelvis: V3;
  sternum: V3;
  head: V3;
  leadShoulder: V3;
  trailShoulder: V3;
  leadElbow: V3;
  trailElbow: V3;
  leadKnee: V3;
  trailKnee: V3;
  leadFoot: V3;
  trailFoot: V3;
  hands: V3;
  clubhead: V3;
  lowPoint: V3;
  ball: V3;
};

export type Measure = {
  pathDeg: number;
  attackDeg: number;
  shaftLean: number;
  lowAheadCm: number;
  earlyExt: number;
};

/** Path the body is asking for, before lie rotation. Positive = in-to-out. */
export function bodyPath(c: Choices): number {
  if (c.pathMode === "set") return clamp(c.pathSet, -14, 14);
  let p = (c.hips - 0.5) * 7.2;
  p += (c.lag - 0.5) * 4.2;
  p += c.plane * 1.3;
  if (c.lag < 0.34 && c.hips < 0.45) p -= 2.8;
  if (c.tempo > 1.2 && c.hips < 0.5) p -= 1.2;
  return clamp(p, -12, 12);
}

export function bodyFace(c: Choices, pathDeg: number): number {
  if (c.faceMode === "set") return clamp(c.faceSet, -16, 16);
  let f = -c.grip * 2.15;
  f += (0.5 - c.lag) * 4;
  f += (c.tempo - 1) * 2;
  f += pathDeg * 0.5;
  if (c.lie === "above") f -= 2.3;
  if (c.lie === "below") f += 2.5;
  if (c.lie === "uphill") f -= 1.5;
  if (c.lie === "downhill") f += 1.6;
  return clamp(f, -16, 16);
}

export function earlyExtension(c: Choices): number {
  return clamp((0.38 - c.lag) * 1.15 + Math.max(0, c.tempo - 1.12) * 1.1, 0, 1);
}

export function ballPhiOf(c: Choices): number {
  const club = CLUBS[c.club];
  return club.neutralPhi - c.ball * 0.055 - c.tilt * 0.028;
}

function swingPhi(t: number, turn: number, ballPhi: number): number {
  const top = ballPhi + 1.05 + turn * 1.65;
  const finish = ballPhi - (1.75 + turn * 0.45);
  if (t <= 0.4) {
    const u = t / 0.4;
    const e = Math.sin((u * Math.PI) / 2);
    return ballPhi + (top - ballPhi) * e;
  }
  if (t <= IMPACT_T) {
    const u = (t - 0.4) / (IMPACT_T - 0.4);
    return top + (ballPhi - top) * u * u;
  }
  const u = (t - IMPACT_T) / (1 - IMPACT_T);
  const e = Math.sin((u * Math.PI) / 2);
  return ballPhi + (finish - ballPhi) * e;
}

function hingeOf(t: number, lag: number): number {
  const topH = 0.28 + lag * 0.85;
  const impactH = -0.2 + lag * 0.48;
  const keys: [number, number][] = [
    [0, 0.06],
    [0.22, topH * 0.55],
    [0.42, topH],
    [0.58, topH * (0.45 + lag * 0.4)],
    [IMPACT_T, impactH],
    [0.86, impactH * 0.25],
    [1, 0.02],
  ];
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      const u = (t - t0) / (t1 - t0);
      const s = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

function yawOf(t: number, back: number, impactOpen: number, finish: number): number {
  const keys: [number, number][] = [
    [0, back * 0.04],
    [0.42, back],
    [IMPACT_T, -impactOpen],
    [1, -finish],
  ];
  if (t <= 0) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      const u = (t - t0) / (t1 - t0);
      const s = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * s;
    }
  }
  return -finish;
}

type Frame = { rx: number; rz: number; lift: number };

function lieFrame(lie: Lie): Frame {
  let rx = 0;
  let rz = 0;
  if (lie === "uphill") rx = -8 * DEG;
  if (lie === "downhill") rx = 7 * DEG;
  if (lie === "above") rz = 10 * DEG;
  if (lie === "below") rz = -10 * DEG;
  const samples = [v(-0.46, 0, 0.26), v(-0.5, 0, -0.24), v(0, 0.02, 0)];
  let minY = 0;
  for (const p of samples) {
    const q = rotZ(rotX(p, rx), rz);
    if (q.y < minY) minY = q.y;
  }
  return { rx, rz, lift: -minY };
}

export function applyLie(p: V3, lie: Lie): V3 {
  const f = lieFrame(lie);
  const q = rotZ(rotX(p, f.rx), f.rz);
  return { x: q.x, y: q.y + f.lift, z: q.z };
}

export function lieAngles(lie: Lie): Frame {
  return lieFrame(lie);
}

function planeBasis(c: Choices) {
  const club = CLUBS[c.club];
  const path = bodyPath(c) * DEG;
  let T = v(Math.sin(path), 0, Math.cos(path));
  let U = v(0, -1, 0);
  const flat = club.flat + c.plane * 0.2 + Math.max(0, -bodyPath(c)) * 0.012;
  U = norm(rotZ(U, flat));
  T = norm(sub(rotZ(T, flat * 0.15), mul(U, dot(rotZ(T, flat * 0.15), U))));
  let B = norm(sub(mul(T, -1), mul(U, dot(mul(T, -1), U))));
  if (dot(cross(U, B), v(0, 1, 0)) < 0) B = mul(B, -1);
  return { U, B, T };
}

function onArc(center: V3, radius: number, U: V3, B: V3, phi: number): V3 {
  return add(
    center,
    add(mul(U, radius * Math.cos(phi)), mul(B, radius * Math.sin(phi))),
  );
}

function clubheadPhi(c: Choices, phi: number): V3 {
  const club = CLUBS[c.club];
  const { U, B } = planeBasis(c);
  const lowY = club.tee ? 0.055 : 0.03;
  const center = v(0, lowY + 1.18, 0);
  const radius = len(sub(v(0, lowY, 0), center));
  return onArc(center, radius, U, B, phi);
}

function clubheadLocal(c: Choices, t: number): V3 {
  let p = clubheadPhi(c, swingPhi(t, c.turn, ballPhiOf(c)));
  const ext = earlyExtension(c);
  const window = Math.exp(-((t - IMPACT_T) * (t - IMPACT_T)) / 0.004);
  p = { ...p, y: p.y + ext * 0.035 * window };
  return p;
}

function shaftDirection(c: Choices, t: number, head: V3): V3 {
  const { U, B } = planeBasis(c);
  const phi = swingPhi(t, c.turn, ballPhiOf(c));
  const radial = norm(mul(add(mul(U, Math.cos(phi)), mul(B, Math.sin(phi))), -1));
  const planeN = norm(cross(U, B));
  const hinge = hingeOf(t, c.lag);
  // Tilt the shaft toward the body, then trail it by the wrist angle.
  const intoBody = rotateAround(radial, planeN, -0.28);
  return norm(rotateAround(intoBody, planeN, hinge + 0.22));
}

function solveElbow(a: V3, b: V3, lenA: number, lenB: number, hint: V3): V3 {
  const ab = sub(b, a);
  let d = len(ab);
  const max = lenA + lenB - 1e-3;
  const min = Math.abs(lenA - lenB) + 1e-3;
  d = clamp(d, min, max);
  const dir = norm(ab);
  const x = (lenA * lenA - lenB * lenB + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, lenA * lenA - x * x));
  const mid = add(a, mul(dir, x));
  let side = sub(hint, mul(dir, dot(hint, dir)));
  if (len(side) < 1e-4) side = cross(dir, v(0, 1, 0));
  side = norm(side);
  return add(mid, mul(side, h));
}

export function poseFlat(c: Choices, t: number): Pose {
  const club = CLUBS[c.club];
  const sep = 0.2 + c.stance * 0.07;
  const leadFoot = v(-0.46, 0, 0.06 + sep);
  const trailFoot = v(-0.5, 0, 0.02 - sep);
  const weight = (t < 0.42 ? -0.03 : 0.07) * Math.min(1, t < 0.42 ? t / 0.42 : 1);
  const pelvisY = 0.9 - Math.abs(c.stance) * 0.01;
  const pelvis = v(-0.42, pelvisY, weight);
  const bend0 = 32 * DEG + (club.tee ? 2 * DEG : 6 * DEG);
  const ext = earlyExtension(c);
  const extWindow = Math.max(0, Math.min(1, (t - 0.55) / 0.2));
  const bend = bend0 * (1 - ext * 0.55 * extWindow);
  const tilt = c.tilt * 12 * DEG;
  const hipScale = 1 - Math.max(0, c.stance) * 0.15;
  const hipYaw = yawOf(
    t,
    42 * DEG * c.turn * hipScale * (0.55 + c.hips * 0.35),
    18 * DEG + c.hips * 28 * DEG,
    70 * DEG + c.hips * 20 * DEG,
  );
  const shoulderYaw = yawOf(
    t,
    (78 * DEG + c.turn * 20 * DEG) * (0.75 + c.turn * 0.25),
    6 * DEG + c.hips * 16 * DEG,
    95 * DEG,
  );
  const spine = rotY(rotZ(rotX(v(0, 0.46, 0), tilt), -bend), shoulderYaw);
  const sternum = add(pelvis, spine);
  const headYaw = shoulderYaw * 0.38;
  const headStem = rotY(rotZ(rotX(v(0.02, 0.28, 0), tilt * 0.3), -bend * 0.35), headYaw);
  const head = add(sternum, headStem);
  const shoulderLine = norm(cross(norm(spine), rotY(v(1, 0, 0), shoulderYaw)));
  const leadSign = shoulderLine.z >= 0 ? 1 : -1;
  const lateral = mul(shoulderLine, leadSign);
  const leadShoulder = add(sternum, mul(lateral, 0.19));
  const trailShoulder = add(sternum, mul(lateral, -0.19));

  const headClub = clubheadLocal(c, t);
  const dir = shaftDirection(c, t, headClub);
  let hands = add(headClub, mul(dir, club.length * 0.92));
  const midShoulder = mul(add(leadShoulder, trailShoulder), 0.5);
  const reach = len(sub(hands, midShoulder));
  if (reach > 0.78) hands = add(midShoulder, mul(norm(sub(hands, midShoulder)), 0.78));

  const leadElbow = solveElbow(
    leadShoulder,
    hands,
    0.3,
    0.28,
    add(leadShoulder, v(-0.15, 0.05, -0.45)),
  );
  const trailElbow = solveElbow(
    trailShoulder,
    hands,
    0.3,
    0.28,
    add(trailShoulder, v(-0.35, -0.05, -0.35)),
  );

  const leadKnee = v(leadFoot.x - 0.02, 0.46, leadFoot.z + weight * 0.3);
  const trailKnee = v(trailFoot.x - 0.04, 0.44 + t * 0.04, trailFoot.z);

  const ballPhi = ballPhiOf(c);
  const { U, B } = planeBasis(c);
  const lowY = club.tee ? 0.055 : 0.03;
  const center = v(0, lowY + 1.18, 0);
  const radius = len(sub(v(0, lowY, 0), center));
  let lowPhi = 0;
  let lowYBest = Infinity;
  for (let i = -8; i <= 8; i++) {
    const phi = ballPhi + i * 0.03;
    const p = onArc(center, radius, U, B, phi);
    if (p.y < lowYBest) {
      lowYBest = p.y;
      lowPhi = phi;
    }
  }
  const lowPoint = onArc(center, radius, U, B, lowPhi);
  const ball = onArc(center, radius, U, B, ballPhi);
  ball.y = club.tee ? Math.max(ball.y, 0.06) : Math.max(0.021, ball.y);

  return {
    pelvis,
    sternum,
    head,
    leadShoulder,
    trailShoulder,
    leadElbow,
    trailElbow,
    leadKnee,
    trailKnee,
    leadFoot,
    trailFoot,
    hands,
    clubhead: headClub,
    lowPoint,
    ball,
  };
}

function mapPose(pose: Pose, fn: (p: V3) => V3): Pose {
  return {
    pelvis: fn(pose.pelvis),
    sternum: fn(pose.sternum),
    head: fn(pose.head),
    leadShoulder: fn(pose.leadShoulder),
    trailShoulder: fn(pose.trailShoulder),
    leadElbow: fn(pose.leadElbow),
    trailElbow: fn(pose.trailElbow),
    leadKnee: fn(pose.leadKnee),
    trailKnee: fn(pose.trailKnee),
    leadFoot: fn(pose.leadFoot),
    trailFoot: fn(pose.trailFoot),
    hands: fn(pose.hands),
    clubhead: fn(pose.clubhead),
    lowPoint: fn(pose.lowPoint),
    ball: fn(pose.ball),
  };
}

/** World pose. Left-handed is a mirror of the right-handed model. */
export function poseAt(c: Choices, t: number): Pose {
  const local = poseFlat(c, t);
  const lied = mapPose(local, (p) => applyLie(p, c.lie));
  if (c.handed === "left") return mapPose(lied, (p) => ({ ...p, x: -p.x }));
  return lied;
}

export function measureDelivery(c: Choices): Measure {
  const phi = ballPhiOf(c);
  const a0 = applyLie(clubheadPhi(c, phi), c.lie);
  const b0 = applyLie(clubheadPhi(c, phi - 0.02), c.lie);
  const vel = sub(b0, a0);
  const horiz = Math.hypot(vel.x, vel.z) || 1e-6;
  const pathDeg = Math.atan2(vel.x, vel.z) / DEG;
  const attackDeg = Math.atan2(vel.y, horiz) / DEG;
  const pose = poseAt({ ...c, handed: "right" }, IMPACT_T);
  const shaft = sub(pose.hands, pose.clubhead);
  const shaftLean = Math.atan2(shaft.z, Math.max(0.05, shaft.y)) / DEG;
  const lowAheadCm = (pose.lowPoint.z - pose.ball.z) * 100;
  return {
    pathDeg,
    attackDeg,
    shaftLean,
    lowAheadCm,
    earlyExt: earlyExtension(c),
  };
}
