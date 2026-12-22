// Measures the scanner on gym photos from the public free-exercise-db project,
// using the same compressed model a phone downloads.
import { AutoProcessor, SiglipVisionModel, RawImage } from "@huggingface/transformers";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import labels from "../src/labels.json" with { type: "json" };
import { DTYPE, likeness, MODEL, rank } from "../src/scan.ts";
const want: Record<string, string> = {
  "chest-press": "Leverage_Chest_Press Machine_Bench_Press", "pec-deck": "Butterfly Reverse_Machine_Flyes", "lat-pulldown": "Wide-Grip_Lat_Pulldown Close-Grip_Front_Lat_Pulldown V-Bar_Pulldown Underhand_Cable_Pulldowns Full_Range-Of-Motion_Lat_Pulldown",
  "seated-row": "Seated_Cable_Rows", "shoulder-press": "Machine_Shoulder_Military_Press Leverage_Shoulder_Press", "leg-press": "Leg_Press Narrow_Stance_Leg_Press Calf_Press_On_The_Leg_Press_Machine", "leg-extension": "Leg_Extensions Single-Leg_Leg_Extension",
  "seated-leg-curl": "Seated_Leg_Curl", "lying-leg-curl": "Lying_Leg_Curls", smith: "Smith_Machine_Squat Smith_Machine_Bench_Press Smith_Machine_Upright_Row Smith_Machine_Incline_Bench_Press", "hack-squat": "Hack_Squat Narrow_Stance_Hack_Squats",
  "hip-abductor": "Thigh_Abductor Thigh_Adductor", "calf-raise": "Standing_Calf_Raises Rocking_Standing_Calf_Raise", "seated-calf": "Seated_Calf_Raise", cable: "Triceps_Pushdown Cable_Crossover Face_Pull Standing_Biceps_Cable_Curl Low_Cable_Crossover Triceps_Pushdown_-_Rope_Attachment",
  "preacher-curl": "Machine_Preacher_Curls Machine_Bicep_Curl", "dip-machine": "Dip_Machine Machine_Triceps_Extension", "back-extension": "Hyperextensions_Back_Extensions", "ab-crunch": "Ab_Crunch_Machine", "captains-chair": "Knee_Hip_Raise_On_Parallel_Bars",
  "incline-bench": "Barbell_Incline_Bench_Press_-_Medium_Grip", "decline-bench": "Decline_Barbell_Bench_Press Wide-Grip_Decline_Barbell_Bench_Press",
  "bench-press": "Barbell_Bench_Press_-_Medium_Grip Close-Grip_Barbell_Bench_Press", dumbbells: "Dumbbell_Bench_Press Dumbbell_Bicep_Curl", treadmill: "Walking_Treadmill Running_Treadmill Jogging_Treadmill", bike: "Bicycling_Stationary Recumbent_Bike", elliptical: "Elliptical_Trainer", rower: "Rowing_Stationary", "stair-climber": "Stairmaster Step_Mill",
};
const jobs = Object.entries(want).flatMap(([id, s]) => s.split(" ").flatMap((n) => [0, 1].map((i) => ({ id, n, i }))));
// Photo results are kept in the temp folder, so re-scoring after editing the descriptions is instant.
const dtype = (process.env.DTYPE ?? DTYPE) as typeof DTYPE, cache = `${tmpdir()}/gym-scan-${MODEL.replace(/\W/g, "-")}-${dtype}.json`;
const vecs: Record<string, number[]> = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {}, failed: string[] = [];
const DOCS = "https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/";
const others = ["cats.jpg", "tiger.jpg", "astronaut.png", "city-streets.jpg", "corgi.jpg", "airport.jpg", "football-match.jpg", "beetle.png", "book-cover.png", "paper.png", "receipt.png", "butterfly.jpg"];
const all = [...jobs.map((j) => ({ k: `${j.n}/${j.i}`, url: `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${j.n}/${j.i}.jpg` })), ...others.map((k) => ({ k, url: DOCS + k }))];
const todo = all.filter((j) => !vecs[j.k]);
if (todo.length) {
  const proc = await AutoProcessor.from_pretrained(MODEL), net = await SiglipVisionModel.from_pretrained(MODEL, { dtype });
  const next = todo[Symbol.iterator]();
  await Promise.all(Array.from({ length: 12 }, async () => { for (const { k, url } of next) { try {
    const { pooler_output } = await net(await proc(await RawImage.read(url)));
    vecs[k] = Array.from(pooler_output.data as Float32Array);
  } catch (e: any) { failed.push(`${k}: could not load (${e.message.slice(0, 60)})`); } } }));
  writeFileSync(cache, JSON.stringify(vecs));
}
// Learn each label's general likeness to gym photos; half of it is taken away (all of it hurt real phone photos). For a fair score, each exercise is judged using only the other half.
const names = Object.values(want).flatMap((s) => s.split(" ")), sims = jobs.filter((j) => vecs[`${j.n}/${j.i}`]).map((j) => ({ h: names.indexOf(j.n) % 2, s: likeness(vecs[`${j.n}/${j.i}`]) }));
const learn = (rows: typeof sims) => labels.map((l, i) => ({ ...l, b: +(0.5 * rows.reduce((a, r) => a + r.s[i], 0) / rows.length).toFixed(4) }));
const half = [learn(sims.filter((r) => r.h === 1)), learn(sims.filter((r) => r.h === 0))];
writeFileSync("src/labels.json", JSON.stringify(learn(sims)));
let one = 0, three = 0, done = 0, rejected = 0; const miss: string[] = [...failed];
for (const j of jobs) { const v = vecs[`${j.n}/${j.i}`]; if (!v) continue;
  const r = rank(v, half[names.indexOf(j.n) % 2]), g = r.guesses.map((x) => x.id), k = g.indexOf(j.id);
  done++; if (k === 0) one++; if (k < 3) three++; if (!r.isMachine) rejected++; if (k > 2) miss.push(`${j.n}/${j.i}: want ${j.id}, got ${g.slice(0, 3)}`);
}
const pc = (n: number) => `${n}/${done} (${Math.round((100 * n) / done)}%)`;
console.log(`${dtype}: first guess right ${pc(one)}, right one in top 3 ${pc(three)}, wrongly called "not a machine" ${pc(rejected)}\n` + miss.sort().join("\n"));
const seen = others.filter((k) => vecs[k]), fooled = seen.filter((k) => rank(vecs[k]).isMachine);
console.log(`other photos correctly refused ${seen.length - fooled.length}/${seen.length}`, fooled.join(" "));
