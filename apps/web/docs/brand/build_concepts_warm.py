"""'아이들이 좋아하는 세련되고 따뜻한 느낌' 방향 시안 (비교용, 확정 전).
실행: apps/web 에서  python docs/brand/build_concepts_warm.py   →  concepts/concepts-warm.pdf
"""
import base64
from pathlib import Path

import fitz

from build_concepts import PRETENDARD, fox, word
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"
MASCOT = HERE.parents[1] / "public" / "lingox" / "mascot" / "fox"

DIRECTIONS = [
    dict(key="D", name="크림 · 귤빛 · 숲", note="마스코트의 후드티·털 색 그대로. 따뜻하면서 차분해서 부모에게도 믿음직하다.",
         ink="#1F4B40", metal="#F58220", light="#FFB04A", dark="#E4620E", paper="#FFF7EA", soft="#F6E6CC", pop="#7FB8A4", line="#E7D3B5"),
    dict(key="E", name="살구 · 따뜻한 남색", note="지금의 남색·주황을 부드럽게. 기존 LEXiOX 와 가장 잘 이어진다.",
         ink="#243B6B", metal="#FF7F3F", light="#FFB27A", dark="#F25C2A", paper="#FFF6EE", soft="#FFE3D0", pop="#7CC6D9", line="#F1D3C0"),
    dict(key="F", name="복숭아 · 세이지 · 코코아", note="가장 부드럽고 포근하다. 저학년에 어울리지만 간판의 눈에 띄는 힘은 약하다.",
         ink="#5A4034", metal="#E9875F", light="#F7B79A", dark="#D26A45", paper="#FBF5EC", soft="#F8E1D4", pop="#9DB89A", line="#E8D5C6"),
]

FONTS = "https://fonts.googleapis.com/css2?family=Jua&family=Gowun+Dodum&display=block"


def png(name):
    return "data:image/png;base64," + base64.b64encode((MASCOT / name).read_bytes()).decode()


def mascot(name, height, style=""):
    return f'<img src="{png(name)}" style="height:{height}mm;{style}">'


def lockup(d, h, ink=None, by=None):
    ink = ink or d["ink"]
    return (f'<span style="display:inline-flex;align-items:center;gap:{h * .2}mm;white-space:nowrap">'
            f'<img src="{fox(d, d["ink"])}" style="height:{h}mm"><span>'
            f'<span style="display:flex;align-items:flex-end;gap:{h * .12}mm"><img src="{word(d, ink)}" style="height:{h * .44}mm">'
            f'<span style="font:{h * .44}mm/.98 Jua;color:{ink}">어학원</span></span>'
            f'<span style="display:block;font:{h * .15}mm/1 \'Gowun Dodum\';color:{by or d["dark"]};margin-top:{h * .11}mm">'
            f'powered by <b style="font-family:Pretendard">LEXiOX</b></span></span></span>')


def bubble(text, bg, fg, size, tail="left"):
    side = "left:18%" if tail == "left" else "right:18%"
    return (f'<span style="position:relative;display:inline-block;background:{bg};color:{fg};font:{size}mm/1 Jua;'
            f'padding:{size * .45}mm {size * .75}mm;border-radius:99mm">{text}'
            f'<i style="position:absolute;{side};bottom:-{size * .28}mm;width:{size * .6}mm;height:{size * .6}mm;background:{bg};transform:rotate(45deg)"></i></span>')


