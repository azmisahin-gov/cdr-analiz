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

  /** Analizden UDF-JS taslak zarfı üretir: { version, fileName, savedAt, model }. */
  function buildDraft(analysis, meta) {
    meta = meta || {};
    const a = analysis;
    const o = a.opts || {};
    const blocks = [];

    blocks.push(p("CDR / HTS ANALİZ RAPORU", { align: "center", marks: { bold: true, fontFamily: FONT, fontSize: 15 }, spaceAfter: 6 }));
    blocks.push(p("Kaynak dosya: " + (meta.source || "yerel dosya"), { align: "center", marks: { fontFamily: FONT, fontSize: 9, color: "#555555" }, spaceAfter: 2 }));
    blocks.push(p("Rapor tarihi: " + fmtDate(new Date()) + "  ·  Kayıt sayısı: " + a.stats.total, { align: "center", marks: { fontFamily: FONT, fontSize: 9, color: "#555555" }, spaceAfter: 12 }));

    blocks.push(heading("1) ÖZET"));
    blocks.push(table(
      ["Toplam kayıt", "Arama", "SMS", "Veri", "Gece", "Uzun (> " + o.longSeconds + " sn)"],
      [[a.stats.total, a.stats.calls, a.stats.sms, a.stats.data, a.stats.night, a.stats.long]]
    ));

    blocks.push(heading("2) EN ÇOK KONUŞULAN " + a.tops.length + " NUMARA"));
    if (a.tops.length) {
      blocks.push(table(
        ["#", "Numara (karşı taraf)", "Kayıt", "Toplam sn", "Gece", "Uzun", "İlk", "Son"],
        a.tops.map((t, i) => [
          i + 1, t.key, t.count, t.totalSec, t.night, t.long,
          fmtDate(t.first), fmtDate(t.last)
        ]),
        [24, 96, 44, 54, 36, 36, 62, 62]
      ));
    } else {
      blocks.push(p("Numara bulunamadı.", { marks: { fontFamily: FONT, fontSize: 10 } }));
    }

    const other = root.CDRCore && root.CDRCore.groupByNumber ? root.CDRCore.groupByNumber(a.other) : [];
    blocks.push(heading("3) İLK " + a.tops.length + " DIŞINDAKİ GECE GÖRÜŞMELERİ"));
    if (other.length) {
      blocks.push(table(
        ["#", "Numara", "Gece görüşmesi", "Toplam sn"],
        other.slice(0, 15).map((g, i) => [i + 1, g.key, g.count, g.totalSec]),
        [24, 140, 80, 70]
      ));
      if (other.length > 15) {
        blocks.push(p("(" + other.length + " numaradan ilk 15'i gösterilmiştir.)", { marks: { fontFamily: FONT, fontSize: 8, color: "#666666" } }));
      }
    } else {
      blocks.push(p("Kayıt yok.", { marks: { fontFamily: FONT, fontSize: 10 } }));
    }

    blocks.push(heading("4) YÖNTEM VE SINIRLAR"));
    const lines = root.CDRCore && root.CDRCore.methodLines
      ? root.CDRCore.methodLines(a, meta)
      : ["Bu rapor CDR Analiz tarafından yerel olarak üretilmiştir."];
    lines.forEach((line) => {
      blocks.push(p("• " + line, { marks: { fontFamily: FONT, fontSize: 9 }, spaceAfter: 2 }));
    });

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
      assets: [],
      extensions: []
    };

    return {
      version: 1,
      fileName: "CDR-Analiz-Raporu.udf",
      savedAt: Date.now(),
      model: model
    };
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

  /** Belgeyi UDF-JS düzenleyicisinde açar. Aynı kaynakta localStorage, değilse URL parçası kullanılır. */
  function openInEditor(draft) {
    const json = JSON.stringify(draft);
    const sameOrigin = /^https:\/\/azmisahin-gov\.github\.io$/.test(location.origin);
    const base = editorUrl();
    if (sameOrigin && !root.CDR_UDF_EDITOR_URL) {
      const key = "udf-js:handoff:" + Date.now().toString(36);
      try {
        localStorage.setItem(key, json);
        return window.open(base + "?import=" + encodeURIComponent(key), "_blank", "noopener");
      } catch (e) {
        /* kota/erişim hatasında URL parçasına düş */
      }
    }
    return window.open(base + "#udf=" + base64Url(json), "_blank", "noopener");
  }

  root.CDRUdf = { buildDraft: buildDraft, openInEditor: openInEditor, editorUrl: editorUrl };
})(typeof window !== "undefined" ? window : globalThis);
