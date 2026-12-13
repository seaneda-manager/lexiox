"""회색 바탕 + 빨간 L · 흰 E X · 빨간 I. 회색 농도 세 가지를 비교한다.
실행: apps/web 에서  python docs/brand/build_concepts_gray.py   →  concepts/concepts-gray.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_light import OUT, WHITE, box
from build_concepts_text import powered, signature
from build_lexi import art, paths, read, union
from build_signage import chrome_pdf

DIRECTIONS = [
    dict(key="R1", name="진회색", gray="#333539", red="#EC2F39"),
    dict(key="R2", name="중간 회색", gray="#5E6168", red="#EC2F39"),
    dict(key="R3", name="밝은 회색", gray="#9A9DA3", red="#C8141E"),
]


def lexi(h, red, mid):
    """L 과 I 는 빨강, E 와 X 는 mid."""
    _, inner = read("wordmark.svg")
    glyphs = sorted(paths(inner), key=lambda p: p[1][0])
    letters = [p for p in glyphs if not (p[1][0] > 1190 and p[1][2] > 1260)]  # O, X(LEXiOX) 제외
    stem = max(letters[-2:], key=lambda p: p[1][1])  # i 의 점이 아닌 기둥
    cap = union([p[1] for p in letters[:3]])
    body = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for (d, _), c in zip(letters[:3], (red, mid, mid)))
    x0, x1 = stem[1][0], stem[1][2]
    body += f'<rect x="{x0:.2f}" y="{cap[1]:.2f}" width="{x1 - x0:.2f}" height="{cap[3] - cap[1]:.2f}" rx="4" fill="{red}"/>'
    a = art((cap[0], cap[1], x1, cap[3]), body)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {a.w:.1f} {a.h:.1f}" '
           f'width="{a.w:.0f}" height="{a.h:.0f}">{a.body}</svg>')
    return f'<img src="{uri(svg)}" style="height:{h}mm;display:block">'


def name(h, red, mid):
    return (f'<span style="display:inline-flex;align-items:flex-end;gap:{h * .36}mm;white-space:nowrap">{lexi(h, red, mid)}'
            f'<span style="font:700 {h * .96}mm/1 Pretendard;color:{mid}">어학원</span></span>')


def stack(h, red, mid):
    return (f'<span style="display:inline-flex;flex-direction:column;gap:{h * .34}mm">{lexi(h, red, mid)}'
            f'<span style="display:flex;justify-content:space-between;font:600 {h * .56}mm/1 Pretendard;color:{mid}">'
            '<i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></span></span>')


def column(d):
    g, r = d["gray"], d["red"]
    sign = box(84, 22, g, name(10, r, WHITE) + signature(WHITE, 1.4, 2.5, 1.6))
    blade = box(40, 42, "#ECEDEF", '<i style="position:absolute;left:0;top:20.2mm;width:6mm;height:1.6mm;background:#555"></i>'
                f'<div style="margin-left:3mm;width:33mm;height:33mm;border-radius:50%;background:{g};box-shadow:0 0 0 1.2mm #fff,0 0 0 1.5mm #0003,0 1.5mm 3mm #0004;'
                f'display:flex;align-items:center;justify-content:center">{stack(6.8, r, WHITE)}</div>')
    wall = box(40, 42, f"radial-gradient(ellipse at 50% 36%,#ffffff33,#ffffff10 36%,transparent 58%),{g}",
               f'<div style="margin-top:-10mm;filter:drop-shadow(0 0 .9mm #ffffffaa)">{stack(7.6, r, WHITE)}</div>'
               '<i style="position:absolute;left:4mm;right:4mm;bottom:0;height:9mm;background:#fff;border-radius:1mm 1mm 0 0"></i>'
               f'<div style="position:absolute;left:0;right:0;bottom:2.6mm;text-align:center">{powered("#55585E", 1.7)}</div>')
    front = box(84, 42, WHITE,
                f'<div style="position:absolute;left:7mm;top:7.5mm">{name(4.6, r, g)}</div>'
                f'<div style="position:absolute;left:7mm;bottom:6.5mm;font:400 2.3mm/1.8 Pretendard;color:#44474C">'
                f'<div style="font:700 4mm/1.6 Pretendard;letter-spacing:.08em">홍길동 <span style="font:400 2.4mm Pretendard">원장</span></div>'
                '010-0000-0000<br>name@example.com</div>'
                f'<i style="position:absolute;right:0;top:0;bottom:0;width:3mm;background:{g}"></i>' + signature("#6A6D73", 1.8, 7, 6.8))
    back = box(84, 42, g, stack(11, r, WHITE) + f'<div style="margin-top:6mm">{powered(WHITE, 2.1)}</div>')
    chips = "".join(f'<i style="flex:1;background:{c}"></i>' for c in (g, r, WHITE))
    return (f'<div style="width:84mm;display:flex;flex-direction:column;gap:3.4mm">'
            f'<div style="font:700 4.2mm Pretendard;color:#222">{d["key"]}. {d["name"]}</div>'
            f'<div style="display:flex;height:5mm;border:.2mm solid #0002">{chips}</div>'
            f'<div style="font:2.4mm Pretendard;color:#777;margin-top:-2.6mm">{g} · {r} · {WHITE}</div>'
            f'{sign}<div style="display:flex;gap:4mm">{blade}{wall}</div>{back}{front}</div>')


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:12mm 14mm;overflow:hidden}</style>")
    page = f'<div class="p"><div style="display:flex;justify-content:space-between">{"".join(column(d) for d in DIRECTIONS)}</div></div>'
    chrome_pdf(css + page, OUT / "concepts-gray.pdf")
    with fitz.open(OUT / "concepts-gray.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-gray.png")


if __name__ == "__main__":
    main()
