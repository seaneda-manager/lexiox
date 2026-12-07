"""학원 브랜드 'LEXI … powered by LEXiOX' 로고(SVG)를 만든다.
실행: apps/web 에서  python docs/brand/build_lexi.py   (build_vector.py 산출물, Chrome, PyMuPDF 필요)

LEXI 글자는 LEXiOX 워드마크의 윤곽을 재사용한다. 'powered by', '어학원'은
Pretendard 를 윤곽선으로 바꿔 넣어, 글꼴이 없는 곳에서도 같게 보인다.
"""
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import fitz

HERE = Path(__file__).resolve().parent
SVG = HERE / "assets" / "svg"
OUT = SVG / "lexi"
NAVY, ORANGE, WHITE, GRAY, PALE = "#001E54", "#FC6600", "#FFFFFF", "#6B7385", "#B9C4DD"
FONT = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"


def read(name):
    s = (SVG / name).read_text(encoding="utf-8")
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', s).group(1).split())
    box = (x, y, x + w, y + h)
    return box, s[s.index(">") + 1 : s.rindex("</svg>")]


def paths(inner):
    out = []
    for d in re.findall(r' d="([^"]+)"', inner):
        n = list(map(float, re.findall(r"-?\d+(?:\.\d+)?", d)))
        xs, ys = n[0::2], n[1::2]
        out.append((d, (min(xs), min(ys), max(xs), max(ys))))
    return out


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


class Art:
    """원점(0,0)에서 시작하는 크기 있는 SVG 조각."""

    def __init__(self, body, w, h):
        self.body, self.w, self.h = body, w, h

    def at(self, x, y, height=None):
        k = 1 if height is None else height / self.h
        return f'<g transform="translate({x:.2f} {y:.2f}) scale({k:.5f})">{self.body}</g>'

    def width(self, height):
        return self.w * height / self.h


def art(box, body):
    return Art(f'<g transform="translate({-box[0]:.2f} {-box[1]:.2f})">{body}</g>', box[2] - box[0], box[3] - box[1])


def wordmarks(upper: bool, base, accent):
    """(LEXI 또는 LEXi, LEXiOX)"""
    _, inner = read("wordmark.svg")
    glyphs = sorted(paths(inner), key=lambda p: p[1][0])
    ox = [p for p in glyphs if p[1][0] > 1190 and p[1][2] > 1260]  # O, X
    lexi = [p for p in glyphs if p not in ox]
    dot, stem = sorted(lexi[-2:], key=lambda p: p[1][1])
    cap = union([p[1] for p in lexi[:3]])
    fill = lambda d, c: f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>'
    head = "".join(fill(d, base) for d, _ in lexi[:3])
    if upper:
        x0, x1 = stem[1][0], stem[1][2]
        tail = f'<rect x="{x0:.2f}" y="{cap[1]:.2f}" width="{x1 - x0:.2f}" height="{cap[3] - cap[1]:.2f}" rx="4" fill="{accent}"/>'
        right = x1
    else:
        tail = fill(stem[0], accent) + fill(dot[0], accent)
        right = max(dot[1][2], stem[1][2])
    top = cap[1] if upper else min(cap[1], dot[1][1])
    short = art((cap[0], top, right, cap[3]), head + tail)
    full = art(union([p[1] for p in glyphs]), head + fill(stem[0], base) + fill(dot[0], base) + "".join(fill(d, accent) for d, _ in ox))
    return short, full


def outline(text, weight, color):
    """글자를 윤곽선 Art 로. 잉크 영역에 딱 맞춘다."""
    chrome = shutil.which("chrome") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page, pdf = Path(tmp) / "t.html", Path(tmp) / "t.pdf"
        width = max(1200, 130 * len(text) + 80)
        page.write_text(
            f'<meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>@page{{size:{width}px 300px;margin:0}}'
            f"body{{margin:40px;font:{weight} 120px/1.4 Pretendard;color:{color};white-space:nowrap}}</style>{text}",
            encoding="utf-8")
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={Path(tmp) / 'p'}", "--no-pdf-header-footer",
             "--virtual-time-budget=10000", f"--print-to-pdf={pdf}", page.as_uri()],
            check=True, capture_output=True, timeout=90)
        with fitz.open(pdf) as doc:
            p = doc[0]
            assert any("Pretendard" in f[3] for f in p.get_fonts()), "Pretendard 를 불러오지 못함"
            pix = p.get_pixmap(dpi=288, alpha=True)
            alpha = pix.samples[3::4]
            cols = [x for x in range(pix.width) if any(alpha[x :: pix.width])]
            rows = [y for y in range(pix.height) if any(alpha[y * pix.width : (y + 1) * pix.width])]
            k = 72 / 288
            box = (cols[0] * k, rows[0] * k, (cols[-1] + 1) * k, (rows[-1] + 1) * k)
            s = p.get_svg_image(text_as_path=True)
    inner = s[s.index(">", s.index("<svg")) + 1 : s.rindex("</svg>")]
    prefix = f"t{abs(hash((text, color))) % 10**8}_"  # id 충돌 방지
    inner = re.sub(r'id="([^"]+)"', lambda m: f'id="{prefix}{m[1]}"', inner)
    inner = re.sub(r'href="#([^"]+)"', lambda m: f'href="#{prefix}{m[1]}"', inner)
    inner = re.sub(r"url\(#([^)]+)\)", lambda m: f"url(#{prefix}{m[1]})", inner)
    return art(box, inner)


