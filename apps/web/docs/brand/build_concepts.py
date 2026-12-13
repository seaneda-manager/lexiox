"""'현대 + 프레스티지 고전' 컬러·이미지 방향 시안 (비교용, 확정 전).
실행: apps/web 에서  python docs/brand/build_concepts.py   →  concepts/concepts.pdf
"""
import base64
import re
from pathlib import Path

import fitz

from build_lexi import SVG, wordmarks
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"

DIRECTIONS = [
    dict(key="A", name="Heritage Navy & Copper", ko="헤리티지 네이비 · 코퍼",
         note="지금의 남색·주황을 한 톤 깊게. 바꾸는 폭이 가장 작고 활기가 남는다.",
         deep="#0C1B3D", metal="#C4682F", light="#E39A5B", dark="#9E4A1C", paper="#F5F0E6", line="#B79A6B",
         serif_logo=False),
    dict(key="B", name="Oxford Navy & Antique Gold", ko="옥스퍼드 네이비 · 앤티크 골드",
         note="가장 고전적이고 격식 있는 인상. 세리프 글자 로고와 금박이 어울린다.",
         deep="#0A1530", metal="#B3945A", light="#DCC48F", dark="#86693A", paper="#F4EFE3", line="#B3945A",
         serif_logo=True),
    dict(key="C", name="Library Green & Brass", ko="라이브러리 그린 · 브라스",
         note="오래된 도서관의 분위기. 파란 계열이 많은 학원가에서 눈에 띈다. 기존 색과는 달라진다.",
         deep="#10322A", metal="#BC9455", light="#DEC08A", dark="#8C6A34", paper="#F3EEE0", line="#BC9455",
         serif_logo=True),
]

FONTS = ("https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500"
         "&family=Noto+Serif+KR:wght@500;700&display=block")
PRETENDARD = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return "#%02X%02X%02X" % tuple(round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))


def uri(svg):
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()


def fox(d, ink, whisker=None):
    """심볼을 방향의 색으로. ink = 남색 자리에 들어갈 색."""
    s = (SVG / "symbol.svg").read_text(encoding="utf-8")

    def stop(m):
        g = int(m[1][2:4], 16)
        t = max(0.0, min(1.0, (g - 70) / 70))
        return f'stop-color="{mix(d["dark"], d["light"], t)}"'

    s = re.sub(r'stop-color="#([0-9A-F]{6})"', lambda m: stop(m), s)
    s = s.replace("#001E54", ink).replace("#FC6600", d["metal"]).replace("#FD4D00", d["dark"])
    return uri(s.replace("#D6D8DC", whisker or d["line"]))


def word(d, base):
    short, _ = wordmarks(True, base, d["metal"])
    return uri(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {short.w:.1f} {short.h:.1f}" '
               f'width="{short.w:.0f}" height="{short.h:.0f}">{short.body}</svg>')


def lockup(d, dark, h):
    """h = 심볼 높이(mm)."""
    ink = d["paper"] if dark else d["deep"]
    symbol = fox(d, d["deep"])
    if dark:
        mark = (f'<span class="disc" style="width:{h * 1.18}mm;height:{h * 1.18}mm;background:{d["paper"]};'
                f'box-shadow:0 0 0 {h * .025}mm {d["deep"]},0 0 0 {h * .045}mm {d["metal"]}">'
                f'<img src="{symbol}" style="height:{h * .76}mm"></span>')
    else:
        mark = f'<img src="{symbol}" style="height:{h}mm">'
    if d["serif_logo"]:
        name = (f'<span style="font:600 {h * .56}mm/1 Cinzel;color:{ink};letter-spacing:.06em">LEX'
                f'<span style="color:{d["metal"]}">I</span></span>')
    else:
        name = f'<img src="{word(d, ink)}" style="height:{h * .43}mm">'
    return (f'<span class="lk" style="gap:{h * .22}mm">{mark}<span><span class="lk" style="gap:{h * .13}mm;align-items:center">{name}'
            f'<span style="font:700 {h * .34}mm/1 \'Noto Serif KR\';color:{ink}">어학원</span></span>'
            f'<span style="display:block;height:{max(.25, h * .008)}mm;background:{d["metal"]};margin:{h * .09}mm 0"></span>'
            f'<span style="display:block;font:italic 500 {h * .155}mm/1 \'Cormorant Garamond\';color:{d["metal"] if dark else d["dark"]};'
            f'letter-spacing:.05em">powered by <span style="font-family:Pretendard;font-style:normal;font-weight:700">LEXiOX</span></span></span></span>')


