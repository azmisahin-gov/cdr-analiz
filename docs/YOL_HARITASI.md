# Yol Haritası

Sürüm numarası tek kaynaktan gelir: `version.js` → `VERSION`. Arayüz etiketi, `version.json`,
`package.json` ve raporlardaki sürüm aynı değeri kullanır. **Güncel sürüm: v1.11.3.**

## Sürüm kuralı
- Her değişiklikte `npm run version:set -- x.y.z` çalıştırılır.
- `CHANGELOG.md` içine `## [x.y.z]` girdisi ve bu dosyadaki ilgili başlık eklenir.
- `npm run version:check` ve `npm test` yeşil olmadan yayına alınmaz.

## v1.11.3 — 2026-12-09
- UDF gece-diğer ve en uzun 10 tabloları yeni sayfada başlar.
- UDF arayüz metinlerinden "taslak" kaldırıldı.
- Sayfa numarası/alt bilgi eklenmediği ve kesin düzen için PDF kullanılması not edildi.

## v1.11.2 — 2026-12-09
- UDF "TASLAK" ibaresi ve taslak uyarısı kaldırıldı.
- UDF dosya adından "Taslak" çıkarıldı.
- Top N, gece-diğer ve en uzun 10 tablolarına okunur kapsam notları eklendi.
- Sonuç ve Kanaat metni son rapor diline uyarlandı.

## v1.11.1 — 2026-12-09
- CSV GG/AA/YYYY tarih takası düzeltildi.
- Basit modda çoklu dosya seçimi düzeltildi.
- Aynı adlı dosyalar `a.csv`, `a.csv (2)` olarak ayrılır.
- IndexedDB kota/izin hataları kullanıcıya bildirilir.
- Ek-1 PDF top N dökümü, kriter kaydı olmayan numaraları da kapsar.
- UDF künyesine dava adı eklendi; gece-diğer başlığı düzeltildi.
- Numarası boş gece kayıtları gece-diğer listesine girmez.
- Bağımsız denetim raporu `AUDIT_REPORT.md` eklendi.

## v1.11.0 — 2026-12-09
- Ek-1 PDF: ilk N dışındaki tüm numaralar için tam gece dökümü; 10 numara sınırı yok.
- PDF bölüm sırası: top N özet → top N döküm → gece-diğer → gün saat yoğunluğu.
- PDF döküm tablolarından operatör sütunu kaldırıldı; operatör kaynak başlığında.
- PDF'te dosya adı kaynak başlığının altında; istatistik/bilgi dosyaları tablo.
- PDF künyesine bilirkişi ve rapor tarihi eklendi.
- Yoğunluk tablosunda gece saatleri kırmızı.
- PDF üretimi `pdf-export.js` modülüne alındı ve test edildi.
- Çoklu dava: seçilmeyen dosyalar davada kalmıyor; dava geçişinde son hâl kaydedilir.
- Ölü "Son çalışma" bandı kaldırıldı.

## v1.10.1 — 2026-12-09
- PDF: top5 altında gece-diğer (arama+SMS) tablosu.
- PDF: her kaynak için saatlik yoğunluk liste tablosu.
- PDF: kriter/renk açıklaması üstte.
- UDF: dosya adı kaynak başlığının altında.

## v1.10.0 — 2026-12-09
- Çoklu dava: Davalar paneli, Yeni dava, Aç, Sil.
- Dava bazında dosya + operatör/telefon + rapor künyesi saklanır.
- Dava adı alanı.
- Eski son çalışma "Önceki çalışma" davasına taşınır.
- Şifre saklanmaz.

## v1.9.1 — 2026-12-09
- UDF kaynak başlığı telefon+operatör; dosya adı altta.
- UDF/PDF sürüm bilgisi başlıktan kaldırıldı.
- PDF önce top5 tablosu, sonra top5 kriterli döküm.
- PDF ilk sayfa boş değil; diğer kaynaklar yeni sayfa.
- Operatör açılır listesi.
- Geri yüklemede operatör/telefon bilgileri de geri gelir.

