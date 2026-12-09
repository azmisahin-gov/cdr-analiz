# CDR / HTS Analiz Aracı — Devir‑Teslim ve Bakım Talimatnamesi

> **Sürüm:** 1.8.1 · **Tarih:** 2026‑12‑09 · **Durum:** Kaynak bazında analiz + telefon numarası + kaynak bazında Ek-1 + panel düzeni
> **Kapsam:** Bu belge, projeyi devralacak kişiye/ekibe **her şeyi kontrol etme, yeniden düzenleme,
> sadeleştirme, silme ve ekleme** yetkisi ve yol haritası vermek için yazılmıştır.
> Kod bilmeyen bir yönetici de, geliştirici de bu belgeden yararlanabilir.

---

## 0. Künye ve Tek Satır Özet

- **Ürün:** Tarayıcıda çalışan, veriyi cihazdan çıkarmayan **CDR/HTS (arama kaydı) analiz aracı**.
- **Adres:** https://azmisahin-gov.github.io/cdr-analiz/
- **Depo:** https://github.com/azmisahin-gov/cdr-analiz
- **Teknoloji:** Saf HTML/CSS/JS (sunucu yok), PWA, GitHub Pages.
- **Tek cümle:** Excel/CSV/dijital PDF yüklenir; en çok konuşulan numaralar, gece aramaları, uzun
  görüşmeler, baz/IMEI ve yoğunluk çıkarılır; UYAP'ta düzenlenebilir UDF taslağı ile renkli Excel/PDF/CSV çıktısı üretilir.

---

## 1. Yönetici Özeti (kod bilmeyenler için)

Bu araç bir **"hesaplayıcı + rapor üretici"**dir. Bir arama kaydı dosyası verirsiniz; araç:
1. dosyayı okur ve sütunları otomatik tanır,
2. "kiminle en çok konuşulmuş, hangi gece saatlerinde, hangi görüşmeler uzun" sorularını yanıtlar,
3. UYAP'ta düzenlenebilir **UDF taslağı** ile renkli bir Excel/PDF/CSV çıktısı üretir.

**Önemli:** Araç bir hukuk görüşü vermez; **karar mercii değildir**. Ürettiği çıktı, uzmanın
yorumlayacağı bir **ön çalışma/döküm**dür. Gizli veriyle çalıştığı için dosya **hiçbir sunucuya
gönderilmez**; tüm işlem kullanıcının tarayıcısında yapılır.

---

## 2. Ne Yapar / Ne Yapmaz

### Yapar
- Excel (`.xls/.xlsx`), CSV, **dijital (metin) PDF** okur; şifreli Excel'i parola ile açar.
- Operatör farklarını otomatik tanır (sütun adı, tarih biçimi, MOC/MTC/SMS kodları).
- En çok konuşulan N numara, gece (22:00–07:00), uzun (>100 sn) analizleri.
- Sınır aşan aramaları doğru yazar ("08:00'a kadar", "+1 gün").
- Baz istasyonu / IMEI özeti, gün×saat yoğunluğu, iki numara arası analiz.
- UYAP'ta düzenlenebilir **UDF rapor taslağı**; renkli, sekmeli Excel (veri eki); Türkçe karakterli **Ek-1 ayrıntılı döküm PDF**; CSV.
- **Çoklu dosya/operatör**: her dosya ayrı kaynak; operatör ve telefon numarası elle girilir, raporda aynen kullanılır (tahmin yok).
- **Kaynak bazında analiz**: her operatör/telefon için ayrı özet, gün×saat yoğunluğu, en çok 5 numara, gece-diğer ve en uzun 10 görüşme.
- Doğrulama paneli (okunan/atlanan satır, tarih okuma oranı, sütun eşlemesi, ham+işlenmiş örnek).
- PWA: telefona/masaüstüne kurulur, çevrimdışı açılır, "yeni sürüm hazır" bildirimi verir.

### Yapmaz
- Konuşma/SMS **içeriğini** göstermez (HTS zaten içerik içermez).
- Taranmış PDF'te **OCR** vardır ama **hata yapabilir**; dijital PDF/Excel/CSV kadar güvenilir değildir.
- Baz istasyonundan **kesin adres** üretmez (baz kimliği/LAC yorumu uzmanlık ister).
- Hukuki değerlendirme yapmaz; **delil yerine geçmez**, uzman raporuna girdidir.
- **E-imza üretmez ve UYAP'a belge göndermez**; bu adımlar bilirkişi tarafından tamamlanır.
- Çok büyük dosyalarda (yüz binlerce satır) tarayıcı performansı sınırlıdır (bkz. Yol Haritası).

---

## 3. Özellik Envanteri ve Gereklilik Değerlendirmesi

