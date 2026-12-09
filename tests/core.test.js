/* CDR Core testleri — bağımlılık yok, Node ile çalışır: `npm test` */
const assert = require("node:assert/strict");
const XLSX = require("../vendor/xlsx.full.min.js");
const core = require("../cdr-core.js");
const versionInfo = require("../version.js");
const versionJson = require("../version.json");
const pkg = require("../package.json");

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.error("  ✗ " + name + "\n    " + (e && e.message ? e.message : e)); }
}
function group(name) { console.log("\n" + name); }

const CSV = [
  "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
  "1,01,5551234,5321112233,2023-09-17 23:50:00,900",
  "2,01,5551234,5321112233,2023-09-18 05:00:00,10800",
  "3,31,5551234,8881234,2023-09-19 12:00:00,0",
].join("\n");

function grid(csv) {
  const gs = core.readGrids(Buffer.from(csv, "utf8"), XLSX, "test.csv");
  return gs[0];
}

function build(csv) {
  const g = grid(csv || CSV);
  const mapping = core.autoMap(g.headers);
  return { g, mapping, built: core.buildRecords(g, mapping, core.DEFAULTS) };
}

group("Okuma ve kodlama");
test("UTF-8 CSV başlıkları bozulmaz", () => {
  const g = grid(CSV);
  assert.deepEqual(g.headers, ["Sıra", "Tip", "Arayan", "Aranan", "Tarih-zaman", "Süre"]);
  assert.equal(g.rows.length, 3);
});
test("UTF-16LE (BOM'lu) CSV okunur", () => {
  const buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(CSV, "utf16le")]);
  const gs = core.readGrids(buf, XLSX, "u16.csv");
  assert.deepEqual(gs[0].headers, ["Sıra", "Tip", "Arayan", "Aranan", "Tarih-zaman", "Süre"]);
});
test("looksEncrypted metin dosyasında false", () => {
  assert.equal(core.looksEncrypted(Buffer.from(CSV, "utf8")), false);
});
test("GG/AA/YYYY CSV tarihi gün-ay takasına uğramaz", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,01/10/2023 23:31:00,10",
    "2,01,5551234,5321112233,18/10/2023 22:31:00,10",
  ].join("\n");
  const g = grid(csv);
  const built = core.buildRecords(g, core.autoMap(g.headers), core.DEFAULTS);
  assert.equal(built.records[0].dt.getDate(), 1);
  assert.equal(built.records[0].dt.getMonth(), 9);
  assert.equal(built.records[1].dt.getDate(), 18);
  assert.equal(built.records[1].dt.getMonth(), 9);
});

group("Sütun eşleme");
test("autoMap tüm zorunlu alanları bulur", () => {
  const g = grid(CSV);
  const m = core.autoMap(g.headers);
  assert.equal(core.isMappingComplete(m), true);
  assert.equal(g.headers[m.duration], "Süre");
  assert.equal(g.headers[m.contact] || g.headers[m.called], "Aranan");
});
test("Süre sütunu yoksa eşleme eksik kalır", () => {
  const g = grid("Sıra,Arayan,Tarih-zaman\n1,5551234,2023-09-17 10:00:00");
  assert.equal(core.isMappingComplete(core.autoMap(g.headers)), false);
});

