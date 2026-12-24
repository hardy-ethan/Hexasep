import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

rmSync("_site", { recursive: true, force: true });
mkdirSync("_site/assets", { recursive: true });
mkdirSync("_site/generated");

// Keep paths available to cached HTML even after Pages replaces the previous build.
function publish(path, contents) {
  writeFileSync(`_site/${path}`, contents);
  const hash = createHash("sha256").update(contents).digest("hex").slice(0, 16);
  return `${path}?v=${hash}`;
}

let html = readFileSync("index.html", "utf8");
let css = readFileSync("style.css", "utf8");
const tiles = {};

for (const name of readdirSync("assets").sort()) {
  if (!/\.(jpg|svg)$/.test(name)) continue;
  const path = `assets/${name}`;
  const url = publish(path, readFileSync(path));
  html = html.replaceAll(path, url);
  css = css.replaceAll(path, url);
  const tile = /^tile(\d+)\.jpg$/.exec(name);
  if (tile) tiles[tile[1]] = url;
}

const { outputFiles } = await build({
  entryPoints: ["src/game.ts"],
  bundle: true,
  target: "es2022",
  define: { TILE_URLS: JSON.stringify(tiles) },
  write: false,
});

const script = "generated/hexasep.js";
html = html.replace("style.css", publish("style.css", css));
html = html.replace(script, publish(script, outputFiles[0].contents));
writeFileSync("_site/index.html", html);
