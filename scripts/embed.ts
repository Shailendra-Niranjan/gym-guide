// Turns the machine descriptions into numbers once, on the developer's computer,
// so phones only download the image half of the model.
// After editing `look` in data.ts run: npm run embed && npm run scan-test
import { AutoTokenizer, SiglipTextModel } from "@huggingface/transformers";
import { writeFileSync } from "node:fs";
import { machines, notMachines } from "../src/data.ts";
const MODEL = "Xenova/siglip-base-patch16-384";
const tok = await AutoTokenizer.from_pretrained(MODEL), net = await SiglipTextModel.from_pretrained(MODEL, { dtype: "q8" });
const unit = (a: number[]) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
const embed = async (t: string[]) => ((await net(tok(t, { padding: "max_length", max_length: 64, truncation: true }))).pooler_output.tolist() as number[][]).map(unit);
const mean = (rows: number[][]) => unit(rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0)));
const labels: { id: string | null; b: number; v: number[] }[] = [];
// Three ways a machine turns up in photos: empty in a gym, on its own, and in use.
const views = (l: string) => [`a photo of an empty ${l.replace(/^an? /, "")} in a gym`, `a product photo of ${l}`, `a photo of a person using ${l}`];
for (const m of machines) labels.push({ id: m.id, b: 0, v: mean(await embed(m.look.flatMap(views))) });
for (const v of await embed(notMachines)) labels.push({ id: null, b: 0, v });
writeFileSync("src/labels.json", JSON.stringify(labels.map((l) => ({ ...l, v: l.v.map((x) => +x.toFixed(4)) }))));
console.log(labels.length, "labels. Now run: npm run scan-test");
