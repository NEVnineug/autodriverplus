#!/usr/bin/env python3
"""Generate optimized WebP images for the site.

Usage: python3 scripts/images.py <source_dir>

<source_dir> must contain:
  gallery/<section>/*.jpg  - photos downloaded from the original site
  list.tsv                 - "<section>\t<original url>" in original display order
  hi/*.jpg                 - high resolution key photos
  Logo-driver.png, favikon-1.png, ezgif-6-d74572c03a01.jpg
Outputs to src/assets/img and src/data/gallery.json.
"""
import json
import os
import sys

from PIL import Image, ImageOps

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "assets", "img")
DATA = os.path.join(ROOT, "src", "data")
os.makedirs(OUT, exist_ok=True)
os.makedirs(DATA, exist_ok=True)


def save_webp(im, path, width, q=78):
    im = im.copy()
    if im.width > width:
        h = round(im.height * width / im.width)
        im = im.resize((width, h), Image.LANCZOS)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    im.save(path, "WEBP", quality=q, method=6)
    return im.size


def load(path):
    return ImageOps.exif_transpose(Image.open(path)).convert("RGB")


# ---------- Key images: name -> (file, crop box or None, widths) ----------
KEY = {
    "hero": ("hi/IMG_0684-scaled.jpg", (0, 650, 1439, 650 + 1799), [560, 840, 1200]),
    "cat-a": ("ezgif-6-d74572c03a01.jpg", None, [550]),
    "cat-b": ("hi/IMG_20250917_211511_128-scaled.jpg", (0, 400, 1920, 400 + 2160), [480, 800, 1200]),
    "cat-c": ("hi/photo_2024-10-21_13-04-59-1.jpg", None, [480, 800, 960]),
    "team": ("hi/photo_2023-09-10_13-27-56-1.jpg", None, [640, 960, 1280]),
    "team-2": ("hi/photo_2023-09-10_13-32-04.jpg", None, [640, 960, 1280]),
    "facade": ("hi/IMG_6574-1-1-scaled.jpg", None, [640, 1000, 1440]),
    "track-start": ("hi/IMG_20240709_224057_323-scaled.jpg", (0, 500, 1440, 500 + 1800), [480, 800, 1100]),
    "track": ("hi/IMG_20250113_112240_379-2-scaled.jpg", (0, 320, 1920, 320 + 1920), [480, 800, 1200]),
    "class": ("hi/avtodrai--ver-1.jpeg", None, [640, 1000, 1440]),
    "students": ("hi/avtodrai--ver-15.jpeg", None, [640, 1000, 1440]),
    "values-wall": ("hi/20240221_150515-scaled.jpg", (0, 0, 1801, 2250), [480, 800, 1100]),
    "elantra-rear": ("hi/IMG_20250730_170357_134-1-scaled.jpg", (0, 420, 1440, 420 + 1800), [480, 800, 1100]),
    "corolla": ("hi/IMG_20251130_211136_257-scaled.jpg", (0, 500, 1440, 500 + 1800), [480, 800, 1100]),
    "classroom": ("hi/IMG_6384-1-1-scaled.jpg", None, [640, 1000, 1440]),
}

manifest = {}
for name, (f, crop, widths) in KEY.items():
    im = load(os.path.join(SRC, f))
    if crop:
        im = im.crop(crop)
    entry = {"w": im.width, "h": im.height, "sizes": []}
    for w in widths:
        q = 66 if name.startswith("track") else 78
        size = save_webp(im, os.path.join(OUT, f"{name}-{w}.webp"), w, q=q)
        entry["sizes"].append(size[0])
    entry["ratio"] = round(im.width / im.height, 4)
    manifest[name] = entry

# OG image 1200x630 (JPEG for maximum compatibility)
og = load(os.path.join(SRC, "hi/IMG_0684-scaled.jpg")).crop((0, 1050, 1439, 1050 + 756))
og = og.resize((1200, 630), Image.LANCZOS)
og.save(os.path.join(OUT, "og-image.jpg"), "JPEG", quality=82, optimize=True, progressive=True)

# ---------- Logo ----------
logo = Image.open(os.path.join(SRC, "Logo-driver.png")).convert("RGBA")
logo.save(os.path.join(OUT, "logo.png"), optimize=True)
logo.save(os.path.join(OUT, "logo.webp"), "WEBP", quality=92, method=6)
# White variant for dark backgrounds: indigo -> white, keep sky blue "GROUP"
px = logo.load()
white = logo.copy()
wp = white.load()
for y in range(logo.height):
    for x in range(logo.width):
        r, g, b, a = px[x, y]
        if a == 0:
            continue
        # sky blue (#008cd7) stays; everything else that is dark becomes white
        if b > 150 and g > 100 and r < 80:
            continue
        lum = (r + g + b) / 3
        if lum < 160:
            wp[x, y] = (255, 255, 255, a)
        else:
            # white details inside dark shapes (wheel rim) become transparent-ish indigo hole
            wp[x, y] = (30, 12, 122, 0) if a > 0 else (0, 0, 0, 0)
