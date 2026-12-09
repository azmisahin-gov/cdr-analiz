#!/usr/bin/env python3
"""CDR (arama kaydı) analiz ve döküm raporu üretici.

Kullanım:
    python cdr_analiz.py <PAROLA> [cikti.xlsx]

Girdi: evrak_*.xlsx (şifreli veya düz Excel) - Sıra/Tip/Arayan/Aranan/Tarih-zaman/Süre.
Çıktı: renk kodlu, sekmeli analiz çalışma kitabı + döküm raporu.

Kurallar (sabit, üstteki CONST bölümünden değiştirilebilir):
  * Gece vakti = 22:00 - 07:00  -> saat KIRMIZI
  * Süre > 100 sn               -> satır SARI
  * En çok konuşulan ilk 5 numara ayrı sekme
  * Bu 5 numara dışındaki gece aramaları ayrı sekme/döküm
  * Gece başlayıp 07:00'yi / gece yarısını aşan aramalarda bitiş saati yazılır.
"""
import io
import sys
import re
from datetime import datetime, time, timedelta

import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

try:
    import msoffcrypto
except Exception:  # pragma: no cover
    msoffcrypto = None

# ---------------------------------------------------------------- ayarlar
NIGHT_START = time(22, 0)   # akşam on
NIGHT_END = time(7, 0)      # sabah yedi
LONG_SECONDS = 100          # yüz saniye
TOP_N = 5
SMS_TIP = "31"
CALL_TIP = "01"

FILL_YELLOW = PatternFill("solid", fgColor="FFFF00")
FILL_NIGHT = PatternFill("solid", fgColor="FFC7CE")
FILL_HEAD = PatternFill("solid", fgColor="1F4E78")
FONT_RED = Font(color="FF0000", bold=True)
FONT_WHITE_B = Font(color="FFFFFF", bold=True)
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

TR = str.maketrans("İıŞşĞğÜüÖöÇç", "IiSsGgUuOoCc")


def norm(s):
    return str(s).strip().translate(TR).lower()


# ---------------------------------------------------------------- okuma
def _open_bytes(path, password):
    with open(path, "rb") as fh:
        data = fh.read()
    if msoffcrypto is not None:
        try:
            of = msoffcrypto.OfficeFile(io.BytesIO(data))
            if of.is_encrypted():
                of.load_key(password=password)
                buf = io.BytesIO()
                of.decrypt(buf)
                return buf
        except Exception:
            pass
    return io.BytesIO(data)


def _detect_header(df_raw):
    """Başlık satırını bulur; dönen: (header_index, {alan: kolon_index})."""
    wanted = {
        "sira": ["sira", "sıra", "no"],
        "tip": ["tip"],
        "arayan": ["arayan"],
        "aranan": ["aranan"],
        "tarih": ["tarih", "tarih-zaman", "tarih zaman", "zaman"],
        "sure": ["sure", "süre"],
    }
    for i in range(min(40, len(df_raw))):
        cells = [norm(c) for c in df_raw.iloc[i].tolist()]
        found = {}
        for key, aliases in wanted.items():
            for j, c in enumerate(cells):
                if any(c == a or c.startswith(a) for a in aliases):
                    found[key] = j
                    break
        if "aranan" in found and "tarih" in found and "sure" in found:
            return i, found
    return None, None


def read_source(path, password):
    """Tüm sayfaları okur, başlık satırını atlar; DataFrame listesi döndürür."""
    buf = _open_bytes(path, password)
    xls = pd.ExcelFile(buf, engine="openpyxl")
    frames = []
    for sheet in xls.sheet_names:
        raw = pd.read_excel(xls, sheet_name=sheet, header=None, dtype=object)
        if raw.empty:
            continue
        hi, cols = _detect_header(raw)
        if hi is None:
            continue
        body = raw.iloc[hi + 1:].reset_index(drop=True)
        out = pd.DataFrame()
        out["sira"] = body[cols["sira"]] if "sira" in cols else range(1, len(body) + 1)
        out["tip"] = body[cols["tip"]] if "tip" in cols else ""
        out["arayan"] = body[cols["arayan"]] if "arayan" in cols else ""
        out["aranan"] = body[cols["aranan"]] if "aranan" in cols else ""
        out["tarih_ham"] = body[cols["tarih"]]
        out["sure"] = body[cols["sure"]]
        out["kaynak"] = f"{path.split('/')[-1]}:{sheet}"
        out = out.dropna(subset=["tarih_ham"])
        frames.append(out)
    if not frames:
        raise ValueError("Başlık/kayıt bulunamadı: %s" % path)
    return pd.concat(frames, ignore_index=True)


