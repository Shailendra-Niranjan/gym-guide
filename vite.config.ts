import react from "@vitejs/plugin-react";
import { readdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  plugins: [react(), {
    // Lists the built files in the service worker, so the first visit saves the whole app for offline use.
    name: "offline-list", apply: "build",
    closeBundle() {
      // The 27 MB scanner engine is fetched from a free CDN when needed; free hosts refuse files over 25 MB.
      for (const f of readdirSync("dist/assets")) if (f.endsWith(".wasm")) rmSync(`dist/assets/${f}`);
      const files = readdirSync("dist/assets").filter((f) => !/\.woff$/.test(f)).map((f) => `./assets/${f}`);
      writeFileSync("dist/sw.js", `self.__V = "${Date.now()}";\nself.__FILES = ${JSON.stringify([...files, "./manifest.webmanifest", "./icon.svg"])};\n` + readFileSync("public/sw.js", "utf8"));
    },
  }],
});