group("Ayrıştırma");
test("parseDuration biçimleri", () => {
  assert.equal(core.parseDuration("1:30"), 90);
  assert.equal(core.parseDuration("01:02:03"), 3723);
  assert.equal(core.parseDuration(300), 300);
  assert.equal(core.parseDuration(""), 0);
});
test("normalizeText Türkçe karakterleri sadeleştirir", () => {
  assert.equal(core.normalizeText("İSTANBUL/Şişli Ğüöç"), "istanbul/sisli guoc");
});
test("gece/uzun/sınır aşan işaretleri", () => {
  const { built } = build();
  const [r1, r2, r3] = built.records;
  assert.equal(r1.night, true);
  assert.equal(r1.long, true);
  assert.equal(r1.crossDay, true);
  assert.match(core.rangeNote(r1), /\+1 gün/);
  assert.equal(r2.long, true);
  assert.match(core.rangeNote(r2), /'a kadar/);
  assert.equal(r3.kind, "sms");
  assert.equal(r3.night, false);
  assert.equal(built.skipped, 0);
});
test("karşı taraf numarası normalize edilir", () => {
  const { built } = build();
  assert.equal(String(built.records[0].contact), "5321112233");
  assert.equal(built.records[0].numKey, "5321112233");
});

group("Analiz");
test("istatistikler ve sıralama", () => {
  const { built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  assert.deepEqual(a.stats, { total: 3, calls: 2, sms: 1, data: 0, night: 2, long: 2 });
  assert.equal(a.tops[0].key, "5321112233");
  assert.equal(a.tops[0].count, 2);
  assert.equal(a.tops[1].key, "8881234");
  assert.equal(a.tops[1].count, 1);
  assert.equal(a.topKeys.length, 2);
  assert.equal(a.density.hours[23], 1);
  assert.equal(a.density.hours[5], 1);
  assert.equal(a.density.hours[12], 1);
  assert.equal(a.density.weekdayHours.length, 7);
  assert.equal(a.longest[0].sure, 10800);
});
test("iki numara arası analiz", () => {
  const { built } = build();
  const a = core.analyze(built.records, Object.assign({}, core.DEFAULTS, { numberA: "5321112233", numberB: "5551234" }));
  assert.ok(a.pair);
  assert.equal(a.pair.count, 2);
  assert.equal(a.pair.totalSec, 11700);
});
test("SMS varsayılan olarak sıralamaya katılır", () => {
  const { built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  assert.equal(a.tops.some((t) => t.key === "8881234"), true);
  const a2 = core.analyze(built.records, Object.assign({}, core.DEFAULTS, { includeSms: false }));
  assert.equal(a2.tops.some((t) => t.key === "8881234"), false);
});
test("satır çıktısında kaynak operatörü kolonu", () => {
  const { built } = build();
  built.records[0].sourceOperator = "Turkcell";
  const vals = core.rowValues(built.records[0]);
  assert.equal(core.DISPLAY_COLS[6], "Operatör");
  assert.equal(vals[6], "Turkcell");
});
test("SMS süresi uzun eşiğini aşsa da 'uzun' sayılmaz", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,31,5551234,5321112233,2023-09-17 12:00:00,500",
  ].join("\n");
  const { built } = build(csv);
  assert.equal(built.records[0].kind, "sms");
  assert.equal(built.records[0].sure, 500);
  assert.equal(built.records[0].long, false);
});
test("gündüz SMS'i 'sadece işaretli' filtresinde görünür", () => {
  const { built } = build();
  const sms = built.records.find((r) => r.kind === "sms");
  assert.ok(sms);
  assert.equal(sms.night, false);
  const shown = core.visibleRecords(built.records, true);
  assert.ok(shown.indexOf(sms) >= 0);
});
test("en çok konuşulan numaranın gündüz SMS'i dökümde kalır", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,31,5551234,5321112233,2023-09-17 12:00:00,0",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  const t = a.tops.find((x) => x.key === "5321112233");
  assert.ok(t);
  assert.equal(t.calls, 1);
  assert.equal(t.sms, 1);
  const sub = a.records.filter((r) => r.numKey === t.key);
  assert.equal(sub.length, 2);
  const shown = core.visibleRecords(sub, true);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].kind, "sms");
});
test("gece SMS'i ilk N dışındaki numaralarda görünür", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,31,5551234,8881234,2023-09-17 23:30:00,0",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, Object.assign({}, core.DEFAULTS, { includeSms: false }));
  assert.equal(a.other.some((r) => r.kind === "sms" && r.numKey === "8881234"), true);
});
test("saatlik yoğunluk 24 kova ve sıfırları korur", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 23:31:00,10",
    "2,01,5551234,5321112233,2023-09-17 22:31:00,10",
    "3,01,5551234,5321112233,2023-09-18 00:30:00,10",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  assert.equal(a.density.hours.length, 24);
  assert.equal(a.density.hours.reduce((x, y) => x + y, 0), 3);
  assert.equal(a.density.hours[23], 1);
  assert.equal(a.density.hours[22], 1);
  assert.equal(a.density.hours[0], 1);
  assert.equal(a.density.hours[1], 0);
});
test("boş numaralı gece kaydı gece-diğer listesine girmez", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,01,,,2023-09-17 23:30:00,30",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  assert.equal(a.other.length, 0);
});

