"""입체(채널) 글자 간판 시안. 은회색·진회색 판 위에 빨간 L · 흰 E X · 빨간 I.
실행: apps/web 에서  python docs/brand/build_concepts_gray3d.py   →  concepts/concepts-gray3d.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_light import OUT, WHITE
from build_concepts_text import powered
from build_lexi import art, paths, read, union
from build_signage import chrome_pdf

PANELS = [
    dict(key="S1", name="은회색 판 (예시 사진 느낌)", panel="linear-gradient(105deg,#C9CCD1,#A9ADB3 38%,#BFC2C7 62%,#9EA2A8)", red="#D8222B", red_side="#8E141A",
         white="#FFFFFF", white_side="#8A8E95", ko="#3A3D42", sig="#3A3D42"),
    dict(key="S3", name="흰 바탕 · 입체 (L만 빨강)", panel="linear-gradient(#FFFFFF,#F3F4F6)", red="#D8222B", red_side="#8E141A",
         white="#6B6F76", white_side="#3F4247", ko="#6B6F76", sig="#6B6F76", gray_i=True),
    dict(key="S4", name="흰 바탕 · 평면 (L만 빨강)", panel="linear-gradient(#FFFFFF,#FFFFFF)", red="#D8222B", red_side="#D8222B",
         white="#6B6F76", white_side="#6B6F76", ko="#6B6F76", sig="#6B6F76", gray_i=True, flat=True),
    dict(key="S2", name="진회색 판", panel="linear-gradient(105deg,#3A3D42,#2C2E32 40%,#383B40 65%,#2A2C30)", red="#EC2F39", red_side="#9C171E",
         white="#FFFFFF", white_side="#B4B7BD", ko="#FFFFFF", sig="#D9DBDF"),
]


def letters(d, depth=9):
    depth = 0 if d.get("flat") else depth
    """L E X I 를 깊이를 주어 그린다. 옆면은 같은 모양을 조금씩 밀어 쌓는다."""
    _, inner = read("wordmark.svg")
    glyphs = sorted(paths(inner), key=lambda p: p[1][0])
    ls = [p for p in glyphs if not (p[1][0] > 1190 and p[1][2] > 1260)]
    stem = max(ls[-2:], key=lambda p: p[1][1])
    cap = union([p[1] for p in ls[:3]])
    x0, x1 = stem[1][0], stem[1][2]
    shapes = [(f'<path fill-rule="evenodd" d="{p[0]}" fill="@"/>') for p in ls[:3]]
    shapes.append(f'<rect x="{x0:.2f}" y="{cap[1]:.2f}" width="{x1 - x0:.2f}" height="{cap[3] - cap[1]:.2f}" rx="4" fill="@"/>')
    face = (d["red"], d["white"], d["white"], d["white"] if d.get("gray_i") else d["red"])
    side = (d["red_side"], d["white_side"], d["white_side"], d["white_side"] if d.get("gray_i") else d["red_side"])
    step = (cap[3] - cap[1]) * 0.012
    body = ""
    for i in range(depth, 0, -1):
        body += f'<g transform="translate({i * step:.2f} {i * step:.2f})">' + "".join(s.replace("@", c) for s, c in zip(shapes, side)) + "</g>"
    body += "".join(s.replace("@", c) for s, c in zip(shapes, face))
    a = art((cap[0], cap[1], x1 + depth * step, cap[3] + depth * step), body)
    return a


def panel(d):
    a = letters(d)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {a.w:.1f} {a.h:.1f}" width="{a.w:.0f}" height="{a.h:.0f}">'
           f'<defs><filter id="s" x="-10%" y="-10%" width="130%" height="140%"><feDropShadow dx="{a.h * .035:.1f}" dy="{a.h * .05:.1f}" stdDeviation="{a.h * .035:.1f}" flood-color="#000" flood-opacity=".45"/></filter></defs>'
           f'<g {"" if d.get("flat") else 'filter="url(#s)"'}>{a.body}</g></svg>')
    brushed = "repeating-linear-gradient(90deg,#ffffff0d 0 .25mm,#0000000a .25mm .5mm)"
    return (f'<div style="width:136mm;height:62mm;background:{brushed},{d["panel"]};border-radius:1.2mm;border:.2mm solid #0002;position:relative;display:flex;flex-direction:column;'
            f'align-items:center;justify-content:center;gap:4.5mm;box-shadow:0 0 0 .5mm #0003,0 1.2mm 3mm #0005">'
            f'<img src="{uri(svg)}" style="height:19mm">'
            f'<div style="display:flex;justify-content:space-between;width:44mm;font:600 6.2mm/1 Pretendard;color:{d["ko"]}"><i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></div>'
            f'<div style="position:absolute;right:4mm;bottom:2.6mm">{powered(d["sig"], 1.9)}</div></div>')


def main():
    OUT.mkdir(exist_ok=True)
    cols = "".join(f'<div><div style="font:700 4.2mm Pretendard;color:#222;margin-bottom:4mm">{d["key"]}. {d["name"]}</div>{panel(d)}</div>' for d in PANELS)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:8mm 8mm;overflow:hidden;background:#EDEEF0}</style>")
    chrome_pdf(css + f'<div class="p"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:9mm">{cols}</div></div>', OUT / "concepts-gray3d.pdf")
    with fitz.open(OUT / "concepts-gray3d.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-gray3d.png")


if __name__ == "__main__":
    main()
