"""간판·창문 시트지 도안.
실행: apps/web 에서  python docs/brand/build_signage.py   (build_lexi.py 산출물, Chrome, PyMuPDF 필요)

문구는 signage-text.csv 를 고치고 다시 실행한다(값을 비우면 그 줄은 빠진다).
도안 좌표 단위는 실제 mm. 치수는 아래 설정값을 실측에 맞게 고친다.
결과: signage/svg/*.svg(도안), signage/signage-1to10.pdf(1:10), signage/signage-preview.pdf(시안)
"""
import csv
import re
import shutil
import subprocess
import sys
import tempfile
from functools import lru_cache
from html import escape
from pathlib import Path

import fitz

from build_lexi import FONT, NAVY, ORANGE, SVG, WHITE, art, outline

SIGN_W, SIGN_H = 5000, 900
BLADE = 600
WIN_W, WIN_H = 1200, 1800
DOOR_W, DOOR_H = 900, 2100
BAND_W, BAND_H = 3600, 300

HERE = Path(__file__).resolve().parent
OUT = HERE / "signage"
GLASS = "#3E5068"
TEXT_CSV = HERE / "signage-text.csv"
T = {}  # 항목 → 문구


def load_text(path):
    raw = path.read_bytes()
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError:  # 엑셀에서 일반 CSV 로 저장한 경우
        content = raw.decode("cp949")
    rows = csv.DictReader(content.splitlines())
    return {r["항목"].strip(): (r["문구"] or "").strip() for r in rows if r.get("항목")}


def programs():
    return [T[k] for k in sorted(T) if k.startswith("수업과정") and k != "수업과정 제목" and T[k]]


@lru_cache(maxsize=None)
def logo(name):
    s = (SVG / "lexi" / f"{name}.svg").read_text(encoding="utf-8")
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', s).group(1).split())
    return art((x + 4, y + 4, x + w - 4, y + h - 4), s[s.index(">") + 1 : s.rindex("</svg>")])


@lru_cache(maxsize=None)
def symbol_white():
    s = (SVG / "lexi" / "lexi-mono-white.svg").read_text(encoding="utf-8")
    paths = re.findall(r'<path [^>]*d="([^"]+)"', s)
    own = []
    for d in paths:
        n = list(map(float, re.findall(r"-?\d+(?:\.\d+)?", d)))
        if max(n[0::2]) < 595 and max(n[1::2]) > 200 and min(n[0::2]) > 90:
            own.append((d, n))
    xs = [v for _, n in own for v in n[0::2]]
    ys = [v for _, n in own for v in n[1::2]]
    body = "".join(f'<path fill="{WHITE}" fill-rule="evenodd" d="{d}"/>' for d, _ in own)
    return art((min(xs), min(ys), max(xs), max(ys)), body)


@lru_cache(maxsize=None)
def text(s, weight=800, color=WHITE):
    return outline(escape(s), weight, color)


def line(key, cx, y, height, max_w, weight=800):
    """입력표의 문구 한 줄. 비어 있으면 그리지 않고, 길면 너비에 맞춰 줄인다."""
    return fit(text(T[key], weight), cx, y, height, max_w) if T.get(key) else ""


def center(a, cx, y, height=None, width=None):
    """a 를 가로 중앙 cx, 위쪽 y 에 높이 또는 너비 기준으로 놓는다."""
    if width is not None:
        height = a.h * width / a.w
    return a.at(cx - a.width(height) / 2, y, height)


def fit(a, cx, y, height, max_w):
    return center(a, cx, y, min(height, a.h * max_w / a.w))


def rect(x, y, w, h, fill):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"/>'


# ── 도안 ────────────────────────────────────────────────────
def sign(navy):
    lg = logo("lexi-academy-reversed" if navy else "lexi-academy")
    h = SIGN_H * 0.64
    return (rect(0, 0, SIGN_W, SIGN_H, NAVY if navy else WHITE)
            + rect(0, SIGN_H - 55, SIGN_W, 55, ORANGE)
            + center(lg, SIGN_W / 2, (SIGN_H - 55 - h) / 2, height=h))


def blade():
    lg = logo("lexi-academy-vertical-reversed")
    return rect(0, 0, BLADE, BLADE, NAVY) + fit(lg, BLADE / 2, (BLADE - lg.h * 500 / lg.w) / 2, 500, 500)


def win_logo():
    return center(logo("lexi-academy-vertical-mono-white"), WIN_W / 2, 330, width=940)


def win_programs():
    b = line("수업과정 제목", WIN_W / 2, 230, 130, 900) + rect(WIN_W / 2 - 90, 430, 180, 22, ORANGE)
    names = programs()
    step = min(250, 1000 / max(1, len(names) - 1))
    for i, name in enumerate(names):
        h = min(118 if name.isascii() else 135, step * 0.6)
        b += fit(text(name, 700), WIN_W / 2, 590 + i * step, h, 900)
    return b