group("Yardımcılar");
test("uniqueLabels aynı adlı dosyaları ayırır", () => {
  assert.deepEqual(core.uniqueLabels(["a.csv", "a.csv", "b.csv", "a.csv"]), ["a.csv", "a.csv (2)", "b.csv", "a.csv (3)"]);
  assert.deepEqual(core.uniqueLabels([]), []);
});
test("topBreakdown her üst numarayı kapsar", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,01,5551234,5321112233,2023-09-17 23:30:00,60",
    "3,01,5551234,8881234,2023-09-18 10:00:00,30",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  const shown = a.records.filter((r) => r.night || r.long);
  const groups = core.topBreakdown(shown, a.tops);
  assert.equal(groups.length, a.tops.length);
  assert.equal(groups[0].key, "5321112233");
  assert.equal(groups[0].count, 1);
  assert.equal(groups[1].key, "8881234");
  assert.equal(groups[1].count, 0);
});
test("storageErrorText kota hatasını açıklar", () => {
  assert.match(core.storageErrorText({ name: "QuotaExceededError" }), /depolama alanı doldu/i);
  assert.match(core.storageErrorText(new Error("boom")), /kaydedilemedi/);
});

group("Filtreler");
test("tarih aralığı ve numara filtresi", () => {
  const { built } = build();
  const only18 = core.applyFilters(built.records, Object.assign({}, core.DEFAULTS, { dateFrom: "2023-09-18", dateTo: "2023-09-18" }));
  assert.equal(only18.length, 1);
  const byNumber = core.applyFilters(built.records, Object.assign({}, core.DEFAULTS, { filterNumber: "888" }));
  assert.equal(byNumber.length, 1);
  assert.equal(byNumber[0].numKey, "8881234");
});