# ---------------------------------------------------------------- temizlik
def parse_dt(v):
    if isinstance(v, (datetime, pd.Timestamp)):
        return pd.to_datetime(v)
    s = str(v).strip()
    for fmt in ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d.%m.%Y %H:%M:%S",
                "%d.%m.%Y %H:%M", "%Y-%m-%d %H:%M:%S", "%d-%m-%Y %H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass
    return pd.to_datetime(s, dayfirst=True, errors="coerce")


def parse_int(v):
    try:
        return int(float(str(v).replace(",", ".").strip()))
    except Exception:
        return 0


def norm_number(v):
    """Gruplama için son 10 haneye indirger."""
    d = re.sub(r"\D", "", str(v))
    if len(d) > 10:
        d = d[-10:]
    return d or str(v).strip()


def is_night(t):
    return t >= NIGHT_START or t < NIGHT_END


def prepare(df):
    df = df.copy()
    df["dt"] = df["tarih_ham"].map(parse_dt)
    df = df.dropna(subset=["dt"])
    df["sure"] = df["sure"].map(parse_int)
    df["tip"] = df["tip"].map(lambda x: str(x).strip().zfill(2) if str(x).strip() else "")
    df["num_key"] = df["aranan"].map(norm_number)
    df["saat"] = df["dt"].dt.time
    df["gece"] = df["saat"].map(is_night)
    df["uzun"] = (df["tip"] == CALL_TIP) & (df["sure"] > LONG_SECONDS)
    df["bitis"] = df["dt"] + pd.to_timedelta(df["sure"], unit="s")
    df["bitti_ertesi"] = df["bitis"].dt.date != df["dt"].dt.date
    return df.sort_values("dt").reset_index(drop=True)


def time_range(row):
    """'HH:MM-HH:MM' + gece sınırı geçildiyse not."""
    a = row["dt"].strftime("%H:%M:%S")
    b = row["bitis"].strftime("%H:%M:%S")
    note = ""
    if row["bitti_ertesi"]:
        note = " (+1 gün)"
    elif row["gece"] and not is_night(row["bitis"].time()):
        note = " (%s'a kadar)" % row["bitis"].strftime("%H:%M")
    return f"{a}-{b}{note}"


def top_numbers(df):
    calls = df[df["tip"] == CALL_TIP] if (df["tip"] == CALL_TIP).any() else df
    g = calls.groupby("num_key").agg(
        arama=("num_key", "size"),
        toplam_sn=("sure", "sum"),
        gece=("gece", "sum"),
        uzun=("uzun", "sum"),
        ilk=("dt", "min"),
        son=("dt", "max"),
    ).sort_values(["arama", "toplam_sn"], ascending=False)
    return g.head(TOP_N)


# ---------------------------------------------------------------- yazma
def _style_header(ws, row, ncol):
    for c in range(1, ncol + 1):
        cell = ws.cell(row=row, column=c)
        cell.fill = FILL_HEAD
        cell.font = FONT_WHITE_B
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = BORDER


COLS = ["Sıra", "Tip", "Arayan", "Aranan", "Tarih", "Saat", "Süre(sn)",
        "Aralık", "Gece?", "Uzun?"]