def win_contact():
    return (line("슬로건 첫줄", WIN_W / 2, 330, 170, 960)
            + line("슬로건 둘째줄", WIN_W / 2, 570, 170, 960)
            + rect(WIN_W / 2 - 90, 850, 180, 22, ORANGE)
            + line("상담 안내말", WIN_W / 2, 1010, 100, 800, 600)
            + line("전화번호", WIN_W / 2, 1180, 105, 980))


def band():
    return (rect(0, 0, BAND_W, BAND_H, NAVY) + rect(0, 0, BAND_W, 32, ORANGE)
            + line("하단 띠", BAND_W / 2, 110, 120, BAND_W - 400, 700))


def door():
    b = center(symbol_white(), DOOR_W / 2, 330, width=420)
    b += line("출입문 이름", DOOR_W / 2, 830, 105, 700)
    # 눈높이 충돌 방지 점 띠 (바닥에서 약 900~1000mm)
    b += "".join(f'<circle cx="{75 + i * 75}" cy="1150" r="14" fill="{ORANGE}"/>' for i in range(11))
    b += line("시간 안내말", DOOR_W / 2, 1350, 55, 600, 600) + line("상담 시간", DOOR_W / 2, 1460, 55, 700, 600)
    return b


DESIGNS = [  # 파일명, 이름, 너비, 높이, 본문, 유리 위 시트인가
    ("sign-front-navy", "전면 간판 A · 남색", SIGN_W, SIGN_H, lambda: sign(True), False),
    ("sign-front-white", "전면 간판 B · 흰색", SIGN_W, SIGN_H, lambda: sign(False), False),
    ("sign-blade", "돌출 간판 (양면)", BLADE, BLADE, blade, False),
    ("window-1-logo", "창문 ① 로고", WIN_W, WIN_H, win_logo, True),
    ("window-2-programs", "창문 ② 수업 과정", WIN_W, WIN_H, win_programs, True),
    ("window-3-contact", "창문 ③ 상담 안내", WIN_W, WIN_H, win_contact, True),
    ("window-band", "창문 하단 띠", BAND_W, BAND_H, band, False),
    ("door", "출입문 시트", DOOR_W, DOOR_H, door, True),
]


def document(w, h, body, size):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'viewBox="0 0 {w} {h}" {size}>{body}</svg>')


def chrome_pdf(html, pdf):
    chrome = shutil.which("chrome") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page = Path(tmp) / "p.html"
        page.write_text(html, encoding="utf-8")
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={Path(tmp) / 'u'}", "--no-pdf-header-footer",
             "--virtual-time-budget=10000", f"--print-to-pdf={pdf}", page.as_uri()],
            check=True, capture_output=True, timeout=120)


# ── 시안 ────────────────────────────────────────────────────
def nest(key, bodies, x, y):
    d = next(d for d in DESIGNS if d[0] == key)
    return f'<g transform="translate({x} {y})">{bodies[key]}</g>', d


def storefront(bodies, signkey):
    W, H = 6400, 3900
    b = rect(0, 0, W, H, "#CFCBC4") + rect(0, 3550, W, 350, "#8E8A83")
    b += rect(330, 330, 5340, 3220, "#5B5F66")
    b += nest(signkey, bodies, 500, 380)[0]
    x = 560
    for key in ("window-1-logo", "window-2-programs", "window-3-contact"):
        b += rect(x, 1380, WIN_W, 2110, GLASS) + nest(key, bodies, x, 1380)[0]
        x += WIN_W + 40
    b += f'<g transform="translate(560 3190) scale({(3 * WIN_W + 80) / BAND_W} 1)">{bodies["window-band"]}</g>'
    b += rect(x + 40, 1380, DOOR_W, DOOR_H + 20, GLASS) + nest("door", bodies, x + 40, 1390)[0]
    b += rect(5670, 760, 90, 40, "#333") + nest("sign-blade", bodies, 5760, 500)[0]
    return document(W, H, b, 'style="width:100%;height:auto;display:block"')


