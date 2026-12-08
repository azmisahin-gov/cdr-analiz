/* CDR Analiz — arayüz katmanı. Tüm işlem yerelde; ağ isteği yok. */
(function () {
  "use strict";

  let current = null; // { analysis, source }
  let pendingEnc = null; // { buf, name } — parola bekleyen şifreli dosya

  const $ = (id) => document.getElementById(id);

  function readSettings() {
    return {
      topN: Math.max(1, parseInt($("topN").value, 10) || 5),
      nightStart: $("nightStart").value || "22:00",
      nightEnd: $("nightEnd").value || "07:00",
      longSeconds: Math.max(0, parseInt($("longSeconds").value, 10) || 0),
      includeSms: $("includeSms").checked,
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

  function processBuffer(buf, name, decrypted) {
    $("pwBox").classList.add("hidden");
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
    const records = CDRCore.parseWorkbook(buf, XLSX, name);
    if (!records.length) {
      showMsg("error", "Kayıt bulunamadı. Başlık satırında <strong>Aranan</strong>, <strong>Tarih-zaman</strong> ve <strong>Süre</strong> sütunları olduğundan emin olun.");
      return;
    }
    const analysis = CDRCore.analyze(records, readSettings());
    if (!analysis.records.length) {
      showMsg("error", "Tarih/saat değerleri okunamadı. 'Tarih-zaman' sütununun biçimini kontrol edin (örn. 17/09/2023 11:40:38).");
      return;
    }
    current = { analysis, source: name };
    render(analysis);
    showMsg("info", "<strong>" + esc(name) + "</strong> işlendi — " + analysis.records.length + " kayıt. Raporu aşağıdan indirebilirsiniz.");
    $("results").classList.remove("hidden");
    switchTab("summary");
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleFile(file) {
    if (!file) return;
    showMsg("info", "Dosya okunuyor…");
    const reader = new FileReader();
    reader.onload = function () {
      try {
        processBuffer(reader.result, file.name);
      } catch (e) {
        console.error(e);
        showMsg("error", "Dosya okunamadı: " + esc(e && e.message ? e.message : e) + ". Parola korumalı olabilir; parolayı kaldırıp veya CSV olarak tekrar deneyin.");
      }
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
      const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
      processBuffer(buf, "ornek_veri.xlsx");
    } catch (e) {
      console.error(e);
      showMsg("error", "Örnek veri oluşturulamadı: " + esc(e.message));
    }
  }

  function tableHtml(records) {
    if (!records.length) return '<div class="msg info">Kayıt yok.</div>';
    let h = '<div class="table-wrap"><table><thead><tr>' +
      ["Sıra", "Tip", "Arayan", "Aranan", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?"]
        .map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>";
    records.forEach((r) => {
      h += '<tr class="' + (r.long ? "long" : "") + '">';
      h += "<td>" + esc(r.sira) + "</td>";
      h += "<td>" + esc(CDRCore.tipLabel(r.tip)) + "</td>";
      h += "<td>" + esc(r.arayan) + "</td>";
      h += "<td>" + esc(r.aranan) + "</td>";
      h += "<td>" + CDRCore.fmtDate(r.dt) + "</td>";
      h += '<td class="' + (r.night ? "night" : "") + '">' + CDRCore.fmtTime(r.dt) + "</td>";
      h += "<td>" + r.sure + "</td>";
      h += "<td>" + esc(CDRCore.rangeNote(r)) + "</td>";
      h += "<td>" + (r.night ? "Evet" : "") + "</td>";
      h += "<td>" + (r.long ? "Evet" : "") + "</td>";
      h += "</tr>";
    });
    h += "</tbody></table></div>";
    return h;
  }

  function render(a) {
    const s = a.stats;
    $("stats").innerHTML = [
      ["Toplam kayıt", s.total], ["Arama", s.calls], ["SMS", s.sms],
      ["Gece", s.night], ["Uzun (>" + a.opts.longSeconds + " sn)", s.long],
    ].map(([l, n]) => '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + "</div></div>").join("");

    // Özet tablosu
    let sum = '<div class="table-wrap"><table><thead><tr>' +
      ["#", "Numara", "Arama", "Toplam Sn", "Gece", "Uzun", "İlk", "Son"].map((c) => "<th>" + c + "</th>").join("") +
      "</tr></thead><tbody>";
    a.tops.forEach((t, i) => {
      sum += "<tr><td>" + (i + 1) + "</td><td>" + esc(t.key) + "</td><td>" + t.count + "</td><td>" + t.totalSec +
        "</td><td>" + t.night + "</td><td>" + t.long + "</td><td>" + CDRCore.fmtDate(t.first) + " " + CDRCore.fmtTime(t.first).slice(0, 5) +
        "</td><td>" + CDRCore.fmtDate(t.last) + " " + CDRCore.fmtTime(t.last).slice(0, 5) + "</td></tr>";
    });
    sum += "</tbody></table></div>";
    $("panel-summary").innerHTML = sum;

    // En çok konuşulan blokları
    let tops = "";
    a.tops.forEach((t, i) => {
      const sub = a.records.filter((r) => r.numKey === t.key);
      const nCall = sub.filter((r) => r.tip === "01").length;
      tops += '<div class="num-block"><p class="num-title">' + (i + 1) + ") " + esc(t.key) + " — " + nCall + " arama, " + sub.length + " kayıt</p>" + tableHtml(sub) + "</div>";
    });
    $("panel-tops").innerHTML = tops || '<div class="msg info">Numara yok.</div>';

    $("panel-other").innerHTML = tableHtml(a.other);
    $("panel-all").innerHTML = tableHtml(a.records);

    $("panel-report").innerHTML = '<pre class="report">' + esc(CDRCore.reportText(a)) + "</pre>";
  }

  function switchTab(name) {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    document.querySelectorAll(".panel").forEach((p) => p.classList.add("hidden"));
    const panel = $("panel-" + name);
    if (panel) panel.classList.remove("hidden");
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadExcel() {
    if (!current) return;
    const btn = $("btnExcel");
    btn.disabled = true;
    try {
      const wb = CDRCore.buildWorkbook(current.analysis, ExcelJS, { source: current.source });
      wb.xlsx.writeBuffer().then((buf) => {
        download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "CDR_Analiz_Raporu.xlsx");
        btn.disabled = false;
      }).catch((e) => { console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false; });
    } catch (e) {
      console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false;
    }
  }

  function downloadCsv() {
    if (!current) return;
    const csv = CDRCore.toCSV(current.analysis);
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), "CDR_Analiz_Kayitlar.csv");
  }

  // --- olay bağlama
  document.addEventListener("DOMContentLoaded", function () {
    const dz = $("dropzone");
    const fi = $("fileInput");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fi.click(); });
    fi.addEventListener("change", (e) => handleFile(e.target.files[0]));
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
    dz.addEventListener("drop", (e) => { if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]); });

    document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    $("btnDemo").addEventListener("click", runDemo);
    $("btnExcel").addEventListener("click", downloadExcel);
    $("btnCsv").addEventListener("click", downloadCsv);
    $("btnUnlock").addEventListener("click", unlock);
    $("pwInput").addEventListener("keydown", (e) => { if (e.key === "Enter") unlock(); });

    // PWA: service worker + kurulum
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
    }
    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const b = $("btnInstall");
      if (b) b.classList.remove("hidden");
    });
    const ib = $("btnInstall");
    if (ib) ib.addEventListener("click", () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      Promise.resolve(deferredPrompt.userChoice).catch(() => {});
      deferredPrompt = null;
      ib.classList.add("hidden");
    });
    window.addEventListener("appinstalled", () => { const b = $("btnInstall"); if (b) b.classList.add("hidden"); });

    // Test/entegrasyon için küçük köprü (veri dışarı çıkmaz)
    window.CDRApp = { processBuffer, runDemo };
  });
})();
