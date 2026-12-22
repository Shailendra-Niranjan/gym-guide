// One function per exercise: scene(t, wrong) -> body pose + machine parts.
// t runs 0 (start) -> 1 (end of the push/pull); for cardio it is one full cycle.
// wrong = 1 plays the most common beginner mistake.
import { add, bend, dir, L, lerp, mix, neckOf, type Pose, type V, type V2 } from "./body.ts";

export type Mat = "frame" | "pad" | "steel" | "stack" | "grip";
export type Prop =
  | { k: "b"; c: V; s: V; r: number; m: Mat }
  | { k: "c"; a: V; b: V; r: number; m: Mat };
export interface Frame { pose: Pose; props: Prop[] }
export interface Scene { f: (t: number, wrong: number) => Frame; cyc?: boolean; yaw?: number; pitch?: number }

const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, m: Mat, r = 0): Prop => ({ k: "b", c: [x, y, z], s: [sx, sy, sz], r, m });
const c = (a: V, e: V, r: number, m: Mat): Prop => ({ k: "c", a, b: e, r, m });
/** Same part on both sides. */
const both = (...ps: Prop[]): Prop[] => ps.flatMap((p) => [p, p.k === "b"
  ? { ...p, c: [p.c[0], p.c[1], -p.c[2]] as V }
  : { ...p, a: [p.a[0], p.a[1], -p.a[2]] as V, b: [p.b[0], p.b[1], -p.b[2]] as V }]);
/** Straight part across the machine. */
const bar = (x: number, y: number, half: number, r: number, m: Mat) => c([x, y, -half], [x, y, half], r, m);
const seg = (s: number, e: number, t: number) => { const u = Math.min(1, Math.max(0, (t - s) / (e - s))); return u * u * (3 - 2 * u); };

const stack = (x: number, lift: number, h = 1.95): Prop[] => [
  ...both(c([x, 0, 0.17], [x, h, 0.17], 0.028, "frame"), c([x, 0.08, 0.08], [x, h, 0.08], 0.01, "steel")),
  b(x, h, 0, 0.09, 0.07, 0.42, "frame"), b(x, 0.04, 0, 0.34, 0.08, 0.46, "frame"),
  b(x, 0.3, 0, 0.13, 0.4, 0.27, "stack"), b(x, 0.68 + lift * 0.35, 0, 0.13, 0.3, 0.27, "stack"),
  b(x, 0.55 + lift * 0.35, 0.145, 0.05, 0.03, 0.05, "grip"),
];
const backPad = (hip: V2, a: number, long = 0.62): Prop => {
  const d = dir(a), n = dir(a - 90);
  return b(hip[0] + d[0] * 0.36 - n[0] * 0.17, hip[1] + d[1] * 0.36 - n[1] * 0.17, 0, 0.08, long, 0.32, "pad", a - 90);
};
const seat = (x: number, y: number, w = 0.42): Prop[] => [
  b(x + 0.06, y - 0.14, 0, w, 0.08, 0.36, "pad"), c([x, 0.04, 0], [x, y - 0.18, 0], 0.04, "frame"),
  b(x, 0.03, 0, 0.7, 0.06, 0.09, "frame"), b(x - 0.2, 0.03, 0, 0.09, 0.06, 0.6, "frame"),
];
const sit: V2 = [0, 0.57];
const SITFOOT: V = [0.46, 0.08, 0.17];
const STAND: V = [0, 0.08, 0.13];
/** Point offset from the shoulders along the chest: up the spine, and out in front. */
const fromChest = (p: { hip: V2; tor: number; chest?: number }, up: number, out: number, z: number): V => {
  const n = neckOf(p as Pose), a = p.chest ?? p.tor, d = dir(a), f = dir(a - 90);
  return [n[0] + d[0] * up + f[0] * out, n[1] + d[1] * up + f[1] * out, z];
};
const shoulder = (p: { hip: V2; tor: number; chest?: number }): V => fromChest(p, 0, 0, L.shoulderZ);
const swing = (from: V, r: number, a: number, z: number): V => { const d = dir(a); return [from[0] + d[0] * r, from[1] + d[1] * r, z]; };
/** Forearm that turns in slightly to hand width z while keeping its length. */
const fore = (el: V, a: number, z: number): V => swing(el, Math.sqrt(L.fore ** 2 - (z - el[2]) ** 2), a, z);
const upper = (sh: V, a: number, z: number): V => swing(sh, Math.sqrt(L.upper ** 2 - (z - sh[2]) ** 2), a, z);
const grip = (h: V, half = 0.07): Prop[] => both(c([h[0], h[1], h[2] - half], [h[0], h[1], h[2] + half], 0.02, "grip"));
const dumbbell = (h: V, along: "x" | "z"): Prop[] => {
  const e = (s: number): V => along === "z" ? [h[0], h[1], h[2] + s] : [h[0] + s, h[1], h[2]];
  return both(c(e(-0.07), e(0.07), 0.016, "grip"), c(e(-0.14), e(-0.07), 0.055, "stack"), c(e(0.07), e(0.14), 0.055, "stack"));
};
const barbell = (x: number, y: number): Prop[] => [bar(x, y, 0.9, 0.014, "steel"), ...both(c([x, y, 0.66], [x, y, 0.72], 0.2, "stack"), c([x, y, 0.28], [x, y, 0.46], 0.018, "grip"))];
const cableTower = (y: number, lift: number): Prop[] => [...stack(0.95, lift, 2.15), c([0.74, 0.04, 0], [0.74, 2.15, 0], 0.03, "steel"), b(0.74, y, 0, 0.1, 0.12, 0.1, "frame")];
const seatHold = (hip: V2): V => [hip[0] - 0.02, 0.59, 0.29];

const curlLegs = (hip: V2, tor: number, a: number, behind: boolean): Frame => {
  const knee: V = [hip[0] + 0.429, hip[1] - 0.02, 0.1], foot = swing(knee, L.shin, a, 0.1);
  const d = dir(a), n = dir(a + 90), s = behind ? -0.1 : 0.1, at = behind ? 0.4 : 0.35;
  const rx = knee[0] + d[0] * at + n[0] * s, ry = knee[1] + d[1] * at + n[1] * s;
  return {
    pose: { hip, tor, hand: seatHold(hip), knee, foot, toe: a + 90, kp: [0.2, 1, 0], ep: [-1, 0, 0.3] },
    props: [
      b(0.14, 0.45, 0, 0.5, 0.08, 0.4, "pad"), backPad([0, 0.6], 102), b(0, 0.22, 0, 0.09, 0.38, 0.09, "frame"), b(0, 0.03, 0, 0.9, 0.06, 0.1, "frame"),
      b(-0.3, 0.03, 0, 0.09, 0.06, 0.6, "frame"), bar(rx, ry, 0.2, 0.055, "pad"),
      c([knee[0], knee[1], 0.27], [rx, ry, 0.27], 0.025, "frame"), c([knee[0], knee[1], 0.24], [knee[0], knee[1], 0.3], 0.05, "grip"),
      c([rx, ry, 0.2], [rx, ry, 0.27], 0.02, "frame"), ...grip([-0.02, 0.59, 0.29], 0.03),
      ...stack(-0.62, behind ? (-a - 5) / 100 : (a + 95) / 90, 1.5),
    ],
  };
};