group("Rapor");
test("methodLines kaynak/eşleme/kapsam içerir", () => {
  const { g, mapping, built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  const lines = core.methodLines(a, { source: "test.csv", debug: { mapping: mapping, headers: g.headers } });
  assert.ok(lines[0].includes("test.csv"));
  assert.ok(lines.some((l) => l.indexOf("Sütun eşlemesi") === 0 && l.includes("Süre")));
  assert.ok(lines.some((l) => l.indexOf("Kapsam:") === 0));
});
test("toCSV BOM ile başlar ve başlık satırı içerir", () => {
  const { built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  const csv = core.toCSV(a);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.split("\r\n")[0].includes("Sıra"));
});

group("UDF raporu");
globalThis.CDRCore = core;
require("../udf-export.js");
test("UDF son rapor biçimi, e-imza sınırı, sürüm ve sonuç bölümü içerir", () => {
  const { built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  const draft = globalThis.CDRUdf.buildDraft(a, {
    source: "test.csv",
    version: versionInfo.version,
    sources: [{ name: "test.csv", operator: "Turkcell", count: 3, first: new Date(2023, 8, 17), last: new Date(2023, 8, 19) }],
    reportInfo: {
      caseName: "2026/1 Soruşturma",
      courtName: "Test Mahkemesi",
      caseNo: "2026/1",
      expertName: "Uzman",
      assignmentDate: "2026-12-09",
      line: "5321112233",
      operator: "Turkcell",
      questions: "En çok konuşulan numaralar hangileridir?",
    },
  });
  const texts = [];
  const walk = (b) => {
    if (b && b.runs) b.runs.forEach((r) => texts.push(r.text));
    if (b && b.rows) b.rows.forEach((row) => (row.cells || []).forEach((c) => (c.blocks || []).forEach(walk)));
  };
  draft.model.blocks.forEach(walk);
  assert.equal(texts.some((t) => t.includes("TASLAK")), false);
  assert.ok(texts.some((t) => t.includes("e-imza üretmez")));
  assert.ok(texts.some((t) => t.includes("KÜNYE")));
  assert.ok(texts.some((t) => t.includes("GÖREVLENDİRME VE MAHKEMENİN SORULARI")));
  assert.ok(texts.some((t) => t.includes("İNCELEME MATERYALİ")));
  assert.ok(texts.some((t) => t.includes("SONUÇ VE KANAAT")));
  assert.ok(texts.some((t) => t.includes("EKLER")));
  assert.ok(texts.some((t) => t.includes("Dava Adı")));
  assert.ok(texts.some((t) => t.includes("2026/1 Soruşturma")));
  assert.ok(texts.some((t) => t.includes("Test Mahkemesi")));
  assert.ok(texts.some((t) => t.includes("Turkcell")));
  assert.ok(draft.fileName.includes("Raporu-v" + versionInfo.version));
  assert.ok(texts.indexOf("Not: ") >= 0);
  assert.ok(texts.some((t) => t.indexOf("Tüm numaralar") === 0));
  assert.ok(texts.some((t) => t.indexOf("Tüm aramalar") === 0));
  assert.deepEqual(draft.model.footer, []);
  assert.deepEqual(draft.model.footerAttributes, {});
  assert.deepEqual(draft.model.header, []);
});

test("UDF tablo altı kapsam notları kesilen tabloları belirtir", () => {
  const rows = ["Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre"];
  for (let i = 0; i < 6; i++) rows.push((i + 1) + ",01,5551234,5321112233,2023-09-17 23:0" + i + ":00,10");
  for (let i = 0; i < 20; i++) rows.push((100 + i) + ",01,5551234,555000" + (1000 + i) + ",2023-09-18 23:" + String(10 + i) + ":00,5");
  const g = grid(rows.join("\n"));
  const built = core.buildRecords(g, core.autoMap(g.headers), core.DEFAULTS);
  const a = core.analyze(built.records, core.DEFAULTS);
  const draft = globalThis.CDRUdf.buildDraft(a, {
    source: g.name,
    version: versionInfo.version,
    sources: [{ name: g.name, operator: "Turkcell", count: built.records.length, first: built.records[0].dt, last: built.records[built.records.length - 1].dt }],
    reportInfo: {},
  });
  const texts = [];
  const walk = (b) => {
    if (b && b.runs) b.runs.forEach((r) => texts.push(r.text));
    if (b && b.rows) b.rows.forEach((row) => (row.cells || []).forEach((c) => (c.blocks || []).forEach(walk)));
  };
  draft.model.blocks.forEach(walk);
  assert.ok(texts.some((t) => t.includes("21 numaradan en çok konuşulan 5 numara")));
  assert.ok(texts.some((t) => t.includes("16 numaradan ilk 10'u gösterilmiştir")));
  assert.ok(texts.some((t) => t.includes("26 aramadan en uzun 10 görüşme")));
  const blocks = draft.model.blocks;
  const otherHeading = blocks.findIndex((b) => b.runs && b.runs[0].text.indexOf("Dışında Gece Yapılan Görüşmeler") >= 0);
  assert.ok(otherHeading > 0);
  assert.equal(blocks[otherHeading - 1].type, "pageBreak");
});

test("UDF çoklu kaynakta kaynak bazında analiz içerir", () => {
  const csvA = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
  ].join("\n");
  const csvB = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5421112233,5559998877,2023-09-18 03:00:00,120",
  ].join("\n");
  const gA = grid(csvA); gA.name = "turkcell.csv:Sheet1";
  const gB = grid(csvB); gB.name = "vodafone.csv:Sheet1";
  const builtA = core.buildRecords(gA, core.autoMap(gA.headers), core.DEFAULTS);
  const builtB = core.buildRecords(gB, core.autoMap(gB.headers), core.DEFAULTS);
  const recs = builtA.records.concat(builtB.records).sort((x, y) => x.dt - y.dt);
  const a = core.analyze(recs, core.DEFAULTS);
  const draft = globalThis.CDRUdf.buildDraft(a, {
    source: "2 dosya",
    version: versionInfo.version,
    sources: [
      { name: gA.name, operator: "Turkcell", count: 1, first: builtA.records[0].dt, last: builtA.records[0].dt },
      { name: gB.name, operator: "Vodafone", count: 1, first: builtB.records[0].dt, last: builtB.records[0].dt },
    ],
    reportInfo: { line: "5551234", operator: "Turkcell" },
  });
  const texts = [];
  const walk = (b) => {
    if (b && b.runs) b.runs.forEach((r) => texts.push(r.text));
    if (b && b.rows) b.rows.forEach((row) => (row.cells || []).forEach((c) => (c.blocks || []).forEach(walk)));
  };
  draft.model.blocks.forEach(walk);
  assert.ok(texts.some((t) => t.includes("KAYNAK BAZINDA ANALİZ")));
  assert.ok(texts.some((t) => t.includes("KAYNAK 1 — Telefon:") && t.includes("Operatör: Turkcell")));
  assert.ok(texts.some((t) => t.includes("KAYNAK 2 — Telefon:") && t.includes("Operatör: Vodafone")));
  assert.ok(texts.some((t) => t.includes("Dosya: turkcell.csv:Sheet1")));
  assert.ok(texts.some((t) => t.includes("Dosya: vodafone.csv:Sheet1")));
  const blocks = draft.model.blocks;
  const header1 = blocks.findIndex((b) => b.runs && /^KAYNAK 1 —/.test(b.runs[0].text));
  const header2 = blocks.findIndex((b) => b.runs && /^KAYNAK 2 —/.test(b.runs[0].text));
  const breakIdx = blocks.findIndex((b) => b.type === "pageBreak");
  assert.ok(header1 > 0);
  assert.ok(breakIdx > header1 && header2 > breakIdx);
  assert.equal(blocks[header1 + 1].runs[0].text, "Dosya: turkcell.csv:Sheet1");
});

