import {readFile, mkdir, writeFile} from "node:fs/promises";
import {build} from "esbuild";
import {plotData} from "./plot.mjs";

const [{outputFiles}, template] = await Promise.all([
  build({entryPoints: ["view.mjs"], bundle: true, minify: true, write: false}),
  readFile(new URL("./view.html", import.meta.url), "utf8"),
]);
const script = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = template
  .replace("<!-- PLOT_DATA -->", () => `<script id="plot-data" type="application/json">${JSON.stringify(plotData())}</script>`)
  .replace("<!-- APP_SCRIPT -->", () => `<script>${script}</script>`);
await mkdir(new URL("./dist/", import.meta.url), {recursive: true});
await writeFile(new URL("./dist/prime-distribution.html", import.meta.url), html);