Aşağıdaki tablo **dürüst bir denetimdir**. "Ekleme" kararları çoğu zaman "her şey olsun" talebiyle
alındı; profesyonel kullanım için bazıları **varsayılan olarak gizlenmeli** veya **kaldırılmalıdır**.

| # | Özellik | Değerlendirme | Öneri |
|---|---------|---------------|-------|
| 1 | Excel/CSV okuma | **Kritik** | Tut |
| 2 | Dijital PDF okuma (sütun hizalama) | **Kritik** | Tut |
| 3 | Otomatik + elle sütun eşleme | **Kritik** | Tut, arayüzü sadeleştir |
| 4 | En çok konuşulan N numara | **Kritik** | Tut |
| 5 | Gece (22:00–07:00) kırmızı | **Kritik** | Tut |
| 6 | Uzun (>100 sn, yalnızca aramalar) sarı | **Kritik** | Tut |
| 7 | Sınır aşan arama notu | **Kritik** | Tut |
| 8 | Gece‑diğer (numaraya göre gruplu) | **Kritik** | Tut |
| 9 | "Sadece gece/uzun aramalar (+SMS)" | **Kritik** | Tut (varsayılan açık) |
| 10 | UDF + Excel/PDF/CSV çıktı | **Kritik** | Tut |
| 11 | **Doğrulama paneli** | **Kritik** | Tut; **öne çıkar** (güven için) |
| 12 | Tarih aralığı + numara filtresi | **Yüksek** | Tut |
| 13 | Gün × Saat yoğunluğu (ısı haritası) | **Yüksek (görsel)** | **Ana vitrin yap**, grafikleştir |
| 14 | İki numara arası analiz | **Yüksek** | Tut (uzman sekmesi) |
| 15 | Baz istasyonu + IMEI özeti | **Yüksek (HTS uzmanı)** | Tut (uzman sekmesi) |
| 16 | Eşleme hatırlama | **Faydalı** | Tut |
| 17 | Çoklu dosya birleştirme | **Faydalı** | Uzman moduna al |
| 18 | Örnek şablon (.xlsx) | **Faydalı** | Tut |
| 19 | Koyu tema | **Düşük** | Tut ya da kaldır (maliyeti düşük) |
| 20 | PDF logosu | **Düşük** | Opsiyonel; kurumsal istekte tut |
| 21 | OCR (taranmış PDF) | **Riskli/ağır** | Uzman moduna al + güçlü uyarı; alternatif: Excel/CSV iste |
| 22 | İngilizce dil | **Opsiyonel** | Gerçek talep gelirse ekle |
| 23 | Özel alan adı | **Opsiyonel** | Kurumsal kimlik isteğine bağlı |

**Sonuç:** Çekirdek 11 kalem ürünün belkemiği. 12–15 profesyonel değer katıyor. 16–18 kolaylık.
19–23 "iyi olur" seviyesinde. **Kaldırılması zorunlu hiçbir şey yok**, ama **hepsi aynı ekranda
gösterilmemeli**; "Basit / Uzman" ayrımı şart (bkz. Bölüm 5).

---

## 4. Profesyonel Kullanım Değerlendirmesi

**Bir uzman (avukat, bilirkişi, adli bilişim, telekom incelemeci) bunu kullanır mı?**
**Evet — şu koşullarla:**

