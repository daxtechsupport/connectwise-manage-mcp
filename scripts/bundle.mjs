// Bundle dist/index.js and its dependencies into one ESM file for distribution
// without node_modules: node scripts/bundle.mjs -> bundle/cw-mcp.mjs (run npm run build first).
import { build } from "rolldown";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
await build({
  input: "dist/index.js",
  platform: "node",
  output: {
    file: "bundle/cw-mcp.mjs",
    format: "esm",
    codeSplitting: false,
    banner: `// connectwise-manage-mcp ${version} (daxtech) single-file bundle. Generated; do not edit.\nimport { createRequire as __cwCreateRequire } from "node:module"; const require = __cwCreateRequire(import.meta.url);`,
  },
});
console.log("bundle/cw-mcp.mjs written");
