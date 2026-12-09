# Bilirkişi Geri Bildirimi — v1.10.1 → v1.11.2

Bilirkişi v1.10.1'i inceledi ve Ek-1 PDF yerleşimi için aşağıdaki notları verdi.
Bu dosya notları, yapılan değişiklikleri ve doğrulama kanıtlarını kayıt altına alır.
v1.11.1, bağımsız denetim raporundaki (`AUDIT_REPORT.md`) düzeltmeleri de içerir.

## Not → değişiklik eşlemesi

| # | Bilirkişi notu | v1.10.1 davranışı | v1.11.x değişikliği |
|---|---|---|---|
| 1 | İlk 5 dışında gece yapılan görüşmeler liste değil, numara numara tablo olsun | Tek özet tablo, yalnızca ilk 10 numara | Her numara için ayrı tam döküm tablosu; 10 numara sınırı kaldırıldı |
| 2 | İlk 5 tablosunun hemen altında ilk 5 dökümü, sonra gece-diğer dökümü | Top 5 dökümü vardı; araya yoğunluk tablosu giriyordu | Sıra: top N özet → top N döküm → gece-diğer döküm → yoğunluk |
| 3 | Gün saat yoğunluğu en alta gidecek | Yoğunluk tablosu ortadaydı | Yoğunluk her kaynakta en sona alındı; yeni sayfada başlar |
| 4 | PDF'te her şey tablo olsun, normal liste sunulmasın | İstatistik satırı metin, bilgi dosyaları liste | İstatistik ve bilgi dosyaları tablo; gece-diğer tam tablo |
| 5 | Uzun görüşmeler sarı, gece saatleri kırmızı | Vardı | Korundu; gece sütunu `Saat`, yoğunluk tablosunda gece saatleri de kırmızı |
| 6 | Operatör her tabloda tekrar etmesin | Döküm tablolarında `Operatör` sütunu vardı | Sütun kaldırıldı; operatör kaynak başlığında bir kez |
| 7 | Dosya adı en altta değil, telefon/operatörün hemen altında | Kaynak bölümünün sonundaydı | Kaynak başlığının hemen altına alındı |
| 8 | Alttaki "sınırlılıklar ve yöntem" kısmı kaldırılsın | v1.8.0'da kaldırılmıştı; PDF'te yoktu | Değişiklik gerekmedi; README'deki eski ifade düzeltildi |
| 9 | Rapor künyesi | Mahkeme ve dosya no vardı; bilirkişi yoktu | Bilirkişi adı ve rapor tarihi künyeye eklendi |
| 10 | Tablo altına "X numaradan ilk 10'u gösterilmiştir" notu; diğer tablolarda da olsun | Yalnızca gece-diğer tablosunda küçük gri not | Top N, gece-diğer ve en uzun 10 tablosuna okunur **Not:** satırı eklendi |
| 11 | "Bu belge taslaktır" ibaresini kaldır; son rapor gibi hazırla | Başlıkta (TASLAK), uyarı paragrafı ve dosya adında "Taslak" | Kaldırıldı; UDF son rapor biçiminde |

## v1.11.1'de birleştirilen bağımsız denetim düzeltmeleri

| Bulgu | Düzeltme |
|---|---|
| CSV GG/AA/YYYY tarih takası | CSV/metin ham okunur; gün/ay takası giderildi |
| Basit modda çoklu dosya seçimi | Dosya seçici her modda `multiple` |
| Aynı adlı dosyalar | `a.csv`, `a.csv (2)` olarak ayrılır |
| IndexedDB sessiz hataları | Kota/izin hatası kullanıcıya bildirilir |
| Top N dökümünde eksik numara | Kriter kaydı olmayan üst numara da "kriterlere uyan kayıt yok" ile gösterilir |
| UDF künyesi | Dava adı aktarılır |
| UDF gece-diğer başlığı | "Görüşmeler" olarak düzeltildi |
| Boş numaralı gece kaydı | Gece-diğer listesine girmez |

## Sayfa düzeni ve sayfa numarası

- UDF bir **akış belgesidir**; sayfa sonları UDF-JS ile UYAP Editörü'nde farklı hesaplanabilir.
  Bu bir veri hatası değil, iki editörün sayfalama motorunun farkıdır.