1. **Doğruluk ve izlenebilirlik:** Doğrulama paneli, eşleme tablosu ve ham/işlenmiş örnek olmalı. (Var.)
2. **Odaklı iş akışı:** İlk açılışta 9 sekme ve onlarca alan **boğucu**. Varsayılan sade olmalı.
3. **Performans:** 50.000+ satırda takılmamalı. (Şu an 1.000 satır önizleme var; tam çözüm Yol Haritası'nda.)
4. **Güvenilir çıktı:** Excel/PDF açıldığında bozulmamalı, Türkçe karakterler doğru olmalı. (Var.)
5. **Gizlilik:** Dosya dışarı çıkmamalı. (Var; CSP `connect-src 'none'`.)
6. **Net sınırlar:** "Bu araç karar vermez, ön çalışmadır" uyarısı görünür olmalı.

**Riskler:** OCR'da yanlış rakam, düşük çözünürlüklü taramalar, çok büyük dosyada donma, kullanıcının
yanlış sütun eşlemesi. Bunların hepsi **Doğrulama** ile yakalanabilir; bu yüzden Doğrulama merkezde olmalı.

---

## 5. UI/UX Değerlendirmesi ve Öneriler

### 5.1 Mevcut durum (masaüstü kabuğu)
Sabit kabuk: **başlık** (marka, mod, tema, yardım, yükle) + **sol adım rayı** (1 Yükle · 2 Doğrula · 3 Raporla)
+ **tek çalışma alanı** + **durum çubuğu**. Sayfa kaymaz; yalnızca panel içerikleri kayar.
Ekranlar tek tek gösterilir: `#screen-upload` → `#mappingCard` → `#results`. Uzun yardım metinleri
`<dialog id="helpDialog">` içinde; ekranda yalnızca kısa yönlendirmeler var.
Basit modda yalnızca 5 temel ayar ve 4 sekme görünür; "Uzman" düğmesi gerisini açar.

### 5.2 Öneri: "Basit Mod" (varsayılan) + "Uzman Modu" — ✅ uygulandı (v1.1)
Uygulama: üst çubukta `🎛️ Uzman modu` / `🧭 Basit mod` düğmesi; `body.mode-basic` sınıfı ve
`data-expert` işaretli öğeler CSS ile gizlenir. Tercih `localStorage` (`cdr_mode`) ile hatırlanır.
- **Basit Mod sekmeleri (4):**
  1. **Özet** — büyük kartlar + **yoğunluk görseli** (aşağıda)
  2. **Kişiler** (En çok konuşulan)
  3. **Döküm** (gece/uzun işaretli)
  4. **Doğrulama**
- **Uzman Modu** (bir anahtar/düğme ile açılır): Baz & Cihaz, İki Numara, Tüm Kayıtlar, gelişmiş
  filtreler, OCR, çoklu dosya, logo, tema.
- Böylece "sıradan kullanıcı" sade akışı görür; "uzman" derinliğe iner.

### 5.3 Görsel odak: Gün × Saat Yoğunluğu (sizin dikkatinizi çeken yer)
Bu, ürünün **en anlaşılır ve etkileyici** çıktısı. Öneri:
- **Ana sayfaya taşı** (Özet'in üstünde), bir **"Isı Haritası"** başlığıyla.
- **Renk lejantı** ekle (az → çok), **eksen etiketleri** (Pzt…Paz × 00…23), hücreye gelince **tooltip**
  ("Salı 23:00 — 12 kayıt").
- İstersen **Chart.js** (yerel `vendor/` ile) kullanarak:
  - saatlik **bar grafik** (00–23),
  - günlük **çizgi grafik**,
  - ısı haritası (matris).
- Yanına **"İçgörü" kartları**: *En yoğun saat*, *Gece oranı*, *En uzun görüşme*, *En çok konuşulan*.
- Mobilde yatay kaydırma + sabit gün etiketi.

### 5.4 Diğer UX iyileştirmeleri
- **Adım göstergesi:** 1) Yükle → 2) Doğrula → 3) Sonuç. (Şu an numaralı ama görsel adım yok.)
- **Boş durumlar:** "Henüz dosya yok" için yönlendirici metin.
- **Hata mesajları:** "Ne oldu + ne yapmalıyım" biçiminde (kısmen var).
- **Erişilebilirlik:** kontrast, klavye, `aria` etiketleri.
- **Tutarlı renk paleti:** kırmızı/sarı anlam taşımalı; başka yerde dekoratif kullanılmamalı.
- **Sadeleştirme:** Aynı işi yapan iki kontrol varsa teke indir (ör. "Sütunları düzenle" tek yerden).

---

## 6. Mimari ve Dosya Yapısı

```
/index.html            Arayüz iskeleti (ayarlar, yükleme, sekmeler, yardım)
/styles.css            Görünüm (renkler, karanlık tema, tablolar, ısı haritası, sanal tablo)
/app.js                Arayüz mantığı: dosya okuma, eşleme, render, dışa aktarma, PWA
/cdr-core.js           Saf analiz motoru (tarayıcı+Node): okuma, tarih/süre, eşleme, analiz, Excel
/cdr-worker.js         Web Worker: Excel/CSV ayrıştırması (ana iş parçacığı donmasın)
/sw.js                 Service worker (önbellek, güncelleme bildirimi)
/manifest.webmanifest  PWA tanımı
/icons/                PWA ikonları
/vendor/               Yerel kütüphaneler (CDN yok)
  ├─ xlsx.full.min.js        Excel/CSV okuma (SheetJS)
  ├─ exceljs.min.js          Renkli Excel yazma
  ├─ officecrypto.browser.js Şifreli Office çözme (AES/xls)
  ├─ pdf.min.js / pdf.worker.min.js  PDF okuma (pdf.js)
  ├─ jspdf.umd.min.js / jspdf.plugin.autotable.min.js  PDF yazma
  ├─ pdf-fonts.js            PDF için Türkçe font (DejaVu alt küme)
  └─ tesseract*              OCR (yalnızca taranmış PDF'te, talep üzerine yüklenir)
/sample/ornek_veri.csv Örnek (kurgusal) veri
/cli/cdr_analiz.py     Opsiyonel Python komut satırı sürümü
/README.md             Kısa tanıtım
/TALIMATNAME.md        Bu belge
```

