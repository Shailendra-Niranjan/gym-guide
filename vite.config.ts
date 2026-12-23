import react from "@vitejs/plugin-react";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
// `vite build` makes the website; `vite build --mode android` makes the files that go inside the Android app.
export default defineConfig(({ mode }) => {
  const native = mode === "android", out = native ? "dist-android" : "dist";
  return {
    base: "./", define: { __NATIVE__: native }, build: { outDir: out },
    plugins: [react(), {
      name: "finish", apply: "build",
      closeBundle() {
        // The scanner engine is 27 MB. The website fetches it from a free CDN (free hosts refuse files over 25 MB).
        for (const f of readdirSync(`${out}/assets`)) if (f.endsWith(".wasm")) rmSync(`${out}/assets/${f}`);
        if (native) {
          mkdirSync(`${out}/ort`, { recursive: true });
          for (const e of ["mjs", "wasm"]) copyFileSync(`node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.${e}`, `${out}/ort/ort-wasm-simd-threaded.asyncify.${e}`);
          if (!existsSync("model")) throw new Error("Run `npm run get-model` first");
          const to = `${out}/models/Xenova/siglip-base-patch16-384`; mkdirSync(`${to}/onnx`, { recursive: true });
          for (const f of ["config.json", "preprocessor_config.json", "onnx/vision_model_quantized.onnx"]) copyFileSync(`model/${f}`, `${to}/${f}`);
          for (const f of ["sw.js", "manifest.webmanifest"]) rmSync(`${out}/${f}`, { force: true });
          return;
        }
        // Lists the built files in the service worker, so the first visit saves the whole app for offline use.
        const files = readdirSync("dist/assets").filter((f) => !/\.woff$/.test(f)).map((f) => `./assets/${f}`);
        writeFileSync("dist/sw.js", `self.__V = "${Date.now()}";\nself.__FILES = ${JSON.stringify([...files, "./manifest.webmanifest", "./icon.svg"])};\n` + readFileSync("public/sw.js", "utf8"));
      },
    }],
  };
});
