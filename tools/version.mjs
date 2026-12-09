/* Sürüm tek kaynağını (version.js) diğer dosyalarla eşitler ve denetler. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = {
  versionJs: path.join(root, "version.js"),
  versionJson: path.join(root, "version.json"),
  pkg: path.join(root, "package.json"),
  index: path.join(root, "index.html"),
  readme: path.join(root, "README.md"),
  talimat: path.join(root, "TALIMATNAME.md"),
  roadmap: path.join(root, "docs", "YOL_HARITASI.md"),
  changelog: path.join(root, "CHANGELOG.md"),
};

function readVersion() {
  const src = fs.readFileSync(files.versionJs, "utf8");
  const m = src.match(/const VERSION = "([^"]+)"/);
  if (!m) throw new Error("version.js içinde VERSION bulunamadı");
  return m[1];
}

function readIfExists(file) {
  try { return fs.readFileSync(file, "utf8"); } catch (e) { return ""; }
}

function check() {
  const v = readVersion();
  const errors = [];
  const pkg = JSON.parse(fs.readFileSync(files.pkg, "utf8"));
  const vj = JSON.parse(fs.readFileSync(files.versionJson, "utf8"));
  if (pkg.version !== v) errors.push("package.json (" + pkg.version + ") != version.js (" + v + ")");
  if (vj.version !== v) errors.push("version.json (" + vj.version + ") != version.js (" + v + ")");
  if (!readIfExists(files.index).includes('id="appVersion">v' + v + "<")) errors.push("index.html sürüm yedeği güncel değil");
  if (!readIfExists(files.readme).includes("Güncel sürüm: **v" + v + "**")) errors.push("README.md güncel sürüm satırı eksik");
  if (!readIfExists(files.talimat).includes("> **Sürüm:** " + v)) errors.push("TALIMATNAME.md sürüm satırı eksik");
  if (!readIfExists(files.roadmap).includes("Güncel sürüm: v" + v)) errors.push("docs/YOL_HARITASI.md güncel sürüm satırı eksik");
  if (!readIfExists(files.changelog).includes("## [" + v + "]")) errors.push("CHANGELOG.md içinde '## [" + v + "]' girdisi eksik");
  if (errors.length) {
    console.error("Sürüm denetimi başarısız:\n- " + errors.join("\n- "));
    process.exit(1);
  }
  console.log("Sürüm tutarlı: v" + v);
}

function setVersion(v) {
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error("Sürüm MAJOR.MINOR.PATCH biçiminde olmalı (örn. 1.6.1)");
  let src = fs.readFileSync(files.versionJs, "utf8");
  src = src.replace(/const VERSION = "[^"]+";/, 'const VERSION = "' + v + '";');
  fs.writeFileSync(files.versionJs, src);

  const pkg = JSON.parse(fs.readFileSync(files.pkg, "utf8"));
  pkg.version = v;
  fs.writeFileSync(files.pkg, JSON.stringify(pkg, null, 2) + "\n");
  fs.writeFileSync(files.versionJson, JSON.stringify({ version: v, updatedAt: new Date().toISOString().slice(0, 10) }, null, 2) + "\n");

  const replaceIn = (file, re, rep) => {
    const text = readIfExists(file);
    if (!text) return;
    fs.writeFileSync(file, text.replace(re, rep));
  };
  replaceIn(files.index, /id="appVersion">v\d+\.\d+\.\d+</, 'id="appVersion">v' + v + "<");
  replaceIn(files.readme, /Güncel sürüm: \*\*v\d+\.\d+\.\d+\*\*/, "Güncel sürüm: **v" + v + "**");
  replaceIn(files.talimat, /^> \*\*Sürüm:\*\* \d+\.\d+\.\d+/m, "> **Sürüm:** " + v);
  replaceIn(files.roadmap, /Güncel sürüm: v\d+\.\d+\.\d+/, "Güncel sürüm: v" + v);

  console.log("Sürüm güncellendi: v" + v);
  console.log("Şimdi CHANGELOG.md içine '## [" + v + "]' girdisini ekleyin, sonra `npm run version:check` çalıştırın.");
}

const cmd = process.argv[2];
if (cmd === "check") check();
else if (cmd === "set") setVersion(process.argv[3]);
else {
  console.error("Kullanım: node tools/version.mjs check | set <x.y.z>");
  process.exit(1);
}
