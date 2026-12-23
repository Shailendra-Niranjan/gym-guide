// Downloads the scanner once, to be packed inside the Android app. The exact version is fixed and checked.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const BASE = "https://huggingface.co/Xenova/siglip-base-patch16-384/resolve/055b1a29f65a948093690309b082c8732095a39a/";
const SHA = "932086de104fbc4113118c43ad7d6b7385b12ddc83d55f71a70b820a639e6cd1", BIG = "onnx/vision_model_quantized.onnx";
const ok = (b: Uint8Array) => createHash("sha256").update(b).digest("hex") === SHA;
mkdirSync("model/onnx", { recursive: true });
for (const f of ["config.json", "preprocessor_config.json", BIG]) {
  if (existsSync(`model/${f}`) && (f !== BIG || ok(readFileSync(`model/${f}`)))) continue;
  const r = await fetch(BASE + f); if (!r.ok) throw new Error(`${f}: ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer()); if (f === BIG && !ok(b)) throw new Error("The scanner file is not the expected one");
  writeFileSync(`model/${f}`, b); console.log("got", f, (b.length / 1e6).toFixed(1) + " MB");
}