def write_records(ws, df, start_row=1, title=None):
    r = start_row
    if title:
        ws.cell(row=r, column=1, value=title).font = Font(bold=True, size=12)
        r += 1
    for j, name in enumerate(COLS, 1):
        ws.cell(row=r, column=j, value=name)
    _style_header(ws, r, len(COLS))
    r += 1
    for _, row in df.iterrows():
        vals = [
            row["sira"],
            "Arama" if row["tip"] == CALL_TIP else ("SMS" if row["tip"] == SMS_TIP else row["tip"]),
            row["arayan"], row["aranan"],
            row["dt"].strftime("%d/%m/%Y"), row["dt"].strftime("%H:%M:%S"),
            row["sure"], time_range(row),
            "Evet" if row["gece"] else "", "Evet" if row["uzun"] else "",
        ]
        for j, v in enumerate(vals, 1):
            cell = ws.cell(row=r, column=j, value=v)
            cell.border = BORDER
            if row["uzun"]:
                cell.fill = FILL_YELLOW
        # gece -> saat hücresi kırmızı
        if row["gece"]:
            sc = ws.cell(row=r, column=6)
            sc.font = FONT_RED
            if not row["uzun"]:
                sc.fill = FILL_NIGHT
        r += 1
    widths = [6, 8, 14, 14, 12, 10, 9, 22, 8, 8]
    for j, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(j)].width = w
    return r


