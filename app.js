/* CDR / HTS Analiz — arayüz katmanı (v2). Tüm işlem yerelde; ağ isteği yok. */
(function () {
  "use strict";

  const VERSION = (typeof window !== "undefined" && window.CDR_VERSION) || "?";

  let current = null;      // { analysis, source }
  let pendingEnc = null;   // { buf, name }
  let grids = null;        // readGrids sonucu
  let activeGrid = 0;
  let mapping = null;
  let pendingSources = null;
  let pendingBatch = null;
  let currentCaseId = null;
  let activeFiles = [];
  let lastProfile = "";
  let logoData = null;
  let pendingPdf = null;

  const $ = (id) => document.getElementById(id);

  const WS_DB = "cdr-analiz-workspace", WS_STORE = "last", CASES_STORE = "cases";
  let storageWarned = false;
  function storageFailed(err) {
    console.error("Depolama hatası:", err);
    setStatus("Dava kaydedilemedi");
    if (storageWarned) return;
    storageWarned = true;
    alert(CDRCore.storageErrorText(err));
  }
  function wsOpen() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error("IndexedDB desteklenmiyor")); return; }
      const req = indexedDB.open(WS_DB, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WS_STORE)) db.createObjectStore(WS_STORE);
        if (!db.objectStoreNames.contains(CASES_STORE)) db.createObjectStore(CASES_STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function wsPut(value) {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(WS_STORE, "readwrite");
      tx.objectStore(WS_STORE).put(value, "last");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }
  function wsGet() {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(WS_STORE, "readonly");
      const req = tx.objectStore(WS_STORE).get("last");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    }));
  }
  function wsClear() {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(WS_STORE, "readwrite");
      tx.objectStore(WS_STORE).delete("last");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }
  function casePut(obj) {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(CASES_STORE, "readwrite");
      tx.objectStore(CASES_STORE).put(obj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }
  function caseGet(id) {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(CASES_STORE, "readonly");
      const req = tx.objectStore(CASES_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    }));
  }
  function caseAll() {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(CASES_STORE, "readonly");
      const req = tx.objectStore(CASES_STORE).getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
      req.onerror = () => reject(req.error);
    }));
  }
  function caseDel(id) {
    return wsOpen().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(CASES_STORE, "readwrite");
      tx.objectStore(CASES_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }
  function saveWorkspace(items) {
    try {
      const files = (items || []).filter((it) => it && it.buf).map((it) => ({ name: it.name, buf: it.buf }));
      if (!files.length) return;
      wsPut({ files: files, savedAt: Date.now() }).catch(storageFailed);
    } catch (e) { storageFailed(e); }
  }
  async function saveWorkspaceMeta(sources) {
    try {
      const rec = await wsGet();
      if (!rec) return;
      rec.sources = (sources || []).map((s) => ({ name: s.name, operator: s.operator || "", line: s.line || "" }));
      rec.savedAt = Date.now();
      await wsPut(rec);
    } catch (e) { storageFailed(e); }
  }

  function currentReportInfo() {
    const s = readSettings();
    return {
      caseName: s.caseName, courtName: s.courtName, caseNo: s.caseNo,
      expertName: s.expertName, assignmentDate: s.assignmentDate,
      subjectLine: s.subjectLine, subjectOperator: s.subjectOperator,
      courtQuestions: s.courtQuestions,
    };
  }
  function defaultCaseName(info) {
    return (info && info.caseName) || (info && info.caseNo) || (info && info.courtName) || ("Dava " + new Date().toLocaleDateString("tr-TR"));
  }
  function applyReportInfo(info) {
    info = info || {};
    const set = (id, v) => { const el = $(id); if (el) el.value = v == null ? "" : v; };
    set("caseName", info.caseName || "");
    set("courtName", info.courtName || "");
    set("caseNo", info.caseNo || "");
    set("expertName", info.expertName || "");
    set("assignmentDate", info.assignmentDate || "");
    set("subjectLine", info.subjectLine || "");
    set("subjectOperator", info.subjectOperator || "");
    set("courtQuestions", info.courtQuestions || "");
  }
  function ensureCase(files) {
    if (currentCaseId) return Promise.resolve(currentCaseId);
    const info = currentReportInfo();
    const now = Date.now();
    currentCaseId = "case-" + now.toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    const obj = { id: currentCaseId, name: defaultCaseName(info), files: files || [], sources: [], reportInfo: info, createdAt: now, updatedAt: now };
    return casePut(obj).then(() => { renderCaseList(); return currentCaseId; }).catch((e) => { storageFailed(e); return currentCaseId; });
  }
  function saveCurrentCase(sources) {
    if (!currentCaseId) return ensureCase(activeFiles);
    const info = currentReportInfo();
    return caseGet(currentCaseId).then((existing) => {
      const now = Date.now();
      const srcs = (sources || (current && current.sources) || (existing && existing.sources) || []).map((s) => ({ name: s.name, operator: s.operator || "", line: s.line || "" }));
      const obj = {
        id: currentCaseId,
        name: defaultCaseName(info),
        files: activeFiles && activeFiles.length ? activeFiles : ((existing && existing.files) || []),
        sources: srcs,
        reportInfo: info,
        createdAt: (existing && existing.createdAt) || now,
        updatedAt: now,
      };
      return casePut(obj).then(() => { renderCaseList(); });
    }).catch(storageFailed);
  }
  function renderCaseList() {
    caseAll().then((cases) => {
      const panel = $("casePanel"), list = $("caseList");
      if (!panel || !list) return;
      $("caseCount").textContent = cases.length ? "(" + cases.length + ")" : "";
      if (!cases.length) { panel.classList.add("hidden"); return; }
      panel.classList.remove("hidden");
      list.innerHTML = cases.map((c) => {
        const d = new Date(c.updatedAt || c.createdAt || Date.now());
        return '<div class="case-row"><div><div class="case-name">' + esc(c.name || c.id) + '</div>' +
          '<div class="case-meta">' + ((c.files || []).length) + ' dosya · ' + esc(d.toLocaleString("tr-TR")) + (currentCaseId === c.id ? ' · <b>açık</b>' : '') + '</div></div>' +
          '<div class="case-btns"><button class="btn btn-ghost btn-sm" type="button" data-case-open="' + esc(c.id) + '">Aç</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-case-del="' + esc(c.id) + '">Sil</button></div></div>';
      }).join("");
      list.querySelectorAll("[data-case-open]").forEach((b) => b.addEventListener("click", () => openCase(b.dataset.caseOpen)));
      list.querySelectorAll("[data-case-del]").forEach((b) => b.addEventListener("click", () => deleteCase(b.dataset.caseDel)));
    }).catch(() => {});
  }
  function openCase(id) {
    caseGet(id).then((c) => {
      if (!c || !c.files || !c.files.length) { showMsg("info", "Bu davada dosya yok."); return; }
      currentCaseId = c.id;
      activeFiles = c.files;
      applyReportInfo(c.reportInfo || { caseName: c.name });
      processBatch(c.files.map((f) => ({ name: f.name, buf: f.buf })), c.sources || []);
      renderCaseList();
    }).catch(() => showMsg("error", "Dava açılamadı."));
  }
  function deleteCase(id) {
    if (!confirm("Bu dava ve içindeki dosyalar silinsin mi?")) return;
    caseDel(id).then(() => {
      if (currentCaseId === id) { currentCaseId = null; activeFiles = []; current = null; }
      renderCaseList();
    }).catch(() => showMsg("error", "Dava silinemedi."));
  }
  function newCase() {
    currentCaseId = null;
    activeFiles = [];
    current = null;
    pendingBatch = null;
    const review = $("batchReview"); if (review) review.classList.add("hidden");
    const ws = $("workspaceBanner"); if (ws) ws.classList.add("hidden");
    applyReportInfo({});
    const fi = $("fileInput"); if (fi) fi.value = "";
    showScreen("upload");
    setStep(1);
    renderCaseList();
    showMsg("info", "Yeni dava başlatıldı. Dosyaları yükleyin.");
  }
  function initCases() {
    caseAll().then(async (cases) => {
      if (!cases.length) {
        const last = await wsGet();
        if (last && last.files && last.files.length) {
          const now = Date.now();
          await casePut({ id: "migrated-" + now.toString(36), name: "Önceki çalışma", files: last.files, sources: last.sources || [], reportInfo: {}, createdAt: last.savedAt || now, updatedAt: last.savedAt || now });
        }
      }
      renderCaseList();
    }).catch((e) => { storageFailed(e); renderCaseList(); });
  }
  function showWorkspaceBanner(rec) {
    const el = $("workspaceBanner");
    if (!el) return;
    if (!rec || !rec.files || !rec.files.length) { el.classList.add("hidden"); return; }
    const d = new Date(rec.savedAt || Date.now());
    el.classList.remove("hidden");
    el.innerHTML = '<div><b>Son çalışma:</b> ' + rec.files.length + ' dosya · ' + esc(d.toLocaleString("tr-TR")) +
      '<br><span class="hint">Dosyalar bu cihazda saklandı; tekrar yüklemek zorunda değilsiniz.</span></div>' +
      '<div class="ws-actions"><button id="btnRestoreWorkspace" class="btn btn-primary btn-sm" type="button">Geri yükle</button>' +
      '<button id="btnClearWorkspace" class="btn btn-ghost btn-sm" type="button">Sil</button></div>';
    const restore = $("btnRestoreWorkspace"), clear = $("btnClearWorkspace");
    if (restore) restore.addEventListener("click", () => {
      el.classList.add("hidden");
      processBatch(rec.files.map((f) => ({ name: f.name, buf: f.buf })), rec.sources || []);
    });
    if (clear) clear.addEventListener("click", () => {
      wsClear().finally(() => { el.classList.add("hidden"); });
    });
  }

  // Küçük satır içi simgeler (emoji yazı tipi gerektirmez)
  const SVG = (paths, size) => '<svg viewBox="0 0 24 24" width="' + (size || 15) + '" height="' + (size || 15) +
    '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  const ICON = {
    sliders: SVG('<path d="M4 7h9M17 7h3M4 17h4M12 17h8"/><circle cx="15" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    sun: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>'),
    moon: SVG('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z"/>'),
    check: SVG('<path d="M4 12l5 5L20 6"/>', 15),
    alert: SVG('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>', 15),
  };
  const VIRTUAL_MIN = 300;  // bu satır sayısından sonra tablo sanallaştırılır
  const NIGHT_COL = 8;     // DISPLAY_COLS içinde "Saat" indeksi
  const PDF_COLS = ["Sıra", "Tip", "Yön", "Karşı", "Operatör", "Tarih", "Saat", "Süre(sn)", "Aralık", "Gece?", "Uzun?"];
  const PDF_NIGHT_COL = 6;

  // ---------- ayrıştırma işçisi (ana iş parçacığını kilitlemez) ----------
  let parserWorker = null, workerSeq = 0;

  function getParser() {
    if (parserWorker) return parserWorker;
    if (typeof Worker === "undefined" || location.protocol === "file:") return null;
    try { parserWorker = new Worker("cdr-worker.js"); } catch (e) { parserWorker = null; }
    return parserWorker;
  }

  function readGridsAsync(buf, name) {
    const w = getParser();
    if (!w) return Promise.resolve().then(() => CDRCore.readGrids(buf, XLSX, name));
    return new Promise((resolve, reject) => {
      const id = ++workerSeq;
      const done = (fn, val) => {
        w.removeEventListener("message", onMsg);
        w.removeEventListener("error", onErr);
        fn(val);
      };
      const onMsg = (e) => {
        if (!e.data || e.data.id !== id) return;
        done(e.data.ok ? resolve : reject, e.data.ok ? e.data.grids : new Error(e.data.error));
      };
      const onErr = (ev) => {
        parserWorker = null;
        try { w.terminate(); } catch (e) {}
        done(reject, new Error((ev && ev.message) || "İşçi iş parçacığı hatası"));
      };
      w.addEventListener("message", onMsg);
      w.addEventListener("error", onErr);
      w.postMessage({ id: id, type: "parse", buf: buf, name: name });
    });
  }

  function readSettings() {
    return {
      topN: Math.max(1, parseInt($("topN").value, 10) || 5),
      nightStart: $("nightStart").value || "22:00",
      nightEnd: $("nightEnd").value || "07:00",
      longSeconds: Math.max(0, parseInt($("longSeconds").value, 10) || 0),
      includeSms: $("includeSms").checked,
      onlyHighlighted: $("onlyHighlighted").checked,
      dateFrom: $("dateFrom") ? $("dateFrom").value : "",
      dateTo: $("dateTo") ? $("dateTo").value : "",
      filterNumber: $("filterNumber") ? $("filterNumber").value : "",
      numberA: $("numberA") ? $("numberA").value : "",
      numberB: $("numberB") ? $("numberB").value : "",
      courtName: $("courtName") ? $("courtName").value.trim() : "",
      caseName: $("caseName") ? $("caseName").value.trim() : "",
      caseNo: $("caseNo") ? $("caseNo").value.trim() : "",
      expertName: $("expertName") ? $("expertName").value.trim() : "",
      assignmentDate: $("assignmentDate") ? $("assignmentDate").value : "",
      subjectLine: $("subjectLine") ? $("subjectLine").value.trim() : "",
      subjectOperator: $("subjectOperator") ? $("subjectOperator").value.trim() : "",
      courtQuestions: $("courtQuestions") ? $("courtQuestions").value.trim() : "",
    };
  }

  function readFileItem(file) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve({ name: file.name, buf: r.result });
      r.onerror = () => resolve({ name: file.name, buf: null });
      r.readAsArrayBuffer(file);
    });
  }

  function sourceSummary(recs) {
    const m = new Map();
    recs.forEach((r) => {
      const key = r.source || "—";
      if (!m.has(key)) m.set(key, { name: key, count: 0, first: r.dt, last: r.dt, operator: "", line: "" });
      const s = m.get(key);
      s.count += 1;
      if (r.dt < s.first) s.first = r.dt;
      if (r.dt > s.last) s.last = r.dt;
    });
    return Array.from(m.values()).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }

  function syncSourceOperators() {
    if (!current) return;
    const sources = current.sources || [];
    const map = new Map(sources.map((s) => [s.name, s.operator || ""]));
    (current.analysis.records || []).forEach((r) => {
      r.sourceOperator = map.has(r.source) ? (map.get(r.source) || "") : (sources.length === 1 ? (sources[0].operator || "") : "");
    });
  }

  function renderSources() {
    const panel = $("sourcePanel");
    if (!panel) return;
    const sources = (current && current.sources) || [];
    if (!sources.length) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    const dataCount = sources.filter((s) => s.kind !== "info").length;
    const infoCount = sources.filter((s) => s.kind === "info").length;
    const sum = panel.querySelector("summary");
    if (sum) sum.textContent = "Kaynaklar ve operatörler (" + dataCount + " veri" + (infoCount ? ", " + infoCount + " bilgi" : "") + ")";
    $("sourceRows").innerHTML = sources.map((s, i) =>
      '<div class="source-row"><span class="source-name">' + esc(s.name) + '</span>' +
      '<label>Operatör <select data-src-op="' + i + '">' + operatorOptions(s.operator) + '</select></label>' +
      '<label>Telefon <input type="text" data-src-line="' + i + '" value="' + esc(s.line || "") + '" placeholder="Örn. 5321112233"></label>' +
      '<span class="source-meta">' + (s.kind === "info" ? "Bilgi dosyası (analiz edilmedi)" : (s.count || 0) + ' kayıt') + '</span></div>'
    ).join("");
    $("sourceRows").querySelectorAll("[data-src-op]").forEach((el) => {
      el.addEventListener("change", () => {
        const i = parseInt(el.dataset.srcOp, 10);
        if (current && current.sources[i]) {
          current.sources[i].operator = el.value.trim();
          syncSourceOperators();
        }
      });
    });
    $("sourceRows").querySelectorAll("[data-src-line]").forEach((el) => {
      el.addEventListener("input", () => {
        const i = parseInt(el.dataset.srcLine, 10);
        if (current && current.sources[i]) current.sources[i].line = el.value.trim();
      });
    });
  }

  // ---- eşleme hatırlama (localStorage) ----
  function sigOf(headers) { return (headers || []).map(CDRCore.normalizeText).join("|"); }
  function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i); return (h >>> 0).toString(36); }
  function mapKey(headers) { return "cdr_map_" + hashStr(sigOf(headers)); }
  function loadMapping(headers) { try { const v = localStorage.getItem(mapKey(headers)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function saveMapping(headers, m) { try { localStorage.setItem(mapKey(headers), JSON.stringify(m)); } catch (e) {} }

  function showMsg(type, text) {
    const el = $("message");
    el.innerHTML = text ? '<div class="msg ' + type + '">' + text + "</div>" : "";
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function operatorOptions(value) {
    const list = ["", "Turkcell", "Vodafone", "Türk Telekom", "Diğer"];
    if (value && list.indexOf(value) < 0) list.push(value);
    return list.map((o) => '<option value="' + esc(o) + '"' + (o === (value || "") ? " selected" : "") + ">" + (o || "— seç —") + "</option>").join("");
  }

  function describeMapping(headers, m) {
    const parts = [];
    ["datetime", "date", "time", "duration", "contact", "caller", "called", "type"].forEach((f) => {
      if (m[f] != null && headers[m[f]]) parts.push(CDRCore.FIELD_LABELS[f].split(" ")[0] + "=" + headers[m[f]]);
    });
    return parts.join(", ");
  }

  // ---------- dosya işleme ----------
  function processGrids(gs, name, sources) {
    grids = gs;
    activeGrid = 0;
    pendingSources = sources || null;
    const savedMap = loadMapping(grids[0].headers);
    mapping = (savedMap && CDRCore.isMappingComplete(savedMap)) ? savedMap : CDRCore.autoMap(grids[0].headers);
    current = null;
    showScreen("upload");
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

  // Sayfa satırlarını (x-koordinatlı hücreler) ortak ızgaraya çevirir.
  function buildRowsFromPages(pages) {
    let header = null, bestCnt = 0;
    pages.forEach((lines) => lines.forEach((line) => {
      const m = CDRCore.autoMap(line.cells.map((c) => c.s));
      const cnt = Object.keys(m).filter((k) => m[k] != null).length;
      if (cnt > bestCnt) { bestCnt = cnt; header = line; }
    }));
    const alignRow = (line, bins) => {
      const row = new Array(bins.length).fill("");
      line.cells.forEach((c) => {
        let bi = -1, bd = 1e9;
        bins.forEach((b, i) => { const d = Math.abs(b - c.x0); if (d < bd) { bd = d; bi = i; } });
        if (bi >= 0 && bd <= 30) row[bi] = row[bi] ? row[bi] + " " + c.s : c.s;
      });
      return row;
    };
    if (header && bestCnt >= 2) {
      const bins = header.cells.map((c) => c.x0);
      const out = [header.cells.map((c) => c.s)];
      const dateRe = /(\d{1,2}[./]\d{1,2}[./]\d{2,4})|(\d{4}-\d{1,2}-\d{1,2})/;
      pages.forEach((lines) => lines.forEach((line) => {
        if (line === header) return;
        const aligned = alignRow(line, bins);
        if (dateRe.test(aligned.join(" "))) out.push(aligned);
      }));
      return out;
    }
    const out = [];
    pages.forEach((lines) => lines.forEach((line) => { if (line.cells.length) out.push(line.cells.map((c) => c.s)); }));
    return out;
  }

  // Dijital PDF'ten satır/hücre çıkarımı (pdf.js). Taranmış PDF'te metin katmanı olmaz.
  async function extractPdfRows(buf) {
    const pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) throw new Error("PDF okuyucu yüklenemedi");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const pages = [];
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
        rowsMap.get(key).push({ x0: it.transform[4], x1: it.transform[4] + (it.width || 0), s: it.str });
      });
      const ys = Array.from(rowsMap.keys()).sort((a, b) => b - a);
      const lines = ys.map((y) => {
        const arr = rowsMap.get(y).sort((a, b) => a.x0 - b.x0);
        const cells = [];
        let cur = null;
        arr.forEach((it) => {
          if (cur && it.x0 - cur.x1 <= 8) { cur.s += " " + it.s; cur.x1 = it.x1; }
          else { if (cur) cells.push(cur); cur = { x0: it.x0, x1: it.x1, s: it.s }; }
        });
        if (cur) cells.push(cur);
        return { y, cells };
      });
      pages.push(lines);
    }
    return buildRowsFromPages(pages);
  }

  // ---------- OCR (taranmış PDF) ----------
  let tesseractPromise = null, tesseractWorker = null;
  function ensureTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractPromise) return tesseractPromise;
    tesseractPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/tesseract/tesseract.min.js";
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => reject(new Error("Tesseract yüklenemedi"));
      document.head.appendChild(s);
    });
    return tesseractPromise;
  }
  async function getOcrWorker(onLog) {
    const T = await ensureTesseract();
    if (tesseractWorker) return tesseractWorker;
    tesseractWorker = await T.createWorker("tur", 1, {
      workerPath: "vendor/tesseract/worker.min.js",
      corePath: "vendor/tesseract-core",
      langPath: "vendor/tesseract-lang",
      logger: (m) => { if (onLog && m && m.status) onLog(m); },
    });
    try { await tesseractWorker.setParameters({ tessedit_pageseg_mode: "3" }); } catch (e) {}
    return tesseractWorker;
  }
  function linesFromTsv(tsv) {
    const map = new Map();
    const rows = String(tsv || "").split(/\r?\n/);
    for (let i = 1; i < rows.length; i++) {
      const c = rows[i].split("\t");
      if (c.length < 12 || c[0] !== "5") continue;
      const text = c[11];
      if (!text || !text.trim()) continue;
      const key = c[2] + "-" + c[3] + "-" + c[4];
      const left = parseFloat(c[6]) || 0, width = parseFloat(c[8]) || 0, top = parseFloat(c[7]) || 0;
      if (!map.has(key)) map.set(key, { top, cells: [] });
      const line = map.get(key);
      line.top = Math.min(line.top, top);
      line.cells.push({ x0: left, x1: left + width, s: text });
    }
    const lines = Array.from(map.values()).sort((a, b) => a.top - b.top);
    lines.forEach((line) => {
      line.cells.sort((a, b) => a.x0 - b.x0);
      const cells = [];
      let cur = null;
      line.cells.forEach((w) => {
        if (cur && w.x0 - cur.x1 <= 18) { cur.s += " " + w.s; cur.x1 = w.x1; }
        else { if (cur) cells.push(cur); cur = { x0: w.x0, x1: w.x1, s: w.s }; }
      });
      if (cur) cells.push(cur);
      line.cells = cells;
    });
    return lines;
  }
  async function ocrPdf(buf, name) {
    showMsg("info", "OCR hazırlanıyor… İlk seferde dil/veri yüklemesi 10–30 sn sürebilir. (Yalnızca bu cihazda)");
    try {
      const pdfjsLib = window.pdfjsLib;
      pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js";
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
      const worker = await getOcrWorker((m) => { if (m.status) showMsg("info", "OCR: " + esc(m.status) + (m.progress ? " (" + Math.round(m.progress * 100) + "%)" : "")); });
      const pages = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        showMsg("info", "OCR: sayfa " + p + "/" + pdf.numPages + " işleniyor…");
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 4 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        const res = await worker.recognize(canvas, {}, { tsv: true });
        pages.push(linesFromTsv(res.data.tsv || ""));
      }
      const rows = buildRowsFromPages(pages);
      window.__lastOcrRows = rows;
      const g = CDRCore.readGridFromRows(rows, name + " (OCR)");
      if (!g) { showMsg("error", "OCR'dan tablo çıkarılamadı. Görüntü kalitesi düşük olabilir; Excel/CSV deneyin."); return; }
      processGrids([g], name + " (OCR)");
      showMsg("info", "OCR tamamlandı. <b>OCR hata yapabilir</b> — lütfen <b>Doğrulama</b> sekmesinden kontrol edin.");
    } catch (e) {
      console.error(e);
      showMsg("error", "OCR başarısız: " + esc(e && e.message ? e.message : e) + " (Taranmış PDF için Excel/CSV en sağlıklısıdır.)");
    }
  }
  async function handlePdf(buf, name) {
    showMsg("info", "PDF okunuyor… (yalnızca bu cihazda)");
    try {
      const rows = await extractPdfRows(buf);
      const totalChars = rows.reduce((n, r) => n + r.join("").length, 0);
      if (!rows.length || totalChars < 20) {
        pendingPdf = { buf, name };
        showMsg("info", "Bu PDF'te metin katmanı yok (taranmış/görüntü olabilir). <button id=\"btnOcr\" class=\"btn-primary btn-sm\" style=\"margin-top:8px\">🔎 OCR ile okumayı dene</button><br><span style=\"font-size:.85em;color:var(--muted)\">OCR yavaştır ve hata yapabilir; sonucu <b>Doğrulama</b> sekmesinden kontrol edin. En sağlıklısı operatörden Excel/CSV istemektir.</span>");
        const b = $("btnOcr");
        if (b) b.addEventListener("click", () => { if (pendingPdf) ocrPdf(pendingPdf.buf, pendingPdf.name); });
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
    pendingPdf = null;
    if (!decrypted && CDRCore.looksEncrypted(buf)) {
      if (typeof OfficeCrypto === "undefined") {
        showMsg("error", "Dosya parola korumalı ama çözücü yüklenemedi. Sayfayı yenileyip tekrar deneyin.");
        return;
      }
      pendingEnc = { buf, name };
      $("pwInput").value = "";
      $("pwBox").classList.remove("hidden");
      showScreen("upload");
      showMsg("info", "Dosya <strong>parola korumalı</strong>. Lütfen aşağıya parolayı girin.");
      $("pwInput").focus();
      return;
    }

    if (isPdf(buf)) { handlePdf(buf, name); return; }

    showMsg("info", "<strong>" + esc(name) + "</strong> okunuyor… (dosya bu cihazda işleniyor)");
    readGridsAsync(buf, name).then((gs) => {
      if (!gs || !gs.length) {
        showMsg("error", "Kayıt bulunamadı. Başlık satırında Tarih/Saat, Süre ve numara sütunları olduğundan emin olun. Gerekirse <strong>Sütunları düzenle</strong> ile eşleyin.");
        return;
      }
      processGrids(gs, name);
    }).catch((e) => {
      console.error(e);
      showMsg("error", "Dosya okunamadı: " + esc(e && e.message ? e.message : e) + ". Parola korumalı olabilir; parolayı kaldırıp veya CSV olarak tekrar deneyin.");
    });
  }

  function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const review = $("batchReview");
    if (review) review.classList.add("hidden");
    const ws = $("workspaceBanner");
    if (ws) ws.classList.add("hidden");
    pendingBatch = null;
    if (files.length === 1) { handleOneFile(files[0]); return; }
    showMsg("info", files.length + " dosya okunuyor…");
    Promise.all(files.map(readFileItem)).then((items) => {
      const valid = items.filter((it) => it.buf);
      if (!valid.length) { showMsg("error", "Dosyalar okunamadı."); return; }
      activeFiles = valid.map((it) => ({ name: it.name, buf: it.buf }));
      saveWorkspace(valid);
      saveCurrentCase();
      processBatch(valid);
    });
  }

  function handleOneFile(file) {
    showMsg("info", "Dosya okunuyor…");
    readFileItem(file).then((it) => {
      if (!it.buf) { showMsg("error", "Dosya okunamadı."); return; }
      activeFiles = [{ name: it.name, buf: it.buf }];
      saveWorkspace([it]);
      saveCurrentCase();
      try { processBuffer(it.buf, it.name); }
      catch (e) { console.error(e); showMsg("error", "Dosya okunamadı: " + esc(e.message)); }
    });
  }

  function askPassword(buf, name) {
    return new Promise((resolve, reject) => {
      pendingEnc = { buf: buf, name: name, resolve: resolve, reject: reject };
      $("pwInput").value = "";
      $("pwBox").classList.remove("hidden");
      showScreen("upload");
      showMsg("info", "<strong>" + esc(name) + "</strong> parola korumalı. Lütfen parolayı girip <b>Kilidi aç</b>'a basın.");
      $("pwInput").focus();
    });
  }

  async function parseFileForBatch(item, opts) {
    let buf = item.buf;
    const label = item.label || item.name;
    try {
      if (CDRCore.looksEncrypted(buf)) buf = await askPassword(buf, label);
    } catch (e) {
      return { name: label, status: "skipped", reason: "Parola girilmediği için atlandı." };
    }
    if (isPdf(buf)) {
      let rows;
      try { rows = await extractPdfRows(buf); }
      catch (e) {
        return { name: label, status: "error", reason: "PDF okunamadı: " + ((e && e.message) || e) };
      }
      const totalChars = rows.reduce((n, r) => n + r.join("").length, 0);
      if (!rows.length || totalChars < 20) {
        return { name: label, status: "info", reason: "Metin katmanı yok/taranmış PDF; bilgi dosyası olarak eklendi." };
      }
      const g = CDRCore.readGridFromRows(rows, label);
      if (!g) return { name: label, status: "info", reason: "CDR tablosu bulunamadı; bilgi/üst yazı dosyası." };
      const m = loadMapping(g.headers) || CDRCore.autoMap(g.headers);
      if (!CDRCore.isMappingComplete(m)) {
        return { name: label, status: "info", reason: "CDR sütunları tanınamadı; bilgi/üst yazı dosyası." };
      }
      const built = CDRCore.buildRecords(g, m, opts);
      if (!built.records.length) return { name: label, status: "info", reason: "Tarih okunamadı; bilgi dosyası." };
      return { name: label, sourceName: g.name, status: "data", records: built.records, own: built.own, reason: "" };
    }
    let gs;
    try { gs = await readGridsAsync(buf, label); }
    catch (e) { return { name: label, status: "error", reason: "Dosya okunamadı: " + ((e && e.message) || e) }; }
    if (!gs || !gs.length) return { name: label, status: "info", reason: "Veri sayfası bulunamadı; bilgi dosyası." };
    for (const g of gs) {
      const m = loadMapping(g.headers) || CDRCore.autoMap(g.headers);
      if (!CDRCore.isMappingComplete(m)) continue;
      const built = CDRCore.buildRecords(g, m, opts);
      if (!built.records.length) continue;
      return { name: label, sourceName: g.name, status: "data", records: built.records, own: built.own, reason: "" };
    }
    return { name: label, status: "info", reason: "CDR sütunları tanınamadı; bilgi dosyası." };
  }

  function processBatch(items, metaSources) {
    const opts = readSettings();
    const results = [];
    // Aynı adlı dosyalar tek kaynakta birleşmesin: a.csv, a.csv (2) ...
    const labels = CDRCore.uniqueLabels(items.map((it) => it.name));
    (async () => {
      for (let i = 0; i < items.length; i++) {
        const item = Object.assign({}, items[i], { label: labels[i] });
        showMsg("info", "Dosyalar işleniyor… " + (results.length + 1) + "/" + items.length + " · " + esc(item.label));
        let res;
        try { res = await parseFileForBatch(item, opts); }
        catch (e) { res = { name: item.label, status: "error", reason: (e && e.message) || String(e) }; }
        results.push(res);
      }
      renderBatchReview(results, opts, metaSources);
    })();
  }

  function renderBatchReview(results, opts, metaSources) {
    pendingBatch = { results: results, opts: opts };
    const data = results.filter((r) => r.status === "data");
    const infos = results.filter((r) => r.status === "info");
    const errors = results.filter((r) => r.status === "error" || r.status === "skipped");
    const metaMap = new Map((metaSources || []).map((s) => [s.name, s]));
    const panel = $("batchReview");
    if (!panel) return;
    panel.classList.remove("hidden");
    $("batchCount").textContent = data.length + " veri" + (infos.length ? ", " + infos.length + " bilgi" : "") + (errors.length ? ", " + errors.length + " okunamayan" : "");
    $("batchRows").innerHTML = results.map((r, i) => {
      const kind = r.status === "data" ? "Veri" : r.status === "info" ? "Bilgi" : "Hata";
      const cls = r.status === "data" ? "" : r.status === "info" ? "info" : "error";
      const checked = r.status === "data" ? " checked" : "";
      const meta = r.status === "data" ? (r.records.length + " kayıt") : (r.reason || r.status);
      const saved = metaMap.get(r.sourceName) || metaMap.get(r.name) || {};
      return '<div class="batch-row" data-batch-row="' + i + '">' +
        '<label class="batch-check"><input type="checkbox" data-batch-pick="' + i + '"' + checked + "> " + kind + "</label>" +
        '<span class="batch-name">' + esc(r.name) + "</span>" +
        '<span class="batch-type ' + cls + '">' + kind + "</span>" +
        '<label>Operatör <select data-batch-op="' + i + '">' + operatorOptions(saved.operator || "") + '</select></label>' +
        '<label>Telefon <input type="text" data-batch-line="' + i + '" value="' + esc(saved.line || "") + '" placeholder="Örn. 5321112233"></label>' +
        '<span class="batch-meta">' + esc(meta) + "</span></div>";
    }).join("");
    showScreen("upload");
    panel.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function applyBatch() {
    if (!pendingBatch) return;
    const results = pendingBatch.results;
    const opts = pendingBatch.opts;
    const picked = [];
    const sources = [];
    results.forEach((r, i) => {
      const chk = document.querySelector('[data-batch-pick="' + i + '"]');
      if (!chk || !chk.checked) return;
      if (r.status !== "data" && r.status !== "info") return;
      const opEl = document.querySelector('[data-batch-op="' + i + '"]');
      const lineEl = document.querySelector('[data-batch-line="' + i + '"]');
      const operator = opEl ? opEl.value.trim() : "";
      const line = lineEl ? lineEl.value.trim() : "";
      picked.push(r);
      if (r.status === "data") {
        sources.push({ name: r.sourceName || r.name, operator: operator, line: line, count: r.records.length, first: r.records[0].dt, last: r.records[r.records.length - 1].dt, kind: "data" });
      } else {
        sources.push({ name: r.name, operator: operator, line: line, count: 0, first: null, last: null, kind: "info", note: r.reason || "" });
      }
    });
    if (!picked.some((r) => r.status === "data")) {
      showMsg("error", "En az bir veri dosyası seçmelisiniz.");
      return;
    }
    $("batchReview").classList.add("hidden");
    pendingBatch = null;
    saveWorkspaceMeta(sources);
    saveCurrentCase(sources);
    finishBatch(picked, opts, sources);
  }

  function cancelBatch() {
    pendingBatch = null;
    const panel = $("batchReview");
    if (panel) panel.classList.add("hidden");
    showMsg("info", "Dosya seçimi iptal edildi. Yeni dosya seçebilirsiniz.");
  }

  function finishBatch(results, opts, sourcesOverride) {
    const data = results.filter((r) => r.status === "data" && r.records && r.records.length);
    const info = results.filter((r) => r.status === "info");
    if (!data.length) {
      const detail = results.map((r) => r.name + ": " + (r.reason || r.status)).join("<br>");
      showMsg("error", "Veri dosyası bulunamadı.<br>" + detail);
      return;
    }
    let recs = [], own = null;
    data.forEach((r) => { if (!own && r.own) own = r.own; recs = recs.concat(r.records); });
    let sources = sourcesOverride;
    if (!sources) {
      sources = [];
      data.forEach((r) => sources.push({ name: r.sourceName || r.name, operator: "", line: "", count: r.records.length, first: r.records[0].dt, last: r.records[r.records.length - 1].dt, kind: "data" }));
      info.forEach((r) => sources.push({ name: r.name, operator: "", line: "", count: 0, first: null, last: null, kind: "info", note: r.reason || "" }));
    }
    finishCombined(recs, opts, own, data.length, results, sources);
  }

  function finishCombined(recs, opts, own, sourceCount, batchResults, sourceList) {
    recs.sort((a, b) => a.dt - b.dt);
    const filtered = CDRCore.applyFilters(recs, opts);
    if (!filtered.length) { showMsg("error", "Filtreye uyan kayıt yok."); return; }
    const a = CDRCore.analyze(filtered, opts);
    current = { analysis: a, source: sourceCount + " veri dosyası", own: own, sources: sourceList || sourceSummary(recs), debug: { headers: [], rows: recs.length, builtCount: recs.length, skipped: 0, mapping: {}, filtered: filtered.length, profile: "" }, fullRange: rangeOf(recs) };
    if (current.sources.length === 1 && opts.subjectOperator && !current.sources[0].operator) current.sources[0].operator = opts.subjectOperator;
    if (current.sources.length === 1 && own && !current.sources[0].line) current.sources[0].line = own;
    syncSourceOperators();
    lastProfile = "";
    render(a);
    $("btnRemap").classList.add("hidden");
    showScreen("results");
    openResultsTab();
    setStatus(filtered.length + " kayıt analiz edildi");
    const infoCount = (batchResults || []).filter((r) => r.status === "info").length;
    const errNames = (batchResults || []).filter((r) => r.status === "error" || r.status === "skipped").map((r) => r.name);
    showMsg("info", sourceCount + " veri dosyası birleştirildi — " + filtered.length + " kayıt" +
      (infoCount ? " · Bilgi dosyası: " + infoCount : "") +
      (errNames.length ? " · Okunamayan/atlanan: " + esc(errNames.join(", ")) : "") + ".");
  }

  function unlock() {
    if (!pendingEnc) return;
    const enc = pendingEnc;
    const pw = $("pwInput").value;
    if (!pw) { showMsg("error", "Lütfen parolayı girin."); return; }
    const btn = $("btnUnlock");
    btn.disabled = true;
    showMsg("info", "Parola ile çözülüyor… (yalnızca bu cihazda)");
    Promise.resolve()
      .then(() => OfficeCrypto.decrypt(new Uint8Array(enc.buf), { password: pw }))
      .then((dec) => {
        const u8 = new Uint8Array(dec);
        pendingEnc = null;
        $("pwBox").classList.add("hidden");
        btn.disabled = false;
        showMsg("info", "Parola doğru; dosya açıldı.");
        if (enc.resolve) { enc.resolve(u8); return; }
        processBuffer(u8, enc.name, true);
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
    showScreen("map");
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
      showScreen("map");
      return;
    }
    const opts = readSettings();
    const built = CDRCore.buildRecords(g, mapping, opts);
    if (!built.records.length) {
      $("mappingMsg").innerHTML = '<div class="msg error">Tarih okunamadı. Tarih/Saat sütunlarını ve biçimini kontrol edin.</div>';
      showScreen("map");
      return;
    }
    const filtered = CDRCore.applyFilters(built.records, opts);
    if (!filtered.length) {
      $("mappingMsg").innerHTML = '<div class="msg error">Filtreye uyan kayıt yok. Tarih aralığını/numarayı kontrol edin.</div>';
      showScreen("map");
      return;
    }
    const a = CDRCore.analyze(filtered, opts);
    saveMapping(g.headers, mapping);
    if (built.own && $("subjectLine") && !$("subjectLine").value) {
      $("subjectLine").value = built.own;
    }
    current = {
      analysis: a, source: g.name, own: built.own,
      sources: pendingSources || sourceSummary(built.records),
      debug: { headers: g.headers.slice(), rows: g.rows.length, rawRows: g.rows.slice(0, 10), builtCount: built.records.length, skipped: built.skipped || 0, mapping: Object.assign({}, mapping), filtered: filtered.length, profile: lastProfile },
      fullRange: rangeOf(built.records),
    };
    if (current.sources.length === 1 && opts.subjectOperator && !current.sources[0].operator) current.sources[0].operator = opts.subjectOperator;
    if (current.sources.length === 1 && built.own && !current.sources[0].line) current.sources[0].line = built.own;
    syncSourceOperators();
    render(a);
    $("btnRemap").classList.remove("hidden");
    showScreen("results");
    openResultsTab();
    setStatus(filtered.length + " kayıt analiz edildi");
    const skipped = built.skipped ? " (" + built.skipped + " satır atlandı)" : "";
    const profTxt = lastProfile ? " · Format: " + lastProfile : "";
    const filterTxt = (opts.dateFrom || opts.dateTo || opts.filterNumber)
      ? " · Filtre: " + (opts.dateFrom || "-") + "→" + (opts.dateTo || "-") + (opts.filterNumber ? " · " + opts.filterNumber : "")
      : "";
    const reduce = filtered.length !== built.records.length ? " (" + built.records.length + " toplamdan)" : "";
    showMsg("info", "<strong>" + esc(g.name) + "</strong> — " + filtered.length + " kayıt analiz edildi" + esc(reduce) + skipped + esc(profTxt + filterTxt) + ".");
  }

  // ---------- görünüm ----------
  const vtRegistry = new Map();
  let vtSeq = 0;

  function two(n) { return String(n).padStart(2, "0"); }

  function rowHtml(r) {
    const vals = CDRCore.rowValues(r);
    let h = '<tr class="' + (r.long ? "long" : "") + '">';
    vals.forEach((v, i) => {
      const cls = (i === NIGHT_COL && r.night) ? ' class="night"' : "";
      h += "<td" + cls + ">" + esc(v) + "</td>";
    });
    return h + "</tr>";
  }

  function tableHtml(records) {
    if (!records.length) return '<div class="msg info">Kayıt yok.</div>';
    const cols = CDRCore.DISPLAY_COLS;
    const head = "<thead><tr>" + cols.map((c) => "<th>" + c + "</th>").join("") + "</tr></thead>";
    if (records.length <= VIRTUAL_MIN) {
      return '<div class="table-wrap"><table>' + head + "<tbody>" + records.map(rowHtml).join("") + "</tbody></table></div>";
    }
    const id = "vt" + (++vtSeq);
    vtRegistry.set(id, records);
    return '<div class="table-wrap vtable-wrap" data-vt="' + id + '"><table>' + head + "<tbody></tbody></table></div>" +
      '<div class="vtable-note">' + records.length + " kayıt · hızlı kaydırma için yalnızca görünen satırlar çizilir.</div>";
  }

  // Uzun listelerde yalnızca görünen satırları çizer (sanal tablo).
  const VT_ROW_H = 30;  // styles.css ile aynı olmalı
  function mountVtables(root) {
    (root || document).querySelectorAll("[data-vt]").forEach((wrap) => {
      if (wrap.dataset.vtMounted) return;
      const recs = vtRegistry.get(wrap.dataset.vt);
      const tbody = wrap.querySelector("tbody");
      if (!recs || !tbody) return;
      wrap.dataset.vtMounted = "1";
      const total = recs.length, ncol = CDRCore.DISPLAY_COLS.length;
      let start = -1, end = -1;
      const pad = (n) => '<tr class="vt-pad"><td colspan="' + ncol + '" style="height:' + (n * VT_ROW_H) + 'px;padding:0;border:0"></td></tr>';
      const render = () => {
        const view = Math.max(30, Math.ceil(wrap.clientHeight / VT_ROW_H) + 20);
        const s = Math.max(0, Math.floor(wrap.scrollTop / VT_ROW_H) - 10);
        const e = Math.min(total, s + view);
        if (s === start && e === end) return;
        start = s; end = e;
        tbody.innerHTML = (s ? pad(s) : "") + recs.slice(s, e).map(rowHtml).join("") + (e < total ? pad(total - e) : "");
      };
      wrap.addEventListener("scroll", () => {
        if (wrap._raf) return;
        wrap._raf = requestAnimationFrame(() => { wrap._raf = 0; render(); });
      }, { passive: true });
      render();
    });
  }

  function render(a) {
    const s = a.stats;
    syncSourceOperators();
    vtRegistry.clear(); vtSeq = 0;
    $("stats").innerHTML = [
      ["Toplam kayıt", s.total], ["Arama", s.calls], ["SMS", s.sms], ["Veri", s.data],
      ["Gece", s.night], ["Uzun (>" + a.opts.longSeconds + " sn)", s.long],
    ].map(([l, n]) => '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + "</div></div>").join("");

    let sum = '<div class="table-wrap"><table><thead><tr>' +
      ["#", "Numara (karşı taraf)", a.opts.includeSms ? "Arama+SMS" : "Arama", "Toplam Sn", "Gece", "Uzun", "İlk", "Son"].map((c) => "<th>" + c + "</th>").join("") +
      "</tr></thead><tbody>";
    a.tops.forEach((t, i) => {
      sum += "<tr><td>" + (i + 1) + "</td><td>" + esc(t.key) + "</td><td>" + t.count + "</td><td>" + t.totalSec +
        "</td><td>" + t.night + "</td><td>" + t.long + "</td><td>" + CDRCore.fmtDate(t.first) + " " + CDRCore.fmtTime(t.first).slice(0, 5) +
        "</td><td>" + CDRCore.fmtDate(t.last) + " " + CDRCore.fmtTime(t.last).slice(0, 5) + "</td></tr>";
    });
    sum += "</tbody></table></div>";
    $("panel-summary").innerHTML = summaryVisualHtml(a) + sum;

    let tops = "";
    a.tops.forEach((t, i) => {
      const sub = a.records.filter((r) => r.numKey === t.key);
      const shown = CDRCore.visibleRecords(sub, a.opts.onlyHighlighted);
      const extra = (a.opts.onlyHighlighted && shown.length !== sub.length) ? " (toplam " + sub.length + ")" : "";
      const breakdown = " · " + t.calls + " arama" + (t.sms ? ", " + t.sms + " SMS" : "");
      const body = shown.length ? tableHtml(shown) : '<div class="msg info">Kayıt yok.</div>';
      tops += '<div class="num-block"><p class="num-title">' + (i + 1) + ") " + esc(t.key) + " — " + shown.length + " kayıt" + extra + breakdown + "</p>" + body + "</div>";
    });
    $("panel-tops").innerHTML = tops || '<div class="msg info">Numara yok.</div>';

    const groups = CDRCore.groupByNumber(a.other);
    let otherHtml = "";
    if (!groups.length) otherHtml = '<div class="msg info">Kayıt yok.</div>';
    else groups.forEach((g, gi) => {
      const gc = g.records.filter((r) => r.kind === "call").length;
      const gs = g.records.filter((r) => r.kind === "sms").length;
      otherHtml += '<div class="num-block"><p class="num-title">' + (gi + 1) + ") " + esc(g.key) + " — " + g.count + " gece kaydı" + (gs ? " (" + gc + " arama, " + gs + " SMS)" : "") + ", toplam " + g.totalSec + " sn</p>" + tableHtml(g.records) + "</div>";
    });
    $("panel-other").innerHTML = otherHtml;

    $("panel-all").innerHTML = tableHtml(a.records);
    $("panel-report").innerHTML = '<pre class="report">' + esc(CDRCore.reportText(a)) + "</pre>";
    renderBase(a);
    renderDensity(a);
    renderPair(a);
    renderVerify(a);
    renderSources();
    updateVerifyBanner();
    mountVtables($("results"));
    bindRangeBar();
    setStep(2);
  }

  // ---------- özet görselleri (vitrin) ----------
  function insightCards(a) {
    const s = a.stats;
    const hours = (a.density && a.density.hours) || [];
    let peak = 0, peakC = -1;
    hours.forEach((c, i) => { if (c > peakC) { peakC = c; peak = i; } });
    const nightPct = s.total ? Math.round((100 * s.night) / s.total) : 0;
    const lg = (a.longest && a.longest[0]) || null;
    const top = (a.tops && a.tops[0]) || null;
    const card = (label, value, sub) =>
      '<div class="insight"><div class="i-label">' + label + '</div><div class="i-value">' + value +
      '</div><div class="i-sub">' + (sub || "&nbsp;") + "</div></div>";
    return [
      card("En yoğun saat", peakC > 0 ? two(peak) + ":00" : "—", peakC > 0 ? peakC + " kayıt" : "veri yok"),
      card("Gece oranı", "%" + nightPct, s.night + " / " + s.total + " kayıt"),
      card("En uzun görüşme", lg ? lg.sure + " sn" : "—", lg ? (lg.contact || lg.numKey || "") : "arama yok"),
      card("En çok konuşulan", top ? top.key : "—", top ? top.count + " kayıt · " + top.totalSec + " sn" : "numara yok"),
    ].join("");
  }

  function hourChartSvg(hours) {
    const W = 240, H = 60, pad = 2, bw = (W - pad * 2) / 24, base = H - 3;
    let max = 1;
    hours.forEach((c) => { if (c > max) max = c; });
    let bars = "";
    hours.forEach((c, i) => {
      const hgt = c ? Math.max(2, Math.round((c / max) * (base - 6))) : 0;
      bars += '<rect class="hb" x="' + (pad + i * bw + 0.5).toFixed(2) + '" y="' + (base - hgt) +
        '" width="' + Math.max(1, bw - 1).toFixed(2) + '" height="' + hgt + '" rx="0.6">' +
        "<title>" + two(i) + ":00 — " + c + " kayıt</title></rect>";
    });
    let labels = "";
    for (let i = 0; i < 24; i += 3) {
      labels += '<span style="left:' + (((i + 0.5) / 24) * 100).toFixed(2) + '%">' + two(i) + "</span>";
    }
    return '<svg class="hour-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Saatlik kayıt dağılımı">' +
      '<line class="grid-line" x1="0" y1="' + base + '" x2="' + W + '" y2="' + base + '"/>' + bars + "</svg>" +
      '<div class="hour-axis">' + labels + "</div>";
  }

  function heatmapHtml(grid) {
    const days = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
    let max = 1;
    grid.forEach((row) => row.forEach((c) => { if (c > max) max = c; }));
    let h = '<div class="heat-wrap"><table class="heat"><caption class="sr-only">Gün × saat kayıt yoğunluğu</caption><thead><tr><th class="day"></th>' +
      Array.from({ length: 24 }, (_, i) => "<th>" + two(i) + "</th>").join("") + "</tr></thead><tbody>";
    grid.forEach((row, di) => {
      h += '<tr><th class="day">' + days[di] + "</th>";
      row.forEach((c, hh) => {
        const label = days[di] + " " + two(hh) + ":00 — " + c + " kayıt";
        const a = c ? (0.12 + 0.78 * (c / max)).toFixed(3) : 0;
        h += '<td class="hc' + (c ? "" : " zero") + '" style="--a:' + a + '" title="' + label +
          '" aria-label="' + label + '">' + (c || "") + "</td>";
      });
      h += "</tr>";
    });
    h += '</tbody></table></div><div class="heat-legend"><span>Az</span><span class="ramp"></span><span>Çok</span>' +
      '<span style="margin-left:auto">En yoğun hücre: ' + max + " kayıt</span></div>";
    return h;
  }

  function summaryVisualHtml(a) {
    const d = a.density;
    if (!d) return "";
    let h = rangeBarHtml(a) + '<div class="insights">' + insightCards(a) + "</div>";
    h += '<div class="viz-card"><div class="viz-head"><h3>Saatlik dağılım</h3>' +
      '<span class="hint">00–23 arası kayıt sayısı</span></div>' + hourChartSvg(d.hours) + "</div>";
    if (d.weekdayHours) {
      h += '<div class="viz-card"><div class="viz-head"><h3>Gün × Saat yoğunluğu</h3>' +
        '<span class="hint">Hücrenin üzerine gelin: gün, saat ve kayıt sayısı</span></div>' + heatmapHtml(d.weekdayHours) + "</div>";
    }
    return h;
  }

  // ---------- hızlı dönem seçimi ----------
  function isoDate(d) { return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
  function humanDate(iso) { const p = String(iso).split("-"); return p.length === 3 ? p[2] + "." + p[1] + "." + p[0] : iso; }

  function rangeOf(recs) {
    if (!recs || !recs.length) return null;
    let min = recs[0].dt, max = recs[0].dt;
    recs.forEach((r) => { if (r.dt < min) min = r.dt; if (r.dt > max) max = r.dt; });
    return { min: min, max: max };
  }

  function rangeBarHtml(a) {
    const r = current && current.fullRange;
    if (!r) return "";
    const from = a.opts.dateFrom || "", to = a.opts.dateTo || "";
    const maxIso = isoDate(r.max);
    const last = (days) => isoDate(new Date(r.max.getTime() - (days - 1) * 864e5));
    const chip = (label, f, t) => {
      const active = f === from && t === to;
      return '<button type="button" class="chip' + (active ? " active" : "") + '" data-from="' + f + '" data-to="' + t +
        '" aria-pressed="' + active + '">' + label + "</button>";
    };
    let h = '<div class="range-bar" role="group" aria-label="Hızlı tarih aralığı"><span>Dönem:</span>';
    h += chip("Tümü", "", "");
    h += chip("Son 7 gün", last(7), maxIso);
    h += chip("Son 30 gün", last(30), maxIso);
    h += '<button type="button" class="chip' + ((from || to) ? " active" : "") + '" id="chipCustom" aria-expanded="false">Özel…</button>';
    h += '<span class="range-custom hidden" id="rangeCustom">' +
      '<input type="date" id="rangeFrom" value="' + esc(from) + '" aria-label="Başlangıç tarihi">' +
      '<input type="date" id="rangeTo" value="' + esc(to) + '" aria-label="Bitiş tarihi">' +
      '<button type="button" class="chip" id="rangeApply">Uygula</button></span>';
    h += '<span class="range-label">' + (from || to ? esc(humanDate(from) || "…") + " → " + esc(humanDate(to) || "…") : "Tüm kayıtlar") + "</span>";
    return h + "</div>";
  }

  function bindRangeBar() {
    const bar = document.querySelector("#panel-summary .range-bar");
    if (!bar) return;
    bar.querySelectorAll(".chip[data-from]").forEach((b) => b.addEventListener("click", () => {
      $("dateFrom").value = b.dataset.from;
      $("dateTo").value = b.dataset.to;
      runAnalysis(false);
      }));
    const custom = $("chipCustom"), box = $("rangeCustom");
    if (custom && box) custom.addEventListener("click", () => {
      const open = box.classList.contains("hidden");
      box.classList.toggle("hidden", !open);
      custom.setAttribute("aria-expanded", String(open));
      if (open) { const f = $("rangeFrom"); if (f) f.focus(); }
    });
    const apply = $("rangeApply");
    if (apply) apply.addEventListener("click", () => {
      $("dateFrom").value = $("rangeFrom").value || "";
      $("dateTo").value = $("rangeTo").value || "";
      runAnalysis(false);
    });
  }

  // ---------- doğrulama şeridi ----------
  function verifyStatus() {
    const dbg = current && current.debug;
    if (!dbg) return null;
    const denom = dbg.builtCount + dbg.skipped;
    const rate = denom ? Math.round((100 * dbg.builtCount) / denom) : 100;
    const hasMap = dbg.mapping && Object.keys(dbg.mapping).length > 0;
    const warns = [];
    if (dbg.skipped > 0) warns.push(dbg.skipped + " satır atlandı");
    if (dbg.builtCount === 0) warns.push("geçerli kayıt yok");
    if (hasMap && dbg.mapping.duration == null) warns.push("süre sütunu eşlenmedi");
    if (hasMap && dbg.mapping.datetime == null && dbg.mapping.date == null) warns.push("tarih/saat sütunu eşlenmedi");
    return { dbg, rate, warns, ok: rate >= 98 && !warns.length };
  }

  // Şüpheli okuma varsa önce Doğrulama sekmesi açılır.
  function openResultsTab() {
    const st = verifyStatus();
    switchTab(st && !st.ok ? "verify" : "summary");
  }

  function updateVerifyBanner() {
    const el = $("verifyBanner");
    if (!el) return;
    const st = verifyStatus();
    if (!st) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    el.className = "verify-banner " + (st.ok ? "ok" : "warn");
    el.innerHTML = '<span class="vb-icon">' + (st.ok ? ICON.check : ICON.alert) + "</span>" +
      '<span class="vb-text"><b>Doğrulama:</b> ' + st.dbg.builtCount + "/" + (st.dbg.builtCount + st.dbg.skipped) +
      " satır okundu (%" + st.rate + ")" + (st.warns.length ? " · " + esc(st.warns.join(", ")) : " · sütun eşlemesi tam") + "</span>" +
      '<button id="btnVerifyOpen" class="btn-ghost btn-sm">Doğrulamayı incele</button>';
    const b = $("btnVerifyOpen");
    if (b) b.addEventListener("click", () => {
      switchTab("verify");
      const p = $("panel-verify").parentElement;
      if (p) p.scrollTop = 0;
    });
  }

  function renderBase(a) {
    const el = $("panel-base");
    let h = "";
    if (a.baseSummary && a.baseSummary.length) {
      h += '<p class="hint">En sık bağlanılan baz istasyonu / hücre noktaları (ilk 200). Konum yorumu için baz kimliği/LAC gerekir.</p>';
      h += '<div class="table-wrap"><table><thead><tr><th>#</th><th>Baz / Hücre</th><th>Kayıt</th><th>Gece</th><th>İlk</th><th>Son</th></tr></thead><tbody>';
      a.baseSummary.slice(0, 200).forEach((g, i) => {
        h += "<tr><td>" + (i + 1) + "</td><td>" + esc(g.key) + "</td><td>" + g.count + "</td><td>" + g.night +
          "</td><td>" + CDRCore.fmtDate(g.first) + " " + CDRCore.fmtTime(g.first).slice(0, 5) +
          "</td><td>" + CDRCore.fmtDate(g.last) + " " + CDRCore.fmtTime(g.last).slice(0, 5) + "</td></tr>";
      });
      h += "</tbody></table></div>";
    } else {
      h += '<div class="msg info">Baz istasyonu / hücre sütunu bulunamadı (dosyada yok).</div>';
    }
    h += "<h3>IMEI / Cihaz</h3>";
    if (a.imeiSummary && a.imeiSummary.length) {
      h += '<div class="table-wrap"><table><thead><tr><th>#</th><th>IMEI</th><th>Kayıt</th><th>İlk</th><th>Son</th></tr></thead><tbody>';
      a.imeiSummary.slice(0, 200).forEach((g, i) => {
        h += "<tr><td>" + (i + 1) + "</td><td>" + esc(g.key) + "</td><td>" + g.count +
          "</td><td>" + CDRCore.fmtDate(g.first) + " " + CDRCore.fmtTime(g.first).slice(0, 5) +
          "</td><td>" + CDRCore.fmtDate(g.last) + " " + CDRCore.fmtTime(g.last).slice(0, 5) + "</td></tr>";
      });
      h += "</tbody></table></div>";
    } else {
      h += '<div class="msg info">IMEI sütunu bulunamadı.</div>';
    }
    el.innerHTML = h;
  }

  function renderDensity(a) {
    const el = $("panel-density");
    if (!a.density) { el.innerHTML = '<div class="msg info">Veri yok.</div>'; return; }
    const hours = a.density.hours;
    let max = 1; hours.forEach((c) => { if (c > max) max = c; });
    let h = '<p class="hint">Saatlik kayıt yoğunluğu (00–23).</p><div class="table-wrap"><table><thead><tr><th>Saat</th><th>Kayıt</th><th></th></tr></thead><tbody>';
    hours.forEach((c, hh) => {
      const w = Math.round((c / max) * 100);
      h += "<tr><td>" + String(hh).padStart(2, "0") + ":00</td><td>" + c + '</td><td><div class="bar" style="width:' + w + '%"></div></td></tr>';
    });
    h += '</tbody></table></div><h3>Günlük kayıt</h3><div class="table-wrap"><table><thead><tr><th>Gün</th><th>Kayıt</th></tr></thead><tbody>';
    a.density.days.forEach((d) => { h += "<tr><td>" + esc(d.date) + "</td><td>" + d.count + "</td></tr>"; });
    h += "</tbody></table></div>";

    if (a.density.weekdayHours) {
      const days = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
      let mx = 1;
      a.density.weekdayHours.forEach((row) => row.forEach((c) => { if (c > mx) mx = c; }));
      h += '<h3>Gün × Saat yoğunluğu</h3><div class="table-wrap"><table><thead><tr><th></th>' +
        Array.from({ length: 24 }, (_, i) => "<th>" + String(i).padStart(2, "0") + "</th>").join("") + "</tr></thead><tbody>";
      a.density.weekdayHours.forEach((row, di) => {
        h += "<tr><td><b>" + days[di] + "</b></td>" + row.map((c) => '<td style="text-align:center;background:rgba(46,108,164,' + (c ? (0.15 + 0.75 * c / mx) : 0) + ')">' + (c || "") + "</td>").join("") + "</tr>";
      });
      h += "</tbody></table></div>";
    }
    h += "<h3>En uzun 10 görüşme</h3>" + tableHtml(a.longest || []);
    el.innerHTML = h;
  }

  function renderPair(a) {
    const el = $("panel-pair");
    if (!a.opts.numberA || !a.opts.numberB) {
      el.innerHTML = '<div class="msg info">İki numara arası analiz için <b>1) Ayarlar</b> bölümündeki "İki numara - 1 / 2" alanlarını doldurup <b>Filtreleri uygula</b>\u2019ya basın.</div>';
      return;
    }
    if (!a.pair) { el.innerHTML = '<div class="msg info">Numaralar geçersiz.</div>'; return; }
    let h = '<p class="num-title">' + esc(a.pair.a) + " ↔ " + esc(a.pair.b) + " — " + a.pair.count + " kayıt, toplam " + a.pair.totalSec + " sn, gece " + a.pair.night + "</p>";
    h += a.pair.count ? tableHtml(a.pair.records) : '<div class="msg info">Bu iki numara arasında kayıt yok.</div>';
    el.innerHTML = h;
  }

  function renderVerify(a) {
    const el = $("panel-verify");
    const dbg = current && current.debug;
    if (!dbg) { el.innerHTML = '<div class="msg info">Doğrulama bilgisi yok. Bir dosya analiz edin.</div>'; return; }
    const denom = dbg.builtCount + dbg.skipped;
    const rate = denom ? Math.round((100 * dbg.builtCount) / denom) : 100;
    let h = '<div class="stat-row">' +
      '<div class="stat"><div class="n">' + dbg.rows + '</div><div class="l">Ham satır</div></div>' +
      '<div class="stat"><div class="n">' + dbg.builtCount + '</div><div class="l">Geçerli kayıt</div></div>' +
      '<div class="stat"><div class="n">' + dbg.skipped + '</div><div class="l">Atlanan</div></div>' +
      '<div class="stat"><div class="n">' + dbg.filtered + '</div><div class="l">Filtre sonrası</div></div>' +
      '<div class="stat"><div class="n">' + rate + '%</div><div class="l">Tarih okuma</div></div>' +
      '</div>';
    if (dbg.profile) h += '<p class="hint">Tespit edilen format: <b>' + esc(dbg.profile) + '</b></p>';
    const warns = [];
    if (dbg.skipped > 0) warns.push(dbg.skipped + " satır tarih/saat okunamadığı için atlandı.");
    if (dbg.builtCount === 0) warns.push("Hiç geçerli kayıt yok; sütun eşlemesini kontrol edin.");
    if (dbg.mapping && dbg.mapping.duration == null) warns.push("Süre sütunu eşlenmedi.");
    if (dbg.mapping && dbg.mapping.datetime == null && dbg.mapping.date == null) warns.push("Tarih/saat sütunu eşlenmedi.");
    if (warns.length) h += '<div class="msg error">' + warns.map(esc).join("<br>") + "</div>";
    else h += '<div class="msg info">Temel alanlar sorunsuz okundu.</div>';

    h += '<h3>Sütun eşlemesi</h3><div class="table-wrap"><table><thead><tr><th>Alan</th><th>Eşlenen sütun</th></tr></thead><tbody>';
    const fields = ["seq", "datetime", "date", "time", "duration", "contact", "caller", "called", "type", "base", "cell", "imei"];
    let anyMap = false;
    fields.forEach((f) => {
      if (!dbg.mapping || dbg.mapping[f] == null) return;
      anyMap = true;
      h += "<tr><td>" + esc(CDRCore.FIELD_LABELS[f]) + "</td><td>" + esc(dbg.headers[dbg.mapping[f]] || ("Sütun " + (dbg.mapping[f] + 1))) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    if (!anyMap) h += '<div class="msg info">Eşleme bilgisi yok (çoklu dosya birleşimi veya otomatik).</div>';

    if (dbg.headers && dbg.headers.length) {
      h += '<h3>Ham veri (ilk 10 satır)</h3><div class="table-wrap"><table><thead><tr>' + dbg.headers.map((x) => "<th>" + esc(x) + "</th>").join("") + "</tr></thead><tbody>";
      (dbg.rawRows || []).forEach((r) => { h += "<tr>" + dbg.headers.map((_, i) => "<td>" + esc(r[i]) + "</td>").join("") + "</tr>"; });
      h += "</tbody></table></div>";
    }
    h += "<h3>İşlenmiş kayıt (ilk 10)</h3>" + tableHtml(a.records.slice(0, 10));
    el.innerHTML = h;
  }

  // Ekranlar: yükle → eşle → sonuç (tek seferde biri görünür)
  const SCREENS = { upload: "screen-upload", map: "mappingCard", results: "results" };

  function setStatus(text) {
    const el = $("statusText");
    if (el) el.textContent = text;
  }

  function showScreen(name) {
    Object.keys(SCREENS).forEach((k) => {
      const el = $(SCREENS[k]);
      if (el) el.classList.toggle("hidden", k !== name);
    });
    const el = $(SCREENS[name]);
    if (el) el.scrollTop = 0;
    setStatus(name === "results" ? "Sonuçlar hazır" : name === "map" ? "Sütun eşlemesi" : "Dosya bekleniyor");
  }

  function switchTab(name) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.add("hidden"));
    const panel = $("panel-" + name);
    if (panel) panel.classList.remove("hidden");
  }

  // Adım göstergesi: 1 dosya yükle → 2 doğrula → 3 raporla
  function setStep(n) {
    for (let i = 1; i <= 3; i++) {
      const el = $("step" + i);
      if (!el) continue;
      el.classList.toggle("done", i < n);
      el.classList.toggle("active", i === n);
      if (i === n) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current");
    }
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
      const wb = CDRCore.buildWorkbook(current.analysis, ExcelJS, { source: current.source, debug: current.debug, version: VERSION });
      wb.xlsx.writeBuffer().then((buf) => {
        download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "CDR_Analiz_Veri_Eki_" + VERSION + ".xlsx");
        btn.disabled = false;
        setStep(3);
        setStatus("Excel veri eki indirildi");
      }).catch((e) => { console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false; });
    } catch (e) { console.error(e); alert("Excel oluşturulamadı: " + e.message); btn.disabled = false; }
  }

  function downloadCsv() {
    if (!current) return;
    download(new Blob([CDRCore.toCSV(current.analysis)], { type: "text/csv;charset=utf-8" }), "CDR_Analiz_Veri_Eki_" + VERSION + ".csv");
    setStep(3);
  }

  function pdfRow(rec) {
    return [rec.sira, CDRCore.kindLabel(rec.kind), CDRCore.dirLabel(rec.dir), rec.contact,
      rec.sourceOperator || "",
      CDRCore.fmtDate(rec.dt), CDRCore.fmtTime(rec.dt), rec.sure, CDRCore.rangeNote(rec),
      rec.night ? "Evet" : "", rec.long ? "Evet" : ""];
  }

  function buildPdfDoc(a) {
    const jsPDF = window.jspdf.jsPDF;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const F = window.PDF_FONTS;
    doc.addFileToVFS("DejaVuSans.ttf", F.regular); doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    doc.addFileToVFS("DejaVuSans-Bold.ttf", F.bold); doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");

    const margin = 40, pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight();
    let y = 46;
    if (logoData) {
      try {
        const props = doc.getImageProperties(logoData);
        const h = 32, w = Math.min(140, props.width * (h / props.height));
        doc.addImage(logoData, "PNG", margin, 16, w, h);
        y = 64;
      } catch (e) {}
    }
    const info = a.opts || {};
    doc.setFont("DejaVu", "bold"); doc.setFontSize(16); doc.setTextColor(31, 78, 120);
    doc.text("EK-1: KAYNAK BAZINDA KRİTERLERE UYAN DÖKÜM", margin, y); y += 18;
    doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
    doc.text("Mahkeme: " + (info.courtName || "—") + " · Dosya No: " + (info.caseNo || "—"), margin, y); y += 12;
    doc.setFontSize(8.5); doc.setTextColor(150, 20, 20);
    doc.text("Bu PDF ana raporun Ek-1 ayrıntılı dökümüdür.", margin, y); y += 12;
    doc.setFont("DejaVu", "normal"); doc.setFontSize(8.5); doc.setTextColor(90);
    const legend = doc.splitTextToSize("Kriterler: Gece " + info.nightStart + "–" + info.nightEnd + " · Uzun > " + info.longSeconds + " sn. Gece saatleri kırmızı, uzun görüşmeler sarı gösterilmiştir.", pageW - margin * 2);
    doc.text(legend, margin, y); y += legend.length * 10 + 4;

    const sources = (current && current.sources) || [];
    const records = a.records || [];
    const groups = new Map();
    records.forEach((r) => {
      const key = r.source || "—";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    const recStyle = { font: "DejaVu", fontSize: 7.5, cellPadding: 2.5, overflow: "linebreak" };
    const recHead = { font: "DejaVu", fontStyle: "bold", fillColor: [31, 78, 120], textColor: 255, fontSize: 7.5 };

    if (!groups.size) {
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
      doc.text("Veri kaynağı bulunamadı.", margin, y); y += 12;
    }
    let si = 0;
    groups.forEach((recs, key) => {
      const src = sources.find((s) => s.name === key) || {};
      const sa = CDRCore.analyze(recs, a.opts);
      si += 1;
      if (si > 1) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(12); doc.setTextColor(31, 78, 120);
      doc.text("KAYNAK " + si + " — Telefon: " + (src.line || "—") + " · Operatör: " + (src.operator || "—"), margin, y); y += 16;
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(70);
      doc.text("Toplam kayıt: " + sa.stats.total + " · Arama: " + sa.stats.calls + " · SMS: " + sa.stats.sms + " · Gece: " + sa.stats.night + " · Uzun: " + sa.stats.long, margin, y); y += 12;
      doc.setTextColor(120);

      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text("En Çok Konuşulan " + sa.tops.length + " Numara", margin, y); y += 6;
      const topBody = sa.tops.map((t, i) => [String(i + 1), t.key, String(t.calls), String(t.sms), String(t.totalSec), String(t.night), String(t.long)]);
      doc.autoTable({ startY: y, head: [["#", "Numara", "Arama", "SMS", "Toplam sn", "Gece", "Uzun"]], body: topBody, theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin } });
      y = doc.lastAutoTable.finalY + 12;

      const other = CDRCore.groupByNumber(sa.other);
      if (y > pageH - 100) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text("İlk " + sa.tops.length + " Dışında Gece Yapılan Görüşmeler", margin, y); y += 6;
      if (other.length) {
        const otherBody = other.slice(0, 10).map((g, i) => {
          const gc = g.records.filter((r) => r.kind === "call").length;
          const gs = g.records.filter((r) => r.kind === "sms").length;
          return [String(i + 1), g.key, String(gc), String(gs), String(g.totalSec)];
        });
        doc.autoTable({ startY: y, head: [["#", "Numara", "Arama", "SMS", "Toplam sn"]], body: otherBody, theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin } });
        y = doc.lastAutoTable.finalY + 12;
        if (other.length > 10) { doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120); doc.text("(" + other.length + " numaradan ilk 10'u gösterilmiştir.)", margin, y); y += 10; }
      } else {
        doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90); doc.text("Kayıt yok.", margin, y + 6); y += 18;
      }

      if (y > pageH - 100) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text("Gün Saat Yoğunluğu (tüm kayıtlar)", margin, y); y += 6;
      const hh = (h) => String(h).padStart(2, "0");
      const hourBody = sa.density.hours.map((c, h) => [hh(h) + ":00–" + hh(h) + ":59", String(c)]);
      doc.autoTable({ startY: y, head: [["Saat", "Kayıt"]], body: hourBody, theme: "grid", styles: recStyle, headStyles: recHead, margin: { left: margin, right: margin } });
      y = doc.lastAutoTable.finalY + 8;
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
      doc.text("Saat aralıkları kaydın başlangıç saatine göredir.", margin, y); y += 12;

      const topKeys = new Set(sa.tops.map((t) => t.key));
      const shown = recs.filter((r) => topKeys.has(r.numKey) && (r.night || r.long || (info.includeSms !== false && r.kind === "sms")));
      if (y > pageH - 100) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text("İlk " + sa.tops.length + " Numaranın Kriterlere Uyan Dökümü", margin, y); y += 8;
      if (!shown.length) {
        doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(90);
        doc.text("Kriterlere uyan kayıt yok.", margin, y + 6); y += 18;
      } else {
        CDRCore.topBreakdown(shown, sa.tops).forEach((g) => {
          if (y > pageH - 110) { doc.addPage(); y = 46; }
          doc.setFont("DejaVu", "bold"); doc.setFontSize(9); doc.setTextColor(40);
          if (!g.count) { doc.text("Numara: " + g.key + " — kriterlere uyan kayıt yok", margin, y); y += 14; return; }
          doc.text("Numara: " + g.key + " — " + g.count + " kayıt, " + g.totalSec + " sn", margin, y); y += 4;
          doc.autoTable({
            startY: y, head: [PDF_COLS], body: g.records.map(pdfRow), theme: "grid", styles: recStyle, headStyles: recHead,
            margin: { left: margin, right: margin },
            didParseCell: function (data) {
              if (data.section !== "body") return;
              const rec = g.records[data.row.index]; if (!rec) return;
              if (rec.long) data.cell.styles.fillColor = [255, 245, 157];
              if (data.column.index === PDF_NIGHT_COL && rec.night) { data.cell.styles.textColor = [213, 0, 0]; data.cell.styles.fontStyle = "bold"; }
            },
          });
          y = doc.lastAutoTable.finalY + 12;
        });
      }
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
      doc.text("Dosya: " + key, margin, y); y += 12;
    });

    const infoSources = sources.filter((s) => s.kind === "info");
    if (infoSources.length) {
      if (y > pageH - 100) { doc.addPage(); y = 46; }
      doc.setFont("DejaVu", "bold"); doc.setFontSize(10); doc.setTextColor(31, 78, 120);
      doc.text("Bilgi / Üst Yazı Dosyaları (analiz edilmedi)", margin, y); y += 8;
      doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(70);
      infoSources.forEach((s, i) => { doc.text((i + 1) + ") " + s.name + " · Operatör: " + (s.operator || "—"), margin, y); y += 11; });
    }

    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(120);
      doc.text("Sayfa " + p + " / " + pages, pageW - margin, pageH - 20, { align: "right" });
      doc.text("CDR Analiz · Ek-1", margin, pageH - 20);
    }
    return doc;
  }

  function downloadPdf() {
    if (!current) return;
    const btn = $("btnPdf"); btn.disabled = true;
    try {
      const live = readSettings();
      const a = Object.assign({}, current.analysis, { opts: Object.assign({}, current.analysis.opts, live) });
      const doc = buildPdfDoc(a);
      const filename = "CDR_Analiz_Ek-1_Ayrintili_Dokum_" + VERSION + ".pdf";
      const win = window.open(doc.output("bloburl"), "_blank");
      if (!win) doc.save(filename);
      btn.disabled = false; setStep(3); setStatus("Ek-1 ayrıntılı döküm açıldı");
    }
    catch (e) { console.error(e); alert("Ek PDF oluşturulamadı: " + e.message); btn.disabled = false; }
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
      const bases = ["ANK-KIZILAY-01", "ANK-CANKAYA-07", "ANK-CANKAYA-03", "IST-KADIKOY-02"];
      const header = DEMO[0].concat(["Baz İstasyonu", "Hücre ID", "IMEI"]);
      const rows = DEMO.slice(1).map((r, i) => r.concat([bases[i % bases.length], String(4000 + (i % 5)), "3567890123456" + String(10 + (i % 2))]));
      const ws = XLSX.utils.aoa_to_sheet([header].concat(rows));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Kayitlar");
      processBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "ornek_veri.xlsx");
    } catch (e) { console.error(e); showMsg("error", "Örnek veri oluşturulamadı: " + esc(e.message)); }
  }

  function downloadTemplate() {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("CDR");
    ws.addRow(["Sıra", "Tip", "Arayan", "Aranan", "Karşı Hat", "Tarih", "Saat", "Süre", "Tür", "Baz İstasyonu", "Hücre ID", "IMEI"]);
    ws.addRow([1, "01", "05051234567", "05321112233", "05321112233", "12.06.2026", "23:15:00", 300, "MOC", "ANK-KIZILAY-01", "4512", "356789012345678"]);
    wb.xlsx.writeBuffer().then((buf) => download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "CDR_Sablon.xlsx"));
  }

  function applyTheme(dark) {
    document.body.classList.toggle("dark", !!dark);
    const b = $("btnTheme");
    if (b) { b.innerHTML = dark ? ICON.sun : ICON.moon; b.title = dark ? "Açık temaya geç" : "Koyu temaya geç"; }
    try { localStorage.setItem("cdr_theme", dark ? "dark" : "light"); } catch (e) {}
  }

  // Basit mod (varsayılan) yalnızca temel sekmeleri gösterir; uzman modu hepsini açar.
  function applyMode(mode) {
    const basic = mode !== "expert";
    document.body.classList.toggle("mode-basic", basic);
    const b = $("btnMode");
    if (b) {
      b.innerHTML = ICON.sliders + ' <span class="btn-label">' + (basic ? "Uzman" : "Basit") + "</span>";
      b.setAttribute("aria-pressed", String(!basic));
      b.title = basic ? "Gelişmiş seçenekleri aç" : "Basit görünüme dön";
    }
    const fi = $("fileInput");
    if (fi) fi.multiple = true;
    if (basic) {
      const act = document.querySelector(".tab-btn.active");
      if (act && act.dataset.expert) switchTab("summary");
    }
    try { localStorage.setItem("cdr_mode", basic ? "basic" : "expert"); } catch (e) {}
  }

  // ---------- olaylar ----------
  document.addEventListener("DOMContentLoaded", function () {
    const vEl = $("appVersion");
    if (vEl) vEl.textContent = "v" + VERSION;
    initCases();
    const dz = $("dropzone"), fi = $("fileInput");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fi.click(); });
    fi.addEventListener("change", (e) => handleFiles(e.target.files));
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
    dz.addEventListener("drop", (e) => { if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });

    document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    const tablist = $("tabs");
    if (tablist) tablist.addEventListener("keydown", (e) => {
      if (["ArrowRight", "ArrowLeft", "Home", "End"].indexOf(e.key) < 0) return;
      const tabs = Array.from(tablist.querySelectorAll(".tab-btn")).filter((b) => b.offsetParent !== null);
      if (!tabs.length) return;
      const i = tabs.indexOf(document.activeElement);
      let n = i < 0 ? 0 : i;
      if (e.key === "ArrowRight") n = (n + 1) % tabs.length;
      else if (e.key === "ArrowLeft") n = (n - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") n = 0;
      else n = tabs.length - 1;
      e.preventDefault();
      tabs[n].focus();
      switchTab(tabs[n].dataset.tab);
    });
    $("btnDemo").addEventListener("click", runDemo);
    $("btnExcel").addEventListener("click", downloadExcel);
    $("btnPdf").addEventListener("click", downloadPdf);
    $("btnCsv").addEventListener("click", downloadCsv);
    $("btnUnlock").addEventListener("click", unlock);
    $("pwInput").addEventListener("keydown", (e) => { if (e.key === "Enter") unlock(); });
    if ($("btnApplyBatch")) $("btnApplyBatch").addEventListener("click", applyBatch);
    if ($("btnCancelBatch")) $("btnCancelBatch").addEventListener("click", cancelBatch);
    if ($("btnNewCase")) $("btnNewCase").addEventListener("click", newCase);
    if ($("btnSaveCase")) $("btnSaveCase").addEventListener("click", () => {
      if (!currentCaseId && (!activeFiles || !activeFiles.length)) {
        showMsg("info", "Önce dosya yükleyin veya bir dava açın.");
        return;
      }
      saveCurrentCase();
      setStatus("Dava kaydedildi");
    });
    if ($("btnSkipEnc")) $("btnSkipEnc").addEventListener("click", () => {
      if (pendingEnc && pendingEnc.reject) pendingEnc.reject(new Error("Atlandı"));
      if (pendingEnc) {
        pendingEnc = null;
        $("pwBox").classList.add("hidden");
        showMsg("info", "Dosya atlandı; diğer dosyalar işlenmeye devam edecek.");
      }
    });
    $("btnAnalyze").addEventListener("click", () => runAnalysis(true));
    $("btnRemap").addEventListener("click", showMapping);
    if ($("btnApplySourceOps")) $("btnApplySourceOps").addEventListener("click", () => {
      if (!current) return;
      syncSourceOperators();
      saveWorkspaceMeta(current.sources);
      saveCurrentCase(current.sources);
      render(current.analysis);
      setStatus("Operatör bilgileri uygulandı");
    });
    const startOver = () => {
      $("message").innerHTML = "";
      const review = $("batchReview");
      if (review) review.classList.add("hidden");
      pendingBatch = null;
      showScreen("upload");
      setStep(1);
      const dz = $("dropzone");
      if (dz) dz.focus();
    };
    if ($("btnNew")) $("btnNew").addEventListener("click", startOver);
    if ($("btnUdf")) $("btnUdf").addEventListener("click", () => {
      if (!current || !window.CDRUdf) return;
      try {
        saveCurrentCase();
        const a = current.analysis;
        const live = readSettings();
        const firstSrcOp = (current.sources || []).map((s) => s.operator).find(Boolean) || "";
        const line = (live.subjectLine || current.own || "");
        const operator = (live.subjectOperator || firstSrcOp || "");
        const meta = {
          source: current.source,
          debug: current.debug,
          version: VERSION,
          sources: current.sources || [],
          reportInfo: {
            caseName: live.caseName || "",
            courtName: live.courtName || "",
            caseNo: live.caseNo || "",
            expertName: live.expertName || "",
            assignmentDate: live.assignmentDate || "",
            line: line,
            operator: operator,
            questions: live.courtQuestions || "",
          },
        };
        const draft = window.CDRUdf.buildDraft(a, meta);
        const win = window.CDRUdf.openInEditor(draft);
        if (!win) alert("Açılır pencere engellendi. Bu site için açılır pencerelere izin verip tekrar deneyin.");
        else setStatus("UDF taslağı editörde açılıyor…");
      } catch (e) {
        console.error(e);
        alert("UDF taslağı editöre aktarılamadı: " + (e && e.message ? e.message : e));
      }
    });
    if ($("step1")) $("step1").addEventListener("click", () => {
      if (!$("results").classList.contains("hidden")) startOver();
    });
    if ($("btnApplyFilter")) $("btnApplyFilter").addEventListener("click", () => {
      if (!current) { showMsg("info", "Önce bir dosya yükleyip analiz edin."); return; }
      runAnalysis(false);
    });
    if ($("btnTemplate")) $("btnTemplate").addEventListener("click", downloadTemplate);
    if ($("logoInput")) $("logoInput").addEventListener("change", function () {
      const f = this.files && this.files[0];
      if (!f) { logoData = null; return; }
      const r = new FileReader();
      r.onload = () => { logoData = r.result; };
      r.readAsDataURL(f);
    });
    if ($("btnTheme")) $("btnTheme").addEventListener("click", () => applyTheme(!document.body.classList.contains("dark")));
    try { if (localStorage.getItem("cdr_theme") === "dark") applyTheme(true); } catch (e) {}
    if ($("btnMode")) $("btnMode").addEventListener("click", () => applyMode(document.body.classList.contains("mode-basic") ? "expert" : "basic"));

    // Yardım penceresi (uzun metinler sayfada değil, burada)
    const help = $("helpDialog");
    if (help) {
      if ($("btnHelp")) $("btnHelp").addEventListener("click", () => {
        if (typeof help.showModal === "function") help.showModal(); else help.setAttribute("open", "");
      });
      if ($("btnHelpClose")) $("btnHelpClose").addEventListener("click", () => {
        if (typeof help.close === "function") help.close(); else help.removeAttribute("open");
      });
      help.addEventListener("click", (e) => { if (e.target === help && typeof help.close === "function") help.close(); });
    }
    setStep(1);
    let savedMode = "basic";
    try { savedMode = localStorage.getItem("cdr_mode") === "expert" ? "expert" : "basic"; } catch (e) {}
    applyMode(savedMode);
    $("sheetSelect").addEventListener("change", function () {
      activeGrid = parseInt(this.value, 10) || 0;
      const saved = loadMapping(grids[activeGrid].headers);
      mapping = (saved && CDRCore.isMappingComplete(saved)) ? saved : CDRCore.autoMap(grids[activeGrid].headers);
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
      version: VERSION,
      processBuffer, runDemo, buildPdfDoc, ocrPdf,
      pdfBytes: function () { if (!current) throw new Error("analiz yok"); return new Uint8Array(buildPdfDoc(current.analysis).output("arraybuffer")); },
    };
  });
})();
