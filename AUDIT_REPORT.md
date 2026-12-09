# CDR Analiz — Bağımsız Denetim Raporu

**Denetlenen sürüm:** 1.10.1 (commit `0165692`, PR #7–#18)
**Denetim tarihi:** 2026-12-09
**Denetim yöntemi:** kaynak kod okuma + Node birim testleri + gerçek tarayıcı (Chromium/Playwright) + üretilen PDF/UDF çıktılarının ayrıştırılması
**Sonuç:** 4 yüksek/kritik, 2 orta, 3 düşük bulgu. Tamamı düzeltildi ve test eklendi. Düzeltmeler **v1.11.1** ile `main`e alındı.

> Güncelleme: Bu rapor v1.10.1 denetimini belgeler. v1.11.0'da Ek-1 PDF yerleşimi bilirkişi geri bildirimiyle ayrıca değişti (top N özet → top N döküm → gece-diğer → yoğunluk). Aşağıdaki 3.1 bölümü v1.10.1 çıktısındaki sırayı anlatır.

> Not: Bu rapordaki her bulgu, önceki ajanın "yapıldı/çalışıyor" beyanından bağımsız olarak sıfırdan üretilen örnek veri ve gerçek tarayıcı çıktısıyla doğrulanmıştır. Doğrulanamayan iddialar "doğrulanamadı" olarak işaretlenmiştir.

---

## 1. Bulgu özeti

| # | Önem | Alan | Bulgu | Kanıt | Düzeltme |
|---|------|------|-------|-------|----------|
| B1 | **Kritik** | CSV okuma / tarih | `01/10/2023` (GG/AA/YYYY) metin tarihleri ABD biçimi sanılıp **gün ve ay takas ediliyordu** (1 Ekim → 10 Ocak). Günlük yoğunluk, "İlk/Son" tarihleri, gece/uzun hesabı ve PDF/UDF tarihleri yanlıştı. | `cdr-core.js:159` (`XLSX.read(..., {cellDates:true})` CSV'de). Tarayıcıda günlük tablo `10/01/2023` gösterdi (beklenen `01/10/2023`). Node tekrarı: `"01/10/2023 10:00"` → `2023-01-10T10:00`. | CSV/metin artık `raw:true` ile okunur, tarih `parseDateTimeString` (GG/AA/YYYY) çözer — `cdr-core.js:152-162`. Test: "GG/AA/YYYY CSV tarihi gün-ay takasına uğramaz". |
| B2 | **Yüksek** | Dosya seçimi | Varsayılan **"Basit" modda dosya seçici `multiple` özelliğini kaybediyordu**; tıklayarak yalnızca tek dosya seçilebiliyordu. Ekranda "birden fazla dosya birlikte seçilebilir" yazıyor. | `app.js:1664` (eski): `fi.multiple = !basic`. Playwright: `input.multiple = false`, çoklu `set_input_files` hata verdi. | `app.js:1676` → her modda `multiple = true`. Test: "dosya seçimi çoklu seçime açık kalır". |
| B3 | **Yüksek** | Çoklu dosya / kaynak izlenebilirliği | **Aynı adlı iki dosya tek kaynakta birleşiyordu.** Kaynak anahtarı dosya adı olduğu için `a.csv` + `a.csv` → tek `KAYNAK 1`, 54 kayıt; operatör/telefon ataması da son değerle eziliyordu. | Üretilen `dup.pdf`: tek `KAYNAK 1`, "Toplam kayıt: 54". Dosya listesinde iki satır da `a.csv`. | `CDRCore.uniqueLabels` (`cdr-core.js:489`) + `processBatch` (`app.js:749`): `a.csv`, `a.csv (2)`. Doğrulama: `dup_fixed.pdf` → `KAYNAK 1` / `KAYNAK 2`, ayrı `Dosya:` satırları. Test: "uniqueLabels aynı adlı dosyaları ayırır". |
| B4 | **Yüksek** | IndexedDB / dava kaydı | Kota veya izin hatasında **dava sessizce kaydedilmiyordu**; kullanıcıya hiçbir mesaj gitmiyordu (yükleme başarılı görünüyor). | `app.js:96,106,139,157` (eski) `catch(() => {})`, `/* sessiz geç */`. Tarayıcıda `IDBObjectStore.put` `QuotaExceededError` fırlatacak şekilde kapatıldı: analiz tamamlandı, **hiçbir uyarı yok**, dava listesi boş. | `storageFailed` (`app.js:24`) + `CDRCore.storageErrorText` (`cdr-core.js:500`). Aynı senaryo artık uyarı veriyor: "Cihaz depolama alanı doldu; dava kaydedilemedi…". Test: "storageErrorText kota hatasını açıklar". |
| B5 | **Orta** | UDF künyesi | **"Dava adı" UDF'ye hiç aktarılmıyordu** (mahkeme/dosya no/bilirkişi vardı, dava adı yoktu). | `app.js` `btnUdf` meta'sında `caseName` yok; `udf-export.js` KÜNYE tablosunda satır yok. Üretilen `udf.json` künyesi: Mahkeme, Dosya No, Bilirkişi, Görevlendirme, Rapor Tarihi, İncelenen Hat, Operatör. | `udf-export.js:82` "Dava Adı" satırı + `app.js:1774` `caseName`. Test: UDF testi "Dava Adı"/"2026/1 Soruşturma" arar. |
| B6 | **Orta** | Ek-1 PDF dökümü | Top5 tablosundaki 5 numaradan **kriterlere uyan kaydı olmayanlar döküm bölümünde hiç görünmüyordu** (UI'de "Kayıt yok" var, PDF'te yok). Top5 ↔ döküm kapsamı okuyucuya eksik görünüyordu. | `a.csv` ile: Top5'te 5301110001 ve 5301110004 var; dökümde yalnız 3 numara. | `CDRCore.topBreakdown` (`cdr-core.js:513`) + `app.js:1558`. Artık 5 numara da sırayla yazılır: "Numara: … — kriterlere uyan kayıt yok". Test: "topBreakdown her üst numarayı kapsar". |
| B7 | **Düşük** | UDF başlığı | "İlk N Dışındaki Gece **Aramaları**" başlığı altında SMS kolonu ve SMS kayıtları var (ad yanıltıcı). | `udf-export.js:171` (eski). | `udf-export.js:172` → "İlk N Dışında Gece Yapılan Görüşmeler" (PDF ile aynı). |
| B8 | **Düşük** | Gece-diğer listesi | Numarası boş gece kaydı `other` listesine girip boş numaralı satır üretebiliyordu. | `cdr-core.js:390` (eski) `!topSet.has(r.numKey)` boş anahtarı da geçiriyordu. | `r.numKey &&` eklendi (`cdr-core.js:393`). Test: "boş numaralı gece kaydı gece-diğer listesine girmez". |
| B9 | **Düşük** | Saatlik yoğunluk kapsamı | Yoğunluk **GPRS/veri kayıtlarını da** sayıyor. PDF'te "(tüm kayıtlar)" etiketi var; UI'de yalnız "Saatlik kayıt yoğunluğu" yazıyor. Bilirkişi yalnız arama+SMS bekliyorsa sayılar farklı görünür. | `cdr-core.js:443-447` tüm `records` üzerinde sayar; `app.js:1292` başlık. | **Değiştirilmedi** (bilinçli tercih; etiket PDF'te açık). Öneri: UI'ye "veri dahil" notu veya arama/SMS filtresi seçeneği. |

---

## 2. Bilirkişinin "00–01'de 53, 01–02'de 0" iddiası

**Bu hata mevcut kodda yeniden üretilemedi.** Saatlik yoğunluk doğru çalışıyor:

- `density.hours` her zaman **24 elemanlıdır** ve sıfırlar korunur (`cdr-core.js:443`).
- Kova, kaydın **başlangıç saatinden** (`dt.getHours()`) alınır; `parseDateTimeSmart` tarihleri **yerel** `new Date(y,m,d,h,m,s)` ile kurar, saat dilimi kayması yoktur.
- Kontrollü veri (23:31, 22:31, 00:30, 01:15, 07:00, 06:59, 23:59:59, 03:00 GPRS) ile elle sayım:

  `0:1  1:1  3:1  6:1  7:1  22:1  23:2` — toplam 8 = kayıt sayısı. Beklenenle birebir aynı.
- 745 kayıtlık büyük fixture'da PDF kovaları elle hesapla uyuştu (00:90, 01:0, 02:0, 03:90, …, 23:25).

**Muhtemel karışıklık kaynağı:** B1'deki tarih takası. `01/10/2023` kayıtları günlük tabloda `10/01/2023` olarak görünüyordu; yani "gün/ay" karışmıştı, saat değil. Ayrıca PDF'teki yoğunluk tablosu "tüm kayıtlar" (GPRS dahil) olduğu için bilirkişinin yalnız arama/SMS beklediği bir dosyada sayılar farklı çıkabilir (B9).

---

## 3. Doğrulanan (sorunsuz) alanlar

### 3.1 Ek-1 PDF — gerçek üretim ve ayrıştırma

3 kaynaklı (CSV + CSV + şifreli XLSX) ve 1 bilgi PDF'li gerçek tarayıcı çalıştırması; PDF `pypdf` ile metne, `pypdfium2` ile görüntüye çevrildi.

- **v1.10.1'de gözlenen kaynak sırası**: başlık → Top5 → "İlk 5 Dışında Gece Yapılan Görüşmeler" → "Gün Saat Yoğunluğu (tüm kayıtlar)" (24 satır, sıfırlar dahil) → "İlk 5 Numaranın Kriterlere Uyan Dökümü" → `Dosya: …` en altta. (v1.11.0'da sıra değişti.)
- **İlk kaynak boş sayfa bırakmadan** başlıyor (sayfa 1); diğer kaynaklar `addPage()` ile yeni sayfada.
- Gece-diğer tablosunda **SMS var**: 5301110007 satırı `0 arama, 1 SMS`.
- Kriter dışı (beyaz) satır **sızmıyor**: döküm yalnız `night || long || SMS` kayıtlarını içerir.
- Renkler PDF içerik akışından doğrulandı: uzun satır `1 0.96 0.62 rg` (sarı dolgu), gece `0.835 0. 0. rg` (kırmızı, yalnız **Saat** kolonu). Görsel render'da 23:31 kırmızı, 200 sn satırlar sarı.
- Üst açıklama doğru: "Kriterler: Gece 22:00–07:00 · Uzun > 100 sn. Gece saatleri kırmızı, uzun görüşmeler sarı…"
- PDF'te **sürüm yok**, "resmî/düzenlenebilir UDF" uyarısı yok; yalnız "Bu PDF ana raporun Ek-1 ayrıntılı dökümüdür."
- **Uzun tablo / sayfa kırılması:** 745 kayıtlık fixture → 9 sayfa; her sayfada tablo başlığı tekrar ediyor, alt bilgiyle (`Sayfa n/9`) çakışma yok, son satırdan sonra `Dosya:` satırı taşmıyor.

### 3.2 UDF

- Kaynak başlığı **`KAYNAK N — Telefon: … · Operatör: …`**, dosya adı **hemen altında** (`Dosya: …`).
- **Toplu/aggregate bölüm yok**; her kaynak için yoğunluk (gün×saat görseli + PNG asset), top5, gece-diğer (ilk 10), en uzun 10 var.
- "Yöntem ve Sınırlar" bölümü yok; **sürüm başlıkta yok** (yalnız dosya adında `…-v1.10.2.udf`).
- Künye alanları dolu/boş → "—"; görevlendirme soruları aktarılıyor.
- **E-imza/UYAP uyarısı korunuyor**: "Uygulama e-imza üretmez ve UYAP'a belge göndermez."
- İlk kaynak yeni sayfa zorlamıyor, sonrakiler `pageBreak` ile başlıyor.

### 3.3 Çoklu dava / IndexedDB (gerçek tarayıcı)

- İki ayrı dava oluşturuldu (`Yeni dava`), sayfa yenilendi → **liste geldi**; `Aç` dosyaları + künye + operatör/telefonu geri getirdi; `Sil` onayla sildi.
- Dava kaydı **dosya baytlarını, kaynak listesini ve rapor künyesini** içeriyor (IDB dökümü).
- Eski "son çalışma" kaydı (yalnız `last` store) ilk açılışta **"Önceki çalışma"** davasına taşındı.
- Şifreli dosya **orijinal (şifreli) haliyle** saklanıyor (OLE imzası `D0 CF 11 E0`), **parola hiçbir yerde yok**, yeniden açılışta tekrar soruluyor.

### 3.4 Dosya listesi / çoklu yükleme

- PDF + Excel + CSV + şifreli Excel birlikte işlendi; 3 veri kaynağı birleşti, bilgi PDF'i analiz edilmedi.
- Üst yazı PDF **"Bilgi"** etiketli ve **varsayılan olarak işaretsiz**.
- Şifreli Excel'de sırayla parola soruldu; **"Bu dosyayı atla"** dosyayı `Hata / Parola girilmediği için atlandı` olarak listeledi, diğer dosyalar işlendi.
- Taranmış PDF'de doğru mesaj + "OCR ile okumayı dene" düğmesi göründü.
- Operatör listesi: `— seç —, Turkcell, Vodafone, Türk Telekom, Diğer`.
- "Tahmini" ifadesi kodda ve arayüzde **tamamen kaldırılmış** (`grep` sonucu boş).

### 3.5 UI / tasarım

- 1440×900 ve 390×844'te sayfa yatay kaymıyor (`scrollWidth == innerWidth`).
- "Kaynaklar ve operatörler" `<details>` **kapalı** (39 px) → sonuç alanını küçültmüyor.
- Mobilde sekmeler kendi içinde kayıyor, istatistik kartları ve PDF/Excel/CSV düğmeleri taşmıyor.

---

## 4. Değiştirilmeyen gözlemler (öneri)

| # | Önem | Gözlem | Öneri |
|---|------|--------|-------|
| G1 | Düşük | Kayıtlı dava `Aç` ile açıldığında analiz otomatik çalışmıyor; dosya listesi geliyor ve "Seçili dosyaları uygula" gerekiyor. | `openCase` içinde tek veri dosyası varsa doğrudan `applyBatch()`; değilse düğmeye odaklan. |
| G2 | Düşük | Rapor künyesi analizden **sonra** düzenlenirse yalnız "Kaydet" ile kalıcı olur; "Kaydet" yalnız Yükle ekranındaki Davalar panelinde. | `finishCombined`/`runAnalysis` sonunda `saveCurrentCase(current.sources)`; künye alanlarına `change` ile otomatik kayıt. |
| G3 | Düşük | Tek dosya akışında dava `sources` dizisi boş kaydediliyor; operatör/telefon `reportInfo` üzerinden geri geliyor. | Aynı `saveCurrentCase` çağrısı bunu da düzeltir. |
| G4 | Düşük | Rapor künyesindeki "Operatör" serbest metin; kaynak/dosya listelerinde açılır liste. | Künyede de aynı 4 seçenekli listeyi kullan. |
| G5 | Düşük | `Gün Saat Yoğunluğu` GPRS/veri kayıtlarını da sayıyor (B9). | UI'ye "veri dahil" notu veya "yalnız arama/SMS" seçeneği. |
| G6 | Düşük | "Basit" modda **Excel/CSV veri eki düğmeleri gizli** (`data-expert="1"`); yalnız UDF ve Ek-1 PDF görünür. Veri eki isteyen kullanıcı "Uzman"a geçmeli. | Basit modda da veri eki düğmelerini göster veya mod düğmesinde ipucu ver. |
| G7 | Bilgi | Uygulama hukuki görüş/e-imza üretmiyor; UYAP'a göndermiyor. Bu sınır korunuyor. | — |

---

## 5. Yöntem ve tekrar üretilebilirlik

1. `git fetch --unshallow`; `git log --oneline -30` (PR #7–#18).
2. `npm run check && npm test` → 23 test yeşil (düzeltmelerden sonra 30).
3. `cdr-core.js`, `udf-export.js`, `app.js` ilgili fonksiyonlar satır satır okundu.
4. Python ile fixture üretildi: GG/AA/YYYY CSV'ler, ikinci kaynak, düz metin üst yazı PDF, taranmış görünümlü PDF, parolalı XLSX (`msoffcrypto`), 745 kayıtlık büyük CSV, aynı adlı iki dosya.
5. Yerel statik sunucu + Chromium (Playwright): dosya seçimi, parola, atla, dosya listesi, dava oluştur/aç/sil/yenile, kota hatası simülasyonu.
6. `CDRApp.pdfBytes()` ile gerçek PDF alındı; `pypdf` metin, `pypdfium2` görüntü; renkler içerik akışındaki `rg` operatörlerinden okundu.
7. UDF, `window.open` yakalanıp `#udf=` base64 çözülerek incelendi.
8. Saatlik yoğunluk hem Node'da hem tarayıcıda elle sayıldı.

**Sınırlar:** Testler yerel statik sunucuda (`127.0.0.1`) çalıştırıldı; canlı GitHub Pages sürümü (1.10.1) merge edilmeden değişmez. Gerçek UYAP/UDF-JS editörü açılmadı; UDF yükü (JSON) doğrulandı. OCR motoru (tesseract) çalıştırılmadı; yalnız OCR yönlendirmesi ve mesajı doğrulandı.

---

## 6. Sürüm ve teslim

- Sürüm **1.11.1** (`npm run version:set -- 1.11.1`), `CHANGELOG.md` ve `docs/YOL_HARITASI.md` güncellendi.
- `npm run check` → "Sürüm tutarlı: v1.11.1"; `npm test` → **36 geçti, 0 başarısız**.
- Düzeltmeler v1.11.1 ile `main`e alındı ve GitHub Pages'e yaylandı.