### Dosya sorumlulukları
- **`cdr-core.js`** iş kurallarını içerir; UI'dan bağımsızdır. Değiştirirken dikkat: Node testleri bunu kullanır.
- **`app.js`** yalnızca sunum/etkileşim yapar; iş kuralı eklemeyin, `cdr-core.js`'e ekleyin.
- **`cdr-worker.js`** yalnızca `CDRCore.readGrids` çağırır; iş kuralı eklemeyin. Worker kullanılamazsa
  (ör. `file://`) `app.js` aynı işi ana iş parçacığında yapar (otomatik geri dönüş).
- **`vendor/`** dışarıdan gelir; elle düzenlenmez.

---

## 7. Veri Akışı

```
Dosya → readGrids()  ──►  autoMap()/elle eşleme  ──►  buildRecords()
      (Excel/CSV/PDF)         (sütun eşleme)            (tarih/süre/tür/karşı taraf)
                                                              │
                       applyFilters() (tarih + numara)        │
                                                              ▼
                                                        analyze()
        ┌──────────────┬───────────────┬──────────────┬──────────────┐
        │ tops         │ other         │ baseSummary  │ density      │ pair / longest
        │ (en çok)     │ (gece-diğer)  │ (baz)        │ (yoğunluk)   │
        └──────────────┴───────────────┴──────────────┴──────────────┘
                                                              │
                        render() / buildWorkbook() / buildPdfDoc()
```

---

## 8. Beklenen Veri Formatları ve Operatör Notları

- **Zorunlu alanlar:** Tarih (veya Tarih+Saat), Süre, ve en az bir numara sütunu.
- **Esnek alanlar:** Tarih+saat ayrı/birleşik, `GG.AA.YYYY`/`GG/AA/YYYY`/`YYYY-AA-GG`,
  `mm:ss`/`hh:mm:ss` süre, `MOC/MTC`, `SMS-MO/MT`, `80/90` SMS, `50-55` MMS, `01/02/31/32`.
- **Tanınan sütun adları:** `MSISDN`, `Hat No`, `Arayan`, `Aranan`, `Karşı Hat`, `Hedef`, `Tarih`,
  `Saat`, `Süre`, `Tür`, `Yön`, `Baz İstasyonu`, `Hücre/Cell ID`, `IMEI`, `LAC`, `IP`.
- **Operatör farkı:** Turkcell/Vodafone/Türk Telekom farklı sütun/tarih/kod kullanır; otomatik tanınır.
- **PDF:** Dijital PDF'te tablo çıkarılır. Taranmışsa OCR (yavaş, hatalı olabilir).
- **En sağlıklı:** Operatörden **Excel/CSV** istemek. PDF "yazdırma" kopyasıdır.

---

## 9. Kurulum, Çalıştırma, Yayın

### Yerel çalıştırma (en kolay)
```bash
cd proje-klasörü
python3 -m http.server 8000
# Tarayıcı: http://localhost:8000
```
> `index.html`'e çift tıklamak yerine **yerel sunucu** kullanın (dosya yükleme/CSP daha sorunsuz).

### GitHub Pages yayını
- Depo: `azmisahin-gov/cdr-analiz`, dal: `main`, kök: `/`.
- `Settings → Pages → Deploy from a branch → main / (root)`.
- `.nojekyll` dosyası kökte olmalı (Jekyll işlemesini kapatır).
- Push sonrası ~1 dk içinde yayınlanır; tarayıcı önbelleği için "Yeni sürüm hazır" bildirimi çıkar.

### Gereksinimler
- Modern tarayıcı (Chrome/Edge/Firefox/Safari güncel). İnternet yalnızca ilk yüklemede (sonra PWA önbelleği).

---

## 10. Geliştirme Rehberi (Ekle / Değiştir / Sil)

> Kural: **İş mantığı `cdr-core.js`**, **arayüz `app.js`**. İkisini karıştırmayın.

### 10.1 Yeni sütun adı (alias) tanımak
`cdr-core.js` → `ALIASES` nesnesi:
```js
ALIASES.caller.push("yeni sutun adi");
```
> Normalize edilmiş (küçük harf, Türkçe karakter sadeleşmiş) yazın.

### 10.2 Varsayılanları değiştirmek
`cdr-core.js` → `DEFAULTS`:
```js
const DEFAULTS = { topN: 5, nightStart: "22:00", nightEnd: "07:00", longSeconds: 100, includeSms: false, onlyHighlighted: true };
```
> Arayüzdeki varsayılan değerler `index.html`'deki `value="..."` ile de eşleşmeli.