def pattern(d, w, h):
    """발자국·말풍선·별·알파벳."""
    paw = lambda x, y, r, c: (f'<g transform="translate({x} {y}) rotate({r})" fill="{c}"><ellipse cy="4" rx="5" ry="4.2"/>'
                              '<circle cx="-6" cy="-3" r="2.2"/><circle cx="-2" cy="-6.5" r="2.2"/><circle cx="3" cy="-6.5" r="2.2"/><circle cx="6.5" cy="-2.5" r="2.2"/></g>')
    star = lambda x, y, c: f'<path transform="translate({x} {y})" fill="{c}" d="M0-8C1-2 2-1 8 0 2 1 1 2 0 8-1 2-2 1-8 0-2-1-1-2 0-8Z"/>'
    letter = lambda x, y, t, c: f'<text x="{x}" y="{y}" font-family="Jua" font-size="18" fill="{c}">{t}</text>'
    b = ""
    for i in range(6):
        x = i * 90
        b += (paw(x + 14, 24, -18, d["metal"]) + paw(x + 32, 46, 14, d["metal"]) + letter(x + 48, 24, "Aa"[i % 2], d["ink"])
              + star(x + 72, 40, d["light"]) + f'<circle cx="{x + 56}" cy="50" r="4" fill="{d["pop"]}"/>')
    return (f'<svg viewBox="0 0 400 62" preserveAspectRatio="xMinYMid slice" style="width:{w}mm;height:{h}mm;display:block;background:{d["soft"]};border-radius:4mm">{b}</svg>')


def sign(d):
    return (f'<div style="width:152mm;height:32mm;background:{d["paper"]};border:.4mm solid {d["line"]};border-radius:16mm;display:flex;'
            f'align-items:center;justify-content:center;position:relative;overflow:hidden">{lockup(d, 21)}'
            f'<i style="position:absolute;left:0;right:0;bottom:0;height:3mm;background:{d["metal"]}"></i></div>')


def window(d):
    return (f'<div style="width:62mm;height:112mm;background:{d["ink"]};border-radius:31mm 31mm 4mm 4mm;position:relative;overflow:hidden;text-align:center">'
            f'<div style="margin-top:14mm">{bubble("Hello!", d["paper"], d["dark"], 8)}</div>'
            f'<div style="position:absolute;left:0;right:0;bottom:24mm">{mascot("fox-celebrate.png", 60)}</div>'
            f'<div style="position:absolute;left:0;right:0;bottom:0;height:27mm;background:{d["paper"]};border-radius:50% 50% 0 0/22% 22% 0 0;padding-top:7mm">'
            f'<div style="font:6mm Jua;color:{d["ink"]}">영어가 좋아지는 곳</div><div style="margin-top:2.5mm">{lockup(d, 8)}</div></div></div>')


def cards(d):
    front = (f'<div class="card" style="background:{d["paper"]}"><div style="position:absolute;left:6mm;top:6mm">{lockup(d, 12)}</div>'
             f'<div style="position:absolute;left:6mm;top:23mm;font:5mm Jua;color:{d["ink"]}">홍길동 <span style="font:2.8mm \'Gowun Dodum\'">원장</span></div>'
             f'<div style="position:absolute;left:6mm;bottom:5mm;font:2.5mm/1.75 \'Gowun Dodum\';color:{d["ink"]}">010-0000-0000<br>name@example.com<br>○○시 ○○구 ○○로 00</div>'
             f'<i style="position:absolute;right:-9mm;bottom:-9mm;width:32mm;height:32mm;border-radius:50%;background:{d["soft"]}"></i>'
             f'<div style="position:absolute;right:2mm;bottom:0">{mascot("fox-default.png", 29)}</div></div>')
    back = (f'<div class="card" style="background:{d["metal"]};display:flex;align-items:center;justify-content:center">'
            f'<span style="width:34mm;height:34mm;border-radius:50%;background:{d["paper"]};display:flex;align-items:center;justify-content:center">'
            f'<img src="{fox(d, d["ink"])}" style="height:25mm"></span></div>')
    return front + back


def sticker(d, bg, img, label, fg):
    return (f'<div style="width:33mm;height:33mm;border-radius:50%;background:{bg};box-shadow:0 0 0 1mm #fff,0 .6mm 2mm 1mm #0002;position:relative;overflow:hidden;text-align:center">'
            f'<div style="margin-top:2.5mm;height:21mm;overflow:hidden">{mascot(img, 31)}</div>'
            f'<div style="position:absolute;left:0;right:0;bottom:0;height:10mm;background:{d["paper"]};font:4mm/8.5mm Jua;color:{fg}">{label}</div></div>')


