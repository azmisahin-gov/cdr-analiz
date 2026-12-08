/*
 * CDR Core — saf analiz mantığı (tarayıcı + Node uyumlu).
 * Hiçbir ağ isteği yapmaz; tüm işlem yerelde.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CDRCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const TRMAP = { "İ": "I", "ı": "i", "Ş": "S", "ş": "s", "Ğ": "G", "ğ": "g", "Ü": "U", "ü": "u", "Ö": "O", "ö": "o", "Ç": "C", "ç": "c" };

  function normalizeText(s) {
    return String(s == null ? "" : s).replace(/[İıŞşĞğÜüÖöÇç]/g, (m) => TRMAP[m]).toLowerCase().trim();
  }

  const DEFAULTS = { topN: 5, nightStart: "22:00", nightEnd: "07:00", longSeconds: 100, includeSms: false, onlyHighlighted: true };

  const COLS = ["Sıra", "Tip", "Arayan", "Aranan", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?"];

  const WANT = {
    sira: ["sira", "no", "#", "s.no", "sira no"],
    tip: ["tip", "tur", "tür", "type"],
    arayan: ["arayan", "calling", "caller", "arayan no"],
    aranan: ["aranan", "called", "callee", "aranan no"],
    tarih: ["tarih", "tarih-zaman", "tarih zaman", "zaman", "tarih/zaman", "tarihsaat", "tarih saat", "date", "datetime"],
    sure: ["sure", "süre", "sure(sn)", "süre(sn)", "sure sn", "süre sn", "duration", "sn", "saniye"],
  };

  function matchField(cellNorm, aliases) {
    for (const a of aliases) {
      if (cellNorm === a) return true;
    }
    for (const a of aliases) {
      if (a.length >= 3 && cellNorm.startsWith(a)) return true;
    }
    return false;
  }

  function detectHeader(rows) {
    const limit = Math.min(40, rows.length);
    for (let i = 0; i < limit; i++) {
      const cells = (rows[i] || []).map(normalizeText);
      const cols = {};
      for (const key of Object.keys(WANT)) {
        for (let j = 0; j < cells.length; j++) {
          if (cells[j] && matchField(cells[j], WANT[key])) { cols[key] = j; break; }
        }
      }
      if (cols.aranan != null && cols.tarih != null && cols.sure != null) {
        return { hi: i, cols };
      }
    }
    return { hi: null, cols: null };
  }

  function parseWorkbook(arrayBuffer, XLSX, sourceName) {
    const wb = XLSX.read(arrayBuffer, { type: "array", cellDates: true });
    const records = [];
    wb.SheetNames.forEach((name) => {
      const sheet = wb.Sheets[name];
      if (!sheet) return;
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null, blankrows: false });
      if (!rows.length) return;
      const { hi, cols } = detectHeader(rows);
      if (hi == null) return;
      for (let i = hi + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row) continue;
        const tarihRaw = cols.tarih != null ? row[cols.tarih] : null;
        if (tarihRaw == null || tarihRaw === "") continue;
        records.push({
          sira: cols.sira != null ? row[cols.sira] : records.length + 1,
          tip: cols.tip != null ? row[cols.tip] : "",
          arayan: cols.arayan != null ? row[cols.arayan] : "",
          aranan: cols.aranan != null ? row[cols.aranan] : "",
          tarihRaw,
          sure: cols.sure != null ? row[cols.sure] : 0,
          source: sourceName ? sourceName + ":" + name : name,
        });
      }
    });
    return records;
  }

  function parseDateTime(v) {
    if (v == null || v === "") return null;
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
    if (typeof v === "number") return excelSerialToDate(v);
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)); }
    m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1]); }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function excelSerialToDate(n) {
    const days = Math.floor(n);
    const secs = Math.round((n - days) * 86400);
    const base = new Date(Date.UTC(1899, 11, 30));
    base.setUTCDate(base.getUTCDate() + days);
    return new Date(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0);
  }

  function parseSeconds(v) {
    if (v == null || v === "") return 0;
    if (typeof v === "number") return Math.max(0, Math.round(v));
    const n = parseFloat(String(v).replace(",", ".").trim());
    return isNaN(n) ? 0 : Math.max(0, Math.round(n));
  }

  function normalizeTip(v) {
    const s = String(v == null ? "" : v).trim();
    if (s === "") return "";
    if (/^\d+$/.test(s)) return s.padStart(2, "0");
    return s;
  }

  function normNumber(v) {
    const d = String(v == null ? "" : v).replace(/\D/g, "");
    if (!d) return String(v == null ? "" : v).trim();
    return d.length > 10 ? d.slice(-10) : d;
  }

  function parseHM(s) {
    const m = String(s).match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return 0;
    return (+m[1]) * 60 + (+m[2]);
  }

  function isNightMin(minutes, ns, ne) {
    return ns > ne ? (minutes >= ns || minutes < ne) : (minutes >= ns && minutes < ne);
  }

  function analyze(records, opts) {
    opts = Object.assign({}, DEFAULTS, opts || {});
    const ns = parseHM(opts.nightStart);
    const ne = parseHM(opts.nightEnd);
    const prepared = [];
    records.forEach((r) => {
      const dt = parseDateTime(r.tarihRaw);
      if (!dt) return;
      const sure = parseSeconds(r.sure);
      const tip = normalizeTip(r.tip);
      const startMin = dt.getHours() * 60 + dt.getMinutes();
      const night = isNightMin(startMin, ns, ne);
      const long = sure > opts.longSeconds;
      const end = new Date(dt.getTime() + sure * 1000);
      const endMin = end.getHours() * 60 + end.getMinutes();
      const endNight = isNightMin(endMin, ns, ne);
      const crossDay = end.getFullYear() !== dt.getFullYear() || end.getMonth() !== dt.getMonth() || end.getDate() !== dt.getDate();
      prepared.push({
        sira: r.sira, tip, arayan: r.arayan, aranan: r.aranan,
        dt, end, sure, night, long, endNight, crossDay,
        numKey: normNumber(r.aranan), source: r.source,
      });
    });
    prepared.sort((a, b) => a.dt - b.dt);

    const isCall = (r) => r.tip === "01";
    const rankSource = opts.includeSms ? prepared : prepared.filter(isCall);
    const groups = new Map();
    rankSource.forEach((r) => {
      if (!groups.has(r.numKey)) groups.set(r.numKey, { key: r.numKey, count: 0, totalSec: 0, night: 0, long: 0, first: r.dt, last: r.dt });
      const g = groups.get(r.numKey);
      g.count += 1;
      g.totalSec += r.sure;
      if (r.night) g.night += 1;
      if (r.long) g.long += 1;
      if (r.dt < g.first) g.first = r.dt;
      if (r.dt > g.last) g.last = r.dt;
    });
    const tops = Array.from(groups.values())
      .sort((a, b) => (b.count - a.count) || (b.totalSec - a.totalSec))
      .slice(0, Math.max(1, opts.topN));

    const topKeys = tops.map((t) => t.key);
    const topSet = new Set(topKeys);
    const other = prepared.filter((r) => r.night && !topSet.has(r.numKey));

    const stats = {
      total: prepared.length,
      calls: prepared.filter(isCall).length,
      sms: prepared.filter((r) => r.tip === "31").length,
      night: prepared.filter((r) => r.night).length,
      long: prepared.filter((r) => r.long).length,
    };

    return { records: prepared, tops, topKeys, other, stats, opts };
  }

  // ---- biçimlendirme yardımcıları
  function p2(n) { return String(n).padStart(2, "0"); }
  function fmtDate(d) { return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function fmtTime(d) { return p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()); }
  function tipLabel(t) { return t === "01" ? "Arama" : t === "31" ? "SMS" : t; }

  function rangeNote(r) {
    const a = fmtTime(r.dt);
    const b = fmtTime(r.end);
    let note = "";
    if (r.crossDay) note = " (+1 gün)";
    else if (r.night && !r.endNight) note = " (" + b.slice(0, 5) + "'a kadar)";
    return a + "-" + b + note;
  }

  // Yalnızca "işaretli" (gece veya uzun) satırlar — beyaz satırları listeden çıkarır.
  function visibleRecords(recs, onlyHighlighted) {
    return onlyHighlighted ? recs.filter((r) => r.night || r.long) : recs;
  }

  // Kayıtları numaraya göre gruplar (arama adedine göre azalan).
  function groupByNumber(recs) {
    const m = new Map();
    recs.forEach((r) => {
      if (!m.has(r.numKey)) m.set(r.numKey, { key: r.numKey, records: [], count: 0, totalSec: 0, night: 0, long: 0, first: r.dt, last: r.dt });
      const g = m.get(r.numKey);
      g.records.push(r);
      g.count += 1;
      g.totalSec += r.sure;
      if (r.night) g.night += 1;
      if (r.long) g.long += 1;
      if (r.dt < g.first) g.first = r.dt;
      if (r.dt > g.last) g.last = r.dt;
    });
    return Array.from(m.values()).sort((a, b) => (b.count - a.count) || (b.totalSec - a.totalSec));
  }

  function reportText(analysis) {
    const { records, tops, other, stats, opts } = analysis;
    const L = [];
    L.push("DÖKÜM RAPORU");
    L.push("=".repeat(60));
    L.push("Kural: Gece = " + opts.nightStart + "-" + opts.nightEnd + " (saat KIRMIZI). Uzun = süre > " + opts.longSeconds + " sn (SARI).");
    L.push("Toplam kayıt: " + stats.total + " | Arama: " + stats.calls + " | SMS: " + stats.sms);
    L.push("");
    L.push("1) EN ÇOK KONUŞULAN " + tops.length + " NUMARA");
    tops.forEach((t, i) => {
      L.push("   " + (i + 1) + ". " + t.key + " — " + t.count + " arama, toplam " + t.totalSec + " sn, gece " + t.night + ", uzun " + t.long + ", ilk " + fmtDate(t.first) + " " + fmtTime(t.first).slice(0, 5) + ", son " + fmtDate(t.last) + " " + fmtTime(t.last).slice(0, 5));
    });
    L.push("");
    L.push("2) NUMARA BAZINDA GÖRÜŞME DÖKÜMÜ" + (opts.onlyHighlighted ? " (yalnızca gece/uzun satırlar)" : ""));
    analysis.topKeys.forEach((key, i) => {
      const sub = records.filter((r) => r.numKey === key);
      const shown = visibleRecords(sub, opts.onlyHighlighted);
      L.push("");
      L.push("   [" + (i + 1) + "] " + key + " — " + shown.length + " kayıt" +
        (opts.onlyHighlighted && shown.length !== sub.length ? " (toplam " + sub.length + ")" : ""));
      if (!shown.length) {
        L.push("      İşaretli (gece/uzun) kayıt yok.");
        return;
      }
      shown.forEach((r) => {
        const flags = [];
        if (r.night) flags.push("GECE");
        if (r.long) flags.push(">" + opts.longSeconds + "s");
        L.push("      " + fmtDate(r.dt) + "  " + rangeNote(r) + "  " + r.sure + " sn  " + (flags.length ? "[" + flags.join(",") + "]" : ""));
      });
    });
    L.push("");
    L.push("3) İLK " + tops.length + " DIŞINDAKİ NUMARALARLA GECE GÖRÜŞMELERİ (numaraya göre)");
    if (other.length) {
      groupByNumber(other).forEach((g, gi) => {
        L.push("");
        L.push("   [" + (gi + 1) + "] " + g.key + " — " + g.count + " gece görüşmesi, toplam " + g.totalSec + " sn");
        g.records.forEach((r) => {
          L.push("      " + fmtDate(r.dt) + "  " + rangeNote(r) + "  " + r.sure + " sn");
        });
      });
    } else {
      L.push("      Kayıt yok.");
    }
    L.push("");
    L.push("4) NOT: Gece başlayıp " + opts.nightEnd + "'yi veya gece yarısını aşan aramalarda");
    L.push("   Aralık sütununda bitiş saati ve '+1 gün' / \"...'a kadar\" notu yazılmıştır.");
    return L.join("\n");
  }

  // ---- Excel (ExcelJS) üretimi
  const THIN = { style: "thin", color: { argb: "FFBFBFBF" } };
  const BORDER = { left: THIN, right: THIN, top: THIN, bottom: THIN };

  function styleHeader(row) {
    row.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
      c.font = { color: { argb: "FFFFFFFF" }, bold: true };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = BORDER;
    });
  }

  function addRecordsSheet(wb, name, recs, title, opts) {
    const ws = wb.addWorksheet(name);
    let r = 1;
    if (title) {
      const tr = ws.getRow(r++);
      tr.getCell(1).value = title;
      tr.getCell(1).font = { bold: true, size: 12 };
    }
    const hr = ws.getRow(r++);
    hr.values = COLS;
    styleHeader(hr);
    recs.forEach((rec) => {
      const row = ws.addRow([
        rec.sira, tipLabel(rec.tip), rec.arayan, rec.aranan,
        fmtDate(rec.dt), fmtTime(rec.dt), rec.sure, rangeNote(rec),
        rec.night ? "Evet" : "", rec.long ? "Evet" : "",
      ]);
      row.eachCell((c) => { c.border = BORDER; });
      if (rec.long) {
        row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } }; });
      }
      if (rec.night) {
        const tc = row.getCell(6);
        tc.font = { color: { argb: "FFFF0000" }, bold: true };
        if (!rec.long) tc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFC7CE" } };
      }
    });
    const widths = [6, 8, 14, 14, 12, 10, 9, 24, 8, 8];
    widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    return ws;
  }

  function buildWorkbook(analysis, ExcelJS, meta) {
    const { records, tops, other, opts } = analysis;
    const wb = new ExcelJS.Workbook();
    wb.creator = "CDR Analiz";
    meta = meta || {};

    const widthsRec = [6, 8, 14, 14, 12, 10, 9, 24, 8, 8];
    function appendRows(ws, recs) {
      recs.forEach((rec) => {
        const row = ws.addRow([rec.sira, tipLabel(rec.tip), rec.arayan, rec.aranan, fmtDate(rec.dt), fmtTime(rec.dt), rec.sure, rangeNote(rec), rec.night ? "Evet" : "", rec.long ? "Evet" : ""]);
        row.eachCell((c) => { c.border = BORDER; });
        if (rec.long) row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } }; });
        if (rec.night) {
          const tc = row.getCell(6);
          tc.font = { color: { argb: "FFFF0000" }, bold: true };
          if (!rec.long) tc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFC7CE" } };
        }
      });
    }

    // Özet
    const ws = wb.addWorksheet("Özet");
    ws.getRow(1).getCell(1).value = "CDR ANALİZ ÖZETİ";
    ws.getRow(1).getCell(1).font = { bold: true, size: 14 };
    ws.getRow(2).getCell(1).value = "Kaynak: " + (meta.source || "yerel dosya");
    ws.getRow(3).getCell(1).value = "Toplam kayıt: " + analysis.stats.total + " | Arama: " + analysis.stats.calls + " | SMS: " + analysis.stats.sms;
    ws.getRow(4).getCell(1).value = "Renk: KIRMIZI saat = gece (" + opts.nightStart + "-" + opts.nightEnd + ") | SARI satır = süre > " + opts.longSeconds + " sn";
    ws.getRow(5).getCell(1).value = opts.onlyHighlighted ? "Liste: yalnızca gece (kırmızı) veya uzun (sarı) satırlar gösterilir." : "Liste: tüm satırlar gösterilir.";
    styleHeader(ws.addRow(["#", "Numara", "Arama", "Toplam Sn", "Gece", "Uzun(>" + opts.longSeconds + "s)", "İlk", "Son"]));
    tops.forEach((t, i) => {
      const row = ws.addRow([i + 1, t.key, t.count, t.totalSec, t.night, t.long, fmtDate(t.first) + " " + fmtTime(t.first).slice(0, 5), fmtDate(t.last) + " " + fmtTime(t.last).slice(0, 5)]);
      row.eachCell((c) => { c.border = BORDER; });
    });
    [4, 16, 8, 11, 7, 11, 17, 17].forEach((w, i) => { ws.getColumn(i + 1).width = w; });

    // En çok konuşulan (beyaz satırlar isteğe göre gizlenir)
    const ws2 = wb.addWorksheet("En Çok Konuşulan " + tops.length);
    tops.forEach((t, i) => {
      const sub = records.filter((x) => x.numKey === t.key);
      const shown = visibleRecords(sub, opts.onlyHighlighted);
      const nCall = sub.filter((x) => x.tip === "01").length;
      ws2.addRow([]);
      const tr = ws2.addRow([(i + 1) + ") Numara: " + t.key + "  —  " + nCall + " arama, " + shown.length + " işaretli kayıt" +
        (opts.onlyHighlighted && shown.length !== sub.length ? " (toplam " + sub.length + ")" : "")]);
      tr.getCell(1).font = { bold: true, size: 12 };
      styleHeader(ws2.addRow(COLS));
      if (!shown.length) ws2.addRow(["İşaretli (gece/uzun) kayıt yok."]);
      else appendRows(ws2, shown);
    });
    widthsRec.forEach((w, i) => { ws2.getColumn(i + 1).width = w; });

    // Gece-diğer (numaraya göre gruplu)
    const ws3 = wb.addWorksheet("Gece-Diğer Numaralar");
    const groups3 = groupByNumber(other);
    const t3 = ws3.addRow(["Gece (" + opts.nightStart + "-" + opts.nightEnd + ") yapılan, ilk " + tops.length + " dışındaki numaralar — " + other.length + " kayıt, " + groups3.length + " numara"]);
    t3.getCell(1).font = { bold: true, size: 12 };
    if (!other.length) {
      ws3.addRow(["Kayıt yok."]);
    } else {
      groups3.forEach((g, gi) => {
        ws3.addRow([]);
        const gt = ws3.addRow([(gi + 1) + ") Numara: " + g.key + "  —  " + g.count + " gece görüşmesi, toplam " + g.totalSec + " sn"]);
        gt.getCell(1).font = { bold: true, size: 12 };
        styleHeader(ws3.addRow(COLS));
        appendRows(ws3, g.records);
      });
    }
    widthsRec.forEach((w, i) => { ws3.getColumn(i + 1).width = w; });

    // Tüm kayıtlar (ham veri)
    addRecordsSheet(wb, "Tüm Kayıtlar", records, "Tüm arama kayıtları (ham) — " + records.length + " kayıt", opts);

    // Döküm raporu
    const ws5 = wb.addWorksheet("Döküm Raporu");
    const text = reportText(analysis).split("\n");
    text.forEach((line, i) => {
      const c = ws5.getRow(i + 1).getCell(1);
      c.value = line;
      if (i === 0) c.font = { bold: true, size: 14 };
    });
    ws5.getColumn(1).width = 110;

    return wb;
  }

  function toCSV(analysis) {
    const rows = [COLS];
    analysis.records.forEach((rec) => {
      rows.push([rec.sira, tipLabel(rec.tip), rec.arayan, rec.aranan, fmtDate(rec.dt), fmtTime(rec.dt), rec.sure, rangeNote(rec), rec.night ? "Evet" : "", rec.long ? "Evet" : ""]);
    });
    const esc = (v) => {
      const s = String(v == null ? "" : v);
      return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return "\ufeff" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
  }

  function looksEncrypted(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    if (!(u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0)) return false;
    const needle = "EncryptedPackage";
    const bytes = [];
    for (let i = 0; i < needle.length; i++) bytes.push(needle.charCodeAt(i), 0);
    const n = bytes.length;
    for (let i = 0; i <= u8.length - n; i++) {
      let ok = true;
      for (let j = 0; j < n; j++) { if (u8[i + j] !== bytes[j]) { ok = false; break; } }
      if (ok) return true;
    }
    return false;
  }

  return {
    DEFAULTS, COLS, normalizeText, detectHeader, parseWorkbook, parseDateTime,
    parseSeconds, normalizeTip, normNumber, analyze, fmtDate, fmtTime, tipLabel,
    rangeNote, visibleRecords, groupByNumber, reportText, buildWorkbook, toCSV, looksEncrypted,
  };
});
