# UDF Ekosistemi — Değerlendirme ve Entegrasyon Notu

> **Sürüm:** 1.0 · **Tarih:** 2026‑12‑08
> Bu not, CDR Analiz'in `udf-js` (belge editörü) ve `akis` (adli konuşma inceleme) ile
> nasıl ilişkilendiğini, hangi entegrasyon yollarının denenebileceğini ve ilk deneyin
> sonucunu kaydeder.

---

## 1. Üç ürünün kısa değerlendirmesi

| Ürün | Girdi | Çıktı | Rolü | Olgunluk |
|---|---|---|---|---|
| **cdr-analiz** (bu depo) | Excel/CSV/dijital PDF (HTS/CDR) | Excel, PDF, CSV | Kayıt analizi (kim, ne zaman, ne kadar) | Üretimde |
| **udf-js** | `.udf` (UYAP 1.8) / model | `.udf`, PDF, DOCX | Belge **biçimi + editör**: canlı düzenleme, sayfalama, şablonlar | Aktif geliştirme |
| **akis** | Ses kaydı | `.udf` (şablon üzerine) | Deşifre + bilirkişi raporu | Olgun (v2.689), özel lisans |

### udf-js (MIT)
- UYAP Editor 5.4.20 ile doğrulanan **kaynak‑koruyucu** okuyucu, normalize model, UDF 1.8 yazıcı.
- Tarayıcıda gerçek **PDF** ve **DOCX** üretimi; 35 şablon (bir "Bilirkişi Raporu" dahil).
- Sınır: `content.xml` içindeki **bilinmeyen XML öğeleri** düzenlemeden sonra korunmuyor;
  resmî/hukuki kullanım öncesi UYAP Editor'de doğrulama isteniyor. Liste, sayfa numarası,
  iç içe tablo, adlandırılmış stil ve görseller doğrulanmış durumda.
- Bizim için değeri: **raporun canlı düzenlenebilir son hâli** ve UYAP uyumlu `.udf` çıktısı.

### akis (özel/kurumsal)
- Ses kaydı → bölümleme, deşifre, konuşmacı, sınır araçları → **UYAP UDF raporu**.
- UDF üretimi: `templates/BOS.udf` şablonunun `content.xml`'i JSZip ile düzenlenip yeniden paketleniyor.
  (Yani "sıfırdan yazıcı" değil, **şablon yamalama** yaklaşımı.)
- CDR ile kesişim: aynı hedef kitle (bilirkişi), aynı çıktı biçimi (UDF), farklı kanıt türü
  (ses vs. kayıt). Lisans dosyası yok → kod **kopyalanmamalı**, yalnızca yaklaşım örnek alınmalı.

### cdr-analiz
- Güçlü yönü: operatör formatlarını esneterek okuma, gece/uzun/sınır aşan kuralları,
  doğrulama paneli, tarayıcı‑içi gizlilik.
- Zayıf yönü: rapor **son kullanıcı belgesi** değil; biçimlendirme ve imza/antet akışı yok.

---

## 2. Neden birleştirmek mantıklı?

Üçü de "kanıt → bilirkişi raporu" zincirinin parçaları. Ortak eksik parça **belge katmanı**:
antet, sayfa numarası, imza bloğu, UYAP uyumu. Bu katman zaten `udf-js`'te var.

```
 CDR/CSV ─┐
          ├─►  analiz  ─┐
 Ses WAV ─┘             ├─►  UDF belge (antet, sayfa, tablo)  ─►  UYAP / PDF / DOCX
                        │        ▲
              udf-js ◄──┘        │
                          akis / cdr burada besler
```

---

## 3. Dört entegrasyon yolu

### A. Dosya devri (`.udf` üret, kullanıcı editörde açar)
- CDR, analizden **UDF 1.8 ZIP** üretir; kullanıcı dosyayı editörde açar/düzenler.
- **+** UYAP ile en uyumlu, çevrimdışı, editör değişikliği gerektirmez.
- **−** Tarayıcıda UDF yazıcı gerekir (udf-js `@udf-js/writer` derlemesi ~200 KB + ZIP),
  ayrıca "indir → sürükle" iki adım.
- **Ne zaman:** UYAP'a doğrudan yüklenecek resmî dosya gerektiğinde.

### B. Belge modeli devri (uygulandı ✅)
- CDR, `@udf-js/core` modelini (paragraf + tablo) üretir; editör bunu **açık belge** olarak alır.
- Taşıma: aynı kaynakta `localStorage` + `?import=<anahtar>`, farklı kaynakta `#udf=<base64url>`.
- **+** Anında, dosya yok, kullanıcı doğrudan düzenlemeye başlar; editörün **Kaydet**'i `.udf` üretir.
- **−** Editör tarafında küçük bir kabul kancası gerekir (bu PR); model şeması sürümlenmeli.
- **Ne zaman:** "Raporu aç, üzerinde çalış" akışı — ilk deney bu.

