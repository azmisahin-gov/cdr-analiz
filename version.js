/* Tek sürüm kaynağı: buradaki VERSION değeri arayüz, raporlar, package.json ve version.json ile eşleşir. */
(function (root) {
  const VERSION = "1.10.0";
  root.CDR_VERSION = VERSION;
  if (typeof module !== "undefined" && module.exports) module.exports = { version: VERSION };
})(typeof globalThis !== "undefined" ? globalThis : this);