white.save(os.path.join(OUT, "logo-white.webp"), "WEBP", quality=92, method=6)
white.save(os.path.join(OUT, "logo-white.png"), optimize=True)

# ---------- Favicons ----------
fav = Image.open(os.path.join(SRC, "favikon-1.png")).convert("RGBA")
for s, n in [(32, "favicon-32.png"), (180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
    fav.resize((s, s), Image.LANCZOS).save(os.path.join(OUT, n), optimize=True)
fav.resize((48, 48), Image.LANCZOS).save(os.path.join(ROOT, "src", "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])

# Palette-quantize PNG assets (logos, icons) for smaller files
for n in ["logo.png", "logo-white.png", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]:
    p = os.path.join(OUT, n)
    Image.open(p).convert("RGBA").quantize(colors=64, method=Image.Quantize.FASTOCTREE).save(p, optimize=True)

# ---------- Gallery ----------
ALT = {
    "avtopark": {
        "IMG_0684": "Білий Hyundai Elantra у фірмовому оформленні автошколи",
        "IMG_20240104_121654_823": "Навчальний автомобіль з написом «Учбовий» на вулиці міста",
        "IMG_20240105_101419_267": "Навчальний Hyundai Accent автошколи",
        "IMG_20240313_093025_956": "Навчальна Toyota Corolla на парковці",
        "IMG_20240325_125553_747": "Червоний Suzuki Vitara з символікою автошколи",
        "IMG_20240516_132159_253": "Червоний Suzuki Vitara з логотипом «Автодрайвер»",
        "IMG_20240925_092638_845-2": "Червоний навчальний Suzuki Vitara",
        "IMG_20241018_172430_122-2": "Бірюзовий навчальний Suzuki Vitara",
        "IMG_20241115_094406_736": "Бірюзовий Suzuki Vitara у фірмовому оформленні",
        "IMG_20241210_204158_583": "Червоний Suzuki Vitara автошколи",
        "IMG_20250315_152543_944": "Руки учня на кермі навчального автомобіля",
        "IMG_20250326_082827_052": "Навчальний Suzuki Vitara з написом «Навчальний»",
        "IMG_20250526_100350_264": "Білий навчальний Hyundai Elantra",
        "IMG_20250531_112419_392-2": "Навчальний автомобіль на вулиці Івано-Франківська",
        "IMG_20250722_095906_123": "Навчальний Hyundai Accent з написом «Навчальний»",
        "IMG_20250729_114840_908": "Додаткове дзеркало інструктора на навчальному авто",
        "IMG_20250729_114841_137": "Салон навчального автомобіля з механічною КПП",
        "IMG_20250730_170356_579": "Фірмове оформлення навчального автомобіля",
        "IMG_20250730_170356_788": "Білий Hyundai Elantra автошколи",
        "IMG_20250730_170356_891": "Салон навчального Hyundai з автоматичною КПП",
        "IMG_20250730_170357_134": "Навчальний Hyundai Elantra, вигляд ззаду",
        "IMG_20250801_141438_703": "Учень за кермом під час практичного заняття",
        "IMG_20250806_135158_960": "Учениця за кермом під час практичного заняття",
        "IMG_20250917_211511_128": "Навчальні автомобілі Hyundai Elantra на парковці",
        "IMG_20251120_154312_909": "Навчальний Hyundai Elantra з табличкою автошколи",
        "IMG_20251130_211136_257": "Навчальна Toyota Corolla у фірмовому оформленні",
        "IMG_2404": "Червоний навчальний Suzuki Vitara",
        "photo_2023-01-11_15-14-30-4": "Навчальний Hyundai Accent автошколи",
        "photo_2024-01-10_09-50-57": "Навчальний автомобіль «Учбовий» біля пішохідного переходу",
        "photo_2024-10-21_13-04-49-2-1": "Червоний Suzuki Vitara з логотипом «Автодрайвер»",
        "photo_2024-10-21_13-04-59-1": "Вантажівка MAN для навчання на категорію C",
    },
    "komand": {
        "IMG_6408-1-1": "Адміністраторка автошколи на рецепції",
        "IMG_6449-1-1": "Викладач автошколи біля навчальних стендів",
        "IMG_7014-1": "Викладач біля навчального стенду зі світлофорами",
        "IMG_7049-1": "Адміністратор автошколи в офісі",
        "IMG_7250-1": "Інструктор біля навчальної вантажівки MAN",
        "IMG_7464-1": "Команда автошколи з банером на автомайданчику",
        "avtodrai--ver-11": "Команда автошколи «Автодрайвер Плюс»",
        "avtodrai--ver-16": "Викладачка автошколи в навчальному класі",
        "photo_2023-09-10_13-27-56-1": "Команда «Автодрайвер Плюс» на тлі логотипу",
        "photo_2023-09-10_13-32-04": "Інструктори автошколи «Автодрайвер Плюс»",
    },
    "shkola": {
        "20240221_150515": "Стіна цінностей «Автодрайвер» у навчальному класі",
        "20240221_150531": "Навчальний клас для занять з теорії",
        "IMG_20240709_224053_307": "Елемент «Повороти» на автомайданчику",
        "IMG_20240709_224057_323": "Лінія старту на автомайданчику",
        "IMG_20250113_112240_379-2": "Автомайданчик автошколи",
        "IMG_20250113_112314_371-2": "Елемент «Вісімка» на автомайданчику",
        "IMG_20250113_112318_901-2": "Розмітка та знаки на автомайданчику",
        "IMG_20250113_112352_502-2": "Естакада на автомайданчику",
        "IMG_20250113_112407_090-2": "Естакада для вправи «Рушання на підйомі»",
        "IMG_6375-1": "Навчальні стенди з агрегатами автомобіля",
        "IMG_6384-1-1": "Навчальний клас з плакатами ПДР",
        "IMG_6574-1-1": "Вхід до офісу автошколи",
        "avtodrai--ver-1": "Заняття з теорії в комп'ютерному класі",
        "avtodrai--ver-15": "Учні під час заняття з теорії",
        "avtodrai--ver-22": "Комп'ютерний клас автошколи",
        "avtodrai--ver-4": "Учні в комп'ютерному класі",
        "avtodrai--ver-5": "Заняття в навчальному класі",
        "avtodrai--ver-6": "Фасад автошколи «Автодрайвер Плюс»",
        "photo_2023-01-11_15-14-50-2": "Лекція в навчальному класі",
        "photo_2023-01-11_15-14-50-3": "Комп'ютерний клас з навчальними плакатами",
        "photo_2023-01-11_15-14-50": "Вивіска автошколи та квіти на рецепції",
        "photo_2023-04-19_12-10-28-2": "Вхід до автошколи",
        "photo_2023-09-10_13-33-00-1": "Навчальний клас з плакатами ПДР",
    },
}
DEFAULT_ALT = {
    "avtopark": "Навчальний автомобіль автошколи «Автодрайвер Плюс»",
    "komand": "Інструктор автошколи «Автодрайвер Плюс»",
    "shkola": "Автошкола «Автодрайвер Плюс»",
}

import re

gallery = {"avtopark": [], "komand": [], "shkola": []}
seen = set()
with open(os.path.join(SRC, "list.tsv")) as fh:
    for line in fh:
        sec, url = line.strip().split("\t")
        base = os.path.basename(url)
        if base in seen:
            continue
        seen.add(base)
        stem = re.sub(r"-\d+x\d+\.(jpe?g)$", "", base)
        path = os.path.join(SRC, "gallery", sec, base)
        im = load(path)
        idx = len(gallery[sec]) + 1
        slug = f"{sec}-{idx:02d}"
        d = os.path.join(OUT, "gallery", sec)
        os.makedirs(d, exist_ok=True)
        t = save_webp(im, os.path.join(d, f"{slug}-480.webp"), 480, q=72)
        f = save_webp(im, os.path.join(d, f"{slug}-1024.webp"), 1024, q=80)
        gallery[sec].append({
            "src": f"gallery/{sec}/{slug}",
            "w": f[0], "h": f[1], "tw": t[0], "th": t[1],
            "alt": ALT[sec].get(stem, DEFAULT_ALT[sec]),
        })

with open(os.path.join(DATA, "gallery.json"), "w", encoding="utf-8") as fh:
    json.dump(gallery, fh, ensure_ascii=False, indent=1)
with open(os.path.join(DATA, "images.json"), "w", encoding="utf-8") as fh:
    json.dump(manifest, fh, ensure_ascii=False, indent=1)
print({k: len(v) for k, v in gallery.items()})
print(json.dumps(manifest, indent=0)[:2000])