### C. Gömülü editör (iframe + postMessage)
- CDR içinde sağ panelde editör; belge `postMessage` ile aktarılır.
- **+** Tek ekran, kopyala‑yapıştır yok.
- **−** Editör paketi büyük, çift kaydırma/klavye çakışması, CSP ve sürüm uyumu yönetimi.
- **Ne zaman:** Ürün "tek pencere" olacaksa, B oturduktan sonra.

### D. Ortak kabuk ("bilirkişi süiti")
- Tek giriş ekranı: *CDR | Ses | Belge*; dosyalar arasında ortak "dosya/iş" bağlamı.
- `akis`'in "vaka" modeli (dosya bilgileri, görevlendirme, mahkeme soruları) CDR'ye de uyarlanabilir.
- **+** Tek ürün hissi, ortak antet/şablon, tek doğrulama disiplini.
- **−** Kapsam büyük; lisans/dağıtım kararı gerekir (akis özel lisans).
- **Ne zaman:** İki araç da tek başına olgunlaştığında.

---

## 4. İlk deney: sonuç

**Soru:** "Raporu doğrudan web editöründe (udf-js) açabiliyor muyuz?"

**Yanıt: Evet.** Uygulanan akış:

```
cdr-analiz                         udf-js editör
─────────                          ────────────
analiz → UDF modeli
   │
   ├─ aynı kaynak (github.io) ──►  ?import=udf-js:handoff:<id>
   └─ farklı kaynak ───────────►   #udf=<base64url>
                                    │
                                    ├─ belge açılır (düzenlenebilir)
                                    ├─ Kaydet → .udf
                                    ├─ PDF / Word
                                    └─ Yazdır
```

- Rapor içeriği (v1.5): başlık, özet + kurallar, **gün×saat ısı haritası (gömülü PNG)**,
  en çok konuşulan N, gece‑diğer, en uzun 10 görüşme, baz & IMEI, iki numara, yöntem/sınırlar.
- PDF raporuna da aynı ısı haritası gömülüyor (bölüm 6).
- Boyut: örnek raporda **17 KB JSON** (URL yolu ~23 KB base64) — sınırların çok altında.
- Doğrulama: editörde 1 sayfa, 251 kelime, tablolar ve başlıklar doğru; düzenleme etkin.
- Editör tarafındaki değişiklik: `apps/web-editor/src/App.tsx` içinde ~40 satır
  (`?import` / `#udf` okuma + taslak yedeği). Bkz. udf-js PR "Editör: dış uygulamalardan belge aktarımı".

### Veri sözleşmesi (sürümlenmeli)

```json
{ "version": 1, "fileName": "CDR-Analiz-Raporu.udf", "savedAt": 1765…, "model": { "formatId": "1.8", "page": {…}, "blocks": [ … ] } }
```

- `version` artarsa editör eski yükü reddetmeli (şu an `parseDraft` `version: 1` bekliyor).
- CDR tarafı yalnızca **paragraf** ve **tablo** üretiyor; ileride `image` (ısı haritası PNG) eklenebilir.

---

## 5. Öneri ve yol haritası

1. **Şimdi (yapıldı):** B yolu — tek tıkla editörde düzenleme.
2. **Sırada:** Editörde **Kaydet → `.udf`** akışını kullanıcıya öğretmek (yardım metni + PDF/Word).
3. **Sonra:** A yolu — CDR'de "UDF indir" (writer'ı vendor olarak ekleyip ZIP üretmek).
   Ayrıntı: `@udf-js/writer` MIT; `vendor/udf-writer.min.js` olarak paketlenebilir.
4. **Ürünleşme:** D yolu — ortak "vaka" bağlamı ve tek antet/şablon seti.
5. **Yapılmaması önerilen:** `akis`'ten kod kopyalamak (lisans yok) ve OCR/UDF'yi tek adımda
   birleştirmek (hata payı yüksek; doğrulama şart).

## 6. Sınırlar ve riskler

- **Aynı kaynak kuralı:** `?import` yalnızca aynı alan adında çalışır; farklı alan adlarında `#udf`.
- **URL uzunluğu:** Çok büyük raporlarda (ör. 500 satır döküm) `#udf` sınırı zorlanabilir; asıl yol `?import`.
- **UYAP uyumu:** Editörün ürettiği `.udf` resmî kullanım öncesi UYAP Editor'de doğrulanmalı
  (udf-js README'sindeki uyarı).
- **Gizlilik:** Aktarım tarayıcı içinde (storage/URL) kalır; ağ isteği yok. Ancak ekran görüntüsü/
  adres çubuğu paylaşımı `#udf` yükünü sızdırabilir — üretimde `?import` tercih edilmeli.
- **Sürüm kayması:** Model şeması iki depoda ayrı; sözleşme `version` alanıyla korunmalı.
