"""미니멀 방향 시안: 여우 얼굴만 남긴 심볼, 평면 색, 넓은 여백.
실행: apps/web 에서  python docs/brand/build_concepts_minimal.py   →  concepts/concepts-minimal.pdf, concepts/svg/
"""
import re
from pathlib import Path

import fitz

from build_concepts import PRETENDARD, uri, word
from build_lexi import SVG, paths
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"

DIRECTIONS = [
    dict(key="I", name="바이올렛", ink="#3A1766", accent="#F7821F", paper="#FFFFFF", soft="#F4F2F6"),
    dict(key="J", name="네이비 (현재 색)", ink="#001E54", accent="#FC6600", paper="#FFFFFF", soft="#F3F5F9"),
    dict(key="K", name="먹색 · 아이보리", ink="#222220", accent="#E8742C", paper="#FAF8F3", soft="#EFEBE2"),
]


def face(head, detail):
    """심볼에서 귀·머리·눈·코만 남긴다(꼬리·몸·수염 제외)."""
    s = (SVG / "symbol.svg").read_text(encoding="utf-8")
    parts = []
    for tag in re.findall(r"<path [^>]*>", s):
        found = re.search(r' fill="([^"]+)"', tag)
        fill = found[1] if found else None
        if fill is None or "clip-path" in tag or fill == "#D6D8DC":
            continue
        d, box = paths(tag)[0]
        if box[3] > 546:
            continue
        parts.append((d, box, detail if fill == "#001E54" else head))
    x0, y0 = min(p[1][0] for p in parts), min(p[1][1] for p in parts)
    x1, y1 = max(p[1][2] for p in parts), max(p[1][3] for p in parts)
    parts.sort(key=lambda p: p[2] != head)  # 머리를 먼저 그리고 귀·눈·코를 얹는다
    body = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, _, c in parts)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}" '
            f'width="{x1 - x0:.0f}" height="{y1 - y0:.0f}">{body}</svg>')


def face_mono(color):
    """1도판. 귀 둘레에 틈이 있는 단색 윤곽을 써서 귀가 사라지지 않게 한다."""
    s = (SVG / "lexi" / "lexi-mono-navy.svg").read_text(encoding="utf-8")
    parts = [(d, b) for d, b in paths(s) if 90 < b[0] and b[2] < 595 and 200 < b[3] <= 546]
    x0, y0 = min(b[0] for _, b in parts), min(b[1] for _, b in parts)
    x1, y1 = max(b[2] for _, b in parts), max(b[3] for _, b in parts)
    body = "".join(f'<path fill="{color}" fill-rule="evenodd" d="{d}"/>' for d, _ in parts)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}" '
            f'width="{x1 - x0:.0f}" height="{y1 - y0:.0f}">{body}</svg>')


def mark(d, h, head=None, detail=None):
    return f'<img src="{uri(face(head or d["accent"], detail or d["ink"]))}" style="height:{h}mm">'


def name(d, h, ink=None):
    ink = ink or d["ink"]
    return (f'<span style="display:inline-flex;align-items:flex-end;gap:{h * .34}mm;white-space:nowrap">'
            f'<img src="{word(d | {"metal": d["accent"]}, ink)}" style="height:{h}mm">'
            f'<span style="font:500 {h * .96}mm/1 Pretendard;color:{ink};letter-spacing:.02em">어학원</span></span>')


def lockup(d, h, dark=False):
    ink = d["paper"] if dark else d["ink"]
    return (f'<span style="display:inline-flex;align-items:center;gap:{h * .62}mm">'
            f'{mark(d, h * 1.5, detail=d["paper"] if dark else None)}{name(d, h, ink)}</span>')


def powered(color, size):
    return f'<div style="font:400 {size}mm/1 Pretendard;letter-spacing:.08em;color:{color}">powered by <b style="font-weight:700">LEXiOX</b></div>'


def box(w, h, bg, body, extra=""):
    return (f'<div style="width:{w}mm;height:{h}mm;background:{bg};display:flex;flex-direction:column;align-items:center;'
            f'justify-content:center;position:relative;overflow:hidden;{extra}">{body}</div>')


