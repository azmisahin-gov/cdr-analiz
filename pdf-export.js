/* CDR Analiz → Ek-1 ayrıntılı döküm PDF'i.
   Tarayıcıda ve Node testlerinde aynı yerleşim kodunu kullanır.
   Bölüm sırası bilirkişi geri bildirimiyle sabittir:
   özet → ilk N dökümü → ilk N dışı gece dökümü → gün saat yoğunluğu. */
(function (root) {
  "use strict";

  const C = root.CDRCore || (typeof require !== "undefined" ? require("./cdr-core.js") : null);

  function buildPlan(a, sources) {
    const records = a.records || [];
    const groups = new Map();
    records.forEach((r) => {
      const key = r.source || "—";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    return Array.from(groups.entries()).map(([key, recs], i) => {
      const src = (sources || []).find((s) => s.name === key) || {};
      const sa = C.analyze(recs, a.opts);
      const pg = C.pdfGroups(sa);
      const topN = sa.tops.length;
      return {
        index: i + 1,
        key: key,
        line: src.line || "",
        operator: src.operator || "",
        stats: sa.stats,
        sections: [
          { type: "summary", title: "En Çok Konuşulan " + topN + " Numara", tops: sa.tops },
          { type: "topDetails", title: "Numara Bazında Döküm — İlk " + topN, groups: pg.top },
          { type: "otherDetails", title: "İlk " + topN + " Dışındaki Numaralarla Gece Görüşmeleri", groups: pg.other },
          { type: "density", title: "Gün Saat Yoğunluğu (tüm kayıtlar)", hours: sa.density.hours },
        ],
      };
    });
  }

  function buildPdfDoc(a, meta) {
    meta = meta || {};
    const jsPDF = meta.jsPDF || (root.jspdf && root.jspdf.jsPDF);
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const F = meta.fonts || root.PDF_FONTS;
    doc.addFileToVFS("DejaVuSans.ttf", F.regular); doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    doc.addFileToVFS("DejaVuSans-Bold.ttf", F.bold); doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");

    const margin = 40, pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight();
    let y = 46;
    if (meta.logoData) {
      try {
        const props = doc.getImageProperties(meta.logoData);
        const h = 32, w = Math.min(140, props.width * (h / props.height));
        doc.addImage(meta.logoData, "PNG", margin, 16, w, h);
        y = 64;
      } catch (e) {}
    }
    const info = a.opts || {};
    doc.setFont("DejaVu", "bold"); doc.setFontSize(16); doc.setTextColor(31, 78, 120);
    doc.text("EK-1: KAYNAK BAZINDA KRİTERLERE UYAN DÖKÜM", margin, y); y += 18;
    doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
    doc.text("Mahkeme: " + (info.courtName || "—") + " · Dosya No: " + (info.caseNo || "—"), margin, y); y += 12;
    doc.text("Bilirkişi: " + (info.expertName || "—") + " · Rapor tarihi: " + (meta.reportDate || new Date().toLocaleDateString("tr-TR")), margin, y); y += 12;
    doc.setFontSize(8.5); doc.setTextColor(150, 20, 20);
    doc.text("Bu PDF ana raporun Ek-1 ayrıntılı dökümüdür.", margin, y); y += 12;
    doc.setFont("DejaVu", "normal"); doc.setFontSize(8.5); doc.setTextColor(90);
    const legend = doc.splitTextToSize("Kriterler: Gece " + info.nightStart + "–" + info.nightEnd + " · Uzun > " + info.longSeconds + " sn. Gece saatleri kırmızı, uzun görüşmeler sarı satırla gösterilmiştir.", pageW - margin * 2);
    doc.text(legend, margin, y); y += legend.length * 10 + 4;

    const recStyle = { font: "DejaVu", fontSize: 7.5, cellPadding: 2.5, overflow: "linebreak" };
    const recHead = { font: "DejaVu", fontStyle: "bold", fillColor: [31, 78, 120], textColor: 255, fontSize: 7.5 };
    const pdfCols = C.PDF_COLS;
    const pdfNightCol = C.PDF_NIGHT_COL;
    const hh = (h) => String(h).padStart(2, "0");
    const hm = (s) => { const p = String(s || "").split(":"); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
    const ns = hm(info.nightStart || "22:00"), ne = hm(info.nightEnd || "07:00");
    const isNightHour = (h) => { const m = h * 60; return ns <= ne ? (m >= ns && m < ne) : (m >= ns || m < ne); };
    const newPage = () => { doc.addPage(); y = 46; };
    const ensure = (need) => { if (y > pageH - (need || 90)) newPage(); };
    const section = (title) => {
      ensure(140);
      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text(title, margin, y); y += 14;
    };
    const noData = (text) => {
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
      doc.text(text, margin, y + 6); y += 18;
    };
    const groupTitle = (g, nightOnly) => {
      const gc = g.records.filter((r) => r.kind === "call").length;
      const gs = g.records.filter((r) => r.kind === "sms").length;
      return "Numara: " + g.key + " — " + g.count + (nightOnly ? " gece kaydı" : " kayıt") +
        " (" + gc + " arama" + (gs ? ", " + gs + " SMS" : "") + "), toplam " + g.totalSec + " sn";
    };
    const detailTable = (g, nightOnly, emptyText) => {
      if (y > pageH - 110) newPage();
      doc.setFont("DejaVu", "bold"); doc.setFontSize(9); doc.setTextColor(40);
      if (!g.count) {
        doc.text("Numara: " + g.key + " — " + (emptyText || "kayıt yok"), margin, y); y += 12; return;
      }
      doc.text(groupTitle(g, nightOnly), margin, y); y += 12;
      doc.autoTable({
        startY: y, head: [pdfCols], body: g.records.map(C.pdfRowValues), theme: "grid", styles: recStyle, headStyles: recHead,
        margin: { left: margin, right: margin },
        didParseCell: function (data) {
          if (data.section !== "body") return;
          const rec = g.records[data.row.index]; if (!rec) return;
          if (rec.long) data.cell.styles.fillColor = [255, 245, 157];
          if (data.column.index === pdfNightCol && rec.night) { data.cell.styles.textColor = [213, 0, 0]; data.cell.styles.fontStyle = "bold"; }
        },
      });
      y = doc.lastAutoTable.finalY + 12;
    };

    const plan = buildPlan(a, meta.sources);
    const infoSources = (meta.sources || []).filter((s) => s.kind === "info");
    if (infoSources.length) {
      section("Bilgi / Üst Yazı Dosyaları (analiz edilmedi)");
      doc.autoTable({
        startY: y, head: [["#", "Dosya", "Operatör"]],
        body: infoSources.map((s, i) => [String(i + 1), s.name, s.operator || "—"]),
        theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin },
      });
      y = doc.lastAutoTable.finalY + 12;
    }
    if (!plan.length) {
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
      doc.text("Veri kaynağı bulunamadı.", margin, y); y += 12;
    }
    plan.forEach((source) => {
      if (source.index > 1) newPage();
      doc.setFont("DejaVu", "bold"); doc.setFontSize(12); doc.setTextColor(31, 78, 120);
      doc.text("KAYNAK " + source.index + " — Telefon: " + (source.line || "—") + " · Operatör: " + (source.operator || "—"), margin, y); y += 14;
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8.5); doc.setTextColor(120);
      const fileLine = doc.splitTextToSize("Dosya: " + source.key, pageW - margin * 2);
      doc.text(fileLine, margin, y); y += fileLine.length * 10 + 2;

      doc.autoTable({
        startY: y,
        head: [["Toplam kayıt", "Arama", "SMS", "Veri", "Gece", "Uzun (> " + info.longSeconds + " sn)"]],
        body: [[source.stats.total, source.stats.calls, source.stats.sms, source.stats.data, source.stats.night, source.stats.long]],
        theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin },
      });
      y = doc.lastAutoTable.finalY + 12;

      source.sections.forEach((s) => {
        if (s.type === "density") ensure(400);
        section(s.title);
        if (s.type === "summary") {
          if (!s.tops.length) { noData("Numara bulunamadı."); return; }
          const topBody = s.tops.map((t, i) => [String(i + 1), t.key, String(t.calls), String(t.sms), String(t.totalSec), String(t.night), String(t.long)]);
          doc.autoTable({ startY: y, head: [["#", "Numara", "Arama", "SMS", "Toplam sn", "Gece", "Uzun"]], body: topBody, theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin } });
          y = doc.lastAutoTable.finalY + 12;
          return;
        }
        if (s.type === "topDetails") {
          if (!s.groups.length) { noData("Kriterlere uyan kayıt yok."); return; }
          s.groups.forEach((g) => detailTable(g, false, "kriterlere uyan kayıt yok"));
          return;
        }
        if (s.type === "otherDetails") {
          if (!s.groups.length) { noData("Kayıt yok."); return; }
          doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
          doc.text("Yalnızca gece saatlerine denk gelen kayıtlar; numaraya göre tam döküm.", margin, y); y += 10;
          s.groups.forEach((g) => detailTable(g, true));
          return;
        }
        if (s.type === "density") {
          const hourBody = s.hours.map((c, h) => [hh(h) + ":00–" + hh(h) + ":59", String(c)]);
          doc.autoTable({
            startY: y, head: [["Saat", "Kayıt"]], body: hourBody, theme: "grid", styles: recStyle, headStyles: recHead,
            margin: { left: margin, right: margin },
            didParseCell: function (data) {
              if (data.section === "body" && data.column.index === 0 && isNightHour(data.row.index)) {
                data.cell.styles.textColor = [213, 0, 0]; data.cell.styles.fontStyle = "bold";
              }
            },
          });
          y = doc.lastAutoTable.finalY + 8;
          doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
          doc.text("Saat aralıkları kaydın başlangıç saatine göredir.", margin, y); y += 12;
        }
      });
    });

    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
      doc.text("Sayfa " + p + " / " + pages, pageW - margin, pageH - 20, { align: "right" });
      doc.text("CDR Analiz · Ek-1", margin, pageH - 20);
    }
    return doc;
  }

  root.CDRPdf = { buildPlan: buildPlan, buildPdfDoc: buildPdfDoc };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CDRPdf;
})(typeof globalThis !== "undefined" ? globalThis : this);