def preview(bodies):
    css = (f'<meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>@page{{size:297mm 210mm;margin:0}}'
           "*{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}"
           "body{font-family:Pretendard;color:#1C2333;word-break:keep-all}"
           ".p{width:297mm;height:209.8mm;padding:12mm 14mm;overflow:hidden;page-break-after:always}"
           f"h2{{font-size:16pt;color:{NAVY};border-left:5px solid {ORANGE};padding-left:3mm;margin-bottom:5mm}}"
           ".row{display:flex;gap:8mm;align-items:flex-end;margin-bottom:6mm}"
           "figcaption{font-size:9pt;margin-top:2mm;color:#6B7385}figcaption b{color:#1C2333}"
           "table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #DDE2EC;padding:2.5mm;"
           "font-size:10pt;text-align:left;vertical-align:top;line-height:1.5}th{background:#F3F5F9}</style>")

    def fig(key, width):
        _, name, w, h, _, glass = next(d for d in DESIGNS if d[0] == key)
        back = rect(0, 0, w, h, GLASS) if glass else ""
        art_ = document(w, h, back + bodies[key], f'style="width:{width}mm;height:{width * h / w}mm;display:block;outline:1px solid #DDE2EC"')
        return f"<figure>{art_}<figcaption><b>{name}</b> · {w} × {h} mm</figcaption></figure>"

    pages = [
        f'<h2>매장 정면 시안 A · 남색 간판</h2><div style="width:255mm;margin:0 auto">{storefront(bodies, "sign-front-navy")}</div>',
        f'<h2>매장 정면 시안 B · 흰색 간판</h2><div style="width:255mm;margin:0 auto">{storefront(bodies, "sign-front-white")}</div>',
        f'<h2>간판 도안</h2><div class="row">{fig("sign-front-navy", 200)}</div><div class="row">{fig("sign-front-white", 200)}{fig("sign-blade", 52)}</div>',
        f'<h2>창문·출입문 시트 도안</h2><div class="row">{fig("window-1-logo", 62)}{fig("window-2-programs", 62)}{fig("window-3-contact", 62)}{fig("door", 54)}</div><div class="row">{fig("window-band", 200)}</div>',
        """<h2>제작 전 확인</h2><table><tr><th style="width:42mm">항목</th><th>내용</th></tr>
<tr><td>실측</td><td>간판 자리 가로·세로, 창 유리 한 장의 크기, 문 크기와 손잡이 위치. 지금 치수는 가정값이다.</td></tr>
<tr><td>옥외광고물</td><td>간판·창문 광고물의 개수, 크기, 층수, 돌출 간판 허용 여부와 신고·허가는 관할 시·군·구 조례를 확인한다.</td></tr>
<tr><td>학원 명칭</td><td>등록 명칭과 간판 표기가 같아야 하는지, "powered by LEXiOX" 병기가 가능한지 관할 교육청에 확인한다. 건물 임대 규정도 확인.</td></tr>
<tr><td>간판 방식 (제안)</td><td>전면: 남색 알루미늄 복합패널 + LED 채널 글자. 돌출: 양면 LED. "powered by" 줄은 얇아서 채널 대신 스카시·시트를 권장.</td></tr>
<tr><td>시트 방식 (제안)</td><td>창문 ①②③·출입문: 흰색 컷팅 시트(유리 바깥면 또는 안쪽 부착용 지정). 하단 띠: 인쇄 시트.</td></tr>
<tr><td>색</td><td>남색 #001E54, 주황 #FC6600. 시트·도장 색견본으로 맞추고 실물 샘플을 확인한다. 간판의 컬러 여우는 인쇄 또는 면 분할 제작.</td></tr>
<tr><td>임시 문구</td><td>전화번호, 상담 시간, 슬로건, 수업 과정은 예시다. signage-text.csv 를 고치고 다시 생성한다.</td></tr></table>""",
    ]
    return css + "".join(f'<div class="p">{p}</div>' for p in pages)


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else TEXT_CSV
    T.update(load_text(path))
    print(f"문구: {path.name} ({len(T)}항목)")
    (OUT / "svg").mkdir(parents=True, exist_ok=True)
    bodies = {key: make() for key, _, _, _, make, _ in DESIGNS}
    merged = fitz.open()
    with tempfile.TemporaryDirectory() as tmp:
        for key, name, w, h, _, glass in DESIGNS:
            size = f'width="{w / 10}mm" height="{h / 10}mm"'
            # SVG 는 도안만(유리는 투명). 흰 시트 도안은 편집기에서 어두운 배경을 깔고 본다.
            (OUT / "svg" / f"{key}.svg").write_text(document(w, h, bodies[key], size) + "\n", encoding="utf-8")
            back = rect(0, 0, w, h, GLASS) if glass else ""
            page = (f"<style>@page{{size:{w / 10}mm {h / 10}mm;margin:0}}body{{margin:0;-webkit-print-color-adjust:exact}}"
                    "svg{display:block}</style>" + document(w, h - 1, back + bodies[key], f'width="{w / 10}mm" height="{(h - 1) / 10}mm"'))
            part = Path(tmp) / f"{key}.pdf"
            chrome_pdf(page, part)
            with fitz.open(part) as doc:
                merged.insert_pdf(doc, to_page=0)
        merged.save(OUT / "signage-1to10.pdf", garbage=3, deflate=True)
        merged.close()
    chrome_pdf(preview(bodies), OUT / "signage-preview.pdf")
    print("ok")


if __name__ == "__main__":
    main()
