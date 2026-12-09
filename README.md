# CDR Analiz — Arama Kaydı Raporu

Tarayıcıda çalışan, **veriyi hiçbir yere göndermeyen** arama kaydı (CDR) analiz aracı.
Excel/CSV dosyanızı yükleyin; en çok konuşulan numaralar, gece aramaları, uzun görüşmeler
ve yazılı döküm raporu otomatik oluşsun.

> Gizli/güvenilir kayıtlar için tasarlandı: dosya sunucuya yüklenmez, tüm işlem
> tarayıcınızın içinde yapılır. Sayfa, `Content-Security-Policy` ile ağ erişimini
> teknik olarak da kapatır (`connect-src 'none'`).

## Canlı demo

**https://azmisahin-gov.github.io/cdr-analiz/**

Güncel sürüm: **v1.11.3**

> **Devir‑teslim / bakım talimatnamesi:** [TALIMATNAME.md](TALIMATNAME.md) — özellik denetimi, UI/UX önerileri, mimari, geliştirme ve test rehberi.

## Arayüz

Uygulama bir **masaüstü uygulaması** gibi çalışır: sabit başlık, solda adım rayı, ortada tek çalışma alanı
ve altta durum çubuğu. **Sayfa kaymaz**; yalnızca sonuç tabloları kendi içinde kayar.

1. **Dosya yükle** — büyük bırakma alanı + kısa ayarlar
2. **Sütunları eşle** — yalnızca otomatik tanıma başarısız olursa açılır
3. **Sonuç** — doğrulama şeridi, özet kartları, grafikler ve sekmeler

Uzun açıklamalar ekranda değil, sağ üstteki **?** düğmesindeki yardım penceresinde. Üst çubuktaki
**Uzman** düğmesi gelişmiş alanları açar; **Basit** modda ekran yalnızca 5 temel ayarı gösterir.

## Özellikler