## v1.9.0 — 2026-12-09
- Dosya listesi inceleme: checkbox, Veri/Bilgi etiketi, operatör/telefon, "Seçili dosyaları uygula".
- Son çalışma IndexedDB'de saklanır; "Geri yükle" ile tekrar yükleme yok.
- UDF materyal/kaynak başlığında telefon + operatör yan yana.
- UDF gece-diğer 10 numara.
- UDF her kaynak yeni sayfada.
- Ek-1 PDF yalnızca gece/uzun/SMS kriterli kayıtlar; her kaynak yeni sayfada.
- PDF'te top5/gece-diğer/en uzun 10 tabloları kaldırıldı.

## v1.8.1 — 2026-12-09
- Kaynak paneli kapalı/kaydırmalı; sonuç alanı küçülmüyor.
- Panel başlığında veri/bilgi dosya sayısı.
- Üst yazı yüklememe notu.

## v1.8.0 — 2026-12-09
- UDF ana gövdesi kaynak bazında; toplu analiz kaldırıldı.
- Her kaynak için yoğunluk, en çok 5, gece-diğer ve en uzun 10.
- Kaynak panelinde telefon numarası; materyal ve kaynak başlığında gösterim.
- Ek-1 PDF kaynak/telefon bazında ayrıldı.
- "Yöntem ve Sınırlar" kaldırıldı.

## v1.7.2 — 2026-12-09
- Karışık PDF/Excel/CSV çoklu yükleme düzeltildi.
- Şifreli Excel'lerde sırayla parola ve "Bu dosyayı atla".
- Üst yazı/bilgi PDF'leri materyalde "Bilgi" olarak listelenir.
- Taranmış PDF'ler için tek tek OCR notu.

## v1.7.1 — 2026-12-09
- Operatör bilgisi tahmin edilmez; her dosya için manuel giriş.
- Kaynaklar ve operatörler paneli; kayıt satırlarında kaynak operatörü.
- Çoklu dosya her dosya için ayrı kaynak; tek raporda kaynak bazında analiz.
- UDF'de "Kaynak Bazında Analiz" bölümü.

## v1.7.0 — 2026-12-09
- Rapor bilgileri paneli: mahkeme, dosya no, bilirkişi, görevlendirme, incelenen hat, operatör, sorular.
- UDF rapor iskeleti: künye, görev/sorular, materyal, bulgular, yöntem, sonuç, ekler.
- Operatör kolonu (1.7.1'de manuel kaynak operatörüne çevrildi).
- Ek-1 ayrıntılı döküm PDF'i ayrı sekmede açılır.
- Çoklu dosya kaynak özeti ve inceleme materyali tablosu.
- SMS sıralamaya katılımı varsayılan açık; Excel/CSV temel modda yardımcı çıktı.

## v1.6.0 — 2026-12-09
- UDF resmî rapor taslağı ana çıktı; PDF görsel/ek, Excel/CSV veri eki.
- UDF taslağında TASLAK/e-imza uyarısı ve Sonuç ve Kanaat bölümü.
- SMS satırları süreye bakılmaksızın listelenir; gece SMS'leri kırmızı.
- Tek sürüm kaynağı ve sürüm denetimi.

## Sıradaki adımlar
- UDF taslağını PDF'deki kişi bazında detay dökümleriyle eşitlemek.
- Rapor çıktısında sürüm/tarih bilgisini görünür kılmak (UDF/PDF/Excel).
- UYAP/e-imza adımlarının uygulama dışında olduğunu tüm çıktılarda korumak.
- Büyük dosyalarda sanal tablo ve dışa aktarma performansını ölçmek.

## Yapılmayacaklar
- Hukuki değerlendirme veya bilirkişi kanaati üretmek.
- E-imza üretmek veya UYAP'a belge göndermek.
- Kullanıcı onayı olmadan kapsamı büyütmek.
