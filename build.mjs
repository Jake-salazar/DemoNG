// Builds site/ from src/. No dependencies: `node build.mjs`.
// Pages start with a JSON comment: <!-- {"out":"index.html","title":"…"} -->
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, "src", p), "utf8");
const partials = Object.fromEntries(
  readdirSync(join(here, "src/partials")).map((f) => [f.replace(".html", ""), read("partials/" + f)])
);

for (const file of readdirSync(join(here, "src/pages"))) {
  const raw = read("pages/" + file);
  const m = raw.match(/^<!--\s*(\{[\s\S]*?\})\s*-->\n?/);
  if (!m) throw new Error(file + ": missing front matter");
  const meta = JSON.parse(m[1]);
  const depth = meta.out.split("/").length - 1;
  const vars = { ...meta, root: depth ? "../".repeat(depth) : "./", home: depth ? "../".repeat(depth) : "" };
  let html = partials.head + partials.header + raw.slice(m[0].length) + partials.footer + partials.dialogs + partials.foot;
  html = html.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ""));
  const out = join(here, "site", meta.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log("built", meta.out);
}
