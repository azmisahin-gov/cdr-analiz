/* CDR / HTS Analiz — arayüz katmanı (v2). Tüm işlem yerelde; ağ isteği yok. */
(function () {
  "use strict";

  let current = null;      // { analysis, source }
  let pendingEnc = null;   // { buf, name }
  let grids = null;        // readGrids sonucu
  let activeGrid = 0;
  let mapping = null;
  let lastProfile = "";

  const $ = (id) => document.getElementById(id);
  const NIGHT_COL = 7;     // DISPLAY_COLS içinde "Saat" indeksi
  const PDF_COLS = ["Sıra", "Tip", "Yön", "Karşı", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?"];
  const PDF_NIGHT_COL = 5;

  function readSettings() {
    return {
      topN: Math.max(1, parseInt($("topN").value, 10) || 5),
      nightStart: $("nightStart").value || "22:00",
      nightEnd: $("nightEnd").value || "07:00",
      longSeconds: Math.max(0, parseInt($("longSeconds").value, 10) || 0),
      includeSms: $("includeSms").checked,
      onlyHighlighted: $("onlyHighlighted").checked,
    };
  }

  function showMsg(type, text) {
    const el = $("message");
    el.innerHTML = text ? '<div class="msg ' + type + '">' + text + "</div>" : "";
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function describeMapping(headers, m) {
    const parts = [];
    ["datetime", "date", "time", "duration", "contact", "caller", "called", "type"].forEach((f) => {
      if (m[f] != null && headers[m[f]]) parts.push(CDRCore.FIELD_LABELS[f].split(" ")[0] + "=" + headers[m[f]]);
    });
    return parts.join(", ");
  }

  // ---------- dosya işleme ----------
  function processGrids(gs, name) {
    grids = gs;
    activeGrid = 0;
    mapping = CDRCore.autoMap(grids[0].headers);
    current = null;
    $("results").classList.add("hidden");
    $("btnRemap").classList.add("hidden");

    const det = describeMapping(grids[0].headers, mapping);
    lastProfile = CDRCore.detectProfile ? CDRCore.detectProfile(grids[0]) : "";
    if (CDRCore.isMappingComplete(mapping)) {
      showMsg("info", "<strong>" + esc(name) + "</strong> okundu — " + grids[0].rows.length + " satır. Sütunlar: " + esc(det));
      runAnalysis(false);
    } else {
      showMsg("info", "<strong>" + esc(name) + "</strong> okundu. Sütunlar tam tanınamadı; lütfen aşağıdan eşleyip <strong>Analiz et</strong>'e basın.");
      showMapping();
    }
  }

  function isPdf(buf) {
    const u8 = new Uint8Array(buf);
    return u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46;
  }

  // Dijital PDF'ten satır/hücre çıkarımı (pdf.js). Taranmış PDF'te metin katmanı olmaz.
  async function extractPdfRows(buf) {
    const pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) throw new Error("PDF okuyucu yüklenemedi");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const allRows = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const items = tc.items.filter((it) => it.str && it.str.trim() !== "");
      const rowsMap = new Map();
      items.forEach((it) => {
        const y = Math.round(it.transform[5]);
        let key = null;
        for (const k of rowsMap.keys()) { if (Math.abs(k - y) <= 3) { key = k; break; } }
        if (key === null) { key = y; rowsMap.set(key, []); }
        rowsMap.get(key).push({ x: it.transform[4], w: it.width || 0, s: it.str });
      });
      const ys = Array.from(rowsMap.keys()).sort((a, b) => b - a);
      ys.forEach((y) => {
        const arr = rowsMap.get(y).sort((a, b) => a.x - b.x);
        const cells = [];
        let cur = "", prevEnd = null;
        arr.forEach((it) => {
          if (prevEnd != null) {
            const gap = it.x - prevEnd;
            if (gap > 8) { if (cur.trim()) cells.push(cur.trim()); cur = it.s; }
            else cur += " " + it.s;
          } else cur = it.s;
          prevEnd = it.x + it.w;
        });
        if (cur.trim()) cells.push(cur.trim());
        if (cells.length) allRows.push(cells);
      });
      allRows.push([]);
    }
    return allRows;
  }

  async function handlePdf(buf, name) {
    showMsg("info", "PDF okunuyor… (yalnızca bu cihazda)");
    try {
      const rows = await extractPdfRows(buf);
      const totalChars = rows.reduce((n, r) => n + r.join("").length, 0);
      if (!rows.length || totalChars < 20) {
        showMsg("error", "Bu PDF'te metin katmanı yok (taranmış/görüntü olabilir). Taranmış PDF'lerde OCR gerekir; en iyisi operatörden <strong>Excel/CSV</strong> istemek. Gizlilik: dosyayı online dönüştürücülere yüklemeyin.");
        return;
      }
      const g = CDRCore.readGridFromRows(rows, name);
      if (!g) {
        showMsg("error", "PDF'ten tablo çıkarılamadı. Excel/CSV deneyin.");
        return;
      }
      processGrids([g], name);
    } catch (e) {
      console.error(e);
      if (e && e.name === "PasswordException") {
        showMsg("error", "PDF parola korumalı. Lütfen PDF parolasını kaldırın veya operatörden Excel/CSV isteyin.");
      } else {
        showMsg("error", "PDF okunamadı: " + esc(e && e.message ? e.message : e));
      }
    }
  }

  function processBuffer(buf, name, decrypted) {
    $("pwBox").classList.add("hidden");
    $("mappingCard").classList.add("hidden");
    if (!decrypted && CDRCore.looksEncrypted(buf)) {
      if (typeof OfficeCrypto === "undefined") {
        showMsg("error", "Dosya parola korumalı ama çözücü yüklenemedi. Sayfayı yenileyip tekrar deneyin.");
        return;
      }
      pendingEnc = { buf, name };
      $("pwInput").value = "";
      $("pwBox").classList.remove("hidden");
      $("results").classList.add("hidden");
      showMsg("info", "Dosya <strong>parola korumalı</strong>. Lütfen aşağıya parolayı girin.");
      $("pwInput").focus();
      return;
    }

    if (isPdf(buf)) { handlePdf(buf, name); return; }

    let gs;
    try {
      gs = CDRCore.readGrids(buf, XLSX, name);
    } catch (e) {
      console.error(e);
      showMsg("error", "Dosya okunamadı: " + esc(e && e.message ? e.message : e) + ". Parola korumalı olabilir; parolayı kaldırıp veya CSV olarak tekrar deneyin.");
      return;
    }
    if (!gs || !gs.length) {
      showMsg("error", "Kayıt bulunamadı. Başlık satırında Tarih/Saat, Süre ve numara sütunları olduğundan emin olun. Gerekirse <strong>Sütunları düzenle</strong> ile eşleyin.");
      return;
    }
    processGrids(gs, name);
  }

  function handleFile(file) {
    if (!file) return;
    showMsg("info", "Dosya okunuyor…");
    const reader = new FileReader();
    reader.onload = function () {
      try { processBuffer(reader.result, file.name); }
      catch (e) { console.error(e); showMsg("error", "Dosya okunamadı: " + esc(e.message)); }
    };
    reader.onerror = function () { showMsg("error", "Dosya okunamadı."); };
    reader.readAsArrayBuffer(file);
  }

  function unlock() {
    if (!pendingEnc) return;
    const pw = $("pwInput").value;
    if (!pw) { showMsg("error", "Lütfen parolayı girin."); return; }
    const btn = $("btnUnlock");
    btn.disabled = true;
    showMsg("info", "Parola ile çözülüyor… (yalnızca bu cihazda)");
    Promise.resolve()
      .then(() => OfficeCrypto.decrypt(new Uint8Array(pendingEnc.buf), { password: pw }))
      .then((dec) => {
        const u8 = new Uint8Array(dec);
        const name = pendingEnc.name;
        pendingEnc = null;
        $("pwBox").classList.add("hidden");
        btn.disabled = false;
        showMsg("info", "Parola doğru; dosya açıldı.");
        processBuffer(u8, name, true);
      })
      .catch((e) => {
        console.error(e);
        showMsg("error", "Dosya açılamadı: " + esc(e && e.message ? e.message : e) + ". Parolayı kontrol edin.");
        btn.disabled = false;
      });
  }

  // ---------- sütun eşleme ----------
  const MAP_FIELDS = ["datetime", "date", "time", "duration", "contact", "caller", "called", "type", "base", "cell", "imei"];

  function showMapping() {
    if (!grids || !grids.length) return;
    const g = grids[activeGrid];
    const sw = $("sheetSelectWrap");
    if (grids.length > 1) {
      sw.classList.remove("hidden");
      const sel = $("sheetSelect");
      sel.innerHTML = grids.map((x, i) => '<option value="' + i + '">' + esc(x.name) + " (" + x.rows.length + " satır)</option>").join("");
      sel.value = String(activeGrid);
    } else {
      sw.classList.add("hidden");
    }
    const cont = $("mappingGrid");
    cont.innerHTML = "";
    MAP_FIELDS.forEach((f) => {
      const wrap = document.createElement("div");
      const lab = document.createElement("label");
      lab.setAttribute("for", "map_" + f);
      lab.textContent = CDRCore.FIELD_LABELS[f];
      const sel = document.createElement("select");
      sel.id = "map_" + f;
      sel.innerHTML = '<option value="">— yok —</option>' + g.headers.map((h, i) => '<option value="' + i + '">' + esc(h || "Sütun " + (i + 1)) + "</option>").join("");
      if (mapping && mapping[f] != null) sel.value = String(mapping[f]);
      wrap.appendChild(lab); wrap.appendChild(sel); cont.appendChild(wrap);
    });
    $("mappingMsg").innerHTML = "";
    $("mappingCard").classList.remove("hidden");
    $("mappingCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function collectMapping() {
    const m = {};
    ["seq", "datetime", "date", "time", "duration", "contact", "caller", "called", "type", "base", "cell", "lac", "imei", "imsi", "ip"].forEach((f) => {
      const el = $("map_" + f);
      m[f] = el && el.value !== "" ? parseInt(el.value, 10) : null;
    });
    return m;
  }

  function runAnalysis(fromUI) {
    if (!grids || !grids.length) return;
    const g = grids[activeGrid];
    if (fromUI) mapping = collectMapping();
    if (!CDRCore.isMappingComplete(mapping)) {
      $("mappingMsg").innerHTML = '<div class="msg error">Tarih (veya Tarih-Saat), Süre ve en az bir numara sütunu seçilmeli.</div>';
      $("mappingCard").classList.remove("hidden");
      return;
    }
    const built = CDRCore.buildRecords(g, mapping, readSettings());
    if (!built.records.length) {
      $("mappingMsg").innerHTML = '<div class="msg error">Tarih okunamadı. Tarih/Saat sütunlarını ve biçimini kontrol edin.</div>';
      $("mappingCard").classList.remove("hidden");
      return;
    }
    const a = CDRCore.analyze(built.records, readSettings());
    current = { analysis: a, source: g.name };
    render(a);
    $("mappingCard").classList.add("hidden");
    $("btnRemap").classList.remove("hidden");
    $("results").classList.remove("hidden");
    switchTab("summary");
    const skipped = built.skipped ? " (" + built.skipped + " satır atlandı)" : "";
    const profTxt = lastProfile ? " · Format: " + lastProfile : "";
    showMsg("info", "<strong>" + esc(g.name) + "</strong> — " + a.records.length + " kayıt analiz edildi" + skipped + esc(profTxt) + ".");
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- görünüm ----------
  function tableHtml(records) {
    if (!records.length) return '<div class="msg info">Kayıt yok.</div>';
    const cols = CDRCore.DISPLAY_COLS;
    let h = '<div class="table-wrap"><table><thead><tr>' + cols.map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>";
    records.forEach((r) => {
      const vals = CDRCore.rowValues(r);
      h += '<tr class="' + (r.long ? "long" : "") + '">';
      vals.forEach((v, i) => {
        const cls = (i === NIGHT_COL && r.night) ? ' class="night"' : "";
        h += "<td" + cls + ">" + esc(v) + "</td>";
      });
      h += "</tr>";
    });
    h += "</tbody></table></div>";
    return h;
  }

  function render(a) {
    const s = a.stats;
    $("stats").innerHTML = [
      ["Toplam kayıt", s.total], ["Arama", s.calls], ["SMS", s.sms], ["Veri", s.data],
      ["Gece", s.night], ["Uzun (>" + a.opts.longSeconds + " sn)", s.long],
    ].map(([l, n]) => '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + "</div></div>").join("");

    let sum = '<div class="table-wrap"><table><thead><tr>' +
      ["#", "Numara (karşı taraf)", "Kayıt", "Toplam Sn", "Gece", "Uzun", "İlk", "Son"].map((c) => "<th>" + c + "</th>").join("") +
      "</tr></thead><tbody>";
    a.tops.forEach((t, i) => {
      sum += "<tr><td>" + (i + 1) + "</td><td>" + esc(t.key) + "</td><td>" + t.count + "</td><td>" + t.totalSec +
        "</td><td>" + t.night + "</td><td>" + t.long + "</td><td>" + CDRCore.fmtDate(t.first) + " " + CDRCore.fmtTime(t.first).slice(0, 5) +
        "</td><td>" + CDRCore.fmtDate(t.last) + " " + CDRCore.fmtTime(t.last).slice(0, 5) + "</td></tr>";
    });
    sum += "</tbody></table></div>";
    $("panel-summary").innerHTML = sum;

    let tops = "";
    a.tops.forEach((t, i) => {
      const sub = a.records.filter((r) => r.numKey === t.key);
      const shown = CDRCore.visibleRecords(sub, a.opts.onlyHighlighted);
      const extra = (a.opts.onlyHighlighted && shown.length !== sub.length) ? " (toplam " + sub.length + ")" : "";
      const body = shown.length ? tableHtml(shown) : '<div class="msg info">İşaretli (gece/uzun) kayıt yok.</div>';
      tops += '<div class="num-block"><p class="num-title">' + (i + 1) + ") " + esc(t.key) + " — " + shown.length + " işaretli kayıt" + extra + "</p>" + body + "</div>";
    });
    $("panel-tops").innerHTML = tops || '<div class="msg info">Numara yok.</div>';

    const groups = CDRCore.groupByNumber(a.other);
    let otherHtml = "";
    if (!groups.length) otherHtml = '<div class="msg info">Kayıt yok.</div>';
    else groups.forEach((g, gi) => {
      otherHtml += '<div class="num-block"><p class="num-title">' + (gi + 1) + ") " + esc(g.key) + " — " + g.count + " gece görüşmesi, toplam " + g.totalSec + " sn</p>" + tableHtml(g.records) + "</div>";
    });
    $("panel-other").innerHTML = otherHtml;

    $("panel-all").innerHTML = tableHtml(a.records);
    $("panel-report").innerHTML = '<pre class="report">' + esc(CDRCore.reportText(a)) + "</pre>";
  }

  function switchTab(name) {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    document.querySelectorAll(".panel").forEach((p) => p.classList.add("hidden"));
    const panel = $("panel-" + name);
    if (panel) panel.classList.remove("hidden");
  }

  // ---------- indirme ----------
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadExcel() {
    if (!current) return;
    const btn = $("btnExcel"); btn.disabled = true;
    try {
      const wb = CDRCore.buildWorkbook(current.analysis, ExcelJS, { source: current.source });
      wb.xlsx.writeBuffer().then((buf) => {
        download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "CDR_Analiz_Raporu.xlsx");
        btn.disabled = false;
      }).catch((e) => { console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false; });
    } catch (e) { console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false; }
  }

  function downloadCsv() {
    if (!current) return;
    download(new Blob([CDRCore.toCSV(current.analysis)], { type: "text/csv;charset=utf-8" }), "CDR_Analiz_Kayitlar.csv");
  }

  function pdfRow(rec) {
    return [rec.sira, CDRCore.kindLabel(rec.kind), CDRCore.dirLabel(rec.dir), rec.contact,
      CDRCore.fmtDate(rec.dt), CDRCore.fmtTime(rec.dt), rec.sure, CDRCore.rangeNote(rec),
      rec.night ? "Evet" : "", rec.long ? "Evet" : ""];
  }

  function buildPdfDoc(a) {
    const jsPDF = window.jspdf.jsPDF;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const F = window.PDF_FONTS;
    doc.addFileToVFS("DejaVuSans.ttf", F.regular); doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    doc.addFileToVFS("DejaVuSans-Bold.ttf", F.bold); doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");

    const margin = 40, pageH = doc.internal.pageSize.getHeight();
    let y = 46;
    doc.setFont("DejaVu", "bold"); doc.setFontSize(16); doc.setTextColor(31, 78, 120);
    doc.text("CDR / HTS ANALİZ RAPORU", margin, y); y += 18;
    doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
    doc.text("Kaynak: " + (current && current.source ? current.source : "yerel dosya"), margin, y); y += 12;
    doc.text("Toplam kayıt: " + a.stats.total + " | Arama: " + a.stats.calls + " | SMS: " + a.stats.sms + " | Veri: " + a.stats.data +
      " | Gece: " + a.stats.night + " | Uzun (>" + a.opts.longSeconds + " sn): " + a.stats.long, margin, y); y += 12;
    doc.setTextColor(120);
    doc.text("Kural: Gece = " + a.opts.nightStart + "-" + a.opts.nightEnd + " (saat kırmızı) | Uzun = süre > " + a.opts.longSeconds + " sn (sarı)", margin, y); y += 12;
    if (a.opts.onlyHighlighted) { doc.text("Liste: yalnızca gece (kırmızı) veya uzun (sarı) satırlar gösterilir.", margin, y); y += 12; }
    y += 4;

    const tableStyle = { font: "DejaVu", fontSize: 8, cellPadding: 3, overflow: "linebreak" };
    const headStyle = { font: "DejaVu", fontStyle: "bold", fillColor: [31, 78, 120], textColor: 255 };
    const recStyle = { font: "DejaVu", fontSize: 7.5, cellPadding: 2.5, overflow: "linebreak" };
    const recHead = { font: "DejaVu", fontStyle: "bold", fillColor: [31, 78, 120], textColor: 255, fontSize: 7.5 };

    doc.setFont("DejaVu", "bold"); doc.setFontSize(11); doc.setTextColor(31, 78, 120);
    doc.text("1) EN ÇOK KONUŞULAN " + a.tops.length + " NUMARA (karşı taraf)", margin, y); y += 8;
    const sumBody = a.tops.map((t, i) => [String(i + 1), t.key, String(t.count), String(t.totalSec), String(t.night), String(t.long),
      CDRCore.fmtDate(t.first) + " " + CDRCore.fmtTime(t.first).slice(0, 5), CDRCore.fmtDate(t.last) + " " + CDRCore.fmtTime(t.last).slice(0, 5)]);
    doc.autoTable({ startY: y, head: [["#", "Numara", "Kayıt", "Toplam Sn", "Gece", "Uzun", "İlk", "Son"]], body: sumBody, theme: "grid", styles: tableStyle, headStyles: headStyle, alternateRowStyles: { fillColor: [245, 248, 252] }, margin: { left: margin, right: margin } });
    y = doc.lastAutoTable.finalY + 18;

    doc.setFont("DejaVu", "bold"); doc.setFontSize(11); doc.setTextColor(31, 78, 120);
    doc.text("2) NUMARA BAZINDA GÖRÜŞME DÖKÜMÜ", margin, y); y += 8;
    a.tops.forEach((t, i) => {
      const sub = a.records.filter((r) => r.numKey === t.key);
      const shown = CDRCore.visibleRecords(sub, a.opts.onlyHighlighted);
      if (y > pageH - 130) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(9.5); doc.setTextColor(40);
      const extra = (a.opts.onlyHighlighted && shown.length !== sub.length) ? " (toplam " + sub.length + ")" : "";
      doc.text((i + 1) + ") Numara: " + t.key + "  —  " + shown.length + " işaretli kayıt" + extra, margin, y); y += 4;
      if (!shown.length) { doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120); doc.text("İşaretli (gece/uzun) kayıt yok.", margin, y + 8); y += 20; }
      else {
        doc.autoTable({
          startY: y, head: [PDF_COLS], body: shown.map(pdfRow), theme: "grid", styles: recStyle, headStyles: recHead,
          margin: { left: margin, right: margin },
          didParseCell: function (data) {
            if (data.section !== "body") return;
            const rec = shown[data.row.index]; if (!rec) return;
            if (rec.long) data.cell.styles.fillColor = [255, 245, 157];
            if (data.column.index === PDF_NIGHT_COL && rec.night) { data.cell.styles.textColor = [213, 0, 0]; data.cell.styles.fontStyle = "bold"; }
          },
        });
        y = doc.lastAutoTable.finalY + 16;
      }
    });

    if (y > pageH - 120) { doc.addPage(); y = 46; }
    doc.setFont("DejaVu", "bold"); doc.setFontSize(11); doc.setTextColor(31, 78, 120);
    doc.text("3) İLK " + a.tops.length + " DIŞINDAKİ NUMARALARLA GECE GÖRÜŞMELERİ (numaraya göre)", margin, y); y += 8;
    const groups = CDRCore.groupByNumber(a.other);
    if (groups.length) {
      groups.forEach((g, gi) => {
        if (y > pageH - 130) { doc.addPage(); y = 46; }
        doc.setFont("DejaVu", "bold"); doc.setFontSize(9.5); doc.setTextColor(40);
        doc.text((gi + 1) + ") Numara: " + g.key + "  —  " + g.count + " gece görüşmesi, toplam " + g.totalSec + " sn", margin, y); y += 4;
        doc.autoTable({
          startY: y, head: [PDF_COLS], body: g.records.map(pdfRow), theme: "grid", styles: recStyle, headStyles: recHead,
          margin: { left: margin, right: margin },
          didParseCell: function (data) {
            if (data.section !== "body") return;
            const rec = g.records[data.row.index]; if (!rec) return;
            if (rec.long) data.cell.styles.fillColor = [255, 245, 157];
            if (data.column.index === PDF_NIGHT_COL) { data.cell.styles.textColor = [213, 0, 0]; data.cell.styles.fontStyle = "bold"; }
          },
        });
        y = doc.lastAutoTable.finalY + 16;
      });
    } else {
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
      doc.text("Kayıt yok.", margin, y + 6); y += 20;
    }

    if (y > pageH - 70) { doc.addPage(); y = 46; }
    doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
    doc.text("Not: Gece başlayıp " + a.opts.nightEnd + "'yi veya gece yarısını aşan aramalarda Aralık sütununda bitiş saati", margin, y); y += 11;
    doc.text("ve '+1 gün' / \"...'a kadar\" notu yazılmıştır.", margin, y);

    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont("DejaVu", "normal"); doc.setFontSize(7.5); doc.setTextColor(150);
      doc.text("CDR Analiz · " + new Date().toLocaleDateString("tr-TR") + " · Sayfa " + p + "/" + pages, margin, pageH - 18);
    }
    return doc;
  }

  function downloadPdf() {
    if (!current) return;
    const btn = $("btnPdf"); btn.disabled = true;
    try { buildPdfDoc(current.analysis).save("CDR_Analiz_Raporu.pdf"); btn.disabled = false; }
    catch (e) { console.error(e); alert("PDF oluşturulamadı: " + e.message); btn.disabled = false; }
  }

  // ---------- demo ----------
  const DEMO = [
    ["Sıra", "Tip", "Arayan", "Aranan", "Tarih-zaman", "Süre"],
    [1, "01", "5551234", "532 111 22 33", "17/09/2023 11:40:38", 26],
    [2, "01", "5551234", "+90 532 111 22 33", "17/09/2023 23:15:00", 300],
    [3, "01", "5551234", "0532 111 22 33", "18/09/2023 01:05:00", 45],
    [4, "01", "5551234", "5321112233", "18/09/2023 05:00:00", 10800],
    [5, "01", "5551234", "532 111 22 33", "18/09/2023 23:50:00", 900],
    [6, "01", "5551234", "8881234", "17/09/2023 12:00:00", 30],
    [7, "31", "5551234", "8881234", "19/09/2023 10:00:00", 0],
    [8, "01", "5551234", "8881234", "19/09/2023 21:30:00", 120],
    [9, "01", "5551234", "8881234", "20/09/2023 13:00:00", 80],
    [10, "01", "5551234", "555 999 88 77", "19/09/2023 12:00:00", 20],
    [11, "01", "5551234", "5559998877", "19/09/2023 22:30:00", 150],
    [12, "01", "5551234", "555 999 88 77", "20/09/2023 09:00:00", 60],
    [13, "01", "5551234", "444 11 22", "20/09/2023 02:00:00", 10],
    [14, "01", "5551234", "4441122", "20/09/2023 14:00:00", 200],
    [15, "01", "5551234", "505 444 33 22", "18/09/2023 06:30:00", 40],
    [16, "01", "5551234", "5054443322", "21/09/2023 15:00:00", 15],
    [17, "01", "5551234", "530 777 88 99", "19/09/2023 03:15:00", 75],
    [18, "01", "5551234", "212 333 44 55", "20/09/2023 23:05:00", 130],
  ];

  function runDemo() {
    showMsg("info", "Örnek veri hazırlanıyor…");
    try {
      const ws = XLSX.utils.aoa_to_sheet(DEMO);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Kayitlar");
      processBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "ornek_veri.xlsx");
    } catch (e) { console.error(e); showMsg("error", "Örnek veri oluşturulamadı: " + esc(e.message)); }
  }

  // ---------- olaylar ----------
  document.addEventListener("DOMContentLoaded", function () {
    const dz = $("dropzone"), fi = $("fileInput");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fi.click(); });
    fi.addEventListener("change", (e) => handleFile(e.target.files[0]));
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
    dz.addEventListener("drop", (e) => { if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]); });

    document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    $("btnDemo").addEventListener("click", runDemo);
    $("btnExcel").addEventListener("click", downloadExcel);
    $("btnPdf").addEventListener("click", downloadPdf);
    $("btnCsv").addEventListener("click", downloadCsv);
    $("btnUnlock").addEventListener("click", unlock);
    $("pwInput").addEventListener("keydown", (e) => { if (e.key === "Enter") unlock(); });
    $("btnAnalyze").addEventListener("click", () => runAnalysis(true));
    $("btnRemap").addEventListener("click", showMapping);
    $("sheetSelect").addEventListener("change", function () {
      activeGrid = parseInt(this.value, 10) || 0;
      mapping = CDRCore.autoMap(grids[activeGrid].headers);
      showMapping();
    });

    // PWA: service worker + "yeni sürüm hazır" bildirimi + kurulum
    const toast = $("updateToast");
    if (toast) {
      $("btnReload").addEventListener("click", () => location.reload());
      $("btnToastClose").addEventListener("click", () => toast.classList.add("hidden"));
    }
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      const isFirstInstall = !navigator.serviceWorker.controller;
      let updateShown = false;
      const showUpdate = () => {
        if (isFirstInstall || updateShown || !toast) return;
        updateShown = true; toast.classList.remove("hidden");
      };
      navigator.serviceWorker.addEventListener("controllerchange", showUpdate);
      navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.type === "SW_UPDATED") showUpdate(); });
      const register = () => navigator.serviceWorker.register("./sw.js").then((reg) => {
        const check = () => reg.update().catch(() => {});
        check();
        document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
        setInterval(check, 60 * 60 * 1000);
      }).catch(() => {});
      window.addEventListener("load", register);
    }
    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; const b = $("btnInstall"); if (b) b.classList.remove("hidden"); });
    const ib = $("btnInstall");
    if (ib) ib.addEventListener("click", () => { if (!deferredPrompt) return; deferredPrompt.prompt(); Promise.resolve(deferredPrompt.userChoice).catch(() => {}); deferredPrompt = null; ib.classList.add("hidden"); });
    window.addEventListener("appinstalled", () => { const b = $("btnInstall"); if (b) b.classList.add("hidden"); });

    window.CDRApp = {
      processBuffer, runDemo, buildPdfDoc,
      pdfBytes: function () { if (!current) throw new Error("analiz yok"); return new Uint8Array(buildPdfDoc(current.analysis).output("arraybuffer")); },
    };
  });
})();
