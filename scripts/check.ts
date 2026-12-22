// Checks every animation: limbs stay attached, nothing goes through the floor,
// and every guide points at a real animation.
import { joints, L, len, sub } from "../src/body.ts";
import { scenes } from "../src/scenes.ts";
let bad = 0;
const fail = (m: string) => { bad++; console.log("✗", m); };
for (const [id, s] of Object.entries(scenes)) for (const w of [0, 1]) {
  const worst: Record<string, number> = {}; let n = -1;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, { pose, props } = s.f(t, w), j = joints(pose);
    if (n >= 0 && props.length !== n) fail(`${id}: part count changes`); n = props.length;
    const note = (k: string, v: number) => { if (v > (worst[k] ?? 0)) worst[k] = v; };
    j.arms.forEach((l) => { note("arm", Math.abs(len(sub(l.m, l.a)) - L.upper)); note("arm", Math.abs(len(sub(l.b, l.m)) - L.fore)); });
    j.legs.forEach((l) => { note("leg", Math.abs(len(sub(l.m, l.a)) - L.thigh)); note("leg", Math.abs(len(sub(l.b, l.m)) - L.shin)); note("floor", 0.075 - l.b[1]); note("kneefloor", 0.04 - l.m[1]); });
    if (JSON.stringify([pose, props]).includes("null")) fail(`${id}: bad number at t=${t}`);
  }
  for (const [k, v] of Object.entries(worst)) if (v > 0.012) fail(`${id} ${w ? "wrong" : "right"}: ${k} off by ${(v * 100).toFixed(1)} cm`);
}
try {
  const { machines, exercises, days } = await import("../src/data.ts");
  const used = new Set<string>();
  for (const m of machines) for (const e of m.ex) { used.add(e); if (!exercises[e]) fail(`${m.id}: no guide ${e}`); }
  for (const e of Object.keys(exercises)) { if (!scenes[e]) fail(`no animation ${e}`); if (!used.has(e)) fail(`${e} not on any machine`); }
  for (const e of Object.keys(scenes)) if (!exercises[e]) fail(`animation without guide ${e}`);
  for (const d of days) for (const s of d.slots) for (const o of s.options) if (!exercises[o]) fail(`${d.id}: no exercise ${o}`);
  console.log(`${machines.length} machines, ${Object.keys(exercises).length} exercises, ${days.length} days`);
} catch (e: any) { if (e.code !== "ERR_MODULE_NOT_FOUND") throw e; console.log("(guides not written yet)"); }
console.log(bad ? `${bad} problems` : "all good"); process.exit(bad ? 1 : 0);
