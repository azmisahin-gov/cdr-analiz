# CDR Analiz — Ajan Notları

## Tek sürüm kaynağı
- `version.js` → `VERSION`. Arayüz `CDR_VERSION` ile gösterir.
- `package.json` ve `version.json` aynı değeri taşır.
- Sürüm değiştirmek için: `npm run version:set -- x.y.z`.
- `CHANGELOG.md` içine `## [x.y.z]` girdisi ekle.
- `docs/YOL_HARITASI.md` güncel sürüm satırını ve ilgili başlığı güncelle.
- `npm run check` (sürüm denetimi dahil) ve `npm test` yeşil olmadan commit/yayın yok.

## Yayın akışı
1. Değişikliği küçük tut, test ekle.
2. Sürümü `npm run version:set -- x.y.z` ile artır.
3. CHANGELOG ve yol haritasını güncelle.
4. `npm run check && npm test`.
5. Branch → commit → push → PR → CI yeşil → squash merge.
6. GitHub Pages build `built` olunca canlıyı doğrula.

## Çıktı rolleri
- UDF: UYAP'ta düzenlenebilir resmî rapor taslağı.
- PDF: Ek-1 ayrıntılı döküm.
- Excel/CSV: veri eki.
- Uygulama e-imza üretmez ve UYAP'a belge göndermez.