def seal(d, size, dark=True):
    bg, fg = (d["deep"], d["metal"]) if dark else (d["paper"], d["deep"])
    uid = f'{d["key"]}{int(size)}{int(dark)}'
    return f'''<svg viewBox="0 0 400 400" style="width:{size}mm;height:{size}mm;display:block">
<circle cx="200" cy="200" r="198" fill="{bg}"/>
<g fill="none" stroke="{d["metal"]}"><circle cx="200" cy="200" r="190" stroke-width="4"/><circle cx="200" cy="200" r="181" stroke-width="1.2"/>
<circle cx="200" cy="200" r="134" stroke-width="1.2"/><circle cx="200" cy="200" r="127" stroke-width="3"/></g>
<circle cx="200" cy="200" r="118" fill="{d["paper"]}"/>
<image href="{fox(d, d["deep"])}" x="116" y="112" width="168" height="174"/>
<path id="t{uid}" d="M 45 200 A 155 155 0 0 1 355 200" fill="none"/><path id="b{uid}" d="M 29 200 A 171 171 0 0 0 371 200" fill="none"/>
<text font-family="Cinzel" font-weight="600" font-size="27" letter-spacing="3" fill="{d["metal"] if dark else d["deep"]}" text-anchor="middle"><textPath href="#t{uid}" startOffset="50%">LEXI LANGUAGE ACADEMY</textPath></text>
<text font-family="Cinzel" font-weight="500" font-size="21" letter-spacing="3" fill="{d["metal"] if dark else d["deep"]}" text-anchor="middle"><textPath href="#b{uid}" startOffset="50%">POWERED BY LEXiOX</textPath></text>
<g fill="{d["metal"]}"><path d="M42 193l7 7-7 7-7-7z"/><path d="M358 193l7 7-7 7-7-7z"/></g></svg>'''


def pattern(d, w, h):
    """아치 창(고전) + 가는 격자(현대) 모티프."""
    arches = "".join(
        f'<path d="M{x} 100V46a22 22 0 0 1 44 0V100" /><path d="M{x + 6} 100V47a16 16 0 0 1 32 0V100"/>'
        for x in range(8, 420, 56))
    return (f'<svg viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice" style="width:{w}mm;height:{h}mm;display:block;background:{d["deep"]}">'
            f'<g fill="none" stroke="{d["metal"]}" stroke-width=".8">{arches}<path d="M0 14H400M0 18H400"/></g></svg>')


def frame(d, inset=2.2):
    return (f'<i style="position:absolute;inset:{inset}mm;border:.25mm solid {d["metal"]}"></i>'
            f'<i style="position:absolute;inset:{inset + .8}mm;border:.1mm solid {d["metal"]}"></i>')


def cards(d):
    info = "".join(f'<div><b style="color:{d["dark"]}">{k}</b>{v}</div>' for k, v in
                   (("M", "010-0000-0000"), ("E", "name@example.com"), ("A", "○○시 ○○구 ○○로 00, 0층")))
    front = (f'<div class="card" style="background:{d["paper"]}">{frame(d)}'
             f'<div style="position:absolute;left:7mm;top:7mm">{lockup(d, False, 12)}</div>'
             f'<div style="position:absolute;left:7mm;top:24.5mm;font:700 12pt \'Noto Serif KR\';color:{d["deep"]};letter-spacing:.12em">홍길동'
             f'<span style="font-size:7pt;font-weight:500;margin-left:2mm;letter-spacing:0">원장</span></div>'
             f'<div class="info" style="color:{d["deep"]}">{info}</div></div>')
    back = f'<div class="card" style="background:{d["deep"]};display:flex;align-items:center;justify-content:center">{frame(d)}{seal(d, 38)}</div>'
    return front + back


