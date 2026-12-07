"""원래 여우(꼬리·몸 있는 정식 심볼, 남색+주황 원색 그대로)와 입체 LEXI 글자를 나란히 놓은 시안.
실행: apps/web 에서  python docs/brand/build_concepts_gray3d_orig.py   →  concepts/concepts-gray3d-orig.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_gray3d import PANELS, letters
from build_concepts_light import OUT
from build_concepts_text import powered
from build_lexi import SVG
from build_signage import chrome_pdf

BY_KEY = {d["key"]: d for d in PANELS}
SYMBOL = uri((SVG / "symbol.svg").read_text(encoding="utf-8"))
BADGE = uri((SVG / "symbol-badge.svg").read_text(encoding="utf-8"))

# (패널, 이름, 심볼, 심볼 높이 mm)
VARIANTS = [
    ("S3", "흰 바탕 · 원래 여우 + 입체 LEXI", SYMBOL, 30),
    ("S1", "은회색 판 · 원래 여우 + 입체 LEXI", SYMBOL, 30),
    ("S2", "진회색 판 · 원래 여우(배지) + 입체 LEXI", BADGE, 30),
]


def panel(d, symbol, sym_h):
    a = letters(d)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {a.w:.1f} {a.h:.1f}" width="{a.w:.0f}" height="{a.h:.0f}">'
           f'<defs><filter id="s" x="-10%" y="-10%" width="130%" height="140%"><feDropShadow dx="{a.h * .035:.1f}" dy="{a.h * .05:.1f}" stdDeviation="{a.h * .035:.1f}" flood-color="#000" flood-opacity=".45"/></filter></defs>'
           f'<g filter="url(#s)">{a.body}</g></svg>')
    brushed = "repeating-linear-gradient(90deg,#ffffff0d 0 .25mm,#0000000a .25mm .5mm)"
    return (f'<div style="width:136mm;height:62mm;background:{brushed},{d["panel"]};border-radius:1.2mm;border:.2mm solid #0002;position:relative;overflow:hidden;'
            f'display:flex;align-items:center;justify-content:center;gap:7mm;box-shadow:0 0 0 .5mm #0003,0 1.2mm 3mm #0005">'
            f'<img src="{symbol}" style="height:{sym_h}mm">'
            f'<div style="display:flex;flex-direction:column;align-items:center;gap:4mm"><img src="{uri(svg)}" style="height:14mm">'
            f'<div style="display:flex;justify-content:space-between;width:33mm;font:600 4.7mm/1 Pretendard;color:{d["ko"]}">'
            '<i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></div></div>'
            f'<div style="position:absolute;right:4mm;bottom:2.6mm">{powered(d["sig"], 1.9)}</div></div>')


def main():
    OUT.mkdir(exist_ok=True)
    cols = "".join(f'<div><div style="font:700 4.2mm Pretendard;color:#222;margin-bottom:4mm">W{i}. {name}</div>{panel(BY_KEY[k], s, h)}</div>'
                   for i, (k, name, s, h) in enumerate(VARIANTS, 1))
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:8mm;overflow:hidden;background:#EDEEF0}</style>")
    chrome_pdf(css + f'<div class="p"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:9mm">{cols}</div></div>', OUT / "concepts-gray3d-orig.pdf")
    with fitz.open(OUT / "concepts-gray3d-orig.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-gray3d-orig.png")


if __name__ == "__main__":
    main()
