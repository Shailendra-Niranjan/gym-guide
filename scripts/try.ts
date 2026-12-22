// Scan your own photos: npx tsx scripts/try.ts photo1.jpg photo2.jpg
import { AutoProcessor, RawImage, SiglipVisionModel } from "@huggingface/transformers";
import { DTYPE, MODEL, rank } from "../src/scan.ts";
const proc = await AutoProcessor.from_pretrained(MODEL), net = await SiglipVisionModel.from_pretrained(MODEL, { dtype: DTYPE });
for (const f of process.argv.slice(2)) {
  const { pooler_output } = await net(await proc(await RawImage.read(f))), r = rank(Array.from(pooler_output.data as Float32Array));
  console.log(f.split("/").pop(), r.isMachine ? "machine" : "NOT a machine", r.guesses.slice(0, 5).map((g) => `${g.id} ${Math.round(g.score * 100)}%`).join(", "));
}
