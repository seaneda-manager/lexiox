"""힙·스트리트 스타일 시안 (비교용, 확정 전).
실행: apps/web 에서  python docs/brand/build_concepts_street.py   →  concepts/concepts-street.pdf
"""
import base64
import io
from functools import lru_cache
from pathlib import Path

import fitz
from PIL import Image

from build_concepts import PRETENDARD, uri
from build_concepts_minimal import face
from build_signage import chrome_pdf

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"
MASCOT = HERE.parents[1] / "public" / "lingox" / "mascot" / "fox"
FONTS = "https://fonts.googleapis.com/css2?family=Anton&family=Black+Han+Sans&family=Permanent+Marker&display=block"
BLACK, WHITE, GOLD = "#0E0E10", "#F7F5EF", "#F2B632"

DIRECTIONS = [
    dict(key="L", name="블랙 × 일렉트릭 오렌지", note="여우 주황을 형광에 가깝게. 지금 브랜드와 가장 잘 이어진다.", a="#FF5A00", b="#FFD400"),
    dict(key="M", name="블랙 × 네온 라임", note="가장 요즘 스트리트 느낌. 밤 간판과 SNS 에서 강하게 튄다.", a="#C6FF1A", b="#FF5A00"),
    dict(key="N", name="블랙 × 핫핑크 · 바이올렛", note="가장 뜨겁고 화려하다. 중·고등 취향이 강하다.", a="#FF2E88", b="#8B4DFF"),
]


@lru_cache(maxsize=None)
def mascot_uri(name):
    """마스코트의 초록 후드티·신발을 검정으로."""
    im = Image.open(MASCOT / name).convert("RGBA")
    alpha = im.getchannel("A")
    h, s, v = im.convert("RGB").convert("HSV").split()
    hp, sp, vp = h.load(), s.load(), v.load()
    for y in range(im.height):
        for x in range(im.width):
            if 70 <= hp[x, y] <= 145 and sp[x, y] > 30:
                sp[x, y] = int(sp[x, y] * 0.12)
                vp[x, y] = int(vp[x, y] * 0.55)
    out = Image.merge("HSV", (h, s, v)).convert("RGB")
    out.putalpha(alpha)
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def fox(head, detail, h, extra=""):
    return f'<img src="{uri(face(head, detail))}" style="height:{h}mm;{extra}">'


def dj_fox(d, h, phones=WHITE, extra=""):
    """헤드폰과 골드 체인을 한 여우."""
    links = f'<path d="M30 92Q60 134 90 92" fill="none" stroke="{GOLD}" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 6.6"/>'
    return (f'<svg viewBox="0 0 120 130" style="height:{h}mm;width:{h * 120 / 130}mm;{extra}">'
            f'<path d="M12 66C8-6 112-6 108 66" fill="none" stroke="{phones}" stroke-width="6" stroke-linecap="round"/>'
            f'<image href="{uri(face(d["a"], WHITE))}" x="15" y="22" width="90" height="72"/>'
            + "".join(f'<rect x="{x}" y="52" width="17" height="34" rx="8" fill="{d["b"]}" stroke="{phones}" stroke-width="3"/>' for x in (2, 101))
            + links + f'<circle cx="60" cy="117" r="10" fill="{GOLD}"/><text x="60" y="122" text-anchor="middle" font-family="Anton" font-size="14" fill="{BLACK}">L</text></svg>')


def vinyl(d, size):
    grooves = "".join(f'<circle cx="50" cy="50" r="{r}" fill="none" stroke="#333" stroke-width=".7"/>' for r in (45, 40, 35, 30, 25))
    return (f'<svg viewBox="0 0 100 100" style="width:{size}mm;height:{size}mm;flex:none"><circle cx="50" cy="50" r="49" fill="{BLACK}"/>{grooves}'
            f'<circle cx="50" cy="50" r="19" fill="{d["a"]}"/><text x="50" y="47" text-anchor="middle" font-family="Anton" font-size="9" fill="{BLACK}">LEXI</text>'
            f'<text x="50" y="62" text-anchor="middle" font-family="Anton" font-size="6" fill="{BLACK}">BEATS</text><circle cx="50" cy="52" r="2.2" fill="{WHITE}"/></svg>')