- Uygulama UDF'ye **üst bilgi/alt bilgi ve sayfa numarası eklemez**:
  `header: []`, `footer: []`, `footerAttributes: {}`. UYAP Editörü'nde görülen "Sayfa …"
  yazısı editörün kendi sayfa göstergesidir; belge içeriğine yazılmaz.
- Tablo satırının sayfa sınırında bölünmesi UDF formatında engellenemez (satır için
  `cantSplit` benzeri bir alan yok). Bu nedenle **gece-diğer** ve **en uzun 10** tabloları
  yeni sayfada başlayacak şekilde açık `pageBreak` eklendi; 10 satırlık tablolar aynı sayfada kalır.
- Kesin ve her yerde aynı sayfa düzeni için **Ek-1 PDF** kullanılmalıdır.

## Denetim bulguları

| Alan | Bulgu | Durum |
|---|---|---|
| Ek-1 PDF bölüm sırası | Yoğunluk tablosu gece-diğer dökümünden önceydi | Düzeltildi |
| Ek-1 PDF gece-diğer | 10 numara sınırı ve yalnızca özet tablo | Düzeltildi: tüm numaralar, tam döküm |
| Ek-1 PDF operatör | Her döküm tablosunda tekrar | Düzeltildi: yalnızca kaynak başlığında |
| Ek-1 PDF dosya adı | Kaynak bölümünün sonunda | Kaynak başlığının altına alındı |
| Ek-1 PDF künye | Bilirkişi ve rapor tarihi yoktu | Eklendi |
| UDF başlıkları / sayfa kırılmaları | İlk kaynak boş sayfa bırakmıyor; diğer kaynaklar yeni sayfada; dosya adı başlığın altında | Değişiklik gerekmedi; testlerle doğrulandı |
| Çoklu dava / IndexedDB | "Seçili dosyaları uygula" sonrası seçilmeyen dosyalar davada kalıyordu | Düzeltildi |
| Çoklu dava geçişi | Dava değiştirirken açık davanın son hâli kaydedilmiyordu | Düzeltildi |
| Karışık dosya yükleme | Veri/bilgi/hata ayrımı ve şifreli dosya atlama çalışıyor | Değişiklik gerekmedi; kod ve testlerle doğrulandı |
| Operatör / telefon | Operatör tahmin edilmiyor; manuel değer kaynak başlığında | Değişiklik gerekmedi |
| Ölü kod | `workspaceBanner` ve `wsClear` hiç kullanılmıyordu | Kaldırıldı |

## Doğrulama kanıtları

- `npm run check` ve `npm test`: 37 test geçti, 0 başarısız.
- Testler: PDF bölüm sırası, 10 numara sınırının kaldırılması, operatör sütununun olmaması,
  gece/uzun/SMS kriterli top N dökümü ve gerçek PDF üretimi.
- UDF tablo altı notları test edildi: "21 numaradan en çok konuşulan 5", "16 numaradan ilk 10'u",
  "26 aramadan en uzun 10 görüşme".
- Üretilen örnek PDF (`27 kayıt, 5 top numara, 16 gece-diğer numara`) pypdf ile metin katmanından
  doğrulandı:
  - 3 sayfa.
  - Sıra: `Bilgi / Üst Yazı Dosyaları` (varsa) → `KAYNAK 1` → `En Çok Konuşulan 5 Numara` → `Numara Bazında Döküm` → `İlk 5 Dışındaki` → `Gün Saat Yoğunluğu`.
  - Yoğunluk tablosu son sayfada ve en sonda; bilgi/üst yazı tablosu kaynaklardan önce.
  - `Operatör` metni yalnızca 1 kez (kaynak başlığı).
  - 20 gece numarasının tamamı PDF'te.
  - Sarı satır (`1 0.96 0.62`) ve kırmızı gece saati (`0.835 0 0`) renkleri içerik akışında mevcut.

## Kapsam dışı

- Hukuki değerlendirme veya bilirkişi kanaati üretilmedi.
- UYAP'a belge gönderilmedi, e-imza üretilmedi.
- `main` dalına kullanıcı onayı olmadan merge edilmedi.