group("Ek-1 PDF yerleşimi");
test("PDF sütunlarında operatör tekrarı yok, gece sütunu Saat", () => {
  assert.equal(core.PDF_COLS.indexOf("Operatör"), -1);
  assert.equal(core.PDF_COLS[core.PDF_NIGHT_COL], "Saat");
  const { built } = build();
  built.records[0].sourceOperator = "Turkcell";
  const vals = core.pdfRowValues(built.records[0]);
  assert.equal(vals.length, core.PDF_COLS.length);
  assert.equal(vals.indexOf("Turkcell"), -1);
});
test("ilk N dışındaki gece dökümü 10 numarayla sınırlı değil", () => {
  const rows = ["Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre"];
  for (let i = 0; i < 6; i++) rows.push((i + 1) + ",01,5551234,5321112233,2023-09-17 10:0" + i + ":00,10");
  for (let i = 0; i < 20; i++) rows.push((100 + i) + ",01,5551234,555000" + (1000 + i) + ",2023-09-18 23:" + String(10 + i) + ":00,5");
  const { built } = build(rows.join("\n"));
  const a = core.analyze(built.records, core.DEFAULTS);
  assert.equal(a.other.length, 16);
  const plan = core.pdfGroups(a);
  assert.equal(plan.other.length, 16);
  assert.equal(plan.other.reduce((n, g) => n + g.count, 0), 16);
  assert.ok(plan.other.every((g) => g.records.every((r) => r.night)));
});
test("ilk N dökümü yalnızca gece/uzun/SMS kriterli kayıtları içerir", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,01,5551234,5321112233,2023-09-17 23:00:00,60",
    "3,31,5551234,5321112233,2023-09-18 12:00:00,0",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  const plan = core.pdfGroups(a);
  assert.equal(plan.top.length, 1);
  assert.equal(plan.top[0].count, 2);
  assert.ok(plan.top[0].records.every((r) => r.night || r.kind === "sms"));
});

