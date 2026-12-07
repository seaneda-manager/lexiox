"""'도심 캠퍼스(보라)' 방향 시안. 특정 대학의 로고·이름·고유색은 쓰지 않는다.
실행: apps/web 에서  python docs/brand/build_concepts_campus.py   →  concepts/concepts-campus.pdf
"""
import base64
import io
from functools import lru_cache
from pathlib import Path

import fitz
from PIL import Image

from build_concepts import PRETENDARD, fox, word
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"
MASCOT = HERE.parents[1] / "public" / "lingox" / "mascot" / "fox"

DIRECTIONS = [
    dict(key="G", name="캠퍼스 바이올렛 · 화이트", note="보라와 흰색만으로 밀고 가는 대학가 분위기. 가장 또렷하고 지적이다.",
         ink="#42176E", metal="#7A45B8", light="#A87FDB", dark="#5B2794", accent="#7A45B8", paper="#FFFFFF", soft="#EFE8F7", line="#CDBBE4"),
    dict(key="H", name="캠퍼스 바이올렛 + 여우 주황", note="보라 바탕에 주황 여우. 대학 느낌에 아이들이 좋아할 온기를 더한다.",
         ink="#42176E", metal="#F7821F", light="#FFAE4D", dark="#E25E0C", accent="#F7821F", paper="#FFFBF5", soft="#EFE8F7", line="#D9CCE8"),
]

FONTS = "https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Jua&display=block"


@lru_cache(maxsize=None)
def mascot_uri(name):
    """마스코트의 초록 후드티·신발을 보라색으로 바꾼다(색상환에서 초록 구간만 이동)."""
    im = Image.open(MASCOT / name).convert("RGBA")
    alpha = im.getchannel("A")
    h, s, v = im.convert("RGB").convert("HSV").split()
    hp, sp = h.load(), s.load()
    for y in range(im.height):
        for x in range(im.width):
            if 70 <= hp[x, y] <= 145 and sp[x, y] > 30:  # 약 100°~205°
                hp[x, y] = 191  # 약 270°
                sp[x, y] = int(sp[x, y] * 0.92)
    out = Image.merge("HSV", (h, s, v)).convert("RGB")
    out.putalpha(alpha)
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def mascot(name, height):
    return f'<img src="{mascot_uri(name)}" style="height:{height}mm">'


def badge(d, size, ring=None):
    return (f'<span style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:{size}mm;height:{size}mm;border-radius:50%;'
            f'background:#fff;box-shadow:0 0 0 {size * .025}mm {ring or d["accent"]}"><img src="{fox(d, d["ink"])}" style="height:{size * .7}mm"></span>')


def lockup(d, h, dark=False):
    ink = "#FFFFFF" if dark else d["ink"]
    mark = badge(d, h * 1.05) if dark else f'<img src="{fox(d, d["ink"])}" style="height:{h}mm">'
    return (f'<span style="display:inline-flex;align-items:center;gap:{h * .24}mm;white-space:nowrap">{mark}<span>'
            f'<span style="display:flex;align-items:flex-end;gap:{h * .12}mm"><img src="{word(d, ink)}" style="height:{h * .46}mm">'
            f'<span style="font:900 {h * .43}mm/1 Pretendard;color:{ink};letter-spacing:-.02em">어학원</span></span>'
            f'<span style="display:block;font:500 {h * .15}mm/1 Oswald;letter-spacing:.16em;color:{ink};margin-top:{h * .12}mm;'
            f'border-top:{max(.25, h * .012)}mm solid {d["accent"]};padding-top:{h * .08}mm">POWERED BY LEXiOX</span></span></span>')


def banner(d, bg, fg, top, bottom, art, w=40, h=104):
    """건물에 거는 세로 깃발."""
    return (f'<div style="position:relative;width:{w}mm;height:{h}mm">'
            f'<i style="position:absolute;left:-2mm;right:-2mm;top:0;height:1.6mm;background:#555;border-radius:1mm"></i>'
            f'<div style="position:absolute;inset:1.6mm 0 0;background:{bg};color:{fg};text-align:center;overflow:hidden;box-shadow:0 1mm 3mm #0003;'
            f'clip-path:polygon(0 0,100% 0,100% 100%,50% 94%,0 100%)">'
            f'<div style="font:700 {w * .3}mm/1.1 Oswald;letter-spacing:.06em;margin-top:6mm">{top}</div>'
            f'<div style="width:{w * .4}mm;height:.8mm;background:{d["accent"] if bg != d["accent"] else "#fff"};margin:2.5mm auto"></div>'
            f'<div style="height:{h * .5}mm;display:flex;align-items:center;justify-content:center">{art}</div>'
            f'<div style="font:600 {w * .105}mm/1.5 Oswald;letter-spacing:.12em;margin-top:2mm">{bottom}</div></div></div>')


def sign(d):
    return (f'<div style="width:150mm;height:31mm;background:{d["ink"]};display:flex;align-items:center;justify-content:center;'
            f'border-bottom:2.6mm solid {d["accent"]}">{lockup(d, 19, True)}</div>')


def cards(d):
    front = (f'<div class="card" style="background:{d["paper"]}"><div style="position:absolute;left:7mm;top:6mm">{lockup(d, 11.5)}</div>'
             f'<div style="position:absolute;left:7mm;top:23mm;font:800 5mm Pretendard;color:{d["ink"]}">홍길동 <span style="font-size:2.7mm;font-weight:600">원장</span></div>'
             f'<div style="position:absolute;left:7mm;bottom:5mm;font:500 2.5mm/1.75 Pretendard;color:#333">010-0000-0000<br>name@example.com<br>○○시 ○○구 ○○로 00</div>'
             f'<i style="position:absolute;right:0;top:0;bottom:0;width:7mm;background:{d["ink"]}"></i>'
             f'<i style="position:absolute;right:7mm;top:0;bottom:0;width:1.2mm;background:{d["accent"]}"></i></div>')
    back = (f'<div class="card" style="background:{d["ink"]};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">'
            f'{badge(d, 25)}<div style="font:700 5.4mm Oswald;letter-spacing:.2em;margin-top:4.5mm">LEXI ACADEMY</div></div>')
    return front + back


