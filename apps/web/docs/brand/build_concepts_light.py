"""밝은 바탕 조합 시안: 빨강·회색·흰색 / 노랑·흰색·회색 / 흰색·빨강.
간판 한 세트(가로 간판, 원형 돌출, 실내 후광)와 명함·창문으로 비교한다.
실행: apps/web 에서  python docs/brand/build_concepts_light.py   →  concepts/concepts-light.pdf
"""
from pathlib import Path

import fitz

from build_concepts import PRETENDARD, uri, word
from build_concepts_minimal import face, face_mono
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"
WHITE = "#FFFFFF"

# ink 글자, accent 강조색, block 색 면, on 색 면 위 글자, gray 회색 면
# fox / fox_on = (머리색, 귀·눈·코색). 머리색이 없으면 1도 여우.
DIRECTIONS = [
    dict(key="O", name="빨강 · 회색 · 흰색", ink="#3C3F44", accent="#D7262E", block="#D7262E", on=WHITE, gray="#E7E8EA",
         wall="#8E9299", fox=("#D7262E", "#3C3F44"), fox_on=(None, WHITE), wallfox=(None, WHITE)),
    dict(key="P", name="노랑 · 흰색 · 회색", ink="#43464C", accent="#FFC20E", block="#FFC20E", on="#33363B", gray="#E9EAEC",
         wall="#6F737A", fox=("#FFC20E", "#43464C"), fox_on=(WHITE, "#43464C"), wallfox=("#FFC20E", WHITE)),
    dict(key="Q", name="흰색 · 빨강", ink="#CC1722", accent="#CC1722", block="#CC1722", on=WHITE, gray="#F5F5F6",
         wall="#CC1722", fox=(None, "#CC1722"), fox_on=(None, WHITE), wallfox=(None, WHITE)),
]


def mark(pair, h, style=""):
    head, detail = pair
    svg = face(head, detail) if head else face_mono(detail)
    return f'<img src="{uri(svg)}" style="height:{h}mm;{style}">'


def name(d, h, ink, accent):
    return (f'<span style="display:inline-flex;align-items:flex-end;gap:{h * .34}mm;white-space:nowrap">'
            f'<img src="{word(dict(d, metal=accent), ink)}" style="height:{h}mm">'
            f'<span style="font:700 {h * .96}mm/1 Pretendard;color:{ink}">어학원</span></span>')


def lockup(d, h, on_block=False):
    ink = d["on"] if on_block else d["ink"]
    accent = ink if on_block else d["accent"]
    return (f'<span style="display:inline-flex;align-items:center;gap:{h * .62}mm">'
            f'{mark(d["fox_on" if on_block else "fox"], h * 1.55)}{name(d, h, ink, accent)}</span>')


def powered(color, size):
    return f'<div style="font:400 {size}mm/1 Pretendard;letter-spacing:.08em;color:{color}">powered by <b style="font-weight:700">LEXiOX</b></div>'


def box(w, h, bg, body, extra=""):
    return (f'<div style="width:{w}mm;height:{h}mm;background:{bg};display:flex;flex-direction:column;align-items:center;'
            f'justify-content:center;position:relative;overflow:hidden;box-shadow:0 0 0 .2mm #0002;{extra}">{body}</div>')


def blade(d):
    """원형 돌출간판(벽 브래킷 포함)."""
    disc = (f'<div style="width:33mm;height:33mm;border-radius:50%;background:{d["block"]};box-shadow:0 0 0 1.2mm #fff,0 0 0 1.5mm #0003,0 1.5mm 3mm #0004;'
            f'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm">'
            f'{mark(d["fox_on"], 15)}<img src="{word(dict(d, metal=d["on"]), d["on"])}" style="height:3.4mm"></div>')
    return box(40, 42, d["gray"], '<i style="position:absolute;left:0;top:20.2mm;width:6mm;height:1.6mm;background:#555"></i>'
               f'<div style="margin-left:3mm">{disc}</div>')


def interior(d):
    """실내 카운터 뒤 후광 여우."""
    glow = "radial-gradient(circle at 50% 38%,#ffffff88,#ffffff22 32%,transparent 52%)"
    return box(40, 42, f'{glow},{d["wall"]}',
               f'{mark(d["wallfox"], 14, "margin-top:-9mm;filter:drop-shadow(0 0 1.2mm #fff)")}'
               f'<div style="margin-top:3mm">{name(d, 3, WHITE, WHITE)}</div>'
               '<i style="position:absolute;left:4mm;right:4mm;bottom:0;height:9mm;background:#fff;border-radius:1mm 1mm 0 0"></i>'
               f'<i style="position:absolute;left:4mm;right:4mm;bottom:6.5mm;height:.8mm;background:{d["accent"]}"></i>')


def column(d):
    sign = box(84, 17, WHITE, lockup(d, 6.6))
    sign_block = box(84, 17, d["block"], lockup(d, 6.6, True))
    sets = f'<div style="display:flex;gap:4mm">{blade(d)}{interior(d)}</div>'
    front = box(84, 42, WHITE,
                f'<div style="position:absolute;left:7mm;top:7mm">{mark(d["fox"], 8)}</div>'
                f'<div style="position:absolute;left:7mm;bottom:7mm;font:400 2.3mm/1.8 Pretendard;color:#44474C">'
                f'<div style="font:700 4mm/1.6 Pretendard;letter-spacing:.08em">홍길동 <span style="font:400 2.4mm Pretendard">원장</span></div>'
                '010-0000-0000<br>name@example.com</div>'
                f'<div style="position:absolute;right:7mm;bottom:7mm">{name(d, 3.2, d["ink"], d["accent"])}</div>'
                f'<i style="position:absolute;left:0;right:0;top:0;height:1.4mm;background:{d["accent"]}"></i>')
    back = box(84, 42, d["block"], mark(d["fox_on"], 16) + f'<div style="margin-top:6mm">{powered(d["on"], 2.1)}</div>')
    colors = list(dict.fromkeys((d["accent"], d["ink"], d["gray"], WHITE)))
    chips = "".join(f'<i style="flex:1;background:{c}"></i>' for c in colors)
    return (f'<div style="width:84mm;display:flex;flex-direction:column;gap:3.2mm">'
            f'<div style="font:700 4.2mm Pretendard;color:#222">{d["key"]}. {d["name"]}</div>'
            f'<div style="display:flex;height:5mm;border:.2mm solid #0002">{chips}</div>'
            f'<div style="font:2.4mm Pretendard;color:#777;margin-top:-2.5mm">{" · ".join(colors)}</div>'
            f'{sign}{sign_block}{sets}{front}{back}</div>')


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:9mm 14mm;overflow:hidden}</style>")
    page = f'<div class="p"><div style="display:flex;justify-content:space-between">{"".join(column(d) for d in DIRECTIONS)}</div></div>'
    chrome_pdf(css + page, OUT / "concepts-light.pdf")
    with fitz.open(OUT / "concepts-light.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-light.png")


if __name__ == "__main__":
    main()
