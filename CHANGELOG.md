# Değişiklik Günlüğü

Bu proje [SemVer](https://semver.org/) kullanır. Tek sürüm kaynağı `version.js` içindeki `VERSION`
değeridir. Her sürümde `npm run version:set -- x.y.z` çalıştırılır; `CHANGELOG.md` ve
`docs/YOL_HARITASI.md` birlikte güncellenir.

## [1.11.3] - 2026-12-09

### Değişti
- **UDF sayfa düzeni**: Gece-diğer ve en uzun 10 görüşme tabloları yeni sayfada başlar; 10 satırlık tabloların sayfa sınırında bölünmesi azaltıldı.
- **UDF arayüz metinleri**: "taslak" ifadeleri kaldırıldı; UDF'nin sayfa numarası/alt bilgi eklemediği ve kesin sayfa düzeni için Ek-1 PDF kullanılması gerektiği not edildi.
- **README/yardım**: UDF-JS ile UYAP Editörü arasındaki sayfalama farkı açıklandı.

### Not
- UDF modeli `header: []`, `footer: []`, `footerAttributes: {}` olarak üretilir; "Sayfa …" yazısı UYAP Editörü'nün kendi göstergesidir.
- Uygulama e-imza üretmez ve UYAP'a belge göndermez.

## [1.11.2] - 2026-12-09

### Değişti
- **UDF son rapor biçimi**: "TASLAK" ibaresi ve taslak uyarısı kaldırıldı; rapor doğrudan son rapor gibi hazırlanır.
- **UDF dosya adı**: `CDR-Analiz-Raporu-Taslak-vX.Y.Z.udf` → `CDR-Analiz-Raporu-vX.Y.Z.udf`.
- **UDF tablo altı kapsam notları**: En çok konuşulan N, ilk N dışındaki gece görüşmeleri ve en uzun 10 görüşme tablolarının altına
  "X numaradan ... gösterilmiştir" biçiminde, daha okunur **Not:** satırı eklendi.
- **Sonuç ve Kanaat** metni son rapor diline uyarlandı.

### Korundu
- Uygulama e-imza üretmez ve UYAP'a belge göndermez sınırı korunur.

## [1.11.1] - 2026-12-09

### Düzeltildi
- **CSV tarih takası (kritik)**: `01/10/2023` gibi GG/AA/YYYY metin tarihleri SheetJS tarafından ABD biçimi sanılıp gün/ay yer değiştiriyordu (1 Ekim → 10 Ocak). CSV/metin artık ham okunur, tarih kendi ayrıştırıcımızla GG/AA/YYYY olarak çözülür.
- **Çoklu dosya seçimi**: "Basit" modda dosya seçici `multiple` özelliğini kaybediyordu; seçim artık her modda çoklu.
- **Aynı adlı dosyalar**: İki farklı `a.csv` tek kaynakta birleşiyordu; dosya listesinde `a.csv`, `a.csv (2)` olarak ayrılır.
- **IndexedDB hataları**: Kota/izin hatasında dava sessizce kaydedilmiyordu; artık kullanıcıya uyarı verilir.
- **Ek-1 PDF ilk N dökümü**: Kriterlere uyan kaydı olmayan üst numaralar da "kriterlere uyan kayıt yok" satırıyla gösterilir; top N tablosu ile döküm kapsamı eşleşir.
- **UDF künyesi**: "Dava adı" alanı UDF'ye aktarılır.
- **UDF başlığı**: "İlk N Dışındaki Gece Aramaları" → "İlk N Dışında Gece Yapılan Görüşmeler".
- **Gece-diğer listesi**: Numarası boş gece kayıtları listeye girmez.

### Not
- v1.11.0'daki Ek-1 PDF bölüm sırası ve numara bazında tam gece dökümü korunur.
- Bağımsız denetim raporu: `AUDIT_REPORT.md`.

## [1.11.0] - 2026-12-09

### Eklendi
- **Ek-1 PDF**: İlk N dışındaki **tüm numaralar** için numara bazında gece dökümü; 10 numara sınırı kaldırıldı.
- **Ek-1 PDF**: Künyeye **bilirkişi adı** ve **rapor tarihi** eklendi.

### Değişti
- **Ek-1 PDF bölüm sırası**: En çok konuşulan N özet → ilk N dökümü → ilk N dışı gece dökümü → gün saat yoğunluğu (en sonda, yeni sayfada).
- PDF döküm tablolarından **Operatör** sütunu kaldırıldı; operatör kaynak başlığında bir kez gösterilir.
- PDF'te **dosya adı** kaynak başlığının hemen altına alındı.
- PDF'te istatistik ve bilgi/üst yazı dosyaları **tablo** olarak sunulur.
- Gün saat yoğunluğu tablosunda **gece saatleri kırmızı** gösterilir.
- PDF üretimi `pdf-export.js` modülüne alındı; tarayıcı ve Node testleri aynı yerleşimi kullanır.

### Düzeltildi
- Çoklu davada **"Seçili dosyaları uygula"** sonrası seçilmeyen dosyalar davada kalıyordu.
- Dava değiştirirken açık davanın son hâli **kaydedilmeden** geçilebiliyordu.
- Kullanılmayan **"Son çalışma"** bandı ve ilgili ölü kod kaldırıldı.

## [1.10.1] - 2026-12-09

### Eklendi
- **Ek-1 PDF**: Top 5 tablosunun altına **"İlk 5 Dışında Gece Yapılan Görüşmeler"** tablosu (arama + SMS).
- **Ek-1 PDF**: Her kaynak için **Gün Saat Yoğunluğu** liste tablosu (00–23, tüm kayıtlar).
- **Ek-1 PDF**: Üst kısma kriter/renk açıklaması: gece saatleri kırmızı, uzun görüşmeler sarı.

### Değişti
- UDF'de **dosya adı** kaynak başlığının hemen altına alındı.

## [1.10.0] - 2026-12-09

### Eklendi
- **Çoklu dava yönetimi**: "Davalar" paneli; **Yeni dava**, **Aç**, **Sil**.
- Her dava kendi dosyalarını, operatör/telefon bilgilerini ve rapor künyesini (mahkeme, dosya no, bilirkişi, sorular) saklar.
- "Dava adı" alanı; boşsa dosya no / mahkeme / tarih ile otomatik adlandırılır.
- Eski "son çalışma" kaydı ilk açılışta **"Önceki çalışma"** adlı davaya taşınır.

### Değişti
- "Son çalışma" hızlı geri yükleme yerine **Davalar listesi** kullanılıyor.
- Şifreli dosyalar orijinal haliyle saklanır; **parola kaydedilmez**, açarken tekrar sorulur.

## [1.9.1] - 2026-12-09

### Değişti
- UDF kaynak başlığı: **KAYNAK N — Telefon · Operatör**; dosya adı bölümün altına alındı.
- UDF'de sürüm bilgisi başlıktan kaldırıldı; ilk kaynak boş sayfa bırakmadan başlıyor, diğerleri yeni sayfada.
- **Ek-1 PDF**:
  - Her kaynakta önce **En Çok Konuşulan 5 Numara** tablosu, sonra bu 5 numaranın **gece/uzun/SMS** kriterli dökümü.
  - Sürüm bilgisi ve "resmî/düzenlenebilir UDF" uyarısı kaldırıldı; yalnızca "Bu PDF ana raporun Ek-1 ayrıntılı dökümüdür." kaldı.
  - İlk kaynak boş sayfa bırakmadan başlıyor; diğer kaynaklar yeni sayfada.
  - Dosya adı kaynak bölümünün altında.
- Operatör alanları **açılır liste** oldu (Turkcell / Vodafone / Türk Telekom / Diğer).
- **"Son çalışma — Geri yükle"** operatör/telefon bilgilerini de geri getiriyor; tekrar yazmanız gerekmez.

## [1.9.0] - 2026-12-09

### Eklendi
- **Dosya listesi inceleme ekranı**: her dosya için checkbox, otomatik **Veri / Bilgi** etiketi, operatör ve telefon alanı; **"Seçili dosyaları uygula"** ile sadece seçilenler işlenir.
- **Son çalışma (IndexedDB)**: dosyalar cihazda saklanır; sayfa yenilense bile "Geri yükle" ile tekrar yüklemeye gerek kalmaz. "Sil" ile temizlenir.

### Değişti
- UDF İnceleme Materyali tablosunda **Kaynak / Dosya → Telefon → Operatör** sırası; telefon artık ayrı altta değil.
- UDF kaynak başlığı: **Kaynak adı → Telefon → Operatör**.
- UDF "İlk 5 dışındaki gece aramaları" listesi **15 → 10** numara.
- UDF'de **her kaynak yeni sayfada** başlıyor.
- **Ek-1 PDF**:
  - En çok konuşulan 5 / gece-diğer / en uzun 10 tabloları kaldırıldı.
  - Yalnızca **gece + uzun + SMS** kriterlerine uyan kayıtlar gösteriliyor; beyaz (kriter dışı) satırlar yok.
  - Kriter satırı (gece aralığı, uzun eşiği, SMS dahil) PDF başında yazıyor.
  - Her kaynak **yeni sayfada** başlıyor.

## [1.8.1] - 2026-12-09

### Düzeltildi
- "Kaynaklar ve operatörler" paneli varsayılan kapalı ve kaydırmalı; alt sonuç alanı artık küçülmüyor.
- Panel başlığında **kaç veri, kaç bilgi dosyası** olduğu gösteriliyor.
- Üst yazılara ihtiyaç yoksa hiç yüklenmemesi gerektiği yardım metnine eklendi.

## [1.8.0] - 2026-12-09

### Değişti
- UDF raporunun ana gövdesi artık **kaynak bazında analiz**; toplu/aggregate analiz bölümleri kaldırıldı.
- Her kaynak için ayrı ayrı: özet, **gün × saat yoğunluğu**, en çok konuşulan 5 numara, ilk 5 dışındaki gece aramaları, en uzun 10 görüşme.
- "Kaynaklar ve operatörler" panelinde **telefon numarası** alanı eklendi; UDF materyal tablosunda ve kaynak başlığında gösteriliyor.
- **Ek-1 PDF** kaynak/telefon bazında ayrıldı; kişi bazında ayrıntılı döküm her kaynağın altında.
- **"Yöntem ve Sınırlar"** bölümü kaldırıldı.

## [1.7.2] - 2026-12-09

### Düzeltildi
- **"Tüm dosyaları yükle" hatası**: çoklu yüklemede PDF dosyaları ve üst yazılar işlenemiyordu; karışık PDF/Excel/CSV yüklemesi artık destekleniyor.
- **Şifreli Excel** dosyaları çoklu yüklemede sırayla parola sorularak çözülüyor; "Bu dosyayı atla" seçeneği eklendi.
- **Üst yazı/bilgi PDF'leri** analiz edilmez; İnceleme Materyali'nde "Bilgi" olarak listelenir.
- Taranmış/metinsiz PDF'ler bilgi olarak işaretlenir; OCR için tek tek yükleme önerilir.

## [1.7.1] - 2026-12-09

### Değişti
- Operatör bilgisi artık **tahmin edilmez**; her kaynak dosya için "Kaynaklar ve operatörler" panelinden manuel girilir.
- Kayıt listelerindeki **Operatör** kolonu, kaydın geldiği kaynak dosyanın operatörünü gösterir.
- Çoklu dosya yüklemede her dosya **ayrı kaynak** olarak işlenir; tek ana raporda kaynak bazında ayrı analiz eklenir.
- UDF'de **"Kaynak Bazında Analiz"** bölümü ve "Bu rapor N kaynak dosyayı birlikte kapsar" notu eklendi.
- "Tahmini operatör / prefix" ifadeleri tüm rapor ve arayüzden kaldırıldı.

## [1.7.0] - 2026-12-09

### Eklendi
- Rapor bilgileri paneli: mahkeme, dosya no, bilirkişi, görevlendirme tarihi, incelenen hat, operatör ve mahkeme soruları.
- UDF ana rapor iskeleti: Künye, Görevlendirme ve Sorular, İnceleme Materyali, Bulgular, Yöntem, Sonuç ve Kanaat, Ekler.
- UDF ve listelerde operatör kolonu (prefix tahmini; manuel operatör girişi desteği).
- **Ek-1: Ayrıntılı döküm (PDF)** çıktısı; yeni sekmede açılır ve UDF'de Ekler bölümünde listelenir.
- Çoklu dosya kaynak özeti ve İnceleme Materyali tablosu (dosya, operatör, kayıt, tarih aralığı).
- SMS'in sıralamaya katılması varsayılan açık.
- Excel/CSV temel modda yardımcı çıktı olarak gizlendi.

### Değişti
- PDF çıktısı "Ek-1 ayrıntılı döküm" olarak yeniden konumlandırıldı; ana rapor UDF'dir.
- UDF'de incelenen hat/operatör bilgisi künye ve başlıkta gösteriliyor.

### Not
- Operatör bilgisi numara taşınabilirliği nedeniyle prefix tahminidir; kesin bilgi kaynak dosyadan veya manuel girişten gelir.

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
