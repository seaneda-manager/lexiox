"""public/LEXiOX.png(흰 배경 래스터)에서 투명 배경 로고 변형을 만든다.
실행: apps/web 에서  python docs/brand/build_logo.py
임시용이다. 벡터 원본이 생기면 이 산출물은 교체한다.
"""
from collections import Counter
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / "assets"
OUT.mkdir(exist_ok=True)

NAVY = (3, 34, 85)
WHITE = (255, 255, 255)
SPLIT_X = 595  # 심볼 | 워드마크 경계


def cut_out(src: Image.Image) -> Image.Image:
    """흰 배경을 지우고, 경계 픽셀은 흰색 혼합을 풀어 알파로 바꾼다."""
    r, g, b = src.split()
    darkest = ImageChops.darker(ImageChops.darker(r, g), b)
    dist = ImageChops.invert(darkest)
    peak = dist.filter(ImageFilter.MaxFilter(7))
    out = []
    for (cr, cg, cb), d, p in zip(src.getdata(), dist.getdata(), peak.getdata()):
        if d <= 10:
            out.append((255, 255, 255, 0))
            continue
        a = d / max(p, 40)  # 배경의 옅은 잡티가 불투명해지지 않게
        if a >= 0.97:
            out.append((cr, cg, cb, 255))
            continue
        un = lambda c: max(0, min(255, round((c - (1 - a) * 255) / a)))
        out.append((un(cr), un(cg), un(cb), round(a * 255)))
    im = Image.new("RGBA", src.size)
    im.putdata(out)
    return im


def trim(im: Image.Image, pad: int = 4) -> Image.Image:
    box = im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    l, t, r, b = box
    return im.crop((l - pad, t - pad, r + pad, b + pad))


def recolor(im: Image.Image, fn) -> Image.Image:
    out = im.copy()
    out.putdata([fn(p) for p in im.getdata()])
    return out


def mono(im, rgb):
    # 옅은 회색 수염선은 단색 판에서 제외한다
    def f(p):
        grey = max(p[:3]) - min(p[:3]) < 25 and min(p[:3]) > 150
        return (*rgb, 0 if grey else p[3])

    return recolor(im, f)


def badge(symbol: Image.Image, size: int = 640) -> Image.Image:
    """어두운 배경용: 흰 원 위에 심볼(남색 부분이 묻히지 않게)."""
    s = 4
    base = Image.new("RGBA", (size * s, size * s), (255, 255, 255, 0))
    ImageDraw.Draw(base).ellipse((0, 0, size * s - 1, size * s - 1), fill=(*WHITE, 255))
    base = base.resize((size, size), Image.LANCZOS)
    inner = symbol.copy()
    inner.thumbnail((int(size * 0.70), int(size * 0.70)), Image.LANCZOS)
    base.alpha_composite(inner, ((size - inner.width) // 2, (size - inner.height) // 2))
    return base


def vertical(symbol, word):
    w = word.resize((int(word.width * 0.82), int(word.height * 0.82)), Image.LANCZOS)
    gap = 70
    im = Image.new("RGBA", (max(symbol.width, w.width), symbol.height + gap + w.height))
    im.alpha_composite(symbol, ((im.width - symbol.width) // 2, 0))
    im.alpha_composite(w, ((im.width - w.width) // 2, symbol.height + gap))
    return im


def horizontal_reversed(symbol_badge, word_rev):
    h = 440
    b = symbol_badge.resize((h, h), Image.LANCZOS)
    gap = 60
    im = Image.new("RGBA", (h + gap + word_rev.width, h))
    im.alpha_composite(b, (0, 0))
    im.alpha_composite(word_rev, (h + gap, (h - word_rev.height) // 2))
    return im


def main():
    src = Image.open(ROOT / "public" / "LEXiOX.png").convert("RGB")
    full = cut_out(src)
    symbol = trim(full.crop((0, 0, SPLIT_X, full.height)))
    word = trim(full.crop((SPLIT_X, 0, full.width, full.height)))

    # 'OX' 시작 위치 왼쪽(LEXi)은 모두 흰색으로
    ox_start = min(
        i % word.width for i, p in enumerate(word.getdata()) if p[3] > 200 and p[0] > 200 and p[2] < 90
    )
    word_rev = word.copy()
    lexi = word.crop((0, 0, ox_start - 6, word.height))
    word_rev.paste(mono(lexi, WHITE), (0, 0))

    files = {
        "logo-horizontal.png": trim(full),
        "logo-vertical.png": vertical(symbol, word),
        "logo-horizontal-reversed.png": horizontal_reversed(badge(symbol), word_rev),
        "symbol.png": symbol,
        "symbol-badge.png": badge(symbol),
        "wordmark.png": word,
        "wordmark-reversed.png": word_rev,
        "logo-mono-navy.png": mono(trim(full), NAVY),
        "logo-mono-white.png": mono(trim(full), WHITE),
    }
    for name, im in files.items():
        im.save(OUT / name)
        print(name, im.size)

    # 색상 표본(10색 이하 반올림 군집)
    c = Counter()
    for p in full.getdata():
        if p[3] == 255:
            c[tuple(v // 6 * 6 for v in p[:3])] += 1
    for col, n in c.most_common(14):
        print("#%02X%02X%02X" % col, n)


if __name__ == "__main__":
    main()