def sign(d):
    return (f'<div style="position:relative;width:150mm;height:28mm;background:{d["deep"]};display:flex;align-items:center;justify-content:center">'
            f'{frame(d, 1.4)}{lockup(d, True, 16)}</div>')


def swatches(d):
    items = (("주색", d["deep"]), ("금속 강조", d["metal"]), ("밝은 면", d["light"]), ("깊은 면", d["dark"]), ("바탕", d["paper"]))
    return '<div style="display:flex;gap:2mm">' + "".join(
        f'<div style="width:24mm"><div style="height:13mm;background:{c};border:.2mm solid #0002"></div>'
        f'<div style="font-size:7pt;line-height:1.5;margin-top:1mm"><b>{n}</b><br>{c}</div></div>' for n, c in items) + "</div>"


def page(d):
    return f'''<div class="p" style="background:#fff">
<h2 style="color:{d["deep"]};border-color:{d["metal"]}">{d["key"]}. {d["name"]} <small>{d["ko"]}</small></h2><p>{d["note"]}</p>
<div class="row">{swatches(d)}</div>
<div class="row" style="align-items:stretch">
 <div style="width:150mm"><div style="position:relative;height:52mm;background:{d["paper"]};display:flex;align-items:center;justify-content:center">{frame(d)}{lockup(d, False, 24)}</div>
 <div style="margin-top:4mm">{sign(d)}</div></div>
 <div style="width:111mm;display:flex;flex-direction:column;align-items:center;justify-content:space-between">{seal(d, 62)}{pattern(d, 111, 22)}</div>
</div>
<div class="row">{cards(d)}</div></div>'''


def overview():
    cols = "".join(
        f'<div style="width:86mm;text-align:center"><div style="background:{d["deep"]};height:96mm;display:flex;align-items:center;justify-content:center">{seal(d, 72)}</div>'
        f'<div style="background:{d["paper"]};height:34mm;display:flex;align-items:center;justify-content:center">{lockup(d, False, 15)}</div>'
        f'<div style="display:flex;height:7mm"><i style="flex:5;background:{d["deep"]}"></i><i style="flex:3;background:{d["metal"]}"></i><i style="flex:1;background:{d["light"]}"></i></div>'
        f'<p style="margin-top:3mm;color:#1C2333"><b>{d["key"]}. {d["ko"]}</b></p></div>' for d in DIRECTIONS)
    return f'<div class="p"><h2>현대 × 프레스티지 고전 · 세 가지 방향</h2><p>형태는 현대적인 여우 심볼, 격식은 문장(紋章)·세리프·명조·금속색·이중 테두리에서 가져온다.</p><div class="row" style="justify-content:space-between;margin-top:6mm">{cols}</div></div>'


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><link rel="stylesheet" href="{FONTS}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all;color:#1C2333}.p{width:297mm;height:209.8mm;padding:11mm 14mm;overflow:hidden;page-break-after:always}"
           "h2{font:700 16pt 'Noto Serif KR';color:#0C1B3D;border-left:5px solid #B3945A;padding-left:3mm;margin-bottom:2mm}"
           "h2 small{font-size:10pt;font-weight:500;margin-left:3mm}p{font-size:9.5pt;color:#6B7385}"
           ".row{display:flex;gap:8mm;margin-top:5mm}.lk{display:inline-flex;align-items:center;white-space:nowrap}"
           ".disc{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;flex:none}"
           ".card{position:relative;width:90mm;height:50mm;overflow:hidden;box-shadow:0 0 0 .2mm #0002}"
           ".info{position:absolute;left:7mm;bottom:6.5mm;font-size:6.8pt;line-height:1.7}.info b{display:inline-block;width:4mm}</style>")
    chrome_pdf(css + overview() + "".join(page(d) for d in DIRECTIONS), OUT / "concepts.pdf")
    with fitz.open(OUT / "concepts.pdf") as doc:
        fonts = sorted({f[3].split("+")[-1] for p in doc for f in p.get_fonts()})
        print(len(doc), fonts)


if __name__ == "__main__":
    main()
