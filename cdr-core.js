/*
 * CDR / HTS Core v2 — evrensel operatör formatı okuyucu ve analiz motoru.
 * Tarayıcı + Node uyumlu; ağ isteği yoktur.
 *
 * Tasarım: operatörler farklı sütun adları/tarih formatları/kodlar kullanır
 * (Turkcell, Vodafone, Türk Telekom, BTK...). Bu modül:
 *  - geniş sütun adı sözlüğüyle otomatik eşleme yapar,
 *  - tarih+saat ayrı veya birleşik, farklı biçimleri okur,
 *  - süreyi sn / mm:ss / hh:mm:ss olarak çözer,
 *  - MOC/MTC/SMS-MO/SMS-MT/GPRS/01/02/31/32 gibi tür-yön kodlarını yorumlar,
 *  - "karşı taraf"ı (görüşülen numara) yön ve sabit hat üzerinden türetir.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CDRCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const TRMAP = { "İ": "I", "ı": "i", "Ş": "S", "ş": "s", "Ğ": "G", "ğ": "g", "Ü": "U", "ü": "u", "Ö": "O", "ö": "o", "Ç": "C", "ç": "c" };

  function normalizeText(s) {
    return String(s == null ? "" : s)
      .replace(/[İıŞşĞğÜüÖöÇç]/g, (m) => TRMAP[m])
      .toLowerCase()
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normNumber(v) {
    const d = String(v == null ? "" : v).replace(/\D/g, "");
    if (!d) return "";
    return d.length > 10 ? d.slice(-10) : d;
  }

  const DEFAULTS = {
    topN: 5,
    nightStart: "22:00",
    nightEnd: "07:00",
    longSeconds: 100,
    includeSms: true,
    onlyHighlighted: true,
  };

  // Görüntülenecek/aktarılacak sütunlar
  const DISPLAY_COLS = ["Sıra", "Tip", "Yön", "Arayan", "Aranan", "Karşı", "Operatör", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?", "Baz", "Hücre", "IMEI"];

  // Ek-1 PDF sütunları: operatör her tabloda değil, kaynak başlığında bir kez gösterilir.
  const PDF_COLS = ["Sıra", "Tip", "Yön", "Karşı", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?"];
  const PDF_NIGHT_COL = PDF_COLS.indexOf("Saat");

  const FIELD_ORDER = ["seq", "datetime", "date", "time", "duration", "contact", "caller", "called", "type", "base", "cell", "lac", "imei", "imsi", "ip"];

  const FIELD_LABELS = {
    seq: "Sıra / No",
    datetime: "Tarih-Saat (tek sütun)",
    date: "Tarih",
    time: "Saat",
    duration: "Süre",
    contact: "Karşı taraf (görüşülen)",
    caller: "Arayan / Hat (MSISDN)",
    called: "Aranan / Hedef",
    type: "Tür / Yön (MOC, MTC, SMS...)",
    base: "Baz istasyonu",
    cell: "Hücre / Cell ID",
    lac: "LAC",
    imei: "IMEI",
    imsi: "IMSI",
    ip: "IP adresi",
  };

  const ALIASES = {
    seq: ["sira", "sıra", "no", "#", "s no", "sira no", "sıra no", "row", "id", "kayit no", "kayıt no"],
    datetime: ["tarih-zaman", "tarih zaman", "tarihsaat", "tarih saat", "tarih ve saat", "tarihve saat", "datetime", "date time", "islem zamani", "işlem zamanı", "zaman", "tarih/saat", "tarih-saat"],
    date: ["tarih", "date", "gun", "gün", "islem tarihi", "işlem tarihi", "kayit tarihi", "kayıt tarihi"],
    time: ["saat", "time", "saat bilgisi", "zaman saat"],
    duration: ["sure", "süre", "sure(sn)", "süre(sn)", "sure sn", "süre sn", "sure (sn)", "süre (sn)", "duration", "saniye", "sec", "sn", "konusma suresi", "konuşma süresi", "cagri suresi", "çağrı süresi"],
    contact: ["karsi hat", "karşı hat", "karsi taraf", "karşı taraf", "karsi numara", "karşı numara", "diger numara", "diğer numara", "other", "other party", "contact", "hedef numara", "hedef no", "karsi no", "karşı no", "b numara", "b-no"],
    caller: ["arayan", "arayan no", "arayan numara", "calling", "caller", "caller number", "msisdn", "hat no", "hat numarasi", "hat numarası", "numara", "kaynak", "source", "a numara", "a-no", "abone no", "abone numarasi", "abone numarası"],
    called: ["aranan", "aranan no", "aranan numara", "called", "callee", "destination", "hedef", "b numara", "b-no", "hedef no"],
    type: ["tip", "tur", "tür", "type", "call type", "cagri tipi", "çağrı tipi", "islem tipi", "işlem tipi", "servis tipi", "yon", "yön", "yonu", "yönü", "direction", "baglanti tipi", "bağlantı tipi", "arama yonu", "arama yönü", "kayit tipi", "kayıt tipi"],
    base: ["baz istasyonu", "baz istasyon", "baz", "base station", "base", "site", "lokasyon", "baz_id", "baz id"],
    cell: ["hucre id", "hücre id", "hucre", "hücre", "cell id", "cellid", "cid", "ci", "cell"],
    lac: ["lac", "lac id", "location area code"],
    imei: ["imei", "imei no", "cihaz", "device"],
    imsi: ["imsi", "imsi no"],
    ip: ["ip", "ip adresi", "ip adres", "ip address"],
  };

  function aliasScore(cell, aliases) {
    let score = 0;
    for (const a of aliases) {
      if (cell === a) return 3;
      if (a.length >= 3 && cell.startsWith(a)) score = Math.max(score, 2);
      if (a.length >= 4 && cell.indexOf(a) >= 0) score = Math.max(score, 1);
    }
    return score;
  }

  function autoMap(headers) {
    const cells = (headers || []).map(normalizeText);
    const used = new Set();
    const mapping = {};
    FIELD_ORDER.forEach((field) => {
      let best = null, bestScore = 0;
      for (let i = 0; i < cells.length; i++) {
        if (used.has(i) || !cells[i]) continue;
        const sc = aliasScore(cells[i], ALIASES[field]);
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      if (best != null && bestScore > 0) { mapping[field] = best; used.add(best); }
      else mapping[field] = null;
    });
    return mapping;
  }

  function isMappingComplete(mapping) {
    if (!mapping) return false;
    const hasDate = mapping.datetime != null || mapping.date != null;
    return hasDate && mapping.duration != null &&
      (mapping.contact != null || mapping.caller != null || mapping.called != null);
  }

  function headerScore(cells) {
    let score = 0;
    const norm = cells.map(normalizeText);
    FIELD_ORDER.forEach((field) => {
      for (const c of norm) {
        if (c && aliasScore(c, ALIASES[field]) > 0) { score += 1; break; }
      }
    });
    return score;
  }

  function findHeaderIndex(rows) {
    const limit = Math.min(60, rows.length);
    let best = -1, bestScore = 0;
    for (let i = 0; i < limit; i++) {
      const sc = headerScore(rows[i] || []);
      if (sc > bestScore) { bestScore = sc; best = i; }
    }
    if (best >= 0 && bestScore >= 2) return best;
    // Başlık bulunamadıysa: en az 3 dolu hücresi olan ilk satır
    for (let i = 0; i < limit; i++) {
      const filled = (rows[i] || []).filter((c) => c != null && c !== "").length;
      if (filled >= 3) return i;
    }
    return 0;
  }

  function readGrids(arrayBuffer, XLSX, sourceName) {
    const u8 = new Uint8Array(arrayBuffer);
    const zip = u8[0] === 0x50 && u8[1] === 0x4b;      // .xlsx / .ods
    const ole = u8[0] === 0xd0 && u8[1] === 0xcf;      // .xls (veya şifreli .xlsx)
    let input = arrayBuffer, type = "array", readOpts = { cellDates: true };
    if (!zip && !ole) {
      // CSV/metin: UTF-8 veya UTF-16 olarak çözülür. Ham bayt okunursa Türkçe başlıklar bozulur.
      const enc = u8[0] === 0xff && u8[1] === 0xfe ? "utf-16le" : (u8[0] === 0xfe && u8[1] === 0xff ? "utf-16be" : "utf-8");
      input = new TextDecoder(enc).decode(u8);
      type = "string";
      // Metin tarihleri SheetJS'e yorumlatmak GG/AA/YYYY dosyalarını ABD biçimi sanıp
      // gün ile ayı takas eder (01/10/2023 -> 10 Ocak). Ham metni kendi ayrıştırıcımıza bırakıyoruz.
      readOpts = { raw: true };
    }
    const wb = XLSX.read(input, Object.assign({ type: type }, readOpts));
    const grids = [];
    wb.SheetNames.forEach((name) => {
      const sheet = wb.Sheets[name];
      if (!sheet) return;
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null, blankrows: false });
      if (!rows.length) return;
      const hi = findHeaderIndex(rows);
      const headers = (rows[hi] || []).map((v) => (v == null ? "" : String(v)));
      const data = rows.slice(hi + 1).filter((r) => r && r.some((c) => c != null && c !== ""));
      if (!data.length) return;
      grids.push({ name: sourceName ? sourceName + ":" + name : name, sheetName: name, headers, rows: data, headerIndex: hi });
    });
    return grids;
  }

  // PDF'ten çıkarılan satırlardan (hücre dizileri) bir ızgara üretir.
  function readGridFromRows(rows, name) {
    if (!rows || !rows.length) return null;
    const hi = findHeaderIndex(rows);
    const headers = (rows[hi] || []).map((v) => (v == null ? "" : String(v)));
    const data = rows.slice(hi + 1).filter((r) => r && r.some((c) => c != null && c !== ""));
    if (!data.length) return null;
    return { name: name || "PDF", sheetName: "PDF", headers, rows: data, headerIndex: hi };
  }

  // Operatör/format "benzeri" tespiti (bilgilendirme; seçim gerekmez).
  function detectProfile(grid) {
    const h = (grid.headers || []).map(normalizeText).join(" | ");
    const sample = (grid.rows || []).slice(0, 60);
    const parts = [];
    let dateFmt = null;
    for (const r of sample) {
      for (const c of r) {
        if (c instanceof Date) { dateFmt = "Excel tarih"; break; }
        if (typeof c === "string") {
          if (/^\d{4}[-./]\d{1,2}[-./]\d{1,2}/.test(c)) { dateFmt = "YYYY-AA-GG"; break; }
          if (/^\d{1,2}\.\d{1,2}\.\d{2,4}/.test(c)) { dateFmt = "GG.AA.YYYY"; break; }
          if (/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(c)) { dateFmt = "GG/AA/YYYY"; break; }
        }
      }
      if (dateFmt) break;
    }
    if (dateFmt) parts.push(dateFmt);
    const joined = sample.map((r) => r.map((x) => String(x)).join(" ")).join(" ").toUpperCase();
    if (/\bMOC\b|\bMTC\b/.test(joined)) parts.push("MOC/MTC");
    else if (/\b01\b/.test(joined) && /\b31\b/.test(joined)) parts.push("01/31");
    if (/SMS-?MO|SMS-?MT/.test(joined)) parts.push("SMS kodları");
    if (/\bGPRS\b|\bDATA\b/.test(joined)) parts.push("GPRS/veri");
    if (h.indexOf("msisdn") >= 0 && h.indexOf("karsi hat") >= 0) parts.push("MSISDN + Karşı Hat");
    return parts.join(" · ");
  }

  // ---- tarih / saat / süre ----
  function excelSerialToDate(n) {
    const days = Math.floor(n);
    const secs = Math.round((n - days) * 86400);
    const base = new Date(Date.UTC(1899, 11, 30));
    base.setUTCDate(base.getUTCDate() + days);
    return new Date(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, secs);
  }

  function parseDateTimeString(s) {
    let m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)); }
    m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (m) return null; // yalnızca saat -> tarih yok
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function parseTimeToHMS(t) {
    if (t == null || t === "") return null;
    if (t instanceof Date) return { h: t.getHours(), m: t.getMinutes(), s: t.getSeconds() };
    if (typeof t === "number") {
      if (t >= 0 && t < 1) { const secs = Math.round(t * 86400); return { h: Math.floor(secs / 3600) % 24, m: Math.floor(secs / 60) % 60, s: secs % 60 }; }
      const secs = Math.round(t) % 86400;
      return { h: Math.floor(secs / 3600), m: Math.floor(secs / 60) % 60, s: secs % 60 };
    }
    const s = String(t).trim();
    let m = s.match(/^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
    if (m) return { h: +m[1], m: +m[2], s: +(m[3] || 0) };
    return null;
  }

  function parseDateTimeSmart(d, t) {
    if (d == null || d === "") return null;
    let base = null;
    if (d instanceof Date) base = new Date(d.getTime());
    else if (typeof d === "number") base = excelSerialToDate(d);
    else {
      const s = String(d).trim();
      base = parseDateTimeString(s);
    }
    if (!base || isNaN(base.getTime())) return null;
    if (t != null && t !== "") {
      const tt = parseTimeToHMS(t);
      if (tt) base = new Date(base.getFullYear(), base.getMonth(), base.getDate(), tt.h, tt.m, tt.s);
    }
    return base;
  }

  function parseDuration(v) {
    if (v == null || v === "") return 0;
    if (typeof v === "number") return Math.max(0, Math.round(v));
    const s = String(v).trim().replace(",", ".");
    if (s.indexOf(":") >= 0) {
      const parts = s.split(":").map((x) => parseFloat(x));
      if (parts.length === 3) return Math.max(0, Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]));
      if (parts.length === 2) return Math.max(0, Math.round(parts[0] * 60 + parts[1]));
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : Math.max(0, Math.round(n));
  }

  function classifyType(raw) {
    const s = normalizeText(raw).replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
    if (!s) return { kind: "call", dir: "unknown" };
    const tokens = s.split(" ");
    const tok = (w) => tokens.indexOf(w) >= 0;
    let kind = "call", dir = "unknown";
    if (s.indexOf("sms") >= 0 || s.indexOf("mesaj") >= 0) kind = "sms";
    else if (s.indexOf("gprs") >= 0 || s.indexOf("data") >= 0 || s.indexOf("veri") >= 0 || s.indexOf("internet") >= 0 || s.indexOf("wap") >= 0) kind = "data";

    if (s.indexOf("moc") >= 0 || tok("mo") || tok("out") || s.indexOf("giden") >= 0 || s.indexOf("cikis") >= 0) dir = "out";
    else if (s.indexOf("mtc") >= 0 || tok("mt") || tok("in") || s.indexOf("gelen") >= 0 || s.indexOf("giris") >= 0) dir = "in";

    let digits = s.replace(/[^0-9]/g, "");
    if (digits.length === 1) digits = "0" + digits;
    if (digits === "01") { kind = "call"; dir = "out"; }
    else if (digits === "02") { kind = "call"; dir = "in"; }
    else if (digits === "31") { kind = "sms"; dir = "out"; }
    else if (digits === "32") { kind = "sms"; dir = "in"; }
    // Operatör TİP kodları: SMS/MMS (80/90 SMS, 50-55 MMS, 81 uygulama mesajı vb.)
    else if (["50", "51", "52", "53", "54", "55", "80", "81", "86", "90", "95", "96", "120", "136", "138"].indexOf(digits) >= 0) {
      kind = "sms";
    }
    return { kind, dir };
  }

  function parseHM(s) {
    const m = String(s).match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return 0;
    return (+m[1]) * 60 + (+m[2]);
  }

  function isNightMin(minutes, ns, ne) {
    return ns > ne ? (minutes >= ns || minutes < ne) : (minutes >= ns && minutes < ne);
  }

  function buildRecords(grid, mapping, opts) {
    opts = Object.assign({}, DEFAULTS, opts || {});
    const ns = parseHM(opts.nightStart);
    const ne = parseHM(opts.nightEnd);
    const rows = grid.rows || [];
    const get = (r, k) => (mapping[k] != null ? r[mapping[k]] : null);

    // Sabit hat (own) tespiti: her satırda tekrar eden numara
    const freq = new Map();
    const bump = (v) => { const n = normNumber(v); if (!n) return; freq.set(n, (freq.get(n) || 0) + 1); };
    rows.forEach((r) => { bump(get(r, "caller")); bump(get(r, "called")); });
    let own = null, best = 0;
    freq.forEach((c, k) => { if (c > best) { best = c; own = k; } });
    if (best < 2) own = null;

    const records = [];
    let skipped = 0;
    rows.forEach((r, idx) => {
      const dRaw = get(r, "datetime");
      const dt = parseDateTimeSmart(dRaw != null ? dRaw : get(r, "date"), dRaw != null ? null : get(r, "time"));
      if (!dt) { skipped++; return; }
      const sure = parseDuration(get(r, "duration"));
      const ct = classifyType(get(r, "type"));
      const caller = get(r, "caller");
      const called = get(r, "called");
      let contact = get(r, "contact");
      if (contact == null || contact === "") {
        const cn = normNumber(caller), dn = normNumber(called);
        if (own && cn === own && dn && dn !== own) contact = called;
        else if (own && dn === own && cn && cn !== own) contact = caller;
        else if (ct.dir === "in") contact = caller || called;
        else contact = called || caller;
      }
      const startMin = dt.getHours() * 60 + dt.getMinutes();
      const night = isNightMin(startMin, ns, ne);
      // SMS/veri kaydında görüşme süresi yoktur (0 sn); "uzun görüşme" yalnızca aramalara uygulanır.
      const long = ct.kind === "call" && sure > opts.longSeconds;
      const end = new Date(dt.getTime() + sure * 1000);
      const endMin = end.getHours() * 60 + end.getMinutes();
      const endNight = isNightMin(endMin, ns, ne);
      const crossDay = end.getFullYear() !== dt.getFullYear() || end.getMonth() !== dt.getMonth() || end.getDate() !== dt.getDate();
      records.push({
        sira: mapping.seq != null ? get(r, "seq") : idx + 1,
        kind: ct.kind, dir: ct.dir,
        arayan: caller, aranan: called, contact: contact == null ? "" : contact,
        numKey: normNumber(contact),
        dt, end, sure, night, long, endNight, crossDay,
        base: get(r, "base"), cell: get(r, "cell"), imei: get(r, "imei"), imsi: get(r, "imsi"), lac: get(r, "lac"), ip: get(r, "ip"),
        source: grid.name,
      });
    });
    records.sort((a, b) => a.dt - b.dt);
    return { records, own, skipped };
  }

  function analyze(records, opts) {
    opts = Object.assign({}, DEFAULTS, opts || {});
    const isCall = (r) => r.kind === "call";
    const isComm = (r) => r.kind === "call" || (opts.includeSms && r.kind === "sms");
    const rankSource = records.filter((r) => isComm(r) && r.numKey);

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
    // Gece listesinde aramaların yanı sıra gece SMS'leri de gösterilir.
    const other = records.filter((r) => r.night && r.numKey && !topSet.has(r.numKey) && (isCall(r) || r.kind === "sms"));

    // Üst numaralarda arama/SMS dağılımı (sıralamaya SMS yalnızca includeSms ile girer)
    const commByKey = new Map();
    records.forEach((r) => {
      if (!r.numKey || (r.kind !== "call" && r.kind !== "sms")) return;
      let c = commByKey.get(r.numKey);
      if (!c) { c = { calls: 0, sms: 0 }; commByKey.set(r.numKey, c); }
      if (r.kind === "call") c.calls += 1; else c.sms += 1;
    });
    tops.forEach((t) => {
      const c = commByKey.get(t.key) || { calls: 0, sms: 0 };
      t.calls = c.calls;
      t.sms = c.sms;
    });

    const stats = {
      total: records.length,
      calls: records.filter(isCall).length,
      sms: records.filter((r) => r.kind === "sms").length,
      data: records.filter((r) => r.kind === "data").length,
      night: records.filter((r) => r.night).length,
      long: records.filter((r) => r.long).length,
    };

    // Baz istasyonu özeti
    const baseMap = new Map();
    records.forEach((r) => {
      const b = r.base == null ? "" : String(r.base).trim();
      const c = r.cell == null ? "" : String(r.cell).trim();
      if (!b && !c) return;
      const key = [b, c].filter(Boolean).join(" / ");
      if (!baseMap.has(key)) baseMap.set(key, { key, base: b, cell: c, count: 0, night: 0, first: r.dt, last: r.dt });
      const g = baseMap.get(key);
      g.count += 1;
      if (r.night) g.night += 1;
      if (r.dt < g.first) g.first = r.dt;
      if (r.dt > g.last) g.last = r.dt;
    });
    const baseSummary = Array.from(baseMap.values()).sort((a, b) => b.count - a.count);

    // IMEI özeti
    const imeiMap = new Map();
    records.forEach((r) => {
      const im = r.imei == null ? "" : String(r.imei).trim();
      if (!im) return;
      if (!imeiMap.has(im)) imeiMap.set(im, { key: im, count: 0, first: r.dt, last: r.dt });
      const g = imeiMap.get(im);
      g.count += 1;
      if (r.dt < g.first) g.first = r.dt;
      if (r.dt > g.last) g.last = r.dt;
    });
    const imeiSummary = Array.from(imeiMap.values()).sort((a, b) => b.count - a.count);

    // Saatlik / günlük yoğunluk
    const hours = new Array(24).fill(0);
    const dayMap = new Map();
    records.forEach((r) => {
      hours[r.dt.getHours()] += 1;
      const d = fmtDate(r.dt);
      dayMap.set(d, (dayMap.get(d) || 0) + 1);
    });
    const weekdayHours = Array.from({ length: 7 }, () => new Array(24).fill(0));
    records.forEach((r) => { weekdayHours[(r.dt.getDay() + 6) % 7][r.dt.getHours()] += 1; });
    const density = { hours, days: Array.from(dayMap.entries()).map(([date, count]) => ({ date, count })), weekdayHours };
    const longest = records.filter(isCall).slice().sort((a, b) => b.sure - a.sure).slice(0, 10);

    // İki numara arası irtibat
    let pair = null;
    if (opts.numberA && opts.numberB) {
      const a = normNumber(opts.numberA), b = normNumber(opts.numberB);
      if (a && b) {
        const prs = records.filter((r) => {
          const vals = [r.arayan, r.aranan, r.contact].map(normNumber);
          return vals.indexOf(a) >= 0 && vals.indexOf(b) >= 0;
        });
        pair = {
          a, b, records: prs, count: prs.length,
          totalSec: prs.reduce((n, r) => n + r.sure, 0),
          night: prs.filter((r) => r.night).length,
          first: prs.length ? prs[0].dt : null,
          last: prs.length ? prs[prs.length - 1].dt : null,
        };
      }
    }

    return { records, tops, topKeys, other, stats, baseSummary, imeiSummary, density, longest, pair, opts };
  }

  function visibleRecords(recs, onlyHighlighted) {
    // SMS'in süresi olmadığı için "gece/uzun" filtresine hiçbir zaman takılmaz;
    // gündüz SMS'leri de görünür kalır (gece olanlar arayüzde kırmızı saatle işaretlenir).
    return onlyHighlighted ? recs.filter((r) => r.kind === "sms" || r.night || r.long) : recs;
  }

  /** Aynı adlı dosyaları ayırt edilebilir etiketlere çevirir: a.csv, a.csv (2), ... */
  function uniqueLabels(names) {
    const seen = new Map();
    return (names || []).map((n) => {
      const base = n == null ? "" : String(n);
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      return count === 0 ? base : base + " (" + (count + 1) + ")";
    });
  }

  /** IndexedDB yazma hatasını kullanıcıya gösterilecek metne çevirir. */
  function storageErrorText(err) {
    const name = (err && err.name) || "";
    const msg = String((err && err.message) || "");
    if (name === "QuotaExceededError" || /quota/i.test(name) || /quota/i.test(msg)) {
      return "Cihaz depolama alanı doldu; dava kaydedilemedi. Eski davaları silin veya daha küçük dosyalarla çalışın.";
    }
    if (name === "SecurityError" || /denied/i.test(msg)) {
      return "Tarayıcı yerel depolamaya izin vermedi; dava kaydedilemedi.";
    }
    return "Dava bu cihaza kaydedilemedi" + (name ? " (" + name + ")" : "") + ". Sayfayı yenileyip tekrar deneyin.";
  }

  /** Her üst numara için kriterlere uyan kayıtları üst sırasıyla döndürür; kaydı olmayan da yer alır. */
  function topBreakdown(records, tops) {
    return (tops || []).map((t) => {
      const g = groupByNumber((records || []).filter((r) => r.numKey === t.key))[0];
      return g || { key: t.key, records: [], count: 0, totalSec: 0, night: 0, long: 0, first: null, last: null };
    });
  }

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

  // Tarih aralığı + numara filtresi
  function applyFilters(records, opts) {
    let out = records;
    if (opts.dateFrom) {
      const from = new Date(opts.dateFrom + "T00:00:00");
      if (!isNaN(from.getTime())) out = out.filter((r) => r.dt >= from);
    }
    if (opts.dateTo) {
      const to = new Date(opts.dateTo + "T23:59:59");
      if (!isNaN(to.getTime())) out = out.filter((r) => r.dt <= to);
    }
    if (opts.filterNumber) {
      const q = String(opts.filterNumber).replace(/\D/g, "");
      if (q) out = out.filter((r) => [r.contact, r.arayan, r.aranan].some((v) => String(v == null ? "" : v).replace(/\D/g, "").indexOf(q) >= 0));
    }
    return out;
  }

  // ---- biçimlendirme ----
  function p2(n) { return String(n).padStart(2, "0"); }
  function fmtDate(d) { return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function fmtTime(d) { return p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()); }
  function kindLabel(k) { return k === "call" ? "Arama" : k === "sms" ? "SMS" : k === "data" ? "Veri" : "Diğer"; }
  function dirLabel(d) { return d === "out" ? "Giden" : d === "in" ? "Gelen" : ""; }

  function rangeNote(r) {
    const a = fmtTime(r.dt);
    const b = fmtTime(r.end);
    let note = "";
    if (r.crossDay) note = " (+1 gün)";
    else if (r.night && !r.endNight) note = " (" + b.slice(0, 5) + "'a kadar)";
    return a + "-" + b + note;
  }

  function rowValues(rec) {
    return [
      rec.sira, kindLabel(rec.kind), dirLabel(rec.dir), rec.arayan == null ? "" : rec.arayan, rec.aranan == null ? "" : rec.aranan, rec.contact,
      rec.sourceOperator || "",
      fmtDate(rec.dt), fmtTime(rec.dt), rec.sure, rangeNote(rec),
      rec.night ? "Evet" : "", rec.long ? "Evet" : "",
      rec.base == null ? "" : rec.base, rec.cell == null ? "" : rec.cell, rec.imei == null ? "" : rec.imei,
    ];
  }

  // Ek-1 PDF satırı (PDF_COLS ile aynı sırada; operatör yok).
  function pdfRowValues(rec) {
    return [
      rec.sira, kindLabel(rec.kind), dirLabel(rec.dir), rec.contact,
      fmtDate(rec.dt), fmtTime(rec.dt), rec.sure, rangeNote(rec),
      rec.night ? "Evet" : "", rec.long ? "Evet" : "",
    ];
  }

  // Ek-1 PDF döküm grupları: önce ilk N numaranın kriterli kayıtları,
  // ardından ilk N dışındaki tüm numaraların gece kayıtları (tam döküm).
  function pdfGroups(analysis) {
    const opts = analysis.opts || {};
    const topKeys = new Set(analysis.topKeys || []);
    const topRecords = (analysis.records || []).filter((r) =>
      topKeys.has(r.numKey) && (r.night || r.long || (opts.includeSms !== false && r.kind === "sms")));
    return {
      top: topBreakdown(topRecords, analysis.tops || []),
      other: groupByNumber(analysis.other || []),
    };
  }

  function reportText(analysis) {
    const { records, tops, other, stats, opts } = analysis;
    const L = [];
    L.push("DÖKÜM RAPORU");
    L.push("=".repeat(60));
    L.push("Kural: Gece = " + opts.nightStart + "-" + opts.nightEnd + " (saat KIRMIZI). Uzun = süre > " + opts.longSeconds + " sn (SARI, yalnızca aramalar).");
    L.push("SMS: görüşme süresi yoktur; SMS satırları süreye bakılmaksızın listelenir (gece saati kırmızı).");
    L.push("Toplam kayıt: " + stats.total + " | Arama: " + stats.calls + " | SMS: " + stats.sms + " | Veri: " + stats.data);
    L.push("Filtre: " + (opts.dateFrom || "-") + " → " + (opts.dateTo || "-") + (opts.filterNumber ? " · Numara: " + opts.filterNumber : ""));
    if (analysis.baseSummary && analysis.baseSummary.length) L.push("Baz/hücre: " + analysis.baseSummary.length + " farklı nokta");
    if (analysis.imeiSummary && analysis.imeiSummary.length) L.push("IMEI: " + analysis.imeiSummary.length + " farklı cihaz");
    if (analysis.density) {
      let peak = 0;
      for (let h = 1; h < 24; h++) if (analysis.density.hours[h] > analysis.density.hours[peak]) peak = h;
      if (analysis.density.hours[peak] > 0) L.push("En yoğun saat: " + p2(peak) + ":00 (" + analysis.density.hours[peak] + " kayıt)");
    }
    L.push("");
    L.push("1) EN ÇOK KONUŞULAN " + tops.length + " NUMARA (karşı taraf)");
    tops.forEach((t, i) => {
      L.push("   " + (i + 1) + ". " + t.key + " — " + t.count + " kayıt (" + t.calls + " arama, " + t.sms + " SMS), toplam " + t.totalSec + " sn, gece " + t.night + ", uzun " + t.long + ", ilk " + fmtDate(t.first) + " " + fmtTime(t.first).slice(0, 5) + ", son " + fmtDate(t.last) + " " + fmtTime(t.last).slice(0, 5));
    });
    L.push("");
    L.push("2) NUMARA BAZINDA GÖRÜŞME DÖKÜMÜ" + (opts.onlyHighlighted ? " (gece/uzun aramalar + tüm SMS)" : ""));
    analysis.topKeys.forEach((key, i) => {
      const sub = records.filter((r) => r.numKey === key);
      const shown = visibleRecords(sub, opts.onlyHighlighted);
      L.push("");
      L.push("   [" + (i + 1) + "] " + key + " — " + shown.length + " kayıt" + (opts.onlyHighlighted && shown.length !== sub.length ? " (toplam " + sub.length + ")" : ""));
      if (!shown.length) { L.push("      Kayıt yok."); return; }
      shown.forEach((r) => {
        const flags = [];
        if (r.night) flags.push("GECE");
        if (r.long) flags.push(">" + opts.longSeconds + "s");
        L.push("      " + (r.kind === "sms" ? "SMS  " : "") + fmtDate(r.dt) + "  " + rangeNote(r) + "  " + r.sure + " sn  " + dirLabel(r.dir) + "  " + (flags.length ? "[" + flags.join(",") + "]" : ""));
      });
    });
    L.push("");
    L.push("3) İLK " + tops.length + " DIŞINDAKİ NUMARALARLA GECE ARAMA/SMS (numaraya göre)");
    if (other.length) {
      groupByNumber(other).forEach((g, gi) => {
        const gc = g.records.filter((r) => r.kind === "call").length;
        const gs = g.records.filter((r) => r.kind === "sms").length;
        L.push("");
        L.push("   [" + (gi + 1) + "] " + g.key + " — " + g.count + " gece kaydı (" + gc + " arama" + (gs ? ", " + gs + " SMS" : "") + "), toplam " + g.totalSec + " sn");
        g.records.forEach((r) => { L.push("      " + (r.kind === "sms" ? "SMS  " : "") + fmtDate(r.dt) + "  " + rangeNote(r) + "  " + r.sure + " sn"); });
      });
    } else {
      L.push("      Kayıt yok.");
    }
    if (analysis.pair) {
      L.push("");
      L.push("5) İKİ NUMARA ARASI: " + analysis.pair.a + " ↔ " + analysis.pair.b);
      L.push("   " + analysis.pair.count + " kayıt, toplam " + analysis.pair.totalSec + " sn, gece " + analysis.pair.night);
      analysis.pair.records.forEach((r) => {
        L.push("      " + fmtDate(r.dt) + "  " + rangeNote(r) + "  " + r.sure + " sn  " + dirLabel(r.dir));
      });
    }
    L.push("");
    L.push("4) NOT: Gece başlayıp " + opts.nightEnd + "'yi veya gece yarısını aşan aramalarda");
    L.push("   Aralık sütununda bitiş saati ve '+1 gün' / \"...'a kadar\" notu yazılmıştır.");
    return L.join("\n");
  }

  // Raporun "yöntem ve sınırlar" notu (Excel/PDF için ortak metin)
  function methodLines(analysis, meta) {
    meta = meta || {};
    const o = analysis.opts;
    const dbg = meta.debug || {};
    const map = [];
    if (dbg.mapping && dbg.headers) {
      FIELD_ORDER.forEach((f) => {
        if (dbg.mapping[f] == null) return;
        map.push((FIELD_LABELS[f] || f) + " = " + (dbg.headers[dbg.mapping[f]] || "-"));
      });
    }
    const lines = [
      "Kaynak dosya: " + (meta.source || "yerel dosya"),
      "İşlem yeri: yalnızca bu cihaz/tarayıcı; dosya hiçbir sunucuya gönderilmedi.",
      "Çıktı rolü: UDF = UYAP'ta düzenlenebilir resmî rapor taslağı; PDF = Ek-1 ayrıntılı döküm; Excel/CSV = veri eki.",
      "Okunan kayıt: " + analysis.stats.total + " (arama " + analysis.stats.calls + ", SMS " + analysis.stats.sms + ", veri " + analysis.stats.data + ")",
      "Sütun eşlemesi: " + (map.length ? map.join(" · ") : "otomatik"),
      "Kurallar: gece " + o.nightStart + "-" + o.nightEnd + "; uzun > " + o.longSeconds + " sn (yalnızca aramalar); sıralama " + (o.includeSms ? "arama + SMS adedine" : "arama adedine") + " göre; SMS satırları süreye bakılmaksızın listelenir.",
      "Operatör: kaynak dosya/manuel girişten gelir; tahmin edilmez.",
      "Kapsam: Bu rapor bir ön çalışmadır; tek başına hukuki veya mali karar dayanağı değildir.",
      "Baz istasyonu / hücre kimliği konum vermez; bölge hakkında fikir verir.",
      "Doğrulama: Ham satır, okunan/atlanan kayıt ve örnek satırlar için uygulamadaki 'Doğrulama' sekmesini kullanın.",
    ];
    if (meta.version) lines.splice(2, 0, "Uygulama sürümü: v" + meta.version);
    return lines;
  }

  // ---- Excel ----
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

  function appendRows(ws, recs) {
    recs.forEach((rec) => {
      const row = ws.addRow(rowValues(rec));
      row.eachCell((c) => { c.border = BORDER; });
      if (rec.long) row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } }; });
      if (rec.night) {
        const tc = row.getCell(9); // Saat sütunu (Sıra,Tip,Yön,Arayan,Aranan,Karşı,Operatör,Tarih,Saat)
        tc.font = { color: { argb: "FFFF0000" }, bold: true };
        if (!rec.long) tc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFC7CE" } };
      }
    });
  }

  const REC_WIDTHS = [6, 8, 7, 13, 13, 13, 12, 11, 9, 9, 22, 7, 7, 14, 8, 15];

  function buildWorkbook(analysis, ExcelJS, meta) {
    const { records, tops, other, opts } = analysis;
    const wb = new ExcelJS.Workbook();
    wb.creator = "CDR Analiz";
    meta = meta || {};

    const ws = wb.addWorksheet("Özet");
    ws.getRow(1).getCell(1).value = "CDR / HTS ANALİZ ÖZETİ";
    ws.getRow(1).getCell(1).font = { bold: true, size: 14 };
    ws.getRow(2).getCell(1).value = "Kaynak: " + (meta.source || "yerel dosya");
    ws.getRow(3).getCell(1).value = "Toplam kayıt: " + analysis.stats.total + " | Arama: " + analysis.stats.calls + " | SMS: " + analysis.stats.sms + " | Veri: " + analysis.stats.data;
    ws.getRow(4).getCell(1).value = "Renk: KIRMIZI saat = gece (" + opts.nightStart + "-" + opts.nightEnd + ") | SARI satır = süre > " + opts.longSeconds + " sn (aramalar)";
    ws.getRow(5).getCell(1).value = opts.onlyHighlighted ? "Liste: gece (kırmızı) veya uzun (sarı) aramalar + tüm SMS satırları gösterilir." : "Liste: tüm satırlar gösterilir.";
    ws.getRow(6).getCell(1).value = "Filtre: " + (opts.dateFrom || "-") + " → " + (opts.dateTo || "-") + (opts.filterNumber ? " · Numara: " + opts.filterNumber : "");
    ws.getRow(7).getCell(1).value = "Bu Excel veri ekidir; resmî rapor taslağı UDF'dir (UYAP'ta düzenlenir).";
    ws.getRow(7).getCell(1).font = { italic: true, color: { argb: "FF7A1F1F" } };
    styleHeader(ws.addRow(["#", "Numara (karşı taraf)", opts.includeSms ? "Arama+SMS" : "Arama", "Toplam Sn", "Gece", "Uzun(>" + opts.longSeconds + "s)", "İlk", "Son"]));
    tops.forEach((t, i) => {
      const row = ws.addRow([i + 1, t.key, t.count, t.totalSec, t.night, t.long, fmtDate(t.first) + " " + fmtTime(t.first).slice(0, 5), fmtDate(t.last) + " " + fmtTime(t.last).slice(0, 5)]);
      row.eachCell((c) => { c.border = BORDER; });
    });
    [4, 18, 8, 11, 7, 11, 17, 17].forEach((w, i) => { ws.getColumn(i + 1).width = w; });

    const ws2 = wb.addWorksheet("En Çok Konuşulan " + tops.length);
    tops.forEach((t, i) => {
      const sub = records.filter((x) => x.numKey === t.key);
      const shown = visibleRecords(sub, opts.onlyHighlighted);
      ws2.addRow([]);
      const tr = ws2.addRow([(i + 1) + ") Numara: " + t.key + "  —  " + shown.length + " kayıt" + (opts.onlyHighlighted && shown.length !== sub.length ? " (toplam " + sub.length + ")" : "") + "  ·  " + t.calls + " arama" + (t.sms ? ", " + t.sms + " SMS" : "")]);
      tr.getCell(1).font = { bold: true, size: 12 };
      styleHeader(ws2.addRow(DISPLAY_COLS));
      if (!shown.length) ws2.addRow(["Kayıt yok."]);
      else appendRows(ws2, shown);
    });
    REC_WIDTHS.forEach((w, i) => { ws2.getColumn(i + 1).width = w; });

    const ws3 = wb.addWorksheet("Gece-Diğer Numaralar");
    const groups3 = groupByNumber(other);
    const t3 = ws3.addRow(["Gece (" + opts.nightStart + "-" + opts.nightEnd + ") yapılan arama/SMS, ilk " + tops.length + " dışındaki numaralar — " + other.length + " kayıt, " + groups3.length + " numara"]);
    t3.getCell(1).font = { bold: true, size: 12 };
    if (!other.length) ws3.addRow(["Kayıt yok."]);
    else groups3.forEach((g, gi) => {
      ws3.addRow([]);
      const gc = g.records.filter((r) => r.kind === "call").length;
      const gs = g.records.filter((r) => r.kind === "sms").length;
      const gt = ws3.addRow([(gi + 1) + ") Numara: " + g.key + "  —  " + g.count + " gece kaydı (" + gc + " arama" + (gs ? ", " + gs + " SMS" : "") + "), toplam " + g.totalSec + " sn"]);
      gt.getCell(1).font = { bold: true, size: 12 };
      styleHeader(ws3.addRow(DISPLAY_COLS));
      appendRows(ws3, g.records);
    });
    REC_WIDTHS.forEach((w, i) => { ws3.getColumn(i + 1).width = w; });

    // Baz istasyonu özeti
    const wsb = wb.addWorksheet("Baz İstasyonları");
    const tb = wsb.addRow(["Baz istasyonu / hücre özeti — " + (analysis.baseSummary ? analysis.baseSummary.length : 0) + " kayıt"]);
    tb.getCell(1).font = { bold: true, size: 12 };
    if (analysis.baseSummary && analysis.baseSummary.length) {
      styleHeader(wsb.addRow(["#", "Baz / Hücre", "Kayıt", "Gece", "İlk", "Son"]));
      analysis.baseSummary.forEach((g, i) => {
        const row = wsb.addRow([i + 1, g.key, g.count, g.night, fmtDate(g.first) + " " + fmtTime(g.first).slice(0, 5), fmtDate(g.last) + " " + fmtTime(g.last).slice(0, 5)]);
        row.eachCell((c) => { c.border = BORDER; });
      });
      [4, 30, 8, 7, 17, 17].forEach((w, i) => { wsb.getColumn(i + 1).width = w; });
    } else {
      wsb.addRow(["Baz istasyonu/hücre sütunu bulunamadı."]);
    }

    // IMEI özeti
    const wsi = wb.addWorksheet("IMEI");
    const ti = wsi.addRow(["IMEI / cihaz özeti — " + (analysis.imeiSummary ? analysis.imeiSummary.length : 0) + " cihaz"]);
    ti.getCell(1).font = { bold: true, size: 12 };
    if (analysis.imeiSummary && analysis.imeiSummary.length) {
      styleHeader(wsi.addRow(["#", "IMEI", "Kayıt", "İlk", "Son"]));
      analysis.imeiSummary.forEach((g, i) => {
        const row = wsi.addRow([i + 1, g.key, g.count, fmtDate(g.first) + " " + fmtTime(g.first).slice(0, 5), fmtDate(g.last) + " " + fmtTime(g.last).slice(0, 5)]);
        row.eachCell((c) => { c.border = BORDER; });
      });
      [4, 22, 8, 17, 17].forEach((w, i) => { wsi.getColumn(i + 1).width = w; });
    } else {
      wsi.addRow(["IMEI sütunu bulunamadı."]);
    }

    // Yoğunluk
    const wsd = wb.addWorksheet("Yoğunluk");
    const td = wsd.addRow(["Saatlik ve günlük kayıt yoğunluğu"]);
    td.getCell(1).font = { bold: true, size: 12 };
    styleHeader(wsd.addRow(["Saat", "Kayıt"]));
    analysis.density.hours.forEach((c, h) => wsd.addRow([p2(h) + ":00", c]));
    wsd.addRow([]);
    styleHeader(wsd.addRow(["Gün", "Kayıt"]));
    analysis.density.days.forEach((d) => wsd.addRow([d.date, d.count]));
    [10, 10].forEach((w, i) => { wsd.getColumn(i + 1).width = w; });

    // İki numara arası
    if (analysis.pair) {
      const wsp = wb.addWorksheet("İki Numara");
      const tp = wsp.addRow(["İki numara arası: " + analysis.pair.a + " ↔ " + analysis.pair.b + " — " + analysis.pair.count + " kayıt, toplam " + analysis.pair.totalSec + " sn, gece " + analysis.pair.night]);
      tp.getCell(1).font = { bold: true, size: 12 };
      if (analysis.pair.records.length) {
        styleHeader(wsp.addRow(DISPLAY_COLS));
        appendRows(wsp, analysis.pair.records);
        REC_WIDTHS.forEach((w, i) => { wsp.getColumn(i + 1).width = w; });
      } else {
        wsp.addRow(["Bu iki numara arasında kayıt yok."]);
      }
    }

    // Tüm kayıtlar (ham)
    const ws4 = wb.addWorksheet("Tüm Kayıtlar");
    const t4 = ws4.addRow(["Tüm kayıtlar (ham) — " + records.length + " kayıt"]);
    t4.getCell(1).font = { bold: true, size: 12 };
    styleHeader(ws4.addRow(DISPLAY_COLS));
    appendRows(ws4, records);
    REC_WIDTHS.forEach((w, i) => { ws4.getColumn(i + 1).width = w; });

    const wsm = wb.addWorksheet("Yöntem");
    const tm = wsm.addRow(["Yöntem, kapsam ve sınırlar"]);
    tm.getCell(1).font = { bold: true, size: 13 };
    methodLines(analysis, meta).forEach((line) => wsm.addRow([line]));
    wsm.getColumn(1).width = 110;

    const ws5 = wb.addWorksheet("Döküm Raporu");
    reportText(analysis).split("\n").forEach((line, i) => {
      const c = ws5.getRow(i + 1).getCell(1);
      c.value = line;
      if (i === 0) c.font = { bold: true, size: 14 };
    });
    ws5.getColumn(1).width = 110;

    return wb;
  }

  function toCSV(analysis) {
    const rows = [DISPLAY_COLS];
    analysis.records.forEach((rec) => rows.push(rowValues(rec)));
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
    DEFAULTS, DISPLAY_COLS, COLS: DISPLAY_COLS, PDF_COLS, PDF_NIGHT_COL, FIELD_ORDER, FIELD_LABELS, ALIASES,
    normalizeText, normNumber, autoMap, isMappingComplete, readGrids, readGridFromRows, detectProfile, buildRecords,
    parseDateTimeSmart, parseDuration, classifyType, analyze, applyFilters, visibleRecords, groupByNumber,
    uniqueLabels, storageErrorText, topBreakdown,
    fmtDate, fmtTime, kindLabel, dirLabel, rangeNote, rowValues, pdfRowValues, pdfGroups, reportText, methodLines, buildWorkbook,
    toCSV, looksEncrypted,
  };
});