def notebook(d):
    return (f'<div style="width:42mm;height:58mm;background:{d["soft"]};border-radius:1mm 4mm 4mm 1mm;position:relative;overflow:hidden;box-shadow:0 .6mm 2mm #0003">'
            f'<i style="position:absolute;left:0;top:0;bottom:0;width:4mm;background:{d["ink"]}"></i>'
            f'<div style="position:absolute;left:8mm;top:6mm;font:5.5mm/1.2 Jua;color:{d["ink"]}">My Word<br>Note</div>'
            f'<div style="position:absolute;right:1mm;bottom:8mm">{mascot("fox-study.png", 34)}</div>'
            f'<div style="position:absolute;left:8mm;bottom:3mm">{lockup(d, 6)}</div></div>')


def swatches(d):
    items = (("글자·배경", d["ink"]), ("여우 주황", d["metal"]), ("포인트", d["pop"]), ("연한 면", d["soft"]), ("바탕", d["paper"]))
    return '<div style="display:flex;gap:2mm">' + "".join(
        f'<div style="width:20mm"><div style="height:10mm;background:{c};border-radius:3mm;border:.2mm solid #0001"></div>'
        f'<div style="font:2.5mm/1.5 Pretendard;margin-top:1mm"><b>{n}</b><br>{c}</div></div>' for n, c in items) + "</div>"


def page(d):
    stickers = "".join((sticker(d, d["pop"], "fox-celebrate.png", "참 잘했어!", d["ink"]),
                        sticker(d, d["metal"], "fox-focus.png", "Good job!", d["dark"]),
                        sticker(d, d["ink"], "fox-study.png", "단어 왕", d["ink"])))
    return f'''<div class="p"><div style="display:flex;justify-content:space-between;align-items:flex-start">
<div><h2 style="color:{d["ink"]}">{d["key"]}. {d["name"]}</h2><p>{d["note"]}</p></div>{swatches(d)}</div>
<div style="display:flex;gap:6mm;margin-top:6mm">
 <div style="width:152mm">{sign(d)}<div style="display:flex;gap:4mm;margin-top:6mm">{cards(d).replace('class="card"', 'class="card sm"')}</div>
  <div style="margin-top:6mm">{pattern(d, 152, 23)}</div></div>
 {window(d)}
 <div style="width:42mm;display:flex;flex-direction:column;align-items:center;gap:6mm">{notebook(d)}</div>
</div>
<div style="display:flex;gap:9mm;margin-top:7mm;align-items:center;padding-left:2mm">{stickers}<span style="margin-left:4mm">{bubble("오늘도 한 걸음!", d["soft"], d["ink"], 7)}</span>{mascot("fox-default.png", 38)}</div></div>'''


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><link rel="stylesheet" href="{FONTS}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:'Gowun Dodum',Pretendard;word-break:keep-all;color:#3A302A}"
           ".p{width:297mm;height:209.8mm;padding:11mm 14mm;overflow:hidden;page-break-after:always;background:#fff}"
           "h2{font:400 7mm Jua;margin-bottom:1.5mm}p{font-size:9.5pt;color:#7A6E66}"
           ".card{position:relative;width:74mm;height:41.5mm;overflow:hidden;border-radius:3mm;box-shadow:0 0 0 .2mm #0002;zoom:1}</style>")
    # 명함은 90×50 으로 그린 뒤 74mm 폭에 맞춰 줄인다
    css += "<style>.card.sm{width:90mm;height:50mm;zoom:.822}</style>"
    chrome_pdf(css + "".join(page(d) for d in DIRECTIONS), OUT / "concepts-warm.pdf")
    with fitz.open(OUT / "concepts-warm.pdf") as doc:
        print(len(doc))


if __name__ == "__main__":
    main()