### 10.3 Yeni sekme/panel eklemek
1. `index.html` → `<div class="tabs">` içine `<button class="tab-btn" data-tab="yeni">Yeni</button>`
2. `index.html` → panellerin yanına `<div id="panel-yeni" class="panel hidden"></div>`
3. `app.js` → `render(a)` içine `renderYeni(a);` ekleyin ve `function renderYeni(a){ ... $("panel-yeni").innerHTML=... }` yazın.
> Sekme geçişi `switchTab` otomatik çalışır (`data-tab` ↔ `panel-<ad>`).

### 10.4 Renkleri değiştirmek
`styles.css` → kök değişkenler (`--brand`, `--red`, `--yellow`) ve `.night`, `tr.long` sınıfları.
> Kırmızı = gece, sarı = uzun anlamını koruyun; başka yerde kullanmayın.

### 10.5 Dışa aktarmayı değiştirmek
- Excel: `cdr-core.js` → `buildWorkbook()` (ExcelJS).
- PDF: `app.js` → `buildPdfDoc()` (jsPDF + autotable + `PDF_FONTS`).
- CSV: `cdr-core.js` → `toCSV()`.

### 10.6 Bir özelliği kaldırmak / gizlemek
- **Gizlemek (önerilen):** `index.html`'de ilgili sekme/alanı kaldırın veya "Uzman Modu" bloğuna taşıyın.
  `app.js`'deki render fonksiyonu kalsa bile görünmez.
- **Tamamen kaldırmak:** ilgili render çağrısını, paneli, fonksiyonu ve varsa `cdr-core` hesabını silin.
- **OCR'ı kaldırmak:** `ocrPdf`, `ensureTesseract`, `getOcrWorker`, `linesFromTsv`, `handlePdf` içindeki
  OCR dalı; `vendor/tesseract*` klasörleri; CSP'deki `'wasm-unsafe-eval'` ve `blob:`.

### 10.7 Testler
- **Birim testleri (hazır):** `npm test` → `tests/core.test.js` (15 test, bağımlılık yok).
  Kapsam: CSV kodlaması (UTF-8/UTF-16), sütun eşleme, tarih/süre ayrıştırma, gece/uzun/sınır aşan
  işaretleri, istatistik/sıralama, iki numara, filtreler, `methodLines`, `toCSV`.
- **Sözdizimi:** `npm run check` (`app.js`, `cdr-core.js`, `cdr-worker.js`, `sw.js`).
- **CI:** `.github/workflows/ci.yml` her push/PR'da `npm run check` + `npm test` çalıştırır.
- **Tarayıcı testi:** bir iframe içinde `index.html` yükleyip `iframe.contentWindow.CDRApp` üzerinden
  `processBuffer`/`runDemo`/`ocrPdf` çağırın (bu projede kullanılan yöntem).
- **Kabul testi:** Bölüm 11 listesi.

### 10.8 Sürüm/önbellek
- Her yayında `sw.js` içindeki `CACHE = "cdr-analiz-vNN"` değerini artırın.
- `ASSETS` listesine **büyük OCR dosyalarını eklemeyin** (kurulum şişer); OCR talep üzerine yüklenir.
- Değişiklikten sonra `sw.js`'i de güncelleyin ki kullanıcı "Yeni sürüm hazır" görsün.

---

## 11. Test ve Doğrulama Kontrol Listesi (her sürümde)