- **Basit Mod (varsayılan) / Uzman Modu**: basit modda yalnızca Özet, En Çok Konuşulan, Gece‑Diğer ve Doğrulama sekmeleri görünür; filtreler, OCR, çoklu dosya, logo ve gelişmiş sekmeler uzman modunda açılır
- **Özet vitrini**: içgörü kartları (en yoğun saat, gece oranı, en uzun görüşme, en çok konuşulan), saatlik dağılım grafiği ve **Gün × Saat ısı haritası** (lejant + hücre tooltip'i)
- **Hızlı dönem seçimi**: Özet'in üstünde **Tümü · Son 7 gün · Son 30 gün · Özel…** düğmeleri (basit modda da erişilebilir)
- **Adım göstergesi**: Dosya yükle → Doğrula → Raporla
- **Erişilebilirlik**: klavyeyle sekme gezinme (← →), "İçeriğe geç" bağlantısı, görünür odak halkaları, ekran okuyucu etiketleri
- **Yöntem notu**: Excel'de ayrı **"Yöntem"** sayfası; PDF'te "Yöntem ve sınırlar" bölümü yer almaz (bilirkişi geri bildirimiyle kaldırıldı)
- **En çok konuşulan N numara** (varsayılan 5) — varsayılan olarak arama + SMS adedine göre (SMS kapatılabilir)
- **Gece penceresi** (varsayılan 22:00–07:00) → saatler **kırmızı**
- **Uzun görüşme eşiği** (varsayılan > 100 sn) → satırlar **sarı**
- **İlk N dışındaki numaralarla gece görüşmeleri** ayrı sekme/döküm — **numaraya göre gruplu**; Ek-1 PDF'te her numara için tam döküm tablosu (10 numara sınırı yok)
- **Sadece işaretli satırlar** (varsayılan açık): gece/uzun olmayan **aramalar** listeye dahil edilmez; **SMS satırları süreye bakılmaksızın her zaman gösterilir** (gündüz SMS'leri dahil). Arayüzden kapatılabilir
- **Sınır aşan aramalar** doğru yazılır:
  - `05:00'te başlayıp 08:00'de biten` → `05:00:00-08:00:00 (08:00'a kadar)`
  - Gece yarısını aşan → `23:50:00-00:05:00 (+1 gün)`
- **Renkli, sekmeli Excel** (`.xlsx`), **PDF** ve **CSV** indirme
- **Rapor bilgileri paneli**: mahkeme, dosya no, bilirkişi, görevlendirme tarihi, incelenen hat, operatör ve mahkeme soruları
- **UDF rapor iskeleti**: künye, görevlendirme/sorular, inceleme materyali, bulgular, yöntem, sonuç ve ekler
- **Ek-1 ayrıntılı döküm**: kişi bazında tarih-saat-süre listesi (PDF, ayrı sekmede)
- **Operatör kolonu**: her kaynak dosya için manuel girilir; raporda aynen kullanılır, tahmin edilmez
- **Kaynaklar ve operatörler paneli**: her dosya için manuel operatör; tek raporda kaynak bazında ayrı analiz
- **Çoklu dava yönetimi**: her dava kendi dosyaları + operatör/telefon + mahkeme künyesiyle saklanır; **Yeni dava / Aç / Sil**
- **Dava adı**: boşsa dosya no / mahkeme / tarih ile otomatik adlandırılır
- **Dosya listesi inceleme**: her dosya için checkbox, otomatik Veri/Bilgi etiketi, operatör + telefon; "Seçili dosyaları uygula"
- **Kaynak bazında analiz**: her operatör/telefon için ayrı gün×saat yoğunluğu, en çok 5 numara, gece-diğer ve en uzun 10 görüşme
- **Çoklu dosya kaynak özeti**: dosya, operatör, kayıt sayısı ve tarih aralığı
- **Çıktı rolleri**: **UDF** = UYAP'ta düzenlenebilir resmî rapor taslağı; **Ek-1 PDF** = ayrıntılı döküm; **Excel/CSV** = veri eki
- **Ek-1 PDF dökümü**: Türkçe karakter destekli, renkli tablolar (gece kırmızı, uzun sarı)
- **Şifreli Excel desteği**: parolayı tarayıcıda girin; dosya cihazdan çıkmadan çözülür
- **Dijital PDF desteği**: metin tabanlı PDF'lerde tablo çıkarımı (sütun hizalama ile)
- **Taranmış PDF için OCR** (tesseract.js, Türkçe): "OCR ile oku" düğmesi; yavaş ve hata yapabilir, Doğrulama ile kontrol edin
- **PWA / kurulabilir**: masaüstü veya telefona "uygulama" olarak kurulur, çevrimdışı çalışır
- **Evrensel operatör formatı**: Turkcell / Vodafone / Türk Telekom / BTK sütun adları ve tarih biçimleri otomatik tanınır
- **Otomatik + elle sütun eşleme**: tanınmayan sütunları "⚙️ Sütunları düzenle" ile elle eşleyin
- **Gelen/giden ayrımı**: `MOC/MTC`, `SMS-MO/MT`, `GPRS/veri`, `01/02/31/32` yorumlanır; analiz **karşı taraf** üzerinden yapılır. SMS'in görüşme süresi yoktur; "uzun görüşme" ölçütü yalnızca aramalara uygulanır, SMS satırları her zaman listelenir
- **Baz istasyonu / Hücre / IMEI** sütunları ham kayıtta gösterilir
- Tüm ayarlar arayüzden değiştirilebilir (N, gece aralığı, eşik, SMS'in sıralamaya katılması)
- **Tarih aralığı + numara filtresi**: hedef dönem/numaraya odaklanma
- **İki numara arası analiz**: seçilen iki hat arasındaki tüm görüşmeler
- **Baz istasyonu & IMEI özeti**: en sık bağlanılan baz/hücre ve cihaz değişimi
- **Yoğunluk**: saatlik/günlük dağılım, gün×saat ısı haritası ve en uzun 10 görüşme
- **Doğrulama paneli**: ham satır, geçerli/atlanan kayıt, tarih okuma oranı, sütun eşlemesi, ham ve işlenmiş örnek
- **Doğrulama‑önce akış**: sonuç ekranının üstünde ✅/⚠️ doğrulama şeridi; atlanan satır veya eksik eşleme varsa önce **Doğrulama** sekmesi açılır
- **Büyük dosya desteği**: Excel/CSV ayrıştırma **Web Worker**'da yapılır (arayüz donmaz), uzun listeler **sanal tablo** ile yalnızca görünen satırları çizer (100.000+ satırda da akıcı)
- **Türkçe CSV başlıkları**: UTF‑8/UTF‑16 kodlaması otomatik çözülür (BOM'suz dosyalarda da `Süre`, `Karşı Hat` gibi başlıklar bozulmaz)
- **Çoklu dosya birleştirme** ve **eşleme hatırlama** (aynı format tekrar eşlenmez)
- **Koyu tema**, **örnek şablon (.xlsx)** ve **PDF için isteğe bağlı logo**

## Operatör formatları ve sütun eşleme

Operatörler HTS/CDR verisini farklı biçimlerde verir; uygulama **esnek sütun tanıma** kullanır:

| Alan | Tanınan örnek sütun adları |
|---|---|
| Tarih-Saat | `Tarih-zaman`, `Tarih ve Saat`, `datetime` |
| Tarih / Saat | `Tarih` + `Saat` (ayrı sütunlar da olur) |
| Süre | `Süre`, `Süre (sn)`, `Duration`, `mm:ss`, `hh:mm:ss` |
| Arayan / Hat | `Arayan`, `MSISDN`, `Hat No`, `Caller` |
| Aranan / Karşı | `Aranan`, `Karşı Hat`, `Hedef`, `Called`, `Contact` |
| Tür / Yön | `Tip`, `Tür`, `Yön`, `MOC`, `MTC`, `SMS-MO`, `GPRS`, `01/02/31/32` |
| Baz / Hücre / IMEI | `Baz İstasyonu`, `Hücre ID`, `Cell ID`, `IMEI` |

Tanınmayan başlıklarda uygulama **Sütunları eşle** ekranını açar; elle seçip **Analiz et**'e basın.
Tarih+saat **ayrı veya birleşik**, tarih biçimi `GG.AA.YYYY` / `GG/AA/YYYY` / `YYYY-AA-GG` olabilir.

## Kullanım

1. Sayfayı açın. **Davalar** panelinden **Yeni dava** ile başlayın; kayıtlı bir dava varsa **Aç** ile dosyaları tekrar yüklemeden açın.
2. **Rapor bilgileri** panelini doldurun: dava adı, mahkeme, dosya no, bilirkişi, görevlendirme tarihi, incelenen hat, operatör ve mahkemenin soruları.
3. `.xlsx`, `.xls`, `.csv` veya **dijital `.pdf`** dosyalarınızı sürükleyip bırakın — **birden fazla dosya** seçebilirsiniz.
   Aynı davaya ait Turkcell/Vodafone/Türk Telekom dosyalarını birlikte yükleyin; her dosya ayrı kaynak olarak listelenir.
   Sütunlar otomatik eşlenir; tanınmazsa **Sütunları eşle** ekranından elle seçip **Analiz et**'e basın.
   (Taranmış/resim PDF'te metin katmanı yoktur; OCR gerekir — en iyisi operatörden Excel/CSV istemek.)
   **Üst yazı/bilgi PDF'leri** analiz edilmez; İnceleme Materyali'nde "Bilgi" olarak listelenir. İhtiyaç yoksa hiç yüklemeyin.
   **Şifreli Excel** dosyaları için sırayla parola sorulur; istenirse "Bu dosyayı atla" ile geçilir.
4. Açılan **Dosya listesi** ekranında her dosya için **Veri/Bilgi** etiketini ve **operatör + telefon** alanlarını kontrol edin.
   Üst yazıları istemiyorsanız checkbox'larını kaldırın; **"Seçili dosyaları uygula"**ya basın.
5. Sonuç ekranındaki **Kaynaklar ve operatörler** panelinde gerekirse bilgileri düzeltip **Bilgileri uygula**'ya basın.
6. **Raporu editörde aç (UDF)** ile ana raporu, **Ek-1: Ayrıntılı döküm (PDF)** ile kriterlere uyan kayıt listesini açın.
   Excel/CSV yalnızca yardımcı veri ekidir (Uzman modunda).
   Dava otomatik kaydedilir; sonra **Davalar** panelinden **Aç** ile devam edebilirsiniz.

### Basit Mod / Uzman Modu

- Üstteki **🎛️ Uzman modu** düğmesi gelişmiş yetenekleri açar; tercih tarayıcıda hatırlanır.
- **Basit mod (varsayılan)**: Özet (içgörü kartları + grafikler + ısı haritası), En Çok Konuşulan, Gece‑Diğer Numaralar, Doğrulama.
- **Uzman modu**: tarih/numara filtreleri, iki numara analizi, Baz & Cihaz, Yoğunluk, Tüm Kayıtlar, Döküm Raporu, CSV indirme, logo, çoklu dosya seçimi.

### Parola korumalı (şifreli) dosyalar

**Evet, şifreli Excel/Office dosyaları desteklenir.** Dosyayı yüklediğinizde uygulama
parola kutusu gösterir. Parolayı girdiğinizde dosya **yalnızca tarayıcınızın içinde**
(crypto-js ile) çözülür; parola ve dosya **hiçbir yere gönderilmez**.

- Desteklenen: modern Excel (agile/standard AES) ve eski `.xls` şifrelemesi
- Yanlış parolada "The password is incorrect" uyarısı verir
- Parolayı bilmiyorsanız dosya açılamaz (şifrelemenin amacı budur)

> Parola, sayfa tarafından saklanmaz; yalnızca o oturumdaki çözme işlemi için kullanılır.

## Yerel çalıştırma

```bash
python3 -m http.server 8000
# Tarayıcıda: http://localhost:8000
```

## GitHub Pages

`Settings → Pages → Source: Deploy from a branch → Branch: main / (root)`.

## Masaüstü / PWA (kurulabilir uygulama)

Uygulama bir **PWA**'dır: tarayıcıda açıp **"📲 Uygulamayı yükle"** düğmesiyle
(veya adres çubuğundaki yükle simgesiyle) masaüstüne/telefona kurulur.

- Windows / macOS / Linux: Chrome/Edge → **Yükle** → masaüstü kısayolu, ayrı pencere
- Android: Chrome → **Ana ekrana ekle**
- iPhone/iPad: Safari → **Paylaş → Ana Ekrana Ekle**
- Kurulduktan sonra **çevrimdışı** da açılır (service worker uygulama kabuğunu önbelleğe alır)
- **Otomatik güncelleme**: yeni sürüm yayınlandığında uygulama içinde "🔄 Yeni sürüm hazır — Yenile" bildirimi çıkar; tek tıkla güncellenir
- Yine de **hiçbir veri sunucuya gitmez**; çevrimdışıyken de aynı şekilde çalışır

> Not: PWA, tarayıcı motorunu kullanır; ayrı kurulum/güncelleme gerektirmez ve
> GitHub Pages'ten otomatik güncellenir.

## Python CLI (opsiyonel)

Komut satırında, parola korumalı dosyalarla da çalışan sürüm:

```bash
pip install pandas openpyxl msoffcrypto-tool xlrd
python cli/cdr_analiz.py "PAROLA" rapor.xlsx
```

Aynı analizi ve renkli Excel çıktısını üretir.

## Teknoloji

- [SheetJS](https://sheetjs.com/) — Excel/CSV okuma
- [ExcelJS](https://github.com/exceljs/exceljs) — renkli Excel yazma
- [officecrypto-tool](https://github.com/zurmokeeper/officecrypto-tool) — şifreli Office dosyalarını parola ile çözme (tarayıcı paketi)
- [jsPDF](https://github.com/parallax/jsPDF) + [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) — Ek-1 ayrıntılı döküm PDF'i (Türkçe için DejaVu fontu gömülü)
- [pdf.js](https://mozilla.github.io/pdf.js/) — dijital PDF'lerden metin/tablo çıkarma (tarayıcı-içi)
- [tesseract.js](https://tesseract.projectnaptha.com/) — taranmış PDF için OCR (Türkçe, tarayıcı-içi)
- Web Worker (`cdr-worker.js`) — Excel/CSV ayrıştırmasını ana iş parçacığından ayırır; sanal tablo ile uzun listeler hızlı kaydırılır
- Saf HTML/CSS/JS; sunucu ve veritabanı yok; service worker ile çevrimdışı

## UDF editöründe düzenleme (resmî rapor)

Sonuç ekranındaki **Raporu editörde aç (UDF)** düğmesi raporu
[UDF‑JS](https://azmisahin-gov.github.io/udf-js/editor/) editöründe açar. Bu, UYAP'ta
düzenlenebilir **resmî rapordur**; bilirkişi kontrol eder ve imzalar.
PDF ayrıntılı döküm eki (Ek-1), Excel/CSV ise veri ekidir; resmî rapor yerine geçmez.
Her dosya için operatör bilgisini sonuç ekranındaki **Kaynaklar ve operatörler** panelinden girin;
rapor bu bilgiyi aynen kullanır, tahmin etmez. Uygulama e-imza üretmez ve UYAP'a belge göndermez.
UDF bir akış belgesidir; sayfa sonları UDF-JS ve UYAP Editörü'nde farklı hesaplanabilir. Uygulama
UDF'ye sayfa numarası/alt bilgi eklemez; UYAP Editörü kendi sayfa göstergesini gösterebilir.
Gece-diğer ve en uzun görüşme tabloları yeni sayfada başlar. Kesin sayfa düzeni için Ek-1 PDF kullanın.
Rapor şu bölümlerle gelir:

1. Künye (mahkeme, dosya no, bilirkişi, incelenen hat/operatör)
2. Görevlendirme ve mahkemenin soruları
3. İnceleme materyali (dosya/operatör/telefon/kayıt/tarih aralığı)
4. **Kaynak bazında analiz** — her operatör/telefon için ayrı ayrı:
   - Kaynak özeti (kayıt/arama/SMS/gece/uzun)
   - **Gün × Saat yoğunluğu** (o kaynağa özel ısı haritası)
   - En çok konuşulan 5 numara
   - İlk 5 dışındaki gece aramaları
   - En uzun 10 görüşme
5. Sonuç ve kanaat (bilirkişi doldurur)
6. Ekler (Ek-1 kaynak bazında ayrıntılı döküm, Ek-2 orijinal operatör dosyaları)

> Toplu/aggregate analiz yoktur; her operatör ve telefon numarası kendi bölümünde analiz edilir.
> Ek-1 PDF'te her kaynak için önce **En Çok Konuşulan 5 Numara** tablosu, sonra **ilk 5 dışında gece yapılan aramalar/SMS'ler**, sonra **saatlik yoğunluk listesi**, en son bu 5 numaranın **gece + uzun + SMS** kriterli dökümü yer alır.

Editörden **PDF**, **Word** veya **.udf** (UYAP) olarak kaydedilir.

- Aynı alan adında (`azmisahin-gov.github.io`) belge `localStorage` ile taşınır (`?import=…`).
- Farklı alan adlarında URL parçası kullanılır (`#udf=…`); `?editor=<url>` ile başka bir editör
  dağıtımı gösterilebilir.
- Ağ isteği yoktur; belge cihazdan çıkmaz.

Ayrıntılı değerlendirme, alternatif entegrasyon yolları ve sınırlar: [ENTEGRASYON.md](ENTEGRASYON.md).

## Sürüm ve yayın

Sürümün tek kaynağı **`version.js`** içindeki `VERSION` değeridir. Arayüz etiketi, UDF/PDF/Excel
çıktıları, `package.json` ve `version.json` aynı değeri kullanır.

- **Sürüm artır:** `npm run version:set -- x.y.z`
- **Sürüm denetle:** `npm run version:check`
- **Değişiklik günlüğü:** [CHANGELOG.md](CHANGELOG.md)
- **Yol haritası:** [docs/YOL_HARITASI.md](docs/YOL_HARITASI.md)

Her sürümde `CHANGELOG.md` içine `## [x.y.z]` girdisi eklenir. `npm run check` ve `npm test`
yeşil olmadan yayına alınmaz. Ajanlar için ayrıntılı akış: [AGENTS.md](AGENTS.md).

## Testler

Bağımlılık gerekmez; Node 18+ yeterli:

```bash
npm run check   # sürüm denetimi + sözdizimi kontrolü
npm test        # cdr-core birim testleri (23 test)
```

Testler `cdr-core.js`'i doğrudan Node'da çalıştırır: CSV kodlaması, sütun eşleme, tarih/süre
ayrıştırma, gece/uzun/sınır aşan işaretleri, istatistik/sıralama, iki numara, filtreler ve rapor
metinleri. GitHub Actions her push/PR'da bu kontrolleri çalıştırır (`.github/workflows/ci.yml`).

## Lisans

MIT — bkz. [LICENSE](LICENSE).

> `sample/ornek_veri.csv` tamamen **kurgusal** örnek veridir; gerçek kişi/kayıt içermez.