test("ilk N dökümü kriter kaydı olmayan üst numarayı da kapsar", () => {
  const csv = [
    "Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre",
    "1,01,5551234,5321112233,2023-09-17 10:00:00,60",
    "2,01,5551234,8881234,2023-09-17 23:00:00,120",
  ].join("\n");
  const { built } = build(csv);
  const a = core.analyze(built.records, core.DEFAULTS);
  const plan = core.pdfGroups(a);
  assert.equal(plan.top.length, 2);
  const empty = plan.top.find((g) => g.key === "5321112233");
  assert.ok(empty);
  assert.equal(empty.count, 0);
  assert.equal(empty.records.length, 0);
});

globalThis.CDRCore = core;
const pdfExport = require("../pdf-export.js");
test("PDF bölüm sırası: özet → ilk N döküm → gece-diğer → yoğunluk", () => {
  const rows = ["Sıra,Tip,Arayan,Aranan,Tarih-zaman,Süre"];
  for (let i = 0; i < 6; i++) rows.push((i + 1) + ",01,5551234,5321112233,2023-09-17 23:0" + i + ":00,10");
  for (let i = 0; i < 20; i++) rows.push((100 + i) + ",01,5551234,555000" + (1000 + i) + ",2023-09-18 23:" + String(10 + i) + ":00,5");
  const { built } = build(rows.join("\n"));
  const a = core.analyze(built.records, core.DEFAULTS);
  const plan = pdfExport.buildPlan(a, [{ name: built.records[0].source, line: "5551234", operator: "Turkcell" }]);
  assert.equal(plan.length, 1);
  assert.deepEqual(plan[0].sections.map((s) => s.type), ["summary", "topDetails", "otherDetails", "density"]);
  assert.equal(plan[0].sections[1].groups.length, 5);
  assert.equal(plan[0].sections[2].groups.length, 16);
  assert.equal(plan[0].sections[3].hours.length, 24);
});
test("PDF üretimi hata vermeden tamamlanır", () => {
  globalThis.window = globalThis;
  if (typeof globalThis.navigator === "undefined") globalThis.navigator = { userAgent: "node", platform: "node" };
  const j = require("../vendor/jspdf.umd.min.js");
  const plugin = require("../vendor/jspdf.plugin.autotable.min.js");
  (plugin.applyPlugin || plugin.default || plugin)(j.jsPDF);
  require("../vendor/pdf-fonts.js");
  const { built } = build();
  const a = core.analyze(built.records, core.DEFAULTS);
  const doc = pdfExport.buildPdfDoc(a, {
    jsPDF: j.jsPDF,
    fonts: globalThis.PDF_FONTS,
    sources: [{ name: built.records[0].source, line: "5551234", operator: "Turkcell" }],
    reportDate: "09.12.2026",
  });
  assert.ok(doc.getNumberOfPages() >= 1);
  const out = Buffer.from(doc.output("arraybuffer"));
  assert.ok(out.length > 5000);
});

group("Arayüz sözleşmesi");
test("dosya seçimi çoklu seçime açık kalır", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /id="fileInput"[^>]*multiple/);
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  assert.ok(!/fi\.multiple\s*=\s*false/.test(app), "app.js çoklu seçimi kapatmamalı");
});

group("Sürüm");
test("sürüm tek kaynaktan ve dosyalarla tutarlı", () => {
  assert.match(versionInfo.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.version, versionInfo.version);
  assert.equal(versionJson.version, versionInfo.version);
});

console.log("\n" + pass + " geçti, " + fail + " başarısız");
process.exit(fail ? 1 : 0);