const squatLegs = (t: number, depth = 1): V2 => [lerp(0, -0.27, t * depth), lerp(0.915, 0.5, t * depth)];

const hipMachine = (t: number, w: number, out: boolean): Frame => {
  const phi = out ? lerp(6, 42, t) : lerp(42, 6, t), hip: V2 = [0, 0.57], tor = lerp(103, 72, w * t);
  const k: V = [0.43 * Math.cos(phi * Math.PI / 180), 0.57, 0.1 + 0.43 * Math.sin(phi * Math.PI / 180)];
  const foot: V = [k[0] + 0.05, k[1] - 0.417, k[2]], pz = k[2] + (out ? 0.11 : -0.085);
  return {
    pose: { hip, tor, hand: seatHold(hip), knee: k, foot, kp: [1, 1, 0], ep: [-1, 0, 0.3] },
    props: [...seat(0, 0.57), backPad(hip, 103), ...both(
      b(k[0] - 0.03, k[1] + 0.02, pz, 0.2, 0.18, 0.05, "pad"), c([0.02, 0.36, 0.1], [k[0], 0.36, pz], 0.025, "frame"),
      c([k[0], 0.36, pz], [k[0], k[1] - 0.05, pz], 0.022, "frame"), b(foot[0] + 0.05, foot[1] - 0.1, foot[2], 0.26, 0.03, 0.12, "frame")),
      ...grip([-0.02, 0.59, 0.29], 0.03), ...stack(-0.6, t, 1.5)],
  };
};

const cyc = (t: number) => t * Math.PI * 2;