def boombox(d, w):
    speaker = lambda x: (f'<circle cx="{x}" cy="48" r="19" fill="#222" stroke="{d["a"]}" stroke-width="3"/>'
                         f'<circle cx="{x}" cy="48" r="7" fill="{d["b"]}"/>')
    return (f'<svg viewBox="0 0 140 80" style="width:{w}mm;height:{w * 80 / 140}mm"><path d="M35 18V6H105V18" fill="none" stroke="{BLACK}" stroke-width="5"/>'
            f'<rect x="3" y="17" width="134" height="60" rx="6" fill="{BLACK}"/>{speaker(30)}{speaker(110)}'
            f'<rect x="54" y="28" width="32" height="18" fill="{WHITE}"/><circle cx="62" cy="37" r="4" fill="{BLACK}"/><circle cx="78" cy="37" r="4" fill="{BLACK}"/>'
            + "".join(f'<rect x="{54 + i * 8.6}" y="56" width="6" height="9" fill="{d["a"]}"/>' for i in range(4)) + "</svg>")


def logo(d, h, ink=WHITE, accent=None):
    accent = accent or d["a"]
    return (f'<span style="display:inline-flex;align-items:center;gap:{h * .24}mm;white-space:nowrap">'
            f'<span style="font:{h}mm/1 Anton;color:{ink};letter-spacing:.01em">LEX<span style="color:{accent}">I</span></span>'
            f'<span style="font:{h * .74}mm/1 \'Black Han Sans\';color:{ink}">어학원</span></span>')


def tag(text, color, size, rot=-6):
    return f'<span style="display:inline-block;font:{size}mm/1 \'Permanent Marker\';color:{color};transform:rotate({rot}deg);white-space:nowrap">{text}</span>'


def tape(text, bg, fg, w, rot):
    return (f'<div style="width:{w}mm;background:{bg};color:{fg};font:5.2mm/10mm Anton;letter-spacing:.12em;white-space:nowrap;overflow:hidden;'
            f'transform:rotate({rot}deg);text-align:center">{(text + " ✦ ") * 6}</div>')


def dots(color, w, h, pos):
    """하프톤 점."""
    return (f'<i style="position:absolute;{pos};width:{w}mm;height:{h}mm;background:radial-gradient({color} 32%,transparent 34%) 0 0/2.6mm 2.6mm;'
            f'-webkit-mask-image:linear-gradient(135deg,#000,transparent 75%)"></i>')


def box(w, h, bg, body, extra=""):
    return f'<div style="position:relative;width:{w}mm;height:{h}mm;background:{bg};overflow:hidden;{extra}">{body}</div>'


CENTER = "display:flex;align-items:center;justify-content:center;gap:5mm"


def sign(d):
    return box(158, 33, BLACK, dots(d["a"], 55, 33, "right:0;top:0") + dj_fox(d, 27, extra="position:relative")
               + f'<span style="position:relative">{logo(d, 17)}</span>'
               + f'<span style="position:absolute;right:5mm;bottom:2.5mm">{tag("drop the word!", d["b"], 4.4)}</span>', CENTER)


def poster(d):
    return box(64, 112, d["a"], dots(BLACK, 64, 50, "left:0;top:0")
               + f'<div style="position:absolute;left:4mm;top:5mm;font:13mm/1.06 Anton;color:{BLACK}">DROP THE<br>WORD.</div>'
               + f'<div style="position:absolute;right:-2mm;bottom:24mm"><img src="{mascot_uri("fox-celebrate.png")}" style="height:68mm;filter:drop-shadow(1.4mm 1.4mm 0 {WHITE})"></div>'
               + f'<div style="position:absolute;left:4mm;top:42mm">{tag("yo!", WHITE, 9, -14)}</div>'
               + f'<div style="position:absolute;left:0;right:0;bottom:0;height:25mm;background:{BLACK};padding:4mm">'
               + f'<div style="font:6.2mm/1.15 \'Black Han Sans\';color:{WHITE}">영어, 힙하게 간다</div><div style="margin-top:2.5mm">{logo(d, 6)}</div></div>')