def pennant(d):
    return (f'<div style="width:72mm;height:30mm;background:{d["ink"]};clip-path:polygon(0 0,100% 50%,0 100%);display:flex;align-items:center;position:relative">'
            f'<i style="position:absolute;left:0;top:0;bottom:0;width:4mm;background:{d["accent"]}"></i>'
            f'<span style="font:700 12mm Oswald;color:#fff;letter-spacing:.08em;margin-left:9mm">LEXI</span></div>')


def patch(d):
    """과잠(바시티) 패치."""
    return (f'<svg viewBox="0 0 122 100" style="width:40mm;height:33mm"><text x="34" y="82" text-anchor="middle" font-family="Oswald" font-weight="700" font-size="98" '
            f'fill="{d["ink"]}" stroke="#fff" stroke-width="7" paint-order="stroke">L</text><text x="34" y="82" text-anchor="middle" font-family="Oswald" '
            f'font-weight="700" font-size="98" fill="none" stroke="{d["accent"]}" stroke-width="1.6">L</text>'
            f'<image href="{fox(d, d["ink"])}" x="68" y="38" width="46" height="48"/></svg>')


def notebook(d):
    return (f'<div style="width:38mm;height:52mm;background:{d["ink"]};border-radius:1mm 3mm 3mm 1mm;position:relative;overflow:hidden;box-shadow:0 .6mm 2mm #0004;text-align:center">'
            f'<i style="position:absolute;left:5mm;top:0;bottom:0;width:1.4mm;background:{d["accent"]}"></i>'
            f'<div style="margin:7mm 0 0 4mm;font:700 5.6mm/1.3 Oswald;color:#fff;letter-spacing:.1em">LEXI<br><span style="font-size:3mm">WORD NOTE</span></div>'
            f'<div style="margin:5mm 0 0 4mm">{badge(d, 19)}</div></div>')


def sticker(d, bg, name, label):
    return (f'<div style="width:33mm;height:33mm;border-radius:50%;background:{bg};box-shadow:0 0 0 1mm #fff,0 .6mm 2mm 1mm #0002;position:relative;overflow:hidden;text-align:center">'
            f'<div style="margin-top:2.5mm;height:21mm;overflow:hidden">{mascot(name, 31)}</div>'
            f'<div style="position:absolute;left:0;right:0;bottom:0;height:10mm;background:#fff;font:4mm/8.5mm Jua;color:{d["ink"]}">{label}</div></div>')


def swatches(d):
    items = (("바이올렛", d["ink"]), ("중간 보라", "#7A45B8"), ("강조", d["accent"]), ("연보라", d["soft"]), ("바탕", d["paper"]))
    return '<div style="display:flex;gap:2mm">' + "".join(
        f'<div style="width:20mm"><div style="height:10mm;background:{c};border:.2mm solid #0002"></div>'
        f'<div style="font:2.5mm/1.5 Pretendard;margin-top:1mm"><b>{n}</b><br>{c}</div></div>' for n, c in items) + "</div>"


def page(d):
    banners = (banner(d, d["ink"], "#fff", "LEXI", "LANGUAGE<br>ACADEMY", badge(d, 27))
               + banner(d, "#fff", d["ink"], "HELLO", "ENGLISH<br>STARTS HERE", mascot("fox-default.png", 50)))
    stickers = (sticker(d, d["soft"], "fox-celebrate.png", "참 잘했어!") + sticker(d, d["accent"], "fox-focus.png", "Good job!")
                + sticker(d, d["ink"], "fox-study.png", "단어 왕"))
    return f'''<div class="p"><div style="display:flex;justify-content:space-between;align-items:flex-start">
<div><h2 style="color:{d["ink"]}">{d["key"]}. {d["name"]}</h2><p>{d["note"]}</p></div>{swatches(d)}</div>
<div style="display:flex;gap:7mm;margin-top:6mm">
 <div style="width:150mm">{sign(d)}<div style="height:33mm;display:flex;align-items:center;justify-content:center;border:.3mm solid {d["line"]};margin-top:4mm;background:{d["paper"]}">{lockup(d, 20)}</div>
  <div style="display:flex;gap:4mm;margin-top:5mm">{cards(d)}</div></div>
 <div style="flex:1;background:#D9D3CC;border-radius:2mm;display:flex;justify-content:center;gap:12mm;padding-top:7mm">{banners}</div>
</div>
<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4mm;padding:0 2mm">{pennant(d)}{patch(d)}{notebook(d)}{stickers}</div></div>'''


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><link rel="stylesheet" href="{FONTS}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all;color:#2A2430}"
           ".p{width:297mm;height:209.8mm;padding:11mm 14mm;overflow:hidden;page-break-after:always;background:#fff}"
           "h2{font:800 6.4mm Pretendard;margin-bottom:1.5mm}p{font-size:9.5pt;color:#6F6878}"
           ".card{position:relative;width:90mm;height:50mm;overflow:hidden;box-shadow:0 0 0 .2mm #0002;zoom:.811}</style>")
    chrome_pdf(css + "".join(page(d) for d in DIRECTIONS), OUT / "concepts-campus.pdf")
    with fitz.open(OUT / "concepts-campus.pdf") as doc:
        print(len(doc))


if __name__ == "__main__":
    main()
