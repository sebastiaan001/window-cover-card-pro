// Test runner for Window Cover Card Pro.
//
//   npm test                       checks + functional tests
//   npm run test:visual -- BASE.js  also renders every visual page with BASE.js and with the current card,
//                                   and reports which pages look different (pixel by pixel)
//
// Functional tests and checks fail the run. Visual differences are reported, not failed: a change may be
// on purpose, so a person looks at the before/after/diff images in test-results/visual.
// CHROMIUM_PATH can point to a Chromium binary when Playwright's own download isn't available.
import { chromium } from "playwright";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import YAML from "yaml";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CARD = path.join(ROOT, "window-cover-card-pro.js");
const OUT = path.join(ROOT, "test-results");
const args = process.argv.slice(2);
const visualIdx = args.indexOf("--visual");
const baseJs = visualIdx >= 0 ? args[visualIdx + 1] : null;

const failures = [];
let passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ""}`);
};

// ---------- checks on the files ----------
const src = fs.readFileSync(CARD, "utf8");
const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");

// An object literal such as `const CARD_STRINGS = { ... };`, evaluated on its own.
const objectLiteral = name => {
  const start = src.indexOf(`const ${name} = {`);
  if (start < 0) return null;
  let i = src.indexOf("{", start), depth = 0, quote = null;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (quote) { if (ch === "\\") j++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return new Function(`return ${src.slice(i, j + 1)};`)();
  }
  return null;
};
for (const name of ["CARD_STRINGS", "EDITOR_STRINGS"]) {
  const strings = objectLiteral(name);
  check(`${name} can be read`, strings && strings.en);
  if (!strings) continue;
  const en = Object.keys(strings.en);
  for (const [lang, table] of Object.entries(strings)) {
    const missing = en.filter(k => !(k in table)), extra = Object.keys(table).filter(k => !en.includes(k));
    check(`${name}.${lang} has every English text`, !missing.length, `missing ${missing.join(", ")}`);
    check(`${name}.${lang} has no unknown texts`, !extra.length, `unknown ${extra.join(", ")}`);
  }
}
const version = (src.match(/const CARD_VERSION = "([^"]+)"/) || [])[1];
const firstLog = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8").match(/\n## (\S+)/);
check("CARD_VERSION has a changelog entry at the top", firstLog && firstLog[1] === version, `${version} vs ${firstLog && firstLog[1]}`);
const hacs = JSON.parse(fs.readFileSync(path.join(ROOT, "hacs.json"), "utf8"));
check("hacs.json filename exists", fs.existsSync(path.join(ROOT, hacs.filename)), hacs.filename);
const examples = [...readme.matchAll(/```yaml\n([\s\S]*?)```/g)].map(m => YAML.parse(m[1]))
  .filter(c => c && c.type === "custom:window-cover-card-pro");
check("README has examples", examples.length > 5, String(examples.length));

// ---------- pages ----------
const stage = (dir, js, pages) => {
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(js, path.join(dir, "card.js"));
  fs.copyFileSync(path.join(ROOT, "tests/lib/harness.js"), path.join(dir, "harness.js"));
  for (const p of pages) fs.copyFileSync(p, path.join(dir, path.basename(p)));
  return dir;
};
const list = dir => fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith(".html")).sort().map(f => path.join(ROOT, dir, f));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wccp-"));
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

// Functional pages: each runs its checks and reports them in window.__results.
const fdir = stage(path.join(tmp, "functional"), CARD, list("tests/functional"));
for (const page of list("tests/functional")) {
  const name = path.basename(page, ".html");
  const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  pg.on("pageerror", e => errors.push(e.message));
  await pg.goto("file://" + path.join(fdir, path.basename(page)));
  try { await pg.waitForFunction(() => window.__done === true, null, { timeout: 20000 }); }
  catch { failures.push(`${name}: did not finish`); }
  const results = await pg.evaluate(() => window.__results || []);
  for (const r of results) check(`${name} › ${r.name}`, r.ok, r.detail);
  for (const e of errors) check(`${name} › page error`, false, e);
  await pg.close();
}

// README examples: each must load in the card.
{
  const pg = await browser.newPage();
  await pg.goto("file://" + path.join(fdir, "render.html"));
  await pg.waitForFunction(() => window.__done === true, null, { timeout: 20000 }).catch(() => {});
  const res = await pg.evaluate(cfgs => cfgs.map(c => {
    try { const el = document.createElement("window-cover-card-pro"); el.setConfig(c); document.body.appendChild(el);
      el.hass = { language: "en", states: {}, callService: () => Promise.resolve() }; return ""; }
    catch (e) { return String(e.message || e); }
  }), examples);
  res.forEach((err, i) => check(`README example ${i + 1} loads`, !err, err));
  await pg.close();
}

// ---------- visual comparison ----------
const visual = [];
if (baseJs) {
  const pages = list("tests/visual");
  const dirs = { base: stage(path.join(tmp, "base"), baseJs, pages), head: stage(path.join(tmp, "head"), CARD, pages) };
  const vout = path.join(OUT, "visual");
  fs.rmSync(vout, { recursive: true, force: true }); fs.mkdirSync(vout, { recursive: true });
  const shot = async (dir, file) => {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await pg.goto("file://" + path.join(dir, file));
    await pg.waitForTimeout(1500); // let the 0.45 s transitions finish
    const buf = await pg.screenshot({ fullPage: true });
    await pg.close();
    return PNG.sync.read(buf);
  };
  for (const page of pages) {
    const file = path.basename(page), name = path.basename(page, ".html");
    const a = await shot(dirs.base, file), b = await shot(dirs.head, file);
    let changed;
    if (a.width !== b.width || a.height !== b.height) changed = "size changed";
    else {
      const diff = new PNG({ width: a.width, height: a.height });
      const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
      changed = n ? `${n} pixels` : "";
      if (n) fs.writeFileSync(path.join(vout, `${name}-diff.png`), PNG.sync.write(diff));
    }
    if (changed) {
      fs.writeFileSync(path.join(vout, `${name}-before.png`), PNG.sync.write(a));
      fs.writeFileSync(path.join(vout, `${name}-after.png`), PNG.sync.write(b));
    }
    visual.push({ name, changed });
  }
}
await browser.close();

// ---------- report ----------
const lines = [`## Window Cover Card Pro tests`, "", `**${passed} passed, ${failures.length} failed**`, ""];
if (failures.length) lines.push("### Failed", "", ...failures.map(f => `- ❌ ${f}`), "");
if (baseJs) {
  const changed = visual.filter(v => v.changed);
  lines.push("### Visual comparison with the base version", "",
    changed.length ? `${changed.length} of ${visual.length} pages look different. Check the before/after/diff images in the **test-results** artifact; a change may be on purpose.`
      : `All ${visual.length} pages look exactly the same.`, "");
  changed.forEach(v => lines.push(`- 🖼️ ${v.name}: ${v.changed}`));
}
const report = lines.join("\n") + "\n";
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "summary.md"), report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
console.log(report);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failures.length ? 1 : 0);
