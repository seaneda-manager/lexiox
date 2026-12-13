"""캐릭터 없는 글자형 시안. 색 조합 O·P·Q 는 build_concepts_light.py 와 같다.
실행: apps/web 에서  python docs/brand/build_concepts_text.py   →  concepts/concepts-text.pdf
"""
import fitz

from build_concepts import PRETENDARD, uri
from build_concepts_light import DIRECTIONS, OUT, WHITE, box
from build_concepts_minimal import face_mono
from build_lexi import wordmarks
from build_signage import chrome_pdf


def lexi(h, base, accent):
    short, _ = wordmarks(True, base, accent)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {short.w:.1f} {short.h:.1f}" '
           f'width="{short.w:.0f}" height="{short.h:.0f}">{short.body}</svg>')
    return f'<img src="{uri(svg)}" style="height:{h}mm;display:block">'


def name(h, ink, accent):
    """LEXI 어학원 가로형."""
    return (f'<span style="display:inline-flex;align-items:flex-end;gap:{h * .36}mm;white-space:nowrap">{lexi(h, ink, accent)}'
            f'<span style="font:700 {h * .96}mm/1 Pretendard;color:{ink}">어학원</span></span>')


def stack(h, ink, accent):
    """두 줄형. 어학원은 LEXI 폭에 맞춰 벌린다."""
    return (f'<span style="display:inline-flex;flex-direction:column;gap:{h * .34}mm">{lexi(h, ink, accent)}'
            f'<span style="display:flex;justify-content:space-between;font:600 {h * .56}mm/1 Pretendard;color:{ink}">'
            '<i style="font-style:normal">어</i><i style="font-style:normal">학</i><i style="font-style:normal">원</i></span></span>')


def powered(color, size):
    """작은 서명. 여우는 여기에만 LEXiOX 와 함께 넣는다."""
    return (f'<span style="display:inline-flex;align-items:center;gap:{size * .45}mm;font:400 {size}mm/1 Pretendard;letter-spacing:.06em;color:{color};white-space:nowrap">'
            f'powered by<img src="{uri(face_mono(color))}" style="height:{size * 1.5}mm;margin-left:{size * .25}mm">'
            '<b style="font-weight:700">LEXiOX</b></span>')


def signature(color, size, right, bottom):
    return f'<div style="position:absolute;right:{right}mm;bottom:{bottom}mm">{powered(color, size)}</div>'


def on_i(d):
    """색 면 위의 I 색. 노랑 위 흰 I 는 묻혀서 'LEX' 로 읽히므로 글자색을 쓴다."""
    return d["on"] if d["key"] == "P" else WHITE


def blade(d):
    disc = (f'<div style="width:33mm;height:33mm;border-radius:50%;background:{d["block"]};box-shadow:0 0 0 1.2mm #fff,0 0 0 1.5mm #0003,0 1.5mm 3mm #0004;'
            f'display:flex;align-items:center;justify-content:center">{stack(6.6, d["on"], on_i(d))}</div>')
    return box(40, 42, d["gray"], '<i style="position:absolute;left:0;top:20.2mm;width:6mm;height:1.6mm;background:#555"></i>'
               f'<div style="margin-left:3mm">{disc}</div>')


def interior(d):
    glow = "radial-gradient(ellipse at 50% 36%,#ffffff66,#ffffff1c 34%,transparent 56%)"
    return box(40, 42, f'{glow},{d["wall"]}',
               f'<div style="margin-top:-10mm;filter:drop-shadow(0 0 1.2mm #fff)">{stack(7.6, WHITE, WHITE)}</div>'
               '<i style="position:absolute;left:4mm;right:4mm;bottom:0;height:9mm;background:#fff;border-radius:1mm 1mm 0 0"></i>'
               f'<i style="position:absolute;left:4mm;right:4mm;bottom:6.5mm;height:.8mm;background:{d["accent"]}"></i>'
               f'<div style="position:absolute;left:0;right:0;bottom:2mm;text-align:center">{powered("#55585E", 1.7)}</div>')


def column(d):
    sign = box(84, 17, WHITE, name(8.4, d["ink"], d["accent"]) + signature("#6A6D73", 1.35, 2.5, 1.4))
    sign_block = box(84, 17, d["block"], name(8.4, d["on"], on_i(d)) + signature(d["on"], 1.35, 2.5, 1.4))
    front = box(84, 42, WHITE,
                f'<div style="position:absolute;left:7mm;top:7.5mm">{name(4.4, d["ink"], d["accent"])}</div>'
                f'<div style="position:absolute;left:7mm;bottom:6.5mm;font:400 2.3mm/1.8 Pretendard;color:#44474C">'
                f'<div style="font:700 4mm/1.6 Pretendard;letter-spacing:.08em">홍길동 <span style="font:400 2.4mm Pretendard">원장</span></div>'
                '010-0000-0000<br>name@example.com</div>'
                f'<i style="position:absolute;right:0;top:0;bottom:0;width:3mm;background:{d["accent"]}"></i>'
                + signature("#6A6D73", 1.8, 7, 6.8))
    back = box(84, 42, d["block"], stack(10.5, d["on"], on_i(d)) + f'<div style="margin-top:6mm">{powered(d["on"], 2.1)}</div>')
    colors = list(dict.fromkeys((d["accent"], d["ink"], d["gray"], WHITE)))
    chips = "".join(f'<i style="flex:1;background:{c}"></i>' for c in colors)
    return (f'<div style="width:84mm;display:flex;flex-direction:column;gap:3.2mm">'
            f'<div style="font:700 4.2mm Pretendard;color:#222">{d["key"]}. {d["name"]}</div>'
            f'<div style="display:flex;height:5mm;border:.2mm solid #0002">{chips}</div>'
            f'<div style="font:2.4mm Pretendard;color:#777;margin-top:-2.5mm">{" · ".join(colors)}</div>'
            f'{sign}{sign_block}<div style="display:flex;gap:4mm">{blade(d)}{interior(d)}</div>{front}{back}</div>')


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all}.p{width:297mm;height:209.8mm;padding:9mm 14mm;overflow:hidden}</style>")
    page = f'<div class="p"><div style="display:flex;justify-content:space-between">{"".join(column(d) for d in DIRECTIONS)}</div></div>'
    chrome_pdf(css + page, OUT / "concepts-text.pdf")
    with fitz.open(OUT / "concepts-text.pdf") as doc:
        print(len(doc))
        doc[0].get_pixmap(dpi=150).save(OUT / "concepts-text.png")


if __name__ == "__main__":
    main()