export const scenes: Record<string, Scene> = {
  "chest-press": { f: (t, w) => {
    const h = swing([0.1, 1.85, 0], 0.9, lerp(-84, -69, t), lerp(0.32, 0.24, t));
    return { pose: { hip: sit, tor: lerp(100, 82, w * t), hand: h, ep: [-0.5, -0.6, 0.8], foot: SITFOOT },
      props: [...seat(0, 0.57), backPad(sit, 100), ...grip(h), ...both(c([0.1, 1.85, 0.44], [h[0], h[1], 0.44], 0.026, "frame"), c([h[0], h[1], 0.3], [h[0], h[1], 0.44], 0.018, "frame"), c([-0.55, 1.85, 0.44], [0.1, 1.85, 0.44], 0.03, "frame")), bar(-0.55, 1.85, 0.44, 0.03, "frame"), ...stack(-0.55, t)] };
  } },
  "chest-fly": { f: (t, w) => {
    const tor = lerp(94, 80, w * t), n = neckOf({ hip: sit, tor } as Pose), phi = lerp(w ? 105 : 82, -14, t), d = dir(phi), r = w ? 0.555 : 0.52;
    const h: V = [n[0] + d[0] * r, n[1] - 0.05, 0.2 + d[1] * r], top: V = [h[0], 1.78, h[2]], piv: V = [-0.02, 1.78, 0.2];
    return { pose: { hip: sit, tor, hand: h, ep: [-d[1], -0.2, d[0]], foot: SITFOOT },
      props: [...seat(0, 0.57), backPad(sit, 94), ...both(c(piv, top, 0.024, "frame"), c(top, [h[0], h[1] + 0.1, h[2]], 0.02, "frame"), c([h[0], h[1] - 0.09, h[2]], [h[0], h[1] + 0.1, h[2]], 0.024, "grip")), bar(-0.02, 1.8, 0.24, 0.03, "frame"), c([-0.5, 1.82, 0], [-0.02, 1.82, 0], 0.035, "frame"), ...stack(-0.5, t)] };
  } },
  "reverse-fly": { yaw: 205, f: (t, w) => {
    const tor = lerp(88, 108, w * t), n = neckOf({ hip: sit, tor } as Pose), phi = lerp(-8, w ? 60 : 84, t), d = dir(phi), r = 0.525;
    const h: V = [n[0] + d[0] * r, n[1] - 0.03, 0.2 + d[1] * r], top: V = [h[0], 1.78, h[2]], piv: V = [0.02, 1.78, 0.2];
    return { pose: { hip: sit, tor, hand: h, ep: [-d[1], -0.2, d[0]], foot: [0.3, 0.08, 0.26], kp: [1, 0.3, 0.8] },
      props: [...seat(0, 0.57, 0.34), b(0.19, 0.95, 0, 0.08, 0.5, 0.26, "pad"), ...both(c(piv, top, 0.024, "frame"), c(top, [h[0], h[1] + 0.1, h[2]], 0.02, "frame"), c([h[0], h[1] - 0.09, h[2]], [h[0], h[1] + 0.1, h[2]], 0.024, "grip")), bar(0.02, 1.8, 0.24, 0.03, "frame"), c([0.02, 1.82, 0], [0.7, 1.82, 0], 0.035, "frame"), ...stack(0.7, t)] };
  } },
  "lat-pulldown": { yaw: 142, f: (t, w) => pulldown(t, w, false) },
  "close-pulldown": { yaw: 142, f: (t, w) => pulldown(t, w, true) },
  "seated-row": { yaw: 140, pitch: 16, f: (t, w) => {
    const hip: V2 = [0, 0.42], tor = w ? lerp(66, 118, t) : lerp(88, 93, t), s = shoulder({ hip, tor });
    const h: V = add(s, mix([0.51, -0.08, -0.14], [0.2, -0.24, -0.13], t));
    return { pose: { hip, tor, hand: h, ep: [-1, -0.6, 0.25], foot: [0.74, 0.34, 0.13], toe: 68, kp: [0, 1, 0.2] },
      props: [b(0.04, 0.27, 0, 0.75, 0.08, 0.34, "pad"), b(0.35, 0.12, 0, 1.5, 0.07, 0.09, "frame"), b(0.02, 0.17, 0, 0.08, 0.16, 0.3, "frame"), ...both(b(0.86, 0.36, 0.14, 0.04, 0.3, 0.16, "frame", -22)),
        c([h[0], h[1], -0.09], [h[0], h[1], 0.09], 0.02, "grip"), c(h, [1.12, 0.62, 0], 0.006, "steel"), b(1.14, 0.62, 0, 0.1, 0.12, 0.08, "frame"), ...stack(1.28, t, 1.5)] };
  } },
  "shoulder-press": { f: (t, w) => {
    const hip: V2 = [lerp(0, 0.09, w * t), 0.57], tor = w ? lerp(95, 104, t) : 95, chest = w ? lerp(95, 118, t) : 95;
    const h = mix([0.09, 1.16, 0.36], [0.03, 1.56, 0.3], t);
    return { pose: { hip, tor, chest, hand: h, ep: [0.25, -1, 0.5], foot: SITFOOT },
      props: [...seat(0, 0.57), backPad(sit, 95, 0.7), ...grip(h), ...both(c([-0.5, 1.33, 0.47], [h[0], h[1], 0.47], 0.026, "frame"), c([h[0], h[1], 0.36], [h[0], h[1], 0.47], 0.018, "frame")), bar(-0.5, 1.33, 0.47, 0.03, "frame"), ...stack(-0.55, t)] };
  } },
  "leg-press": { yaw: 78, pitch: 20, f: (t, w) => {
    const bottom = 1 - t, hip: V2 = [w * 0.05 * bottom, 0.42 + w * 0.07 * bottom], u = dir(45), d = lerp(w ? 0.44 : 0.5, 0.815, t);
    const foot: V = [u[0] * d, 0.42 + u[1] * d, 0.17], pc = d + 0.11;
    return { pose: { hip, tor: lerp(142, 170, w * bottom), chest: 142, hand: [0.0, 0.42, 0.32], ep: [-0.4, -0.4, 1], foot, toe: 135, kp: [-0.7, 1, 0.3] },
      props: [backPad([0, 0.42], 142, 0.7), b(0.02, 0.27, 0, 0.36, 0.08, 0.36, "pad", 12), b(0.05, 0.12, 0, 0.5, 0.2, 0.2, "frame"), b(u[0] * pc, 0.42 + u[1] * pc, 0, 0.04, 0.5, 0.62, "frame", 45),
        ...both(c([0.12, 0.3, 0.4], [1.2, 1.38, 0.4], 0.03, "steel"), c([u[0] * (pc + 0.24), 0.42 + u[1] * (pc + 0.24), 0.43], [u[0] * (pc + 0.24), 0.42 + u[1] * (pc + 0.24), 0.52], 0.17, "stack"), c([1.2, 0, 0.4], [1.2, 1.38, 0.4], 0.03, "frame"), c([-0.4, 0.04, 0.4], [1.2, 0.04, 0.4], 0.03, "frame")),
        b(u[0] * (pc + 0.24), 0.42 + u[1] * (pc + 0.24), 0, 0.08, 0.08, 0.86, "frame", 45), b(u[0] * (pc + 0.12), 0.42 + u[1] * (pc + 0.12), 0, 0.24, 0.08, 0.3, "frame", 45), bar(1.2, 1.38, 0.4, 0.03, "frame"), ...grip([0.0, 0.42, 0.32], 0.05)] };
  } },
  "leg-extension": { f: (t, w) => curlLegs([0, 0.6 + w * 0.03 * t], lerp(100, 68, w * t), lerp(-95, -6, t), false) },
  "seated-leg-curl": { yaw: 60, f: (t, w) => { const s = curlLegs([0, 0.6 + w * 0.03 * t], lerp(100, 68, w * t), lerp(-5, -98, t), true); s.props.push(bar(0.28, 0.72, 0.2, 0.05, "pad"), c([0.28, 0.72, 0.27], [0.43, 0.58, 0.27], 0.02, "frame"), c([0.28, 0.72, 0.2], [0.28, 0.72, 0.27], 0.02, "frame")); return s; } },
  "lying-leg-curl": { yaw: 118, pitch: 20, f: (t, w) => {
    const hip: V2 = [0, 0.76 + w * 0.13 * t], tor = lerp(0, -15, w * t), a = lerp(181, 72, t), knee: V = [-Math.sqrt(0.43 ** 2 - (hip[1] - 0.75) ** 2), 0.75, 0.1], foot = swing(knee, L.shin, a, 0.1);
    const d = dir(a), n = dir(a - 90), rx = knee[0] + d[0] * 0.38 + n[0] * 0.1, ry = knee[1] + d[1] * 0.38 + n[1] * 0.1;
    return { pose: { hip, tor, neck: tor + 15, hand: [0.72, 0.52, 0.22], ep: [0.2, -0.5, 1], knee, foot, toe: a + 90, kp: [0, -1, 0] },
      props: [b(0.13, 0.58, 0, 0.98, 0.09, 0.4, "pad"), ...both(c([0.45, 0, 0.14], [0.45, 0.54, 0.14], 0.03, "frame"), c([-0.3, 0, 0.14], [-0.3, 0.54, 0.14], 0.03, "frame")), b(0.1, 0.03, 0, 1.1, 0.06, 0.1, "frame"), ...grip([0.72, 0.52, 0.22], 0.06), bar(0.72, 0.52, 0.16, 0.02, "frame"), c([0.45, 0.5, 0], [0.72, 0.52, 0], 0.025, "frame"),
        bar(rx, ry, 0.2, 0.055, "pad"), c([knee[0], knee[1], 0.27], [rx, ry, 0.27], 0.025, "frame"), c([rx, ry, 0.2], [rx, ry, 0.27], 0.02, "frame"), c([knee[0], knee[1], 0.25], [knee[0], knee[1], 0.3], 0.05, "grip"), ...stack(1.1, t, 1.4)] };
  } },
  "triceps-pushdown": { yaw: 112, f: (t, w) => {
    const hip: V2 = [0, 0.92], tor = 83, el = upper(shoulder({ hip, tor }), w ? lerp(-25, -95, t) : -95, 0.21), h = fore(el, lerp(52, -78, t), 0.15);
    return { pose: { hip, tor, elbow: el, hand: h, foot: STAND }, props: [...cableTower(2, t), bar(h[0], h[1], 0.24, 0.018, "grip"), c([h[0], h[1], 0], [0.7, 2, 0], 0.006, "steel")] };
  } },
  "cable-curl": { f: (t, w) => {
    const hip: V2 = [lerp(0, 0.06, w * t), 0.92], tor = lerp(88, 112, w * t), el = upper(shoulder({ hip, tor }), lerp(-92, -80, w * t), 0.21), h = fore(el, lerp(-72, 62, t), 0.19);
    return { pose: { hip, tor, elbow: el, hand: h, foot: STAND }, props: [...cableTower(0.2, t), bar(h[0], h[1], 0.27, 0.018, "grip"), c([h[0], h[1], 0], [0.7, 0.2, 0], 0.006, "steel")] };
  } },
  "face-pull": { yaw: 142, f: (t, w) => {
    const hip: V2 = [lerp(0, 0.05, w * t), 0.92], tor = lerp(90, 116, w * t), s = shoulder({ hip, tor }), h = add(s, mix([0.5, 0.06, -0.14], [0.14, 0.12, 0.08], t));
    return { pose: { hip, tor, hand: h, ep: [-0.4, 0.05, 1], foot: [0.04, 0.08, 0.14], footL: [-0.12, 0.09, 0.14] }, props: [...cableTower(1.5, t), ...both(c([lerp(h[0] + 0.08, h[0] + 0.24, t), 1.5, 0], h, 0.014, "grip")), c([lerp(h[0] + 0.08, h[0] + 0.24, t), 1.5, 0], [0.7, 1.5, 0], 0.006, "steel")] };
  } },
  "smith-squat": { f: (t, w) => {
    const hip = squatLegs(t), tor = lerp(88, w ? 42 : 58, t), chest = w ? lerp(88, 22, t) : tor, p = { hip, tor, chest }, br = fromChest(p, 0.05, -0.1, 0);
    return { pose: { ...p, neck: lerp(90, 72, t), hand: [br[0], br[1], 0.37], ep: [-0.5, -1, 0.1], foot: [0, 0.08, 0.18], kp: [1, 0.2, 0.35] },
      props: [bar(br[0], br[1], 0.95, 0.016, "steel"), ...both(c([br[0], br[1], 0.28], [br[0], br[1], 0.46], 0.02, "grip"), c([br[0], br[1], 0.78], [br[0], br[1], 0.85], 0.2, "stack"), c([br[0], 0.02, 0.66], [br[0], 2.1, 0.66], 0.022, "steel"), c([-0.5, 0.02, 0.66], [-0.5, 2.1, 0.66], 0.03, "frame"), c([-0.5, 2.1, 0.66], [0.1, 2.1, 0.66], 0.03, "frame"), c([-0.5, 0.03, 0.66], [0.35, 0.03, 0.66], 0.03, "frame")), bar(-0.5, 2.1, 0.66, 0.03, "frame")] };
  } },
  "hack-squat": { f: (t, w) => {
    const d = dir(115), dn = lerp(0, 0.39, t), hip: V2 = [-d[0] * dn, 0.97 - d[1] * dn], tor = 115, p = { hip, tor }, h = fromChest(p, 0.04, 0.2, 0.29), sp = fromChest(p, 0.1, 0.0, 0.17);
    return { pose: { ...p, neck: 100, hand: h, ep: [0.4, -1, 0.3], foot: [0.35, 0.22, 0.19], toe: 22, kp: w ? [1, 0.2, -0.5 * t] : [1, 0.2, 0.35] },
      props: [backPad(hip, tor, 0.74), ...both(b(sp[0], sp[1], sp[2] - 0.02, 0.24, 0.08, 0.12, "pad", 25), c([-0.62, 1.95, 0.36], [0.22, 0.15, 0.36], 0.026, "steel"), c([-0.62, 0, 0.36], [-0.62, 1.95, 0.36], 0.03, "frame"), c([-0.62, 0.03, 0.36], [0.6, 0.03, 0.36], 0.03, "frame"), c([sp[0] - 0.24, sp[1] - 0.1, 0.4], [sp[0] - 0.24, sp[1] - 0.1, 0.5], 0.19, "stack")), bar(-0.62, 1.95, 0.36, 0.03, "frame"), ...grip(h, 0.05), b(0.45, 0.13, 0, 0.5, 0.04, 0.68, "frame", 22)] };
  } },
  "calf-raise": { yaw: 98, f: (t, w) => {
    const th = lerp(14, -34, t), d = dir(th), ball: V2 = [0.13, 0.2], foot: V = [ball[0] - d[0] * 0.13 - d[1] * 0.06, ball[1] - d[1] * 0.13 + d[0] * 0.06, 0.12];
    const hip: V2 = [foot[0], foot[1] + (w ? lerp(0.68, 0.84, t) : 0.843)], tor = 90, h = fromChest({ hip, tor }, 0.04, 0.2, 0.28), y = neckOf({ hip, tor } as Pose)[1];
    return { pose: { hip, tor, hand: h, ep: [0.2, -1, 0.4], foot, toe: th },
      props: [b(0.2, 0.09, 0, 0.26, 0.14, 0.5, "frame"), ...both(b(foot[0], y + 0.1, 0.17, 0.26, 0.09, 0.12, "pad"), c([foot[0] - 0.1, y + 0.12, 0.17], [-0.52, y + 0.12, 0.17], 0.025, "frame"), c([h[0], y + 0.1, 0.23], h, 0.016, "frame")), ...grip(h, 0.05), ...stack(-0.55, t, 2.1), b(-0.15, 0.03, 0, 0.8, 0.06, 0.1, "frame")] };
  } },
  "seated-calf-raise": { yaw: 100, f: (t, w) => {
    const tt = w ? t * 0.35 : t, th = lerp(16, -32, tt), d = dir(th), ball: V2 = [0.52, 0.2], foot: V = [ball[0] - d[0] * 0.13 - d[1] * 0.06, ball[1] - d[1] * 0.13 + d[0] * 0.06, 0.12];
    const k = bend([0, 0.57, 0.1], foot, L.thigh, L.shin, [1, 0.6, 0]), h: V = [k[0] - 0.03, k[1] + 0.27, 0.11];
    return { pose: { hip: sit, tor: 86, hand: h, ep: [-0.2, -1, 0.5], foot, toe: th, kp: [1, 0.6, 0] },
      props: [...seat(0, 0.57, 0.36), b(0.58, 0.1, 0, 0.24, 0.16, 0.5, "frame"), b(k[0] - 0.05, k[1] + 0.12, 0, 0.13, 0.09, 0.4, "pad", 8), ...both(c([k[0] - 0.03, k[1] + 0.14, 0.11], h, 0.018, "frame")), ...grip(h, 0.05), c([k[0], k[1] + 0.13, 0], [1.05, 0.5, 0], 0.03, "frame"), c([1.05, 0, 0], [1.05, 0.5, 0], 0.035, "frame"), c([0, 0.03, 0], [1.05, 0.03, 0], 0.035, "frame"), ...both(c([0.82, 0.62 + (k[1] - 0.5) * 0.4, 0.05], [0.82, 0.62 + (k[1] - 0.5) * 0.4, 0.13], 0.17, "stack"))] };
  } },
  "hip-abduction": { yaw: 28, pitch: 24, f: (t, w) => hipMachine(t, w, true) },
  "hip-adduction": { yaw: 28, pitch: 24, f: (t, w) => hipMachine(t, w, false) },
  "ab-crunch": { f: (t, w) => {
    const tor = lerp(97, w ? 95 : 84, t), chest = lerp(97, w ? 80 : 46, t), p = { hip: sit, tor, chest }, h = fromChest(p, w ? lerp(0.16, 0.02, t) : 0.16, w ? lerp(0.12, 0.3, t) : 0.12, 0.25), piv: V = [-0.03, 0.84, 0.42];
    return { pose: { ...p, neck: chest - (w ? 45 * t : 0), hand: h, ep: [0.8, -0.6, 0.4], foot: [0.4, 0.12, 0.13] },
      props: [...seat(0, 0.57), backPad(sit, 97), ...grip(h, 0.06), ...both(c(piv, [h[0], h[1], 0.42], 0.025, "frame"), c([h[0], h[1], 0.3], [h[0], h[1], 0.42], 0.018, "frame"), c([-0.5, 0.84, 0.42], piv, 0.028, "frame")), bar(-0.5, 0.84, 0.42, 0.028, "frame"), bar(0.44, 0.24, 0.2, 0.05, "pad"), c([0.05, 0.1, 0], [0.44, 0.24, 0], 0.025, "frame"), ...stack(-0.58, t, 1.6)] };
  } },
  "assisted-pullup": { yaw: 125, f: (t, w) => kneeling([0.12, 2.05, 0.36], lerp(1.57, 1.92, t * (w ? 0.45 : 1)), 88, [-0.2, -1, 0.4], t, true) },
  "assisted-dip": { yaw: 40, f: (t, w) => kneeling([0.04, 1.12, 0.29], lerp(w ? 1.21 : 1.37, 1.62, t), 82, [-1, 0.1, 0.2], t, false) },
  "preacher-curl": { f: (t, w) => {
    const tor = 80, s = shoulder({ hip: sit, tor }), ua = lerp(-45, -5, w * t), el = upper(s, ua, 0.18), h = fore(el, lerp(-38, 98, t), 0.16), d = dir(-45);
    const pc: V2 = [s[0] + d[0] * 0.24 - 0.075, s[1] + d[1] * 0.24 - 0.075];
    return { pose: { hip: sit, tor, elbow: el, hand: h, foot: [0.38, 0.08, 0.2] },
      props: [...seat(0, 0.57, 0.34), b(pc[0], pc[1], 0, 0.42, 0.06, 0.52, "pad", -45), c([0.42, 0.04, 0], [0.3, 0.8, 0], 0.035, "frame"), b(0.3, 0.03, 0, 0.9, 0.06, 0.1, "frame"), bar(h[0], h[1], 0.26, 0.018, "grip"), ...both(c([0.32, 0.82, 0.3], [h[0], h[1], 0.3], 0.022, "frame"), c([h[0], h[1], 0.26], [h[0], h[1], 0.3], 0.018, "frame")), bar(0.32, 0.8, 0.3, 0.022, "frame"), ...stack(0.85, t, 1.4)] };
  } },
  "back-extension": { yaw: 128, pitch: 16, f: (t, w) => {
    const hip: V2 = [0, 0.86], tor = lerp(-48, w ? 72 : 46, t), chest = w ? lerp(-48, 96, t) : tor, p = { hip, tor, chest }, d = dir(225), foot: V = [d[0] * 0.838, 0.86 + d[1] * 0.838, 0.1];
    return { pose: { ...p, hand: fromChest(p, -0.09, 0.17, -0.04), ep: [dir(chest - 90)[0] - 0.4, dir(chest - 90)[1] - 0.4, 0.5], foot, toe: 315, kp: [1, -1, 0] },
      props: [...both(b(0.03, 0.68, 0.11, 0.09, 0.28, 0.17, "pad", -45), c([0.04, 0.62, 0.11], [0.14, 0.05, 0.11], 0.03, "frame")), c([0.04, 0.62, 0], [-0.62, 0.05, 0], 0.035, "frame"), b(-0.2, 0.03, 0, 1.1, 0.06, 0.1, "frame"), b(0.14, 0.03, 0, 0.09, 0.06, 0.6, "frame"), b(-0.62, 0.13, 0, 0.3, 0.03, 0.42, "frame", -45), bar(foot[0] - 0.05, foot[1] + 0.13, 0.22, 0.045, "pad"), ...both(c([0.12, 0.4, 0.3], [0.3, 0.75, 0.3], 0.018, "frame"), c([0.26, 0.67, 0.3], [0.34, 0.83, 0.3], 0.022, "grip"))] };
  } },
  treadmill: { cyc: true, f: (t, w) => {
    const hip: V2 = [w ? -0.1 : 0, 0.995 + 0.012 * Math.cos(cyc(t) * 2)], tor = w ? 66 : 87, s = shoulder({ hip, tor });
    const leg = (p: number): [V, number] => { p = (p + 1) % 1; if (p < 0.6) { const u = p / 0.6; return [[lerp(0.28, -0.32, u) + hip[0], 0.24 + (u > 0.75 ? (u - 0.75) * 0.16 : 0), 0.1], u < 0.15 ? 14 : u > 0.75 ? -(u - 0.75) * 120 : 0]; } const u = (p - 0.6) / 0.4; return [[lerp(-0.32, 0.28, u) + hip[0], 0.28 + 0.1 * Math.sin(u * Math.PI) - 0.04 * u, 0.1], lerp(-30, 14, u)]; };
    const arm = (p: number): [V, V] => { const a = -92 + 26 * Math.cos(cyc(p)), e = upper(s, a, 0.23); return [e, fore(e, a + 62, 0.19)]; };
    const [f, toe] = leg(t), [fL, toeL] = leg(t + 0.5), hold: V = [0.5, 1.16, 0.33];
    const [e, h] = arm(t + 0.5), [eL, hL] = arm(t);
    const arms = w ? { hand: hold, handL: hold, ep: [-0.6, -1, 0.5] as V } : { hand: h, elbow: e, handL: hL, elbowL: eL };
    return { pose: { hip, tor, neck: w ? 50 : 90, foot: f, footL: fL, toe, toeL, ...arms },
      props: [b(-0.05, 0.1, 0, 1.6, 0.12, 0.62, "frame"), b(-0.05, 0.155, 0, 1.45, 0.015, 0.46, "stack"), b(0.72, 0.14, 0, 0.3, 0.2, 0.6, "frame"), ...both(c([0.72, 0.1, 0.33], [0.62, 1.2, 0.33], 0.03, "frame"), c([0.18, 1.16, 0.33], [0.66, 1.16, 0.33], 0.022, "grip")), b(0.7, 1.3, 0, 0.06, 0.26, 0.6, "stack", 20)] };
  } },
  bike: { cyc: true, f: (t, w) => {
    const hip: V2 = [0, w ? 0.88 : 1.08], tor = w ? 58 : 66, cr: V2 = [0.28, 0.44], a = -cyc(t);
    const ped = (o: number): V2 => [cr[0] + 0.17 * Math.cos(a + o), cr[1] + 0.17 * Math.sin(a + o)], p1 = ped(0), p2 = ped(Math.PI), h: V = [0.6, 1.2, 0.2];
    return { pose: { hip, tor, neck: 85, hand: h, ep: [-0.4, -1, 0.4], foot: [p1[0] - 0.05, p1[1] + 0.09, 0.12], footL: [p2[0] - 0.05, p2[1] + 0.09, 0.12], toe: -8, toeL: -8 },
      props: [b(-0.03, hip[1] - 0.11, 0, 0.28, 0.06, 0.2, "pad"), c([0.08, 0.3, 0], [-0.02, hip[1] - 0.12, 0], 0.032, "frame"), c([0.0, 0.62, 0.03], [0.0, 0.62, 0.09], 0.03, "grip"), c([0.62, 0.36, -0.05], [0.62, 0.36, 0.05], 0.25, "stack"), c([cr[0], cr[1], -0.05], [cr[0], cr[1], 0.05], 0.09, "frame"), c([0.08, 0.3, 0], [0.62, 0.36, 0], 0.04, "frame"), c([0.62, 0.36, 0], [0.55, 1.2, 0], 0.035, "frame"), bar(0.6, 1.2, 0.24, 0.02, "grip"), b(0.6, 1.33, 0, 0.04, 0.16, 0.24, "stack", 20),
        c([cr[0], cr[1], 0.07], [p1[0], p1[1], 0.07], 0.016, "steel"), c([cr[0], cr[1], -0.07], [p2[0], p2[1], -0.07], 0.016, "steel"), b(p1[0], p1[1], 0.13, 0.12, 0.025, 0.1, "steel"), b(p2[0], p2[1], -0.13, 0.12, 0.025, 0.1, "steel"), b(-0.1, 0.03, 0, 0.09, 0.06, 0.5, "frame"), b(0.75, 0.03, 0, 0.09, 0.06, 0.5, "frame"), c([0.08, 0.3, 0], [-0.1, 0.04, 0], 0.035, "frame"), c([0.62, 0.3, 0], [0.75, 0.04, 0], 0.035, "frame")] };
  } },
  elliptical: { cyc: true, f: (t, w) => {
    const a = -cyc(t), el = (o: number): V2 => [0.24 * Math.cos(a + o), 0.3 + 0.08 * Math.sin(a + o)], p1 = el(0), p2 = el(Math.PI), hx = (o: number) => 0.4 - 0.09 * Math.cos(a + o);
    const h1: V = [hx(0), 1.36, 0.25], h2: V = [hx(Math.PI), 1.36, 0.25], hip: V2 = [w ? -0.08 : 0, w ? 1.06 : 1.1], tor = w ? 64 : 87;
    return { pose: { hip, tor, chest: w ? 48 : tor, neck: w ? 60 : 90, hand: h1, handL: h2, ep: [-0.5, -1, 0.4], foot: [p1[0] - 0.04, p1[1] + 0.1, 0.13], footL: [p2[0] - 0.04, p2[1] + 0.1, 0.13] },
      props: [b(p1[0] + 0.02, p1[1], 0.13, 0.36, 0.04, 0.15, "stack"), b(p2[0] + 0.02, p2[1], -0.13, 0.36, 0.04, 0.15, "stack"), c([p1[0], p1[1] - 0.03, 0.2], [0.62, 0.4, 0.2], 0.022, "frame"), c([p2[0], p2[1] - 0.03, -0.2], [0.62, 0.4, -0.2], 0.022, "frame"), c([0.62, 0.4, 0.25], [h1[0], h1[1] - 0.08, 0.25], 0.02, "frame"), c([0.62, 0.4, -0.25], [h2[0], h2[1] - 0.08, -0.25], 0.02, "frame"), c([h1[0], h1[1] - 0.1, 0.25], [h1[0] - 0.02, h1[1] + 0.12, 0.25], 0.024, "grip"), c([h2[0], h2[1] - 0.1, -0.25], [h2[0] - 0.02, h2[1] + 0.12, -0.25], 0.024, "grip"),
        c([-0.55, 0.32, -0.07], [-0.55, 0.32, 0.07], 0.26, "stack"), c([0.7, 0.04, 0], [0.64, 1.4, 0], 0.04, "frame"), b(0.63, 1.45, 0, 0.05, 0.2, 0.3, "stack", 20), b(0.05, 0.03, 0, 1.5, 0.06, 0.1, "frame"), b(0.7, 0.03, 0, 0.09, 0.06, 0.6, "frame"), b(-0.6, 0.03, 0, 0.09, 0.06, 0.6, "frame")] };
  } },
  rower: { yaw: 112, pitch: 16, cyc: true, f: (t, w) => {
    const u = t < 0.45 ? t / 0.45 : 1, v = t < 0.45 ? 0 : (t - 0.45) / 0.55; // drive, then slower recovery in reverse order
    const legs = t < 0.45 ? seg(0, 0.6, u) : 1 - seg(0.4, 1, v), back = t < 0.45 ? seg(0.4, 0.85, u) : 1 - seg(0.2, 0.6, v), arms = t < 0.45 ? seg(w ? 0 : 0.6, w ? 0.4 : 1, u) : 1 - seg(0, 0.35, v);
    const hip: V2 = [lerp(0.24, -0.1, legs), 0.42], tor = lerp(68, 106, back), chest = w ? tor - 38 : tor, p = { hip, tor, chest }, s = shoulder(p), h: V = add(s, mix([0.48, -0.17, -0.08], [0.24, -0.23, -0.06], arms));
    return { pose: { ...p, neck: chest - 4, hand: h, ep: [-1, -0.4, 0.4], foot: [0.72, 0.31, 0.12], toe: 48, kp: [0.3, 1, 0.1] },
      props: [b(0.2, 0.22, 0, 1.75, 0.05, 0.07, "steel"), b(hip[0], 0.29, 0, 0.26, 0.07, 0.3, "pad"), ...both(b(0.82, 0.3, 0.12, 0.03, 0.3, 0.13, "stack", -42)), bar(h[0], h[1], 0.22, 0.017, "grip"), c([h[0], h[1], 0], [1.1, 0.62, 0], 0.006, "steel"), c([1.22, 0.42, -0.09], [1.22, 0.42, 0.09], 0.29, "stack"), c([1.05, 0.5, 0], [0.98, 1.0, 0], 0.02, "frame"), b(0.96, 1.05, 0, 0.03, 0.15, 0.2, "stack", 10), b(1.2, 0.04, 0, 0.1, 0.07, 0.5, "frame"), b(-0.62, 0.11, 0, 0.06, 0.2, 0.3, "frame")] };
  } },
  "lateral-raise": { yaw: 68, f: (t, w) => {
    const s = shoulder({ hip: sit, tor: 90 }), a = (lerp(10, w ? 128 : 86, t) * Math.PI) / 180, e: V = [s[0], s[1] - 0.29 * Math.cos(a), s[2] + 0.29 * Math.sin(a)], h: V = [e[0] + 0.27, e[1], e[2]], n: V = [0, Math.sin(a) * 0.08, Math.cos(a) * 0.08];
    const q = add(e, n);
    return { pose: { hip: sit, tor: 90, elbow: e, hand: h, foot: SITFOOT, ep: [-1, 0, 0] },
      props: [...seat(0, 0.57), backPad(sit, 90), ...both(c([e[0] - 0.04, q[1], q[2]], [e[0] + 0.12, q[1], q[2]], 0.045, "pad"), c([h[0], h[1], h[2] - 0.02], [h[0], h[1] + 0.001, h[2] + 0.05], 0.05, "grip"), c([-0.24, 1.07, 0.2], [-0.24, q[1], q[2]], 0.024, "frame"), c([-0.24, q[1], q[2]], [0.3, q[1], q[2]], 0.018, "frame")), bar(-0.24, 1.07, 0.24, 0.03, "frame"), c([-0.5, 1.07, 0], [-0.24, 1.07, 0], 0.03, "frame"), ...stack(-0.6, t, 1.6)] };
  } },
  "dip-machine": { f: (t, w) => {
    const h = mix([0.1, 0.9, 0.29], [0.1, 0.63, 0.29], t), tor = w ? lerp(96, 66, t) : 96;
    return { pose: { hip: sit, tor, hand: h, ep: [-1, 0.1, 0.15], foot: SITFOOT },
      props: [...seat(0, 0.57), backPad(sit, 96), ...both(c([h[0] - 0.07, h[1], 0.29], [h[0] + 0.07, h[1], 0.29], 0.02, "grip"), c([-0.5, 0.8, 0.36], [h[0] + 0.07, h[1], 0.36], 0.024, "frame"), c([h[0] + 0.07, h[1], 0.29], [h[0] + 0.07, h[1], 0.36], 0.018, "frame")), bar(-0.5, 0.8, 0.36, 0.028, "frame"), ...stack(-0.6, t, 1.5)] };
  } },
  "db-press": { pitch: 18, f: (t, w) => { const h = mix(w ? [-0.56, 0.62, 0.44] : [-0.4, 0.73, 0.38], [-0.48, 1.09, 0.23], t); return { pose: { ...LIE, hand: h, ep: w ? [-0.5, -1, 1] : [0.6, -1, 0.7] }, props: [...bench, ...dumbbell(h, "z")] }; } },
  "goblet-squat": { f: (t, w) => {
    const hip = squatLegs(t), tor = lerp(88, w ? 48 : 68, t), chest = w ? lerp(88, 28, t) : tor, p = { hip, tor, chest }, h = fromChest(p, -0.08, 0.24, 0.05);
    return { pose: { ...p, neck: lerp(90, 82, t), hand: h, ep: [0.1, -1, 0.35], foot: [0, 0.08, 0.2], toe: 0, kp: [1, 0.2, 0.45] }, props: [c([h[0], h[1] - 0.12, 0], [h[0], h[1] - 0.04, 0], 0.075, "stack"), c([h[0], h[1] - 0.04, 0], [h[0], h[1] + 0.06, 0], 0.02, "grip"), c([h[0], h[1] + 0.06, 0], [h[0], h[1] + 0.14, 0], 0.075, "stack")] };
  } },
  "db-curl": { f: (t, w) => {
    const hip: V2 = [lerp(0, 0.07, w * t), 0.92], tor = lerp(89, 113, w * t), el = upper(shoulder({ hip, tor }), lerp(-91, -72, w * t), 0.24), h = fore(el, lerp(-84, 58, t), 0.25);
    return { pose: { hip, tor, elbow: el, hand: h, foot: STAND }, props: dumbbell(h, "z") };
  } },
  "db-rdl": { yaw: 75, f: (t, w) => {
    const hip: V2 = [lerp(0, -0.19, t), lerp(0.92, 0.87, t)], tor = lerp(88, 26, t), chest = w ? lerp(88, -14, t) : tor, p = { hip, tor, chest }, n = neckOf(p as Pose), h: V = [lerp(n[0] + 0.1, w ? n[0] + 0.04 : 0.15, t), n[1] - 0.53, 0.19];
    return { pose: { ...p, neck: chest + 8, hand: h, ep: [-1, 0.2, 0.2], foot: STAND }, props: dumbbell(h, "z") };
  } },
  "bench-press": { pitch: 18, f: (t, w) => {
    const h = mix(w ? [-0.56, 0.68, 0.37] : [-0.38, 0.7, 0.35], [-0.49, 1.05, 0.35], t);
    return { pose: { ...LIE, hand: h, ep: w ? [-0.6, -1, 0.6] : [0.7, -1, 0.35] }, props: [...bench, ...barbell(h[0], h[1]), ...both(c([-0.78, 0, 0.52], [-0.78, 1.15, 0.52], 0.032, "frame"), c([-0.78, 0.94, 0.52], [-0.7, 0.94, 0.52], 0.02, "steel"), c([-0.95, 0.03, 0.52], [-0.45, 0.03, 0.52], 0.03, "frame")), bar(-0.78, 0.2, 0.52, 0.03, "frame")] };
  } },
  "incline-press": { pitch: 16, yaw: 52, f: (t, w) => {
    const hip: V2 = [0, 0.52], tor = 145, h = mix(w ? [-0.42, 0.95, 0.37] : [-0.27, 0.87, 0.35], [-0.4, 1.28, 0.35], t), d = dir(tor), n = dir(tor - 90);
    return { pose: { hip, tor, neck: 145, hand: h, ep: w ? [-0.6, -1, 0.7] : [0.5, -1, 0.4], foot: [0.4, 0.08, 0.22], kp: [0.7, 1, 0.2] },
      props: [b(d[0] * 0.33 - n[0] * 0.17, 0.52 + d[1] * 0.33 - n[1] * 0.17, 0, 0.08, 0.86, 0.3, "pad", tor - 90), b(0.08, 0.38, 0, 0.32, 0.08, 0.32, "pad", 10), c([0.05, 0.03, 0], [0.05, 0.34, 0], 0.035, "frame"), c([-0.42, 0.03, 0], [-0.42, 0.62, 0], 0.035, "frame"), b(-0.3, 0.03, 0, 0.95, 0.06, 0.08, "frame"), ...barbell(h[0], h[1]), ...rack(1.2)] };
  } },
  "decline-press": { pitch: 18, yaw: 52, f: (t, w) => {
    const hip: V2 = [0, 0.62], tor = 198, h = mix(w ? [-0.52, 0.61, 0.37] : [-0.35, 0.66, 0.35], [-0.44, 0.96, 0.35], t), k = swing([0, 0.62, 0], L.thigh, 14, 0.1), foot = swing(k, L.shin, -72, 0.1);
    return { pose: { hip, tor, neck: 194, hand: h, ep: w ? [-0.6, -1, 0.7] : [0.7, -1, 0.35], knee: k, foot, toe: 18, kp: [0.3, 1, 0] },
      props: [b(-0.3, 0.375, 0, 1.0, 0.08, 0.3, "pad", 18), c([0.12, 0.03, 0], [0.12, 0.46, 0], 0.035, "frame"), c([-0.6, 0.03, 0], [-0.6, 0.25, 0], 0.035, "frame"), b(-0.2, 0.03, 0, 1.0, 0.06, 0.08, "frame"),
        bar(k[0] - 0.02, k[1] - 0.12, 0.24, 0.06, "pad"), bar(foot[0] + 0.1, foot[1] + 0.05, 0.24, 0.06, "pad"), c([0.12, 0.44, 0], [k[0] - 0.02, k[1] - 0.12, 0], 0.028, "frame"), c([k[0] - 0.02, k[1] - 0.12, 0], [foot[0] + 0.1, foot[1] + 0.05, 0], 0.028, "frame"), ...barbell(h[0], h[1]), ...rack(0.92)] };
  } },
  "stair-climber": { cyc: true, yaw: 50, f: (t, w) => {
    const hip: V2 = [w ? -0.06 : 0, 1.24], tor = w ? 56 : 82, h: V = [w ? 0.42 : 0.4, w ? 1.3 : 1.4, 0.33];
    const leg = (p: number): V => { p = p % 1; if (p < 0.6) { const u = p / 0.6; return [lerp(0.26, -0.02, u), lerp(0.72, 0.44, u), 0.11]; } const u = seg(0.6, 1, p); return [lerp(-0.02, 0.26, u) - 0.05 * Math.sin(u * Math.PI), lerp(0.44, 0.72, u) + 0.07 * Math.sin(u * Math.PI), 0.11]; };
    const s = (t * 2) % 1, steps = [0, 1, 2, 3].map((i) => { const k = i - s * 0.83; return b(-0.1 + k * 0.336 + 0.05, 0.24 + k * 0.336 - 0.02, 0, 0.27, 0.05, 0.5, "stack"); });
    return { pose: { hip, tor, neck: w ? 60 : 90, hand: h, ep: [-0.5, -1, 0.4], foot: leg(t), footL: leg(t + 0.5), kp: [1, 0.5, 0.1] },
      props: [...steps, ...both(c([-0.2, 0.06, 0.3], [0.72, 0.98, 0.3], 0.045, "frame"), c([-0.3, 0.03, 0.3], [0.8, 0.03, 0.3], 0.035, "frame"), c([0.7, 0.03, 0.3], [0.7, 0.98, 0.3], 0.035, "frame"), c([0.0, 0.5, 0.33], [-0.05, 1.3, 0.33], 0.025, "frame"), c([-0.05, 1.3, 0.33], [0.7, 1.45, 0.33], 0.022, "grip"), c([0.7, 0.4, 0.33], [0.7, 1.45, 0.33], 0.03, "frame")), b(0.76, 1.55, 0, 0.06, 0.26, 0.5, "stack", 15)] };
  } },
  "knee-raise": { f: (t, w) => {
    const hip: V2 = [0.02, 1.02], tor = 92, el = upper(shoulder({ hip, tor }), -90, 0.24), h: V = [el[0] + 0.265, el[1] + 0.04, 0.24], a = lerp(w ? -118 : -88, 8, t), k = swing([hip[0], hip[1], 0], L.thigh, a, 0.1);
    return { pose: { hip, tor, elbow: el, hand: h, knee: k, foot: swing(k, L.shin, w ? lerp(-135, -70, t) : lerp(-93, -84, t), 0.1), toe: w ? lerp(-45, 10, t) : -5 },
      props: [b(-0.17, 1.35, 0, 0.08, 0.6, 0.32, "pad"), ...both(b(0.13, el[1] - 0.09, 0.27, 0.42, 0.07, 0.12, "pad"), c([h[0], h[1] - 0.06, 0.24], [h[0], h[1] + 0.09, 0.24], 0.02, "grip"), c([-0.25, 0, 0.34], [-0.25, 1.75, 0.34], 0.032, "frame"), c([-0.25, el[1] - 0.12, 0.34], [0.3, el[1] - 0.12, 0.3], 0.025, "frame"), c([-0.35, 0.03, 0.34], [0.45, 0.03, 0.34], 0.032, "frame"), b(0.2, 0.2, 0.34, 0.24, 0.03, 0.1, "steel")), bar(-0.25, 1.35, 0.34, 0.03, "frame"), bar(-0.25, 0.4, 0.34, 0.03, "frame")] };
  } },
  "hip-thrust": { yaw: 58, pitch: 20, f: (t, w) => {
    const P: V2 = [-0.47, 0.54], tor = lerp(150, w ? 199 : 181, t), chest = w ? lerp(150, 162, t) : tor, d = dir(tor), e = dir(chest), hip: V2 = [P[0] - d[0] * L.waist - e[0] * L.chest, P[1] - d[1] * L.waist - e[1] * L.chest], n = dir(tor - 90), r: V2 = [hip[0] + n[0] * 0.17, hip[1] + n[1] * 0.17];
    return { pose: { hip, tor, chest, neck: 150, hand: [r[0] - 0.03, r[1] + 0.03, 0.3], ep: [-0.3, -0.2, 1], foot: [0.44, 0.1, 0.16], kp: [0.3, 1, 0.15] },
      props: [b(-0.5, 0.39, 0, 0.3, 0.1, 0.7, "pad"), b(-0.5, 0.18, 0, 0.12, 0.32, 0.4, "frame"), bar(r[0], r[1], 0.24, 0.06, "pad"), ...both(c([r[0], r[1], 0.24], [r[0], r[1], 0.45], 0.02, "grip"), c([-0.62, 0.35, 0.45], [r[0], r[1], 0.45], 0.026, "frame"), c([-0.62, 0, 0.45], [-0.62, 0.35, 0.45], 0.03, "frame"), c([-0.62, 0.03, 0.45], [0.7, 0.03, 0.45], 0.03, "frame"), c([r[0] - 0.34, r[1] * 0.45 + 0.18, 0.47], [r[0] - 0.34, r[1] * 0.45 + 0.18, 0.53], 0.12, "stack")), b(0.5, 0.01, 0, 0.4, 0.02, 0.86, "frame")] };
  } },
};

