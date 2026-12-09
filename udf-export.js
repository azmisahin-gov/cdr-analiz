/* CDR Analiz → UDF-JS köprüsü.
   Analiz sonucunu UDF belge modeline çevirir ve UDF-JS düzenleyicisine aktarır.
   Ağ isteği yoktur; belge ya aynı kaynaklı localStorage anahtarıyla ya da URL
   parçasındaki (#udf=...) base64 yüküyle taşınır. */
(function (root) {
  "use strict";

  const DEFAULT_EDITOR_URL = "https://azmisahin-gov.github.io/udf-js/editor/";
  // Farklı dağıtım için: window.CDR_UDF_EDITOR_URL veya ?editor=https://.../editor/
  function editorUrl() {
    let q = "";
    try { q = new URLSearchParams(location.search).get("editor") || ""; } catch (e) { q = ""; }
    return root.CDR_UDF_EDITOR_URL || q || DEFAULT_EDITOR_URL;
  }
  const FONT = "Times New Roman";
  const BORDER = { width: 0.5, style: "solid", color: "#BFC8D2" };

  function p(text, opts) {
    opts = opts || {};
    const run = { type: "text", text: String(text == null ? "" : text) };
    if (opts.marks) run.marks = opts.marks;
    const block = { type: "paragraph", runs: [run] };
    if (opts.align) block.alignment = opts.align;
    if (opts.spaceAfter !== undefined) block.spaceAfter = opts.spaceAfter;
    if (opts.spaceBefore !== undefined) block.spaceBefore = opts.spaceBefore;
    return block;
  }

  function cell(text, opts) {
    opts = opts || {};
    return { blocks: [p(text, { marks: opts.marks, align: opts.align })], border: BORDER };
  }

  function table(header, rows, widths) {
    const out = {
      type: "table",
      rows: [{ cells: header.map((h) => cell(h, { marks: { bold: true, fontFamily: FONT, fontSize: 9 } })) }]
    };
    rows.forEach((r) => {
      out.rows.push({ cells: r.map((v) => cell(v, { marks: { fontFamily: FONT, fontSize: 9 } })) });
    });
    if (widths) out.columnWidths = widths;
    return out;
  }

  function heading(text) {
    return p(text, { marks: { bold: true, fontFamily: FONT, fontSize: 11 }, spaceBefore: 10, spaceAfter: 4 });
  }

  function fmtDate(d) {
    if (!d) return "-";
    const p2 = (n) => String(n).padStart(2, "0");
    return p2(d.getDate()) + "." + p2(d.getMonth() + 1) + "." + d.getFullYear();
  }

  /** Analizden UDF-JS belge zarfı üretir: { version, fileName, savedAt, model }. */
  function buildDraft(analysis, meta) {
    meta = meta || {};
    const a = analysis;
    const o = a.opts || {};
    const version = meta.version || root.CDR_VERSION || "?";
    const info = meta.reportInfo || {};
    const line = info.line || meta.line || "";
    const lineOp = info.operator || meta.operator || "";
    const sources = meta.sources || [];
    const blocks = [];
    const assets = [];
    const smallNote = { fontFamily: FONT, fontSize: 8, color: "#666666" };
    const noteMarks = { fontFamily: FONT, fontSize: 9, color: "#2f3a46" };
    const note = (text) => ({
      type: "paragraph",
      runs: [
        { type: "text", text: "Not: ", marks: Object.assign({ bold: true }, noteMarks) },
        { type: "text", text: String(text), marks: noteMarks },
      ],
      spaceAfter: 6,
    });
    let sectionNo = 0;
    const num = () => (++sectionNo) + ") ";

    blocks.push(p("CDR / HTS ANALİZ RAPORU", { align: "center", marks: { bold: true, fontFamily: FONT, fontSize: 15 }, spaceAfter: 6 }));
    blocks.push(p("Kaynak dosya: " + (meta.source || "yerel dosya"), { align: "center", marks: { fontFamily: FONT, fontSize: 9, color: "#555555" }, spaceAfter: 2 }));
    blocks.push(p("Rapor tarihi: " + fmtDate(new Date()) + "  ·  Kayıt sayısı: " + a.stats.total, { align: "center", marks: { fontFamily: FONT, fontSize: 9, color: "#555555" }, spaceAfter: 12 }));

    // Künye
    blocks.push(heading(num() + "KÜNYE"));
    blocks.push(table(
      ["Alan", "Bilgi"],
      [
        ["Dava Adı", info.caseName || "—"],
        ["Mahkeme", info.courtName || "—"],
        ["Dosya No", info.caseNo || "—"],
        ["Bilirkişi", info.expertName || "—"],
        ["Görevlendirme Tarihi", info.assignmentDate || "—"],
        ["Rapor Tarihi", fmtDate(new Date())],
        ["İncelenen Hat", line || "—"],
        ["Operatör", lineOp || "—"],
      ],
      [130, 350]
    ));

    // Görevlendirme ve mahkemenin soruları
    blocks.push(heading(num() + "GÖREVLENDİRME VE MAHKEMENİN SORULARI"));
    blocks.push(p(info.questions || "Mahkemenin talebi ve inceleme soruları bu bölüme yazılmalıdır.", { marks: { fontFamily: FONT, fontSize: 9 } }));

    // İnceleme materyali
    blocks.push(heading(num() + "İNCELEME MATERYALİ"));
    if (sources.length) {
      blocks.push(table(
        ["#", "Kaynak / Dosya", "Telefon", "Operatör", "Tür", "Kayıt", "İlk", "Son"],
        sources.map((s, i) => [
          i + 1,
          s.name || "—",
          s.line || "—",
          s.operator || "—",
          s.kind === "info" ? "Bilgi" : "Veri",
          s.count == null ? "—" : s.count,
          s.first ? fmtDate(s.first) : "—",
          s.last ? fmtDate(s.last) : "—",
        ]),
        [24, 180, 75, 70, 50, 40, 50, 50]
      ));
      if (sources.some((s) => s.kind === "info")) {
        blocks.push(p("Bilgi/üst yazı dosyaları analiz edilmedi; yalnızca materyal listesinde yer alır.", { marks: smallNote, spaceAfter: 4 }));
      }
    } else {
      blocks.push(p("Kaynak: " + (meta.source || "yerel dosya"), { marks: { fontFamily: FONT, fontSize: 9 } }));
    }
    if (sources.length > 1) {
      blocks.push(p("Bu rapor, aynı davaya ait " + sources.length + " kaynak dosyayı birlikte kapsar.", { marks: smallNote, spaceAfter: 4 }));
    }

    // Kaynak bazında analiz (ana gövde)
    const sourceGroups = new Map();
    (a.records || []).forEach((r) => {
      const key = r.source || "—";
      if (!sourceGroups.has(key)) sourceGroups.set(key, []);
      sourceGroups.get(key).push(r);
    });
    blocks.push(heading(num() + "KAYNAK BAZINDA ANALİZ"));
    if (!sourceGroups.size) {
      blocks.push(p("Analiz edilecek veri kaynağı bulunamadı.", { marks: { fontFamily: FONT, fontSize: 10 } }));
    }
    let sourceIndex = 0;
    sourceGroups.forEach((recs, key) => {
      const sa = root.CDRCore.analyze(recs, a.opts);
      const src = sources.find((s) => s.name === key) || {};
      sourceIndex += 1;
      if (sourceIndex > 1) blocks.push({ type: "pageBreak" });
      blocks.push(p("KAYNAK " + sourceIndex + " — Telefon: " + (src.line || "—") + "  ·  Operatör: " + (src.operator || "—"), { marks: { bold: true, fontFamily: FONT, fontSize: 11, color: "#1f4e78" }, spaceBefore: 10, spaceAfter: 2 }));
      blocks.push(p("Dosya: " + key, { marks: smallNote, spaceAfter: 4 }));

      blocks.push(table(
        ["Toplam kayıt", "Arama", "SMS", "Veri", "Gece", "Uzun (> " + o.longSeconds + " sn)"],
        [[sa.stats.total, sa.stats.calls, sa.stats.sms, sa.stats.data, sa.stats.night, sa.stats.long]]
      ));
      blocks.push(p("Gece: " + o.nightStart + "–" + o.nightEnd + " · Uzun: süre > " + o.longSeconds + " sn (yalnızca aramalar) · Sıralama: " + (o.includeSms ? "arama + SMS adedi" : "arama adedi") + ".", { marks: smallNote, spaceAfter: 6 }));

      const heatUrl = heatmapDataUrl(sa);
      if (heatUrl) {
        blocks.push(p("Gün × Saat Yoğunluğu", { marks: { bold: true, fontFamily: FONT, fontSize: 9.5 }, spaceBefore: 6, spaceAfter: 2 }));
        const assetId = "heatmap-" + sourceIndex;
        blocks.push({ type: "image", assetId: assetId, alt: "Gün × saat kayıt yoğunluğu", width: 500, height: 160 });
        blocks.push(p("Hücre içindeki sayı o gün/saatteki kayıt adedidir; koyu renk yoğunluğu gösterir.", { marks: smallNote, spaceAfter: 6 }));
        assets.push({ id: assetId, mediaType: "image/png", data: heatUrl.slice(heatUrl.indexOf(",") + 1) });
      }

      const ranked = new Set(recs.filter((r) => r.numKey && (r.kind === "call" || (sa.opts.includeSms !== false && r.kind === "sms"))).map((r) => r.numKey)).size;
      blocks.push(p("En Çok Konuşulan " + sa.tops.length + " Numara", { marks: { bold: true, fontFamily: FONT, fontSize: 9.5 }, spaceBefore: 6, spaceAfter: 2 }));
      if (sa.tops.length) {
        blocks.push(table(
          ["#", "Numara", "Arama", "SMS", "Toplam sn", "Gece", "Uzun", "İlk", "Son"],
          sa.tops.map((t, i) => [i + 1, t.key, t.calls, t.sms, t.totalSec, t.night, t.long, fmtDate(t.first), fmtDate(t.last)]),
          [24, 90, 36, 32, 48, 32, 32, 56, 56]
        ));
        blocks.push(note(ranked > sa.tops.length
          ? ranked + " numaradan en çok konuşulan " + sa.tops.length + " numara gösterilmiştir."
          : "Tüm numaralar (" + ranked + ") gösterilmiştir."));
      } else {
        blocks.push(p("Numara bulunamadı.", { marks: { fontFamily: FONT, fontSize: 9 } }));
      }

      const other = root.CDRCore.groupByNumber(sa.other);
      // 10 satırlık gece-diğer ve en uzun görüşme tabloları aynı sayfada kalsın;
      // böylece editörler arası satır bölünmesi azalır.
      if (other.length) blocks.push({ type: "pageBreak" });
      blocks.push(p("İlk " + sa.tops.length + " Dışında Gece Yapılan Görüşmeler", { marks: { bold: true, fontFamily: FONT, fontSize: 9.5 }, spaceBefore: 6, spaceAfter: 2 }));
      if (other.length) {
        blocks.push(table(
          ["#", "Numara", "Arama", "SMS", "Toplam sn"],
          other.slice(0, 10).map((g, i) => {
            const gc = g.records.filter((r) => r.kind === "call").length;
            const gs = g.records.filter((r) => r.kind === "sms").length;
            return [i + 1, g.key, gc, gs, g.totalSec];
          }),
          [24, 120, 50, 50, 70]
        ));
        blocks.push(note(other.length > 10
          ? other.length + " numaradan ilk 10'u gösterilmiştir. Tamamı Ek-1 PDF'te yer alır."
          : "Tüm numaralar (" + other.length + ") gösterilmiştir."));
      } else {
        blocks.push(p("Kayıt yok.", { marks: { fontFamily: FONT, fontSize: 9 } }));
      }

      blocks.push(p("En Uzun 10 Görüşme", { marks: { bold: true, fontFamily: FONT, fontSize: 9.5 }, spaceBefore: 6, spaceAfter: 2 }));
      if (sa.longest && sa.longest.length) {
        blocks.push(table(
          ["#", "Karşı", "Başlangıç", "Süre (sn)"],
          sa.longest.map((r, i) => [i + 1, r.contact || r.numKey || "-", fmtDate(r.dt) + " " + root.CDRCore.fmtTime(r.dt).slice(0, 5), r.sure]),
          [24, 120, 120, 70]
        ));
        blocks.push(note(sa.stats.calls > sa.longest.length
          ? sa.stats.calls + " aramadan en uzun " + sa.longest.length + " görüşme gösterilmiştir."
          : "Tüm aramalar (" + sa.stats.calls + ") gösterilmiştir."));
      } else {
        blocks.push(p("Kayıt yok.", { marks: { fontFamily: FONT, fontSize: 9 } }));
      }

      blocks.push(p("Ayrıntılı kişi bazında kayıt listesi Ek-1'dedir.", { marks: smallNote, spaceAfter: 6 }));
    });

    blocks.push(heading(num() + "SONUÇ VE KANAAT"));
    blocks.push(p("Sonuç ve kanaat bölümü, dosya kapsamı ve inceleme sonuçlarına göre düzenlenir. Uygulama hukuki değerlendirme veya bilirkişi kanaati üretmez.", { marks: { fontFamily: FONT, fontSize: 9 } }));

    blocks.push(heading(num() + "EKLER"));
    blocks.push(p("Ek-1: Kişi bazında ayrıntılı döküm (PDF) — uygulamadaki 'Ek-1: Ayrıntılı döküm (PDF)' düğmesiyle açılır.", { marks: { fontFamily: FONT, fontSize: 9 } }));
    blocks.push(p("Ek-2: Orijinal operatör dosyaları (bilirkişi tarafından eklenir).", { marks: { fontFamily: FONT, fontSize: 9 } }));
    blocks.push(p("Ana raporun ayrıntılı kayıt listesi ekte sunulmuştur.", { marks: smallNote }));
    blocks.push(p("Uygulama e-imza üretmez ve UYAP'a belge göndermez.", { marks: smallNote, spaceBefore: 8 }));

    const model = {
      formatId: "1.8",
      page: {
        media: "A4",
        width: 595.28,
        height: 841.89,
        unit: "pt",
        orientation: "portrait",
        margins: { top: 42.525, right: 42.525, bottom: 42.525, left: 42.525 }
      },
      blocks: blocks,
      header: [],
      headerAttributes: {},
      footer: [],
      footerAttributes: {},
      styles: [],
      assets: assets,
      extensions: []
    };

    return {
      version: 1,
      fileName: "CDR-Analiz-Raporu-v" + version + ".udf",
      savedAt: Date.now(),
      model: model
    };
  }

  const HEAT_DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

  /** Gün × saat yoğunluğunu PNG data URL olarak çizer (rapora gömülür). */
  function heatmapDataUrl(analysis) {
    if (typeof document === "undefined") return null;
    const grid = analysis && analysis.density && analysis.density.weekdayHours;
    if (!grid || !grid.length) return null;
    const scale = 2, cell = 24 * scale, gap = 2 * scale, pad = 8 * scale;
    const dayW = 36 * scale, headH = 18 * scale;
    const width = pad * 2 + dayW + 24 * (cell + gap);
    const height = pad * 2 + headH + 7 * (cell + gap);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    let max = 1;
    grid.forEach((row) => row.forEach((c) => { if (c > max) max = c; }));
    ctx.font = (11 * scale) + "px Arial, Helvetica, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "#5d6b7e";
    for (let hh = 0; hh < 24; hh++) {
      ctx.fillText(String(hh).padStart(2, "0"), pad + dayW + hh * (cell + gap) + cell / 2, pad + headH / 2);
    }
    grid.forEach((row, di) => {
      const y = pad + headH + di * (cell + gap);
      ctx.fillStyle = "#1c2536";
      ctx.textAlign = "left";
      ctx.fillText(HEAT_DAYS[di], pad, y + cell / 2);
      ctx.textAlign = "center";
      row.forEach((c, hh) => {
        const x = pad + dayW + hh * (cell + gap);
        const alpha = c ? 0.12 + 0.78 * (c / max) : 0;
        ctx.fillStyle = c ? "rgba(46,108,164," + alpha.toFixed(3) + ")" : "#f2f5f9";
        ctx.fillRect(x, y, cell, cell);
        if (c) {
          ctx.fillStyle = alpha > 0.55 ? "#ffffff" : "#1c2536";
          ctx.fillText(String(c), x + cell / 2, y + cell / 2);
        }
      });
    });
    return canvas.toDataURL("image/png");
  }

  function base64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // noopener'lı window.open null döndürür; sekmeyi açıp opener'ı elle kesiyoruz.
  function openBlank(url) {
    const win = window.open(url, "_blank");
    if (!win) return null;
    try { win.opener = null; } catch (e) { /* çapraz kaynakta yazılamaz */ }
    return win;
  }

  /** Belgeyi UDF-JS düzenleyicisinde açar. Aynı kaynakta localStorage, değilse URL parçası kullanılır. */
  function openInEditor(draft) {
    const json = JSON.stringify(draft);
    const sameOrigin = /^https:\/\/azmisahin-gov\.github\.io$/.test(location.origin);
    const base = editorUrl();
    if (sameOrigin && !root.CDR_UDF_EDITOR_URL) {
      const key = "udf-js:handoff:" + Date.now().toString(36);
      try {
        localStorage.setItem(key, json);
        return openBlank(base + "?import=" + encodeURIComponent(key));
      } catch (e) {
        /* kota/erişim hatasında URL parçasına düş */
      }
    }
    return openBlank(base + "#udf=" + base64Url(json));
  }

  root.CDRUdf = { buildDraft: buildDraft, openInEditor: openInEditor, editorUrl: editorUrl };
})(typeof window !== "undefined" ? window : globalThis);
