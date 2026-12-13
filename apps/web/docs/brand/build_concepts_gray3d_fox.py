"""입체 글자 간판 뒤에 여우를 은은하게 깐 시안.
실행: apps/web 에서  python docs/brand/build_concepts_gray3d_fox.py   →  concepts/concepts-gray3d-fox.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_gray3d import PANELS, letters
from build_concepts_light import OUT
from build_concepts_minimal import face_mono
from build_concepts_text import powered
from build_signage import chrome_pdf

BY_KEY = {d["key"]: d for d in PANELS}

# (패널, 이름, 여우 색, 투명도, 여우 높이 mm)
VARIANTS = [
    ("S1", "은회색 판 · 흰 음각 여우", "#FFFFFF", .55, 58),
    ("S2", "진회색 판 · 회색 여우", "#8A8E95", .20, 58),
    ("S3", "흰 바탕 · 연회색 여우", "#9A9DA3", .16, 58),
    ("S3", "흰 바탕 · 연한 빨강 여우", "#D8222B", .10, 58),
]


def panel(d, fox_color, opacity, fox_h):
    a = letters(d)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {a.w:.1f} {a.h:.1f}" width="{a.w:.0f}" height="{a.h:.0f}">'
           f'<defs><filter id="s" x="-10%" y="-10%" width="130%" height="140%"><feDropShadow dx="{a.h * .035:.1f}" dy="{a.h * .05:.1f}" stdDeviation="{a.h * .035:.1f}" flood-color="#000" flood-opacity=".45"/></filter></defs>'
           f'<g filter="url(#s)">{a.body}</g></svg>')
    brushed = "repeating-linear-gradient(90deg,#ffffff0d 0 .25mm,#0000000a .25mm .5mm)"
    back = (f'<img src="{uri(face_mono(fox_color))}" style="position:absolute;left:50%;top:50%;height:{fox_h}mm;'
            f'transform:translate(-50%,-52%);opacity:{opacity}">')
    return (f'<div style="width:136mm;height:62mm;background:{brushed},{d["panel"]};border-radius:1.2mm;border:.2mm solid #0002;position:relative;overflow:hidden;'
            f'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4.5mm;box-shadow:0 0 0 .5mm #0003,0 1.2mm 3mm #0005">'
            f'{back}<img src="{uri(svg)}" style="height:19mm;position:relative">'
            f'<div style="display:flex;justify-content:space-between;width:44mm;position:relative;font:600 6.2mm/1 Pretendard;color:{d["ko"]}">'
            '<i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></div>'
            f'<div style="position:absolute;right:4mm;bottom:2.6mm">{powered(d["sig"], 1.9)}</div></div>')


def main():
    OUT.mkdir(exist_ok=True)
    cols = "".join(f'<div><div style="font:700 4.2mm Pretendard;color:#222;margin-bottom:4mm">T{i}. {name}</div>{panel(BY_KEY[k], c, o, h)}</div>'
                   for i, (k, name, c, o, h) in enumerate(VARIANTS, 1))
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:8mm;overflow:hidden;background:#EDEEF0}</style>")
    chrome_pdf(css + f'<div class="p"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:9mm">{cols}</div></div>', OUT / "concepts-gray3d-fox.pdf")
    with fitz.open(OUT / "concepts-gray3d-fox.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-gray3d-fox.png")


if __name__ == "__main__":
    main()