def column(d):
    edge = "box-shadow:0 0 0 .2mm #0001"
    sign = box(84, 17, d["paper"], lockup(d, 6.6), edge)
    sign_dark = box(84, 17, d["ink"], lockup(d, 6.6, True))
    front = box(84, 42, d["paper"],
                f'<div style="position:absolute;left:7mm;top:7mm">{mark(d, 7)}</div>'
                f'<div style="position:absolute;left:7mm;bottom:7mm;font:400 2.3mm/1.8 Pretendard;color:{d["ink"]}">'
                f'<div style="font:700 4mm/1.6 Pretendard;letter-spacing:.08em">홍길동 <span style="font:400 2.4mm Pretendard">원장</span></div>'
                '010-0000-0000<br>name@example.com</div>'
                f'<div style="position:absolute;right:7mm;bottom:7mm">{name(d, 3.2)}</div>', edge)
    back = box(84, 42, d["ink"], mark(d, 15, detail=d["paper"]) + f'<div style="margin-top:6mm">{powered(d["paper"], 2.1)}</div>')
    window = box(40, 42, "#5D6670", f'<img src="{uri(face_mono("#FFFFFF"))}" style="height:12mm"><div style="margin-top:6mm">{name(dict(d, accent="#FFFFFF"), 3.9, "#FFFFFF")}</div>'
                 f'<i style="position:absolute;left:0;right:0;bottom:5mm;height:.7mm;background:{d["accent"]}"></i>')
    note = box(40, 42, d["soft"], f'<div style="position:absolute;left:5mm;top:5mm">{mark(d, 6)}</div>'
               f'<div style="position:absolute;left:5mm;bottom:5mm;font:600 3.4mm/1.4 Pretendard;color:{d["ink"]}">Word<br>Note</div>', edge)
    chips = "".join(f'<i style="flex:{f};background:{c}"></i>' for f, c in ((5, d["ink"]), (1, d["accent"]), (3, d["soft"])))
    return (f'<div style="width:84mm;display:flex;flex-direction:column;gap:3.2mm">'
            f'<div style="font:700 4.2mm Pretendard;color:{d["ink"]}">{d["key"]}. {d["name"]}</div>'
            f'<div style="display:flex;height:5mm;border:.2mm solid #0001">{chips}</div>'
            f'<div style="font:2.4mm Pretendard;color:#777;margin-top:-2.5mm">{d["ink"]} · {d["accent"]} · {d["paper"]}</div>'
            f'{sign}{sign_dark}{front}{back}<div style="display:flex;gap:4mm">{window}{note}</div></div>')


def symbols():
    d = DIRECTIONS[1]
    full = (SVG / "symbol.svg").read_text(encoding="utf-8")
    sizes = (16, 8, 4)
    row = lambda src: "".join(f'<img src="{src}" style="height:{s}mm">' for s in (26,) + sizes)
    item = lambda title, text, src: (f'<div style="margin-top:8mm"><h3 style="font-size:12pt;color:{d["ink"]};margin-bottom:5mm">{title}</h3>'
                                     f'<div style="display:flex;align-items:flex-end;gap:16mm">{row(src)}</div>'
                                     f'<p style="margin-top:4mm">{text}</p></div>')
    return (item("지금 심볼", "꼬리와 몸까지 있어 이야기가 풍부하다. 4mm 크기에서는 뭉개진다.", uri(full))
            + item("미니멀 심볼 (얼굴)", "귀·머리·눈·코만 남겼다. 작게 써도 여우로 읽힌다.", uri(face(d["accent"], d["ink"])))
            + item("미니멀 1도", "도장, 자수, 한 가지 색 인쇄용.", uri(face_mono(d["ink"]))))


def main():
    (OUT / "svg").mkdir(parents=True, exist_ok=True)
    for d in DIRECTIONS:
        (OUT / "svg" / f"face-{d['key']}.svg").write_text(face(d["accent"], d["ink"]) + "\n", encoding="utf-8")
    for d in DIRECTIONS:
        (OUT / "svg" / f"face-{d['key']}-mono.svg").write_text(face_mono(d["ink"]), encoding="utf-8")
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all;color:#222}.p{width:297mm;height:209.8mm;padding:9mm 14mm;overflow:hidden;page-break-after:always}"
           "h2{font:700 5.6mm Pretendard}p{font-size:9.5pt;color:#777}</style>")
    pages = (f'<div class="p"><div style="display:flex;justify-content:space-between">{"".join(column(d) for d in DIRECTIONS)}</div></div>'
             f'<div class="p" style="padding:12mm 24mm"><h2>심볼 줄이기</h2>{symbols()}</div>')
    chrome_pdf(css + pages, OUT / "concepts-minimal.pdf")
    with fitz.open(OUT / "concepts-minimal.pdf") as doc:
        print(len(doc))


if __name__ == "__main__":
    main()
