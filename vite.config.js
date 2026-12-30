import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// Kuromoji inflates its own data. Avoid transparent HTTP gzip decoding.
const output = "public/kuromoji";
mkdirSync(output + "/data", { recursive: true });
for (const file of ["LICENSE-2.0.txt", "NOTICE.md"])
  copyFileSync("node_modules/kuromoji/" + file, output + "/" + file);
for (const file of readdirSync("node_modules/kuromoji/dict")) {
  copyFileSync(
    "node_modules/kuromoji/dict/" + file,
    output + "/data/" + file.replace(".gz", ".bin"),
  );
}
const source = readFileSync("node_modules/kuromoji/build/kuromoji.js", "utf8");
writeFileSync(
  output + "/tokenizer.js",
  "// Modified dictionary filenames for HTTP transport.\n" +
    source.replaceAll(".dat.gz", ".dat.bin"),
);
export default defineConfig({
  build: {
    rolldownOptions: { input: { main: "index.html", overlay: "overlay.html" } },
  },
  plugins: [react(), tailwind()],
  server: {
    watch: { ignored: ["**/src-tauri/**", "**/.tools/**"] },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "**/*.{crt,pem,key}",
        "**/.git/**",
        "**/.tools/**",
        "**/src-tauri/**",
      ],
    },
  },
  worker: { format: "es" },
});
