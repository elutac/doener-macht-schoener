// Copies MapLibre's web worker into /public so the browser can load it directly.
// (Webpack can't resolve the worker URL MapLibre computes from import.meta.url.)
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve("maplibre-gl/package.json"));
mkdirSync("public", { recursive: true });
copyFileSync(path.join(pkgDir, "dist", "maplibre-gl-worker.mjs"), path.join("public", "maplibre-gl-worker.mjs"));
console.log("✓ maplibre-gl-worker.mjs → public/");