- [ ] `python3 -m http.server` ile açılıyor; konsolda hata yok.
- [ ] "Örnek veriyle dene": 18 kayıt; 17 arama, 1 SMS; 9 gece; 7 uzun.
- [ ] En çok konuşulan 5 numara listeleniyor; gece saatleri kırmızı; >100 sn satırlar sarı.
- [ ] Sınır aşan satır: `05:00:00-08:00:00 (08:00'a kadar)` ve `23:50:00-00:05:00 (+1 gün)`.
- [ ] Her numara bloğunda "X kayıt (toplam Y) · N arama, M SMS" doğru.
- [ ] "Sadece gece/uzun aramalar (+SMS)" aç/kapa davranışı doğru; gündüz SMS'leri de görünür.
- [ ] Tarih aralığı ve numara filtresi sonuçları doğru daraltıyor.
- [ ] İki numara: doğru kayıt sayısı/süre.
- [ ] Baz & Cihaz ve Yoğunluk sekmeleri dolu (veri varsa).
- [ ] Doğrulama: ham/geçerli/atlanan, tarih okuma %100 (temiz veride), eşleme tablosu doğru.
- [ ] Doğrulama şeridi: temiz veride yeşil "✅ %100"; atlanan satır varsa sarı "⚠️" ve **Doğrulama** sekmesi açılıyor.
- [ ] Basit mod (varsayılan): yalnızca 4 sekme + filtreler/logo/CSV gizli; "🎛️ Uzman modu" ile hepsi açılıyor, tercih yenilemede hatırlanıyor.
- [ ] Özet vitrini: 4 içgörü kartı, saatlik grafik ve Gün×Saat ısı haritası dolu; hücre tooltip'i "Salı 23:00 — N kayıt" gösteriyor.
- [ ] Büyük dosya: 5.000+ satırlık CSV'de arayüz donmuyor (worker), "Tüm Kayıtlar"da DOM'da ~30–50 satır var (sanal tablo), kaydırma doğru satırları gösteriyor.
- [ ] BOM'suz Türkçe CSV: `Süre`, `Karşı Hat` başlıkları bozulmadan otomatik eşleniyor.
- [ ] Adım göstergesi: yükleme öncesi 1, analiz sonrası 2, indirme sonrası 3 aktif.
- [ ] Dönem çipleri: "Son 7 gün" kayıtları daraltıyor, "Tümü" geri alıyor, etiket `GG.AA.YYYY → GG.AA.YYYY`.
- [ ] Sekmelerde ←/→ tuşları görünür sekmeler arasında geçiş yapıyor; `aria-selected` doğru.
- [ ] PDF'te "8) Yöntem ve sınırlar" bölümü; Excel'de "Yöntem" sayfası var.
- [ ] "Editörde düzenle": UDF‑JS editörü yeni sekmede açılıyor, rapor düzenlenebilir geliyor
      (aynı kaynakta `?import`, farklı kaynakta `#udf`); bkz. `ENTEGRASYON.md`.
