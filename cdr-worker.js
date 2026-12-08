/* CDR Analiz — ayrıştırma işçisi. Ağır Excel/CSV okumasını ana iş parçacığından ayırır.
   Ağ erişimi yoktur; yalnızca yerel dosya içeriğini işler. */
importScripts("vendor/xlsx.full.min.js", "cdr-core.js");

self.onmessage = function (e) {
  const msg = e.data || {};
  if (msg.type !== "parse") return;
  try {
    const grids = CDRCore.readGrids(msg.buf, XLSX, msg.name);
    const profile = grids && grids.length && CDRCore.detectProfile ? CDRCore.detectProfile(grids[0]) : "";
    self.postMessage({ id: msg.id, ok: true, grids: grids, profile: profile });
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: (err && err.message) || String(err) });
  }
};
