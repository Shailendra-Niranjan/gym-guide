// Recognises a machine from a photo, on the phone. The photo is never uploaded.
import type { ProgressInfo } from "@huggingface/transformers";
import { NATIVE } from "./platform.ts";
import labels from "./labels.json";
export const MODEL = "Xenova/siglip-base-patch16-384";
export const DTYPE: "q8" | "fp16" | "q4" | "fp32" = "q8";
export interface Guess { id: string; score: number }
let model: Promise<(url: string) => Promise<number[]>> | undefined;

export function loadScanner(onProgress?: (part: number) => void) {
  model ??= (async () => {
    const { AutoProcessor, env, SiglipVisionModel, RawImage } = await import("@huggingface/transformers");
    if (NATIVE) { // the scanner ships inside the Android app, so it never needs the internet
      Object.assign(env, { allowRemoteModels: false, allowLocalModels: true, localModelPath: "/models/", useBrowserCache: false, useWasmCache: false });
      env.backends.onnx.wasm!.wasmPaths = { mjs: "/ort/ort-wasm-simd-threaded.mjs", wasm: "/ort/ort-wasm-simd-threaded.wasm" };
    }
    const progress_callback = (p: ProgressInfo) => { if (p.status === "progress" && p.file.endsWith(".onnx")) onProgress?.(p.loaded / p.total); };
    const [proc, net] = await Promise.all([AutoProcessor.from_pretrained(MODEL), SiglipVisionModel.from_pretrained(MODEL, { dtype: DTYPE, device: "wasm", progress_callback })]);
    return async (url: string) => { const { pooler_output } = await net(await proc(await RawImage.read(url))); return Array.from(pooler_output.data as Float32Array); };
  })().catch((e) => { model = undefined; throw e; });
  return model;
}

type Label = { id: string | null; b: number; v: number[] };
/** Raw likeness of a photo to every label, -1 to 1. */
export const likeness = (v: number[], ls: Label[] = labels) => { const n = Math.hypot(...v); return ls.map((l) => l.v.reduce((a, x, i) => a + x * v[i], 0) / n); };

/** Best machine matches, and whether the photo looks like gym equipment at all. */
export function rank(v: number[], ls: Label[] = labels): { guesses: Guess[]; isMachine: boolean } {
  const s = likeness(v, ls), best = (m: boolean) => Math.max(...s.filter((_, i) => (ls[i].id !== null) === m));
  // b is how much a label resembles gym photos in general; taking it away stops a few labels winning every time.
  const m = ls.flatMap((l, i) => (l.id === null ? [] : [{ id: l.id, x: 100 * (s[i] - l.b) }])), top = Math.max(...m.map((g) => g.x)), sum = m.reduce((a, g) => a + Math.exp(g.x - top), 0);
  return { guesses: m.map((g) => ({ id: g.id, score: Math.exp(g.x - top) / sum })).sort((a, c) => c.score - a.score), isMachine: best(true) > best(false) };
}
export const scan = async (url: string) => rank(await (await loadScanner())(url));

/** Shrinks a camera photo so it is quick to scan and small to store. */
export async function shrink(file: Blob, max = 1024): Promise<string> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); img.close();
  return c.toDataURL("image/jpeg", 0.85);
}