- [ ] Raporda **Gün × Saat ısı haritası görseli** var (bölüm 2); PDF'te de bölüm 6'da gömülü.
- [ ] Editör açılırken ayrıca dosya indirilmiyor (noopener düzeltmesi).
- [ ] Excel açılıyor; renkler ve sekmeler yerinde; Türkçe karakterler doğru.
- [ ] PDF açılıyor; gece kırmızı, uzun sarı; sayfa numarası var.
- [ ] CSV Türkçe karakterlerle açılıyor (Excel'de).
- [ ] Dijital PDF (`ornek.pdf` tipi) doğru okunuyor: tarih/saat/süre.
- [ ] Taranmış PDF: "OCR ile oku" düğmesi çıkıyor; OCR sonrası Doğrulama ile kontrol ediliyor.
- [ ] Şifreli Excel: parola soruluyor; doğru parola açıyor, yanlış parola uyarıyor.
- [ ] Çoklu dosya: aynı format birleşiyor; farklı formatta uyarı veriyor.
- [ ] PWA: "Uygulamayı yükle" görünüyor; çevrimdışı açılıyor.
- [ ] Yeni sürüm push edilince "Yeni sürüm hazır — Yenile" çıkıyor.

---

## 12. Gizlilik, Güvenlik, Yasal Not

- **İstemci taraflı:** Dosya sunucuya gitmez. Ağ erişimi `connect-src 'none'` ile kapalıdır
  (OCR için yalnızca aynı kaynaktan `wasm`/dil verisi yüklenir; dışarıya veri çıkmaz).
- **Parola:** Saklanmaz; yalnızca o anki çözme için kullanılır.
- **Gizli örnekler:** Gerçek HTS dosyalarını **herkese açık depoya koymayın**. Test için maskelenmiş/kurgusal veri kullanın.
- **Üçüncü taraf dönüştürücüler:** Gizli veriyi internetteki "PDF→Excel" sitelerine **yüklemeyin**.
- **Yasal:** Araç delil üretmez; uzman raporuna **girdi** hazırlar. Nihai değerlendirme uzmanın/mahkemenin işidir.
  Çıktıların doğruluğu **Doğrulama** ile teyit edilmelidir. OCR sonuçları özellikle kontrol edilmelidir.

---

## 13. Sürüm ve Bakım

- **Sürüm izleme:** `sw.js` → `CACHE = "cdr-analiz-vNN"`.
- **Yayın adımları:** değiştir → `npm run check` → `npm test` → `sw.js` önbelleğini artır → commit → push
  (tercihen dal + PR; CI yeşilse birleştir).
- **Geri alma:** GitHub'da önceki commit'e revert; Pages otomatik yeniden yayınlar.
- **Bağımlılıklar:** `vendor/` içinde sabittir; güncelleme gerektiğinde resmi sürümle değiştirin ve test edin.
- **Yedek:** Depo + `cdr-analiz.zip` (OCR varlıkları hariç) yeterlidir; OCR için `vendor/tesseract*` gerekir.

---

## 14. Yol Haritası ve Öncelikler (devralan için öneri)

### P0 — Bir sonraki turda yapılması gerekenler
1. ~~**Basit/Uzman mod ayrımı** (arayüz sadeleştirme).~~ **✅ Yapıldı (v1.1)**
   Üstte `🎛️ Uzman modu` / `🧭 Basit mod` düğmesi; tercih `localStorage`'ta. Basit modda 4 sekme
   (Özet, En Çok Konuşulan, Gece‑Diğer, Doğrulama); filtreler, logo, CSV, çoklu dosya ve gelişmiş
   sekmeler `data-expert` ile gizlenir.
2. ~~**Yoğunluk görselini ana vitrin yap** (lejant, eksen, tooltip).~~ **✅ Yapıldı (v1.1)**
   Özet'in en üstünde 4 içgörü kartı + saatlik SVG grafik + Gün×Saat ısı haritası (lejant, eksen,
   hücre tooltip'i, mobilde yatay kaydırma). Ek bağımlılık yok (Chart.js gerekmedi).
3. ~~**Büyük dosya performansı:** Web Worker'da parse + sanal tablo.~~ **✅ Yapıldı (v1.1)**
   `cdr-worker.js` ayrıştırmayı ana iş parçacığından ayırır (worker yoksa otomatik geri dönüş);
   300+ satırlık listelerde sanal tablo yalnızca görünen satırları çizer (5.000 satır testi: ~4,7 sn,
   DOM'da ~40 satır). Ek olarak BOM'suz Türkçe CSV'lerde başlık bozulması giderildi.
4. ~~**Doğrulama panelini** ilk akışa bağla ("Analiz → önce doğrula").~~ **✅ Yapıldı (v1.1)**
   Sonuç üstünde ✅/⚠️ doğrulama şeridi; atlanan satır veya eksik eşleme varsa önce Doğrulama açılır.

> **Sonraki adım:** P1 listesi (tarih filtresini Özet'e taşıma, PDF/Excel'e yöntem notu, erişilebilirlik).

### P1 — Değer katan
5. ~~Tarih aralığı filtresini Özet'e taşı (hızlı erişim).~~ **✅ Yapıldı (v1.2)**
   Özet'in üstünde `Tümü · Son 7 gün · Son 30 gün · Özel…` çipleri; `Özel…` uzman moduna geçip tarih alanına odaklanır.
6. ~~PDF/Excel'e kısa "içindekiler" ve "yöntem" notu.~~ **✅ Yapıldı (v1.2)**
   PDF'te "8) Yöntem ve sınırlar"; Excel'de **"Yöntem"** sayfası (`CDRCore.methodLines`).
7. ~~Erişilebilirlik + mobil iyileştirmeler.~~ **✅ Yapıldı (v1.2)**
   "İçeriğe geç", `role=tablist/tab/tabpanel`, `aria-selected`, ←/→/Home/End ile sekme gezinme,
   `:focus-visible` halkaları, `aria-live` mesaj alanı, mobilde yatay kaydırmalı sekmeler, adım göstergesi.
8. ~~Hata/uyarı metinlerini sadeleştir.~~ **✅ Kısmen (v1.2)** — doğrulama şeridi ve kısa mesajlar; metin sadeleştirme süregelen iş.

### P2 — Opsiyonel
9. İngilizce dil (i18n).
10. Kurumsal logo/alan adı.
11. OCR doğruluğunu artırma (yüksek çözünürlük, ön işleme, dil modeli).

---

## 15. Gereksinim Çıkarımı — Yeni Müşteri/Kullanıcı için Soru Listesi

Yeni bir talep geldiğinde **kod yazmadan önce** şunları netleştirin:
1. **Amaç:** Bu raporla hangi karar verilecek? (soruşturma, boşanma, ticari uyuşmazlık…)
2. **Veri kaynağı:** Hangi operatör, hangi format (Excel/CSV/PDF), kaç dosya?
3. **Kapsam:** Hangi numara(lar), hangi tarih aralığı?
4. **Eşikler:** Gece kaç–kaç? "Uzun" kaç saniye? İlk kaç numara?
5. **Çıktı:** Excel mi, PDF mi, CSV mi? Kim görecek? Gizlilik seviyesi?
6. **Hacim:** Kaç satır bekleniyor? (performans planı)
7. **Teknik seviye:** Kullanıcı kendi mi çalıştıracak, yoksa siz mi?
8. **Yasal/kurumsal:** Rapor başlığı, kurum, imza, dil, marka gerekli mi?
9. **Başarı ölçütü:** "Doğru" çıktı nasıl anlaşılacak? (örnek veri ile kabul testi)

> Bu 9 cevap, çoğu belirsizliği çözer. "Her şey olsun" yerine **amaç → minimum özellik** yaklaşımı
> hem daha hızlı hem daha kullanışlıdır.

---

## 16. Devir‑Teslim Kontrol Listesi

- [ ] Depo erişimi (yazma) devredildi.
- [ ] GitHub Pages kaynağı (main / root) doğrulandı.
- [ ] Alan adı/CNAME kullanılacaksa DNS erişimi devredildi (opsiyonel).
- [ ] `vendor/` kütüphaneleri ve sürümleri kayıtlı.
- [ ] `sw.js` önbellek sürümü güncel.
- [ ] `npm run check` ve `npm test` temiz (CI yeşil).
- [ ] Masaüstü kabuğu: sayfa kaymıyor (yalnızca paneller kayıyor), adım rayı doğru ilerliyor.
- [ ] "?" yardım penceresi açılıp kapanıyor (Esc ve arka plan tıklaması dahil).
- [ ] "Yeni dosya" düğmesi ve 1. adım yükleme ekranına dönüyor.
- [ ] Mobil (≤860 px): adım rayı yatay şeride dönüşüyor, sekmeler yatay kayıyor.
- [ ] Bu talimatname ve README okundu.
- [ ] Bölüm 11 kabul testleri geçti.
- [ ] Gizli örnek veriler depoda **yok** (yalnızca kurgusal `sample/ornek_veri.csv`).
- [ ] Bilinen sınırlar (OCR, büyük dosya, baz yorumu) yazılı olarak iletildi.
- [ ] Sonraki yol haritası (P0) üzerinde anlaşıldı.

---

## 17. Sözlük

| Terim | Açıklama |
|---|---|
| **CDR** | Call Detail Record — arama/mesaj detay kaydı |
| **HTS** | Historical Traffic Search — geçmişe dönük iletişim trafiği dökümü |
| **MSISDN** | GSM hattının numarası |
| **MOC / MTC** | Giden / Gelen arama (Mobile Originated / Terminated Call) |
| **SMS‑MO / SMS‑MT** | Giden / Gelen SMS |
| **GPRS / DATA** | Mobil veri/internet bağlantısı |
| **Cell ID / LAC** | Hücre kimliği / konum alan kodu (yaklaşık konum) |
| **IMEI / IMSI** | Cihaz kimliği / SIM kimliği |
| **Gece** | Varsayılan 22:00–07:00 (ayarlanabilir) |
| **Uzun** | Varsayılan >100 sn (ayarlanabilir) |
| **Döküm** | Kayıtların tarih/saat/süre ile listelenmesi |
| **Karşı taraf** | Görüşülen numara (gelen/giden ayrımından türetilir) |
| **Baz istasyonu** | Görüşme anında bağlanılan hücre; kesin adres değil, bölge verir |
| **OCR** | Görüntüdeki yazıyı metne çevirme (taranmış PDF) |
| **PWA** | Kurulabilir, çevrimdışı çalışan web uygulaması |
| **Service Worker** | Tarayıcıda arka plan önbelleği/güncelleme |

---

## 18. Ek: Hızlı Komutlar ve Örnek Test

### Sözdizimi ve testler
```bash
npm run check        # node --check (4 dosya)
npm test             # tests/core.test.js
```

### Yerel yayın
```bash
python3 -m http.server 8000
```

### Git akışı
```bash
git status
git add -A
git commit -m "Açıklayıcı mesaj"
git push origin main          # doğrudan main yalnızca yayın dalı ise
# Önerilen: dal açıp PR ile birleştirin
git checkout -b degisiklik-adi && git push -u origin degisiklik-adi
```

### Örnek Node testi (özet)
```js
const XLSX = require("./vendor/xlsx.full.min.js");
const core = require("./cdr-core.js");
// sentetik aoa -> readGrids -> autoMap -> buildRecords -> analyze
```

### Örnek tarayıcı testi (özet)
```html
<iframe id="f" src="index.html"></iframe>
<script>
  const w = document.getElementById("f").contentWindow;
  // w.CDRApp.processBuffer(buffer, "test.xlsx");  // veya runDemo(), ocrPdf()
</script>
```

---

### Kapanış Notu (devralan kişiye)
Bu araç **"her şeyi yapan"** bir kutu değil, **"doğru ve şeffaf ön çalışma"** aracıdır.
Önceliğiniz **güvenilirlik** (Doğrulama), **sadelik** (Basit/Uzman mod) ve **görsel anlatım**
(yoğunluk ısı haritası) olsun. Yeni özellik eklemeden önce Bölüm 15'teki 9 soruyu sorun;
cevap yoksa özellik de gerekmiyordur.

— **Son**
