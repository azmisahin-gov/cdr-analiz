# Değişiklik Günlüğü

Bu proje [SemVer](https://semver.org/) kullanır. Tek sürüm kaynağı `version.js` içindeki `VERSION`
değeridir. Her sürümde `npm run version:set -- x.y.z` çalıştırılır; `CHANGELOG.md` ve
`docs/YOL_HARITASI.md` birlikte güncellenir.

## [1.6.0] - 2026-12-09

### Eklendi
- UDF raporu ana/resmî çıktı olarak öne alındı; PDF görsel/ek kopya, Excel/CSV veri eki olarak etiketlendi.
- UDF taslağına "(TASLAK)" başlığı, e-imza/UYAP sınırı uyarısı ve "Sonuç ve Kanaat" bölümü eklendi.
- UDF raporunda en çok konuşulan ve gece-diğer tablolarına arama/SMS kırılımı eklendi.
- Tek sürüm kaynağı (`version.js`), `version.json`, sürüm denetim/bump aracı, CHANGELOG ve yol haritası eklendi.
- Yardım menüsüne "Mahkemeye hangi çıktı sunulur?" bölümü eklendi.

### Değişti
- PDF ve Excel çıktıları "resmî taslak değildir" notuyla işaretlendi.
- Uygulama sürümü arayüzde dinamik olarak gösteriliyor.

### Düzeltildi
- Gündüz SMS kayıtları "Sadece gece/uzun" filtresinde görünmüyordu; SMS satırları artık süreye bakılmaksızın listeleniyor.
- "Uzun görüşme" ölçütü yalnızca aramalara uygulanıyor; SMS/veri süresi "uzun" sayılmıyor.
- Gece SMS'leri Gece-Diğer listesine dahil edildi.

> Önceki sürümler için git geçmişine bakın.