def build_workbook(df, tops, out_path, sources):
    wb = Workbook()

    # --- Özet
    ws = wb.active
    ws.title = "Özet"
    ws.cell(row=1, column=1, value="CDR ANALİZ ÖZETİ").font = Font(bold=True, size=14)
    ws.cell(row=2, column=1, value="Kaynak: " + ", ".join(sources))
    ws.cell(row=3, column=1, value="Toplam kayıt: %d | Arama: %d | SMS: %d" % (
        len(df), (df["tip"] == CALL_TIP).sum(), (df["tip"] == SMS_TIP).sum()))
    ws.cell(row=4, column=1, value="Renk: KIRMIZI saat = gece (22:00-07:00) | SARI satır = süre > %d sn (aramalar)" % LONG_SECONDS)
    hdr = ["#", "Numara", "Arama", "Toplam Sn", "Gece", "Uzun(>100s)", "İlk", "Son"]
    for j, h in enumerate(hdr, 1):
        ws.cell(row=6, column=j, value=h)
    _style_header(ws, 6, len(hdr))
    r = 7
    for i, (key, row) in enumerate(tops.iterrows(), 1):
        vals = [i, key, int(row["arama"]), int(row["toplam_sn"]), int(row["gece"]),
                int(row["uzun"]), row["ilk"].strftime("%d/%m/%Y %H:%M"),
                row["son"].strftime("%d/%m/%Y %H:%M")]
        for j, v in enumerate(vals, 1):
            c = ws.cell(row=r, column=j, value=v)
            c.border = BORDER
        r += 1
    for j, w in enumerate([4, 16, 8, 11, 7, 11, 17, 17], 1):
        ws.column_dimensions[get_column_letter(j)].width = w

    # --- En çok konuşulan 5 numara (her numara blok halinde)
    ws2 = wb.create_sheet("En Çok Konuşulan 5")
    r = 1
    top_keys = list(tops.index)
    for i, key in enumerate(top_keys, 1):
        sub = df[df["num_key"] == key]
        n_call = int((sub["tip"] == CALL_TIP).sum())
        title = "%d) Numara: %s  —  %d arama, %d kayıt" % (i, key, n_call, len(sub))
        r = write_records(ws2, sub, start_row=r, title=title) + 2
    ws2.freeze_panes = "A3"

    # --- Bu 5 numara dışındaki gece aramaları
    ws3 = wb.create_sheet("Gece-Diğer Numaralar")
    other = df[(df["gece"]) & (~df["num_key"].isin(top_keys))]
    if len(other):
        write_records(ws3, other, start_row=1,
                      title="Gece (22:00-07:00) yapılan, ilk 5 dışındaki numaralar — %d kayıt" % len(other))
    else:
        ws3.cell(row=1, column=1, value="Kayıt yok.")
    ws3.freeze_panes = "A3"

    # --- Tüm kayıtlar
    ws4 = wb.create_sheet("Tüm Kayıtlar")
    write_records(ws4, df, start_row=1, title="Tüm arama kayıtları — %d kayıt" % len(df))
    ws4.freeze_panes = "A3"
    ws4.auto_filter.ref = "A2:J%d" % (len(df) + 2)

    # --- Döküm raporu (metin)
    ws5 = wb.create_sheet("Döküm Raporu")
    lines = []
    lines.append("DÖKÜM RAPORU")
    lines.append("=" * 60)
    lines.append("Oluşturma: %s" % datetime.now().strftime("%d/%m/%Y %H:%M"))
    lines.append("Kaynak dosya(lar): " + ", ".join(sources))
    lines.append("Kural: Gece = 22:00-07:00 (saat KIRMIZI). Uzun = süre > %d sn (SARI, yalnızca aramalar)." % LONG_SECONDS)
    lines.append("")
    lines.append("1) EN ÇOK KONUŞULAN %d NUMARA" % TOP_N)
    for i, (key, row) in enumerate(tops.iterrows(), 1):
        lines.append("   %d. %s — %d arama, toplam %d sn, gece %d, uzun %d, ilk %s, son %s"
                     % (i, key, int(row["arama"]), int(row["toplam_sn"]), int(row["gece"]),
                        int(row["uzun"]), row["ilk"].strftime("%d/%m/%Y %H:%M"),
                        row["son"].strftime("%d/%m/%Y %H:%M")))
    lines.append("")
    lines.append("2) NUMARA BAZINDA GÖRÜŞME DÖKÜMÜ")
    for i, key in enumerate(top_keys, 1):
        sub = df[df["num_key"] == key]
        lines.append("")
        lines.append("   [%d] %s" % (i, key))
        for _, row in sub.iterrows():
            flags = []
            if row["gece"]:
                flags.append("GECE")
            if row["uzun"]:
                flags.append(">100s")
            lines.append("      %s  %-24s %4d sn  %s"
                         % (row["dt"].strftime("%d/%m/%Y"), time_range(row),
                            row["sure"], ("[" + ",".join(flags) + "]") if flags else ""))
    lines.append("")
    lines.append("3) İLK %d DIŞINDAKİ NUMARALARLA GECE GÖRÜŞMELERİ" % TOP_N)
    if len(other):
        for _, row in other.iterrows():
            lines.append("      %s  %-14s %-24s %4d sn"
                         % (row["dt"].strftime("%d/%m/%Y"), row["aranan"],
                            time_range(row), row["sure"]))
    else:
        lines.append("      Kayıt yok.")
    lines.append("")
    lines.append("4) NOT: Gece başlayıp 07:00'yi veya gece yarısını aşan aramalarda")
    lines.append("   Aralık sütununda bitiş saati ve '+1 gün' / \"...'a kadar\" notu yazılmıştır.")

    for i, text in enumerate(lines, 1):
        c = ws5.cell(row=i, column=1, value=text)
        if i == 1:
            c.font = Font(bold=True, size=14)
    ws5.column_dimensions["A"].width = 110

    wb.save(out_path)
    return out_path


def main():
    if len(sys.argv) < 2:
        print("Kullanım: python cdr_analiz.py <PAROLA> [cikti.xlsx]")
        sys.exit(1)
    password = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "CDR_Analiz_Raporu.xlsx"
    import glob
    files = sorted(glob.glob("evrak_*.xlsx"))
    if not files:
        print("evrak_*.xlsx bulunamadı.")
        sys.exit(1)
    frames = []
    for f in files:
        print("Okunuyor:", f)
        frames.append(read_source(f, password))
    df = prepare(pd.concat(frames, ignore_index=True))
    tops = top_numbers(df)
    build_workbook(df, tops, out, files)
    print("Yazıldı:", out, "| kayıt:", len(df))


if __name__ == "__main__":
    main()
