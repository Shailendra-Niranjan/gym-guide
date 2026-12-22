// Body proportions (metres) and the maths that keeps limbs joined.
// The person always faces +x; y is up; z is out to the side. Poses describe one
// side of the body and are mirrored, unless a left-side value is given too.
export type V = [number, number, number];
export type V2 = [number, number];

export const L = { thigh: 0.43, shin: 0.42, upper: 0.29, fore: 0.27, waist: 0.2, chest: 0.3, shoulderZ: 0.2, hipZ: 0.1 };

export interface Pose {
  hip: V2;
  tor: number; // torso angle in degrees: 90 upright, >90 leaning back, 0 face down
  chest?: number; // upper-spine angle when the back bends (defaults to tor)
  neck?: number;
  hand: V;
  handL?: V;
  elbow?: V;
  elbowL?: V;
  ep?: V; // direction the elbow points
  foot: V; // ankle
  footL?: V;
  knee?: V;
  kneeL?: V;
  kp?: V; // direction the knee points
  toe?: number;
  toeL?: number;
}

const D = Math.PI / 180;
export const dir = (a: number): V2 => [Math.cos(a * D), Math.sin(a * D)];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V) => Math.sqrt(dot(a, a));
export const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Part of p that is square to the unit vector n. */
export const square = (p: V, n: V): V => sub(p, mul(n, dot(p, n)));

/** Middle joint of a two-bone limb running a -> b, bending toward `pole`. */
export function bend(a: V, b: V, l1: number, l2: number, pole: V): V {
  const d = sub(b, a);
  const n = norm(d);
  const dist = Math.min(Math.max(len(d), Math.abs(l1 - l2) + 0.001), l1 + l2 - 0.0005);
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return add(a, add(mul(n, along), mul(norm(square(pole, n)), out)));
}

export const waistOf = (p: Pose): V2 => { const d = dir(p.tor); return [p.hip[0] + d[0] * L.waist, p.hip[1] + d[1] * L.waist]; };
export const neckOf = (p: Pose): V2 => { const w = waistOf(p), d = dir(p.chest ?? p.tor); return [w[0] + d[0] * L.chest, w[1] + d[1] * L.chest]; };

export interface Limb { a: V; m: V; b: V; pole: V }
export interface Joints { waist: V2; neck: V2; arms: [Limb, Limb]; legs: [Limb, Limb] }

function limb(a: V, b: V, l1: number, l2: number, pole: V, given?: V): Limb {
  if (!given) return { a, m: bend(a, b, l1, l2, pole), b, pole };
  const off = square(sub(given, a), norm(sub(b, a)));
  return { a, m: given, b, pole: len(off) > 0.05 ? off : pole };
}

export function joints(p: Pose): Joints {
  const neck = neckOf(p);
  const sh: V = [neck[0], neck[1], L.shoulderZ];
  const hip: V = [p.hip[0], p.hip[1], L.hipZ];
  const ep = p.ep ?? [-1, 0, 0];
  const kp = p.kp ?? [1, 0.3, 0.15];
  return {
    waist: waistOf(p), neck,
    arms: [limb(sh, p.hand, L.upper, L.fore, ep, p.elbow), limb(sh, p.handL ?? p.hand, L.upper, L.fore, ep, p.handL ? p.elbowL : p.elbow)],
    legs: [limb(hip, p.foot, L.thigh, L.shin, kp, p.knee), limb(hip, p.footL ?? p.foot, L.thigh, L.shin, kp, p.footL ? p.kneeL : p.knee)],
  };
}
