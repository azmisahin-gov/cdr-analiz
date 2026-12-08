# CDR Analiz — Arama Kaydı Raporu

Tarayıcıda çalışan, **veriyi hiçbir yere göndermeyen** arama kaydı (CDR) analiz aracı.
Excel/CSV dosyanızı yükleyin; en çok konuşulan numaralar, gece aramaları, uzun görüşmeler
ve yazılı döküm raporu otomatik oluşsun.

> Gizli/güvenilir kayıtlar için tasarlandı: dosya sunucuya yüklenmez, tüm işlem
> tarayıcınızın içinde yapılır. Sayfa, `Content-Security-Policy` ile ağ erişimini
> teknik olarak da kapatır (`connect-src 'none'`).

## Canlı demo

**https://azmisahin-gov.github.io/cdr-analiz/**

## Özellikler

- **En çok konuşulan N numara** (varsayılan 5) — arama adedine göre
- **Gece penceresi** (varsayılan 22:00–07:00) → saatler **kırmızı**
- **Uzun görüşme eşiği** (varsayılan > 100 sn) → satırlar **sarı**
- **İlk N dışındaki numaralarla gece görüşmeleri** ayrı sekme/döküm — **numaraya göre gruplu**
- **Sadece işaretli satırlar** (varsayılan açık): tamamen beyaz (ne gece ne uzun) satırlar listeye dahil edilmez; arayüzden kapatılabilir
- **Sınır aşan aramalar** doğru yazılır:
  - `05:00'te başlayıp 08:00'de biten` → `05:00:00-08:00:00 (08:00'a kadar)`
  - Gece yarısını aşan → `23:50:00-00:05:00 (+1 gün)`
- **Renkli, sekmeli Excel** (`.xlsx`), **PDF** ve **CSV** indirme
- **PDF raporu**: Türkçe karakter destekli, renkli tablolar (gece kırmızı, uzun sarı)
- **Şifreli Excel desteği**: parolayı tarayıcıda girin; dosya cihazdan çıkmadan çözülür
- **PWA / kurulabilir**: masaüstü veya telefona "uygulama" olarak kurulur, çevrimdışı çalışır
- Tüm ayarlar arayüzden değiştirilebilir (N, gece aralığı, eşik, SMS dahil)

## Beklenen sütunlar

| Sütun | Açıklama |
|---|---|
| Sıra | Kayıt numarası |
| Tip | `01` = Vodafone çıkışlı arama, `31` = Vodafone çıkışlı SMS |
| Arayan | Arayan numara |
| Aranan | Aranan numara |
| Tarih-zaman | `17/09/2023 11:40:38` (GG/AA/YYYY SS:DD:SS) |
| Süre | Görüşme süresi (saniye) |

Başlık satırı otomatik bulunur; ilk 40 satır içinde `Aranan`, `Tarih-zaman`, `Süre`
sütunları aranır. Excel tarih hücreleri de desteklenir.

## Kullanım

1. Sayfayı açın (canlı demo veya `index.html`).
2. Ayarları girin (N, gece başlangıç/bitiş, uzun eşiği).
3. `.xlsx`, `.xls` veya `.csv` dosyanızı sürükleyip bırakın — ya da **"Örnek veriyle dene"**.
4. Sonuçları sekmelerde inceleyin; **Excel Raporu**, **PDF** veya **CSV** indirin.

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
- [jsPDF](https://github.com/parallax/jsPDF) + [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) — PDF raporu (Türkçe için DejaVu fontu gömülü)
- Saf HTML/CSS/JS; sunucu ve veritabanı yok; service worker ile çevrimdışı

## Lisans

MIT — bkz. [LICENSE](LICENSE).

> `sample/ornek_veri.csv` tamamen **kurgusal** örnek veridir; gerçek kişi/kayıt içermez.