const LIE: Pick<Pose, "hip" | "tor" | "foot" | "neck" | "kp"> = { hip: [0, 0.56], tor: 180, neck: 180, foot: [0.38, 0.08, 0.22], kp: [0.6, 1, 0.2] };
const bench: Prop[] = [b(-0.36, 0.41, 0, 1.12, 0.08, 0.3, "pad"), ...both(c([-0.75, 0, 0.12], [-0.75, 0.38, 0.12], 0.028, "frame"), c([0.05, 0, 0.12], [0.05, 0.38, 0.12], 0.028, "frame")), b(-0.35, 0.05, 0, 0.8, 0.05, 0.06, "frame")];

/** Bench press uprights with hooks at height y. */
const rack = (y: number): Prop[] => [...both(c([-0.8, 0, 0.52], [-0.8, y + 0.15, 0.52], 0.032, "frame"), c([-0.8, y, 0.52], [-0.71, y, 0.52], 0.02, "steel"), c([-1, 0.03, 0.52], [-0.45, 0.03, 0.52], 0.03, "frame")), bar(-0.8, 0.2, 0.52, 0.03, "frame")];

function pulldown(t: number, w: number, close: boolean): Frame {
  const tor = w ? lerp(100, 132, t) : lerp(94, 101, t), s = shoulder({ hip: sit, tor });
  const h: V = close ? mix([0.11, 1.55, 0.09], add(s, [0.23, 0.05, -0.11]), t) : mix([0.08, 1.53, 0.4], add(s, [0.24, 0.07, 0.2]), t);
  const half = close ? 0.1 : 0.56;
  return { pose: { hip: sit, tor, neck: lerp(96, 100, t), hand: h, ep: close ? [-0.1, -1, 0.15] : [-0.25, -1, 0.25], foot: [0.36, 0.08, 0.14] },
    props: [...seat(0, 0.57, 0.36), bar(0.27, 0.7, 0.24, 0.055, "pad"), c([0.42, 0.04, 0], [0.42, 0.7, 0], 0.03, "frame"), c([0.27, 0.7, 0], [0.42, 0.7, 0], 0.025, "frame"), bar(h[0], h[1], half, 0.015, "steel"), ...both(c([h[0], h[1], h[2] - 0.07], [h[0], h[1], h[2] + 0.07], 0.021, "grip")), c([h[0], h[1], 0], [0.16, 2.1, 0], 0.006, "steel"), c([0.1, 2.14, 0], [0.82, 2.14, 0], 0.035, "frame"), ...stack(0.82, t, 2.14), b(0.4, 0.03, 0, 0.9, 0.06, 0.1, "frame")] };
}