def cards(d):
    front = box(90, 50, BLACK, dots(d["a"], 40, 30, "right:0;top:0")
                + f'<div style="position:absolute;left:6mm;top:6mm">{logo(d, 8)}</div>'
                + f'<div style="position:absolute;left:6mm;top:21mm;font:6mm/1 \'Black Han Sans\';color:{d["a"]}">홍길동 <span style="font:600 2.6mm Pretendard;color:{WHITE}">원장</span></div>'
                + f'<div style="position:absolute;left:6mm;bottom:5mm;font:500 2.5mm/1.75 Pretendard;color:{WHITE}">010-0000-0000<br>name@example.com<br>○○시 ○○구 ○○로 00</div>'
                + f'<div style="position:absolute;right:6mm;bottom:5mm">{fox(d["a"], WHITE, 12)}</div>')
    back = box(90, 50, d["a"], fox(BLACK, WHITE, 24) + f'<div style="position:absolute;right:5mm;bottom:3.5mm">{tag("powered by LEXiOX", BLACK, 3.6, -4)}</div>', CENTER)
    return f'<div style="display:flex;gap:4mm"><div style="zoom:.855">{front}</div><div style="zoom:.855">{back}</div></div>'


def sticker(d, bg, body, shape="50%", rot=0, w=33, h=33):
    return box(w, h, bg, body, f"border-radius:{shape};box-shadow:0 0 0 1.1mm #fff,0 .8mm 2.4mm 1.1mm #0003;transform:rotate({rot}deg);{CENTER};text-align:center;flex:none")


def hoodie(d):
    return (f'<svg viewBox="0 0 120 120" style="width:44mm;height:44mm"><path fill="{BLACK}" d="M40 16Q60 2 80 16L104 28 118 78 100 84 92 56V112H28V56L20 84 2 78 16 28Z"/>'
            f'<path fill="none" stroke="#333" stroke-width="2" d="M40 16Q60 44 80 16M40 88H80L86 104H34Z"/><path stroke="{WHITE}" stroke-width="1.4" d="M53 31V50M67 31V50"/>'
            f'<image href="{uri(face(d["a"], WHITE))}" x="40" y="50" width="40" height="32"/>'
            f'<text x="60" y="97" text-anchor="middle" font-family="Anton" font-size="11" fill="{WHITE}" letter-spacing="2">LEXI CREW</text></svg>')


def page(d):
    stickers = (sticker(d, d["a"], f'<span style="font:7.4mm/1.05 Anton;color:{BLACK}">WORD<br>KING</span>', rot=-8)
                + sticker(d, BLACK, dj_fox(d, 28), rot=6) + vinyl(d, 36)
                + sticker(d, d["b"], f'<span style="font:6.2mm/1.2 \'Black Han Sans\';color:{BLACK}">오늘도<br>찢었다</span>', "5mm", -4)
                + sticker(d, WHITE, tag("Good job!", BLACK, 6.4, -8), "99mm", 5, 46, 20))
    swatch = "".join(f'<div style="width:20mm"><div style="height:10mm;background:{c};border:.2mm solid #0002"></div><div style="font:2.5mm/1.6 Pretendard">{c}</div></div>'
                     for c in (BLACK, d["a"], d["b"], WHITE))
    return f'''<div class="p"><div style="display:flex;justify-content:space-between;align-items:flex-start">
<div><h2>{d["key"]}. {d["name"]}</h2><p>{d["note"]}</p></div><div style="display:flex;gap:2mm">{swatch}</div></div>
<div style="display:flex;gap:7mm;margin-top:6mm"><div style="width:158mm">{sign(d)}<div style="margin-top:5mm">{cards(d)}</div></div>
{poster(d)}<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6mm;background:#E8E5DE">{hoodie(d)}{boombox(d, 44)}</div></div>
<div style="margin:5mm -14mm 0;height:17mm;position:relative">{tape("LEXI ACADEMY", d["a"], BLACK, 300, -1.4)}</div>
<div style="display:flex;justify-content:space-around;align-items:center;margin-top:3mm;height:40mm">{stickers}</div></div>'''


def main():
    OUT.mkdir(exist_ok=True)
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{PRETENDARD}"><link rel="stylesheet" href="{FONTS}"><style>'
           "@page{size:297mm 210mm;margin:0}*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;word-break:keep-all;color:#111}.p{width:297mm;height:209.8mm;padding:10mm 14mm;overflow:hidden;page-break-after:always;background:#fff}"
           "h2{font:400 7mm 'Black Han Sans';margin-bottom:1.5mm}p{font-size:9.5pt;color:#666}</style>")
    chrome_pdf(css + "".join(page(d) for d in DIRECTIONS), OUT / "concepts-street.pdf")
    with fitz.open(OUT / "concepts-street.pdf") as doc:
        print(len(doc))


if __name__ == "__main__":
    main()