def save(name, w, h, body):
    (OUT / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'viewBox="-4 -4 {w + 8:.1f} {h + 8:.1f}" width="{w + 8:.0f}" height="{h + 8:.0f}">{body}</svg>\n',
        encoding="utf-8")


def symbols():
    color = art(*read("symbol.svg"))
    badge = art(*read("symbol-badge.svg"))
    flat = {}
    for key, name in (("navy", "logo-mono-navy.svg"), ("white", "logo-mono-white.svg")):
        _, inner = read(name)
        hue = NAVY if key == "navy" else WHITE
        own = [p for p in paths(inner) if p[1][0] < 595]
        flat[key] = art(union([p[1] for p in own]),
                        "".join(f'<path fill="{hue}" fill-rule="evenodd" d="{d}"/>' for d, _ in own))
    return color, badge, flat


def powered(full, color):
    """'powered by LEXiOX' 한 줄. LEXiOX 높이 100, 아래 삐침까지 120."""
    by = outline("powered by", 500, color)
    x = by.width(98) + 34
    return Art(by.at(0, 22, 98) + full.at(x, 0, 100), x + full.width(100), 120)


def lockup(sym, word, ko, pw, name):
    """심볼 | LEXI (어학원) / powered by LEXiOX"""
    cap, gap = 200, 64
    sh = 400
    sw = sym.width(sh)
    x = sw + gap
    ww = word.width(cap)
    line = ww
    body = sym.at(0, 0, sh)
    pw_h, between = 62, 52
    top = (sh - (cap + between + pw_h)) / 2
    body += word.at(x, top, cap)
    if ko:
        kh = cap * 0.80
        body += ko.at(x + ww + 40, top + cap - kh, kh)
        line = ww + 40 + ko.width(kh)
    body += pw.at(x + 4, top + cap + between, pw_h)
    save(name, x + max(line, pw.width(pw_h) + 4), sh, body)


def stacked(sym, word, ko, pw, name):
    cap, sh, pw_h = 200, 440, 60
    ww = word.width(cap) + (40 + ko.width(cap * 0.8) if ko else 0)
    w = max(ww, sym.width(sh), pw.width(pw_h))
    y = sh + 70
    left = (w - ww) / 2
    body = sym.at((w - sym.width(sh)) / 2, 0, sh) + word.at(left, y, cap)
    if ko:
        body += ko.at(left + word.width(cap) + 40, y + cap * 0.2, cap * 0.8)
    body += pw.at((w - pw.width(pw_h)) / 2, y + cap + 60, pw_h)
    save(name, w, y + cap + 60 + pw_h, body)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    color, badge, flat = symbols()
    themes = {  # 이름: (심볼, 글자색, 강조색, '어학원' 색, powered by 색)
        "": (color, NAVY, ORANGE, NAVY, GRAY),
        "-reversed": (badge, WHITE, ORANGE, WHITE, PALE),
        "-mono-navy": (flat["navy"], NAVY, NAVY, NAVY, NAVY),
        "-mono-white": (flat["white"], WHITE, WHITE, WHITE, WHITE),
    }
    for suffix, (sym, base, accent, ko_color, by_color) in themes.items():
        word, full = wordmarks(True, base, accent)
        ko = outline("어학원", 800, ko_color)
        pw = powered(full, by_color)
        lockup(sym, word, None, pw, f"lexi{suffix}.svg")
        lockup(sym, word, ko, pw, f"lexi-academy{suffix}.svg")
        stacked(sym, word, ko, pw, f"lexi-academy-vertical{suffix}.svg")
    print("ok", len(list(OUT.glob("*.svg"))))


if __name__ == "__main__":
    main()
