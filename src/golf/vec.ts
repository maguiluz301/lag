export type V3 = { x: number; y: number; z: number };

export const DEG = Math.PI / 180;

export function v(x = 0, y = 0, z = 0): V3 {
  return { x, y, z };
}

export function add(a: V3, b: V3): V3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: V3, b: V3): V3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function mul(a: V3, s: number): V3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function dot(a: V3, b: V3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: V3, b: V3): V3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function len(a: V3): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function norm(a: V3): V3 {
  const l = len(a) || 1;
  return mul(a, 1 / l);
}

export function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function rotX(p: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: c * p.y - s * p.z, z: s * p.y + c * p.z };
}

export function rotY(p: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: c * p.x + s * p.z, y: p.y, z: -s * p.x + c * p.z };
}

export function rotZ(p: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: c * p.x - s * p.y, y: s * p.x + c * p.y, z: p.z };
}

/** Rotate p around a unit axis by ang radians (Rodrigues). */
export function rotateAround(p: V3, axis: V3, ang: number): V3 {
  const k = norm(axis);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const cr = cross(k, p);
  const d = dot(k, p);
  return add(add(mul(p, c), mul(cr, s)), mul(k, d * (1 - c)));
}

export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-a * a);
  return sign * y;
}
