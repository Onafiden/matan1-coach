import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { createHash } from "node:crypto";
const read = (file) => readFileSync(file, "utf8");
const rows = (file) =>
  read("src/" + file + ".txt")
    .trim()
    .split(/\r?\n/);
const out = (name, data) => writeFileSync("docs/" + name, data);
mkdirSync("docs/fonts", { recursive: true });
mkdirSync("docs/files", { recursive: true });
for (let name of readdirSync("src"))
  if (!name.endsWith(".txt") && name !== "sw.js")
    copyFileSync("src/" + name, "docs/" + name);
const copy = (src, target) =>
  copyFileSync("node_modules/" + src, "docs/" + target);
for (let lib of ["katex", "lucide-static", "@fontsource-variable/onest"])
  copy(lib + "/LICENSE", lib.split("/").at(-1) + "-LICENSE.txt");
copy("katex/dist/katex.min.css", "katex.min.css");
copy("katex/dist/katex.mjs", "katex.mjs");
for (let file of readdirSync("node_modules/katex/dist/fonts"))
  if (file.endsWith(".woff2"))
    copy("katex/dist/fonts/" + file, "fonts/" + file);
copy("@fontsource-variable/onest/index.css", "onest.css");
for (let f of readdirSync("node_modules/@fontsource-variable/onest/files"))
  copy("@fontsource-variable/onest/files/" + f, "files/" + f);
const icons = {};
for (let name of "house book-open notebook-pen layers library-big clipboard-list file-pen-line graduation-cap timer calendar-days chart-no-axes-column settings sun moon search flame chevron-right chevron-left chevron-down arrow-right arrow-left pencil target check circle-check circle-x circle-help x shuffle menu rotate-ccw play check-check wifi-off cloud-check download upload external-link bookmark lightbulb eye sigma infinity tangent chart-spline triangle ruler pi radical omega function-square square-function calculator shapes chart-no-axes-combined refresh-cw clock-3 list-filter circle-alert award trophy book-marked zap copy keyboard plus minus info list-checks panel-left square-check history".split(
  " ",
)) {
  const file = "node_modules/lucide-static/icons/" + name + ".svg";
  if (existsSync(file))
    icons[name] = read(file)
      .split(/<svg[^>]*>/)[1]
      .split("</svg>")[0]
      .trim();
  else console.log("Missing icon", name);
}
const theory = rows("theory").map((l, i) => {
  const [title, page, body, proof, plain] = l.split("§");
  return { n: i + 1, title, page, body, proof, plain };
});
out(
  "data.js",
  "export const data=" +
    JSON.stringify({
      theory,
      fixed: rows("variants"),
      testPaper: rows("test-paper"),
      testPractice: rows("test-practice"),
      workshop: rows("workshop"),
      patterns: rows("generator"),
      icons,
    }),
);
out(".nojekyll", "");
const files = readdirSync("docs", { recursive: true })
  .map((s) => s.replaceAll("\\", "/"))
  .filter(
    (f) =>
      /\.(js|html|mjs|css|webmanifest|svg|woff2|png)$/.test(f) && f !== "sw.js",
  )
  .sort();
const hash = createHash("sha256").update(read("src/sw.js"));
for (const f of files) hash.update(f).update(readFileSync("docs/" + f));
out(
  "sw.js",
  'const version="matan1-' +
    hash.digest("hex").slice(0, 14) +
    '",files=' +
    JSON.stringify(files) +
    ";\n" +
    read("src/sw.js"),
);