function kneeling(hand: V, sy: number, tor: number, ep: V, t: number, up: boolean): Frame {
  const d = dir(tor), hip: V2 = [-d[0] * 0.5, sy - d[1] * 0.5], k = swing([hip[0], hip[1], 0], L.thigh, -82, 0.1), y = k[1] - 0.12;
  return { pose: { hip, tor, neck: 90, hand, ep, knee: k, foot: swing(k, L.shin, 184, 0.1), toe: 262 },
    props: [b(k[0] - 0.1, y, 0, 0.36, 0.08, 0.4, "pad"), c([k[0], y - 0.04, 0], [0.62, 0.55, 0], 0.03, "frame"), ...grip(hand, 0.06),
      ...both(c([0.62, 0, 0.36], [0.62, 2.2, 0.36], 0.032, "frame"), c([0.62, 2.05, 0.36], [0.12, 2.05, 0.36], 0.022, "frame"), c([0.62, 1.12, 0.36], [0.04, 1.12, 0.36], 0.022, "frame"), c([0.04, 1.12, 0.22], [0.04, 1.12, 0.36], 0.018, up ? "frame" : "grip"), b(0.3, 0.24, 0.36, 0.2, 0.04, 0.16, "steel"), c([-0.35, 0.03, 0.36], [0.95, 0.03, 0.36], 0.032, "frame")), bar(0.62, 2.2, 0.36, 0.032, "frame"), ...stack(0.9, up ? t : t, 1.7)] };
}
