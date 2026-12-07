"""여우를 LEXI 글자 위·뒤·옆에 넣는 배치 비교. 진회색 판 위 입체 글자.
실행: apps/web 에서  python docs/brand/build_concepts_gray3d_in.py   →  concepts/concepts-gray3d-in.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_gray3d import PANELS, letters
from build_concepts_light import OUT
from build_concepts_minimal import face
from build_concepts_text import powered
from build_lexi import paths, read, union
from build_signage import chrome_pdf

D = next(p for p in PANELS if p["key"] == "S2")
H = 19  # 글자 높이 mm


def geometry():
    """각 글자의 가로 위치를 글자 그림 폭에 대한 비율로."""
    _, inner = read("wordmark.svg")
    glyphs = sorted(paths(inner), key=lambda p: p[1][0])
    ls = [p for p in glyphs if not (p[1][0] > 1190 and p[1][2] > 1260)]
    stem = max(ls[-2:], key=lambda p: p[1][1])
    cap = union([p[1] for p in ls[:3]])
    a = letters(D)
    w = a.w
    fr = lambda x: (x - cap[0]) / w
    boxes = [p[1] for p in ls[:3]] + [stem[1]]
    return a, [(fr(b[0]), fr(b[2])) for b in boxes], (cap[3] - cap[1]) / a.h  # 글자 4개의 가로 비율, 글자 높이 / 그림 높이


def lexi_img(a):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {a.w:.1f} {a.h:.1f}" width="{a.w:.0f}" height="{a.h:.0f}">'
           f'<defs><filter id="s" x="-10%" y="-10%" width="130%" height="140%"><feDropShadow dx="{a.h * .035:.1f}" dy="{a.h * .05:.1f}" stdDeviation="{a.h * .035:.1f}" flood-color="#000" flood-opacity=".45"/></filter></defs>'
           f'<g filter="url(#s)">{a.body}</g></svg>')
    return uri(svg), H * a.w / a.h


def fox(head, detail, h, style):
    return f'<img src="{uri(face(head, detail))}" style="position:absolute;height:{h}mm;{style}">'


def sign(extra, top=0):
    """extra(width_mm, letters_height_mm) -> (letters 앞에 깔 HTML, 뒤에 얹을 HTML, 가로 보정 mm)"""
    a, xs, _ = geometry()
    src, wmm = lexi_img(a)
    under, over, pad = extra(wmm, xs)
    box = (f'<div style="position:relative;width:{wmm + pad:.1f}mm;height:{H}mm;margin-top:{top}mm">{under}'
           f'<img src="{src}" style="position:absolute;left:0;top:0;height:{H}mm">{over}</div>')
    return (f'<div style="width:136mm;height:62mm;background:{D["panel"]};border-radius:1.2mm;position:relative;overflow:hidden;display:flex;flex-direction:column;'
            f'align-items:center;justify-content:center;gap:4.5mm;box-shadow:0 0 0 .5mm #0003,0 1.2mm 3mm #0005">{box}'
            f'<div style="display:flex;justify-content:space-between;width:44mm;font:600 6.2mm/1 Pretendard;color:{D["ko"]}">'
            '<i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></div>'
            f'<div style="position:absolute;right:4mm;bottom:2.6mm">{powered(D["sig"], 1.9)}</div></div>')


def on_i(w, xs):
    """I 위에 앉힘."""
    cx = (xs[3][0] + xs[3][1]) / 2 * w
    return "", fox("#EC2F39", "#FFFFFF", 7, f"left:{cx - 5.2:.1f}mm;top:-6.6mm"), 0


def peek(w, xs):
    """E X 뒤에서 귀만 내민다."""
    cx = (xs[1][0] + xs[2][1]) / 2 * w
    return fox("#9A9DA3", "#3A3D42", 16, f"left:{cx - 12:.1f}mm;top:-9.5mm"), "", 0


def after(w, xs):
    """I 바로 옆."""
    return "", fox("#EC2F39", "#FFFFFF", 17, f"left:{w + 3:.1f}mm;top:.8mm"), 21


VARIANTS = [("U1", "I 위에 앉히기", on_i, 6), ("U2", "E X 뒤에서 귀만 내밀기", peek, 7),
            ("U3", "I 바로 옆에 붙이기", after, 0)]


def main():
    OUT.mkdir(exist_ok=True)
    cols = "".join(f'<div><div style="font:700 4.2mm Pretendard;color:#222;margin-bottom:4mm">{k}. {name}</div>{sign(fn, top)}</div>' for k, name, fn, top in VARIANTS)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:8mm;overflow:hidden;background:#EDEEF0}</style>")
    chrome_pdf(css + f'<div class="p"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:9mm">{cols}</div></div>', OUT / "concepts-gray3d-in.pdf")
    with fitz.open(OUT / "concepts-gray3d-in.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-gray3d-in.png")


if __name__ == "__main__":
    main()
