"""public/LEXiOX.png 를 SVG 로 벡터화한다 (Pillow 만 사용).
실행: apps/web 에서  python docs/brand/build_logo.py && python docs/brand/build_vector.py

방법: 색별 마스크 → marching squares(서브픽셀 윤곽) → 모서리 분리 → 3차 베지어 최소제곱 근사.
꼬리의 색 변화는 선형 그라데이션으로 근사한다.
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

from build_logo import ROOT, SPLIT_X, cut_out

OUT = Path(__file__).resolve().parent / "assets" / "svg"
NAVY, ORANGE, GREY, WHITE = "#001E54", "#FC6600", "#D6D8DC", "#FFFFFF"
SCALE = 3  # 윤곽 추출용 확대 배율
MAX_ERR = 1.6  # 곡선 근사 허용 오차 (확대 좌표 px)
# 꼬리 아래쪽 진한 면의 경계 (원본 좌표, 왼쪽 → 오른쪽)
BAND = [(150, 638), (173, 646), (200, 654), (237, 661), (265, 663), (293, 663), (320, 660), (340, 655),
        (362, 649), (383, 641), (400, 633), (420, 619), (431, 611), (480, 590), (500, 580), (530, 575)]


def band_y(x):
    for (x0, y0), (x1, y1) in zip(BAND, BAND[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return BAND[-1][1] if x > BAND[-1][0] else BAND[0][1]


# ── 윤곽 추출 ───────────────────────────────────────────────
def marching_squares(img):
    """L 이미지(0~255)의 128 등고선을 닫힌 점열로 돌려준다."""
    w, h = img.size
    px = img.load()
    v = lambda x, y: px[x, y] - 127.5
    pts, links = {}, {}

    def edge(x0, y0, x1, y1):
        key = (x0, y0, x1, y1)
        if key not in pts:
            a, b = v(x0, y0), v(x1, y1)
            t = a / (a - b)
            pts[key] = (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
        return key

    for y in range(h - 1):
        for x in range(w - 1):
            c = (v(x, y) > 0, v(x + 1, y) > 0, v(x + 1, y + 1) > 0, v(x, y + 1) > 0)
            if all(c) or not any(c):
                continue
            sides = ((x, y, x + 1, y), (x + 1, y, x + 1, y + 1), (x, y + 1, x + 1, y + 1), (x, y, x, y + 1))
            cross = [i for i in range(4) if c[i] != c[(i + 1) % 4]]
            if len(cross) == 2:
                pairs = [cross]
            else:  # 안장점
                pairs = [(0, 1), (2, 3)] if not c[0] else [(0, 3), (1, 2)]
            for i, j in pairs:
                a, b = edge(*sides[i]), edge(*sides[j])
                links.setdefault(a, []).append(b)
                links.setdefault(b, []).append(a)
    loops, seen = [], set()
    for start in links:
        if start in seen:
            continue
        loop, prev, cur = [], None, start
        while cur is not None and cur not in seen:
            seen.add(cur)
            loop.append(pts[cur])
            nxt = [n for n in links[cur] if n != prev and n not in seen]
            prev, cur = cur, (nxt[0] if nxt else None)
        if len(loop) > 20 and abs(area(loop)) > 60:
            loops.append(loop)
    return loops


def area(p):
    return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


# ── 베지어 근사 ──────────────────────────────────────────────
add = lambda a, b: (a[0] + b[0], a[1] + b[1])
sub = lambda a, b: (a[0] - b[0], a[1] - b[1])
mul = lambda a, s: (a[0] * s, a[1] * s)
dot = lambda a, b: a[0] * b[0] + a[1] * b[1]


def unit(a):
    n = math.hypot(*a) or 1.0
    return (a[0] / n, a[1] / n)


def resample(loop, step=1.0):
    out, carry = [], 0.0
    for i in range(len(loop)):
        a, b = loop[i], loop[(i + 1) % len(loop)]
        d = math.dist(a, b)
        while carry < d:
            out.append(add(a, mul(sub(b, a), carry / d)))
            carry += step
        carry -= d
    return out


def corners(p, k=9, limit=38.0):
    n = len(p)
    ang = []
    for i in range(n):
        a, b = unit(sub(p[i], p[i - k])), unit(sub(p[(i + k) % n], p[i]))
        ang.append(math.degrees(math.acos(max(-1.0, min(1.0, dot(a, b))))))
    found = []
    for i in sorted(range(n), key=lambda i: -ang[i]):
        if ang[i] < limit:
            break
        if all(min((i - j) % n, (j - i) % n) > k for j in found):
            found.append(i)
    return sorted(found)


def smooth(seg, rounds=3):
    for _ in range(rounds):
        seg = [seg[0]] + [
            ((seg[i - 1][0] + 2 * seg[i][0] + seg[i + 1][0]) / 4, (seg[i - 1][1] + 2 * seg[i][1] + seg[i + 1][1]) / 4)
            for i in range(1, len(seg) - 1)
        ] + [seg[-1]]
    return seg


def bez(c, t):
    s = 1 - t
    return tuple(s**3 * c[0][i] + 3 * s * s * t * c[1][i] + 3 * s * t * t * c[2][i] + t**3 * c[3][i] for i in (0, 1))


def fit(seg, t1, t2, depth=0):
    """Schneider 방식: seg 를 3차 베지어 목록으로."""
    p0, p3 = seg[0], seg[-1]
    chord = math.dist(p0, p3)
    simple = (p0, add(p0, mul(t1, chord / 3)), add(p3, mul(t2, chord / 3)), p3)
    if len(seg) < 4:
        return [simple]
    u = [0.0]
    for i in range(1, len(seg)):
        u.append(u[-1] + math.dist(seg[i - 1], seg[i]))
    u = [x / u[-1] for x in u]
    c00 = c01 = c11 = x0 = x1 = 0.0
    for q, t in zip(seg, u):
        s = 1 - t
        a1, a2 = mul(t1, 3 * s * s * t), mul(t2, 3 * s * t * t)
        r = sub(q, bez((p0, p0, p3, p3), t))
        c00 += dot(a1, a1); c01 += dot(a1, a2); c11 += dot(a2, a2)
        x0 += dot(a1, r); x1 += dot(a2, r)
    det = c00 * c11 - c01 * c01
    c = simple
    if abs(det) > 1e-9:
        l1, l2 = (x0 * c11 - x1 * c01) / det, (c00 * x1 - c01 * x0) / det
        if 0 < l1 < chord * 1.5 and 0 < l2 < chord * 1.5:
            c = (p0, add(p0, mul(t1, l1)), add(p3, mul(t2, l2)), p3)
    errs = [math.dist(bez(c, t), q) for q, t in zip(seg, u)]
    worst = max(range(len(seg)), key=errs.__getitem__)
    if errs[worst] <= MAX_ERR or depth > 9:
        return [c]
    m = min(max(worst, 2), len(seg) - 3) if len(seg) > 5 else len(seg) // 2
    mid = unit(sub(seg[m - 2 if m >= 2 else 0], seg[min(m + 2, len(seg) - 1)]))
    return fit(seg[: m + 1], t1, mid, depth + 1) + fit(seg[m:], mul(mid, -1), t2, depth + 1)


def is_line(seg):
    d = unit(sub(seg[-1], seg[0]))
    return all(abs((q[0] - seg[0][0]) * d[1] - (q[1] - seg[0][1]) * d[0]) <= MAX_ERR for q in seg)


def path_of(loop):
    p = resample(loop)
    cs = corners(p)
    if len(cs) < 2:
        base = cs[0] if cs else 0
        cs = [base, (base + len(p) // 2) % len(p)]
        sharp = False
    else:
        sharp = True
    cs.sort()
    fmt = lambda q: f"{q[0] / SCALE:.2f} {q[1] / SCALE:.2f}"
    d = [f"M{fmt(p[cs[0]])}"]
    for a, b in zip(cs, cs[1:] + [cs[0] + len(p)]):
        seg = smooth([p[i % len(p)] for i in range(a, b + 1)])
        if is_line(seg):
            d.append(f"L{fmt(seg[-1])}")
            continue
        k = min(6, len(seg) - 1)
        if sharp:
            t1, t2 = unit(sub(seg[k], seg[0])), unit(sub(seg[-1 - k], seg[-1]))
        else:  # 모서리 없는 매끈한 닫힌 곡선: 이음새 접선을 공유
            t1 = unit(sub(p[(a + k) % len(p)], p[a - k]))
            t2 = unit(sub(p[b % len(p) - k], p[(b + k) % len(p)]))
        for c in fit(seg, t1, t2):
            d.append(f"C{fmt(c[1])} {fmt(c[2])} {fmt(c[3])}")
    return "".join(d) + "Z"


# ── 색 분리 ─────────────────────────────────────────────────
def classify(p):
    r, g, b, a = p
    if a == 0:
        return None
    if r > b + 60:
        return "orange"
    if b > r + 25:
        return "navy"
    return "grey" if r > 150 else "navy"


def masks(im):
    kinds = [classify(p) for p in im.getdata()]
    alpha = list(im.getchannel("A").getdata())
    out = {}
    for name in ("navy", "orange", "grey"):
        m = Image.new("L", im.size)
        m.putdata([a if k == name else 0 for k, a in zip(kinds, alpha)])
        if name == "grey":  # 다른 색 경계의 회색 잔선 제거
            m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
        big = Image.new("L", (im.width + 8, im.height + 8))
        big.paste(m, (4, 4))
        out[name] = big.resize((big.width * SCALE, big.height * SCALE), Image.BICUBIC)
    return out


def components(mask):
    """윤곽을 바깥 도형 단위(구멍 포함)로 묶는다."""
    loops = sorted(marching_squares(mask), key=lambda l: -abs(area(l)))
    groups = []
    for l in loops:
        host = next((g for g in groups if inside(l[0], g[0])), None)
        if host is None:
            groups.append([l])
        else:
            host.append(l)
    return groups


def inside(pt, loop):
    x, y = pt
    hit = False
    for i in range(len(loop)):
        (x0, y0), (x1, y1) = loop[i - 1], loop[i]
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            hit = not hit
    return hit


def gradient(im, group, gid, keep=lambda x, y: True):
    """도형 안쪽 색의 G 채널 변화 방향으로 선형 그라데이션을 맞춘다. 평평하면 None."""
    xs = [q[0] / SCALE - 4 for q in group[0]]
    ys = [q[1] / SCALE - 4 for q in group[0]]
    samples = []
    for y in range(int(min(ys)), int(max(ys)), 3):
        for x in range(int(min(xs)), int(max(xs)), 3):
            p = im.getpixel((x, y))
            if p[3] == 255 and p[0] > 200 and keep(x, y) and inside(((x + 4) * SCALE, (y + 4) * SCALE), group[0]):
                samples.append((x + 4, y + 4, p[:3]))
    if len(samples) < 50:
        return None
    n = len(samples)
    mx, my = sum(s[0] for s in samples) / n, sum(s[1] for s in samples) / n
    mg = sum(s[2][1] for s in samples) / n
    sxx = sum((s[0] - mx) ** 2 for s in samples)
    syy = sum((s[1] - my) ** 2 for s in samples)
    sxy = sum((s[0] - mx) * (s[1] - my) for s in samples)
    sxg = sum((s[0] - mx) * (s[2][1] - mg) for s in samples)
    syg = sum((s[1] - my) * (s[2][1] - mg) for s in samples)
    det = sxx * syy - sxy * sxy
    gx, gy = (sxg * syy - syg * sxy) / det, (syg * sxx - sxg * sxy) / det
    ux, uy = unit((gx, gy))
    proj = [(s[0] - mx) * ux + (s[1] - my) * uy for s in samples]
    lo, hi = min(proj), max(proj)
    bins = [[] for _ in range(8)]
    for t, s in zip(proj, samples):
        bins[min(7, int((t - lo) / (hi - lo) * 8))].append(s[2])
    med = lambda b, i: sorted(c[i] for c in b)[len(b) // 2]
    stops = [((i + 0.5) / 8, tuple(med(b, j) for j in range(3))) for i, b in enumerate(bins) if b]
    greens = [c[1] for _, c in stops]
    if max(greens) - min(greens) < 18:
        return None
    body = "".join(f'<stop offset="{o:.3f}" stop-color="#{c[0]:02X}{c[1]:02X}{c[2]:02X}"/>' for o, c in stops)
    return (f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{mx + ux * lo:.1f}" y1="{my + uy * lo:.1f}" '
            f'x2="{mx + ux * hi:.1f}" y2="{my + uy * hi:.1f}">{body}</linearGradient>')


def shape_of(name, group, grad=None):
    d = "".join(path_of(l) for l in group)
    xs = [q[0] / SCALE for q in group[0]]
    ys = [q[1] / SCALE for q in group[0]]
    return (name, d, grad, (min(xs), min(ys), max(xs), max(ys)))


def is_ear(s):
    return s[0] == "navy" and s[3][3] < 360 and s[3][0] < SPLIT_X


def is_tail(s):
    return s[0] == "orange" and s[3][0] < SPLIT_X and s[3][3] > 650


def trace(im):
    """(컬러용 도형, 단색용 도형). 도형: (색 이름, path d, 그라데이션 또는 None, bbox)."""
    m = masks(im)
    shapes, band = [], None
    for name, mask in m.items():
        for i, group in enumerate(components(mask)):
            s = shape_of(name, group)
            if is_tail(s):
                upper = gradient(im, group, "tail", lambda x, y: y < band_y(x - 4) + 4 - 3)
                lower = gradient(im, group, "tailLow", lambda x, y: y > band_y(x - 4) + 4 + 3)
                s = s[:2] + (("tail", upper) if upper else None,) + s[3:]
                band = (s[1], lower)
            elif name == "orange":
                grad = gradient(im, group, f"g{i}")
                s = s[:2] + ((f"g{i}", grad) if grad else None,) + s[3:]
            shapes.append(s)
    shapes.sort(key=is_ear)  # 귀는 머리 위에 그려 경계의 흰 틈을 없앤다

    # 단색판: 귀 둘레에 틈을 파서 귀 안쪽 구분을 남긴다
    union = ImageChops.lighter(m["navy"], m["orange"])
    ears = Image.new("L", union.size)
    box = (0, 0, SPLIT_X * SCALE, 360 * SCALE)
    ears.paste(m["navy"].crop(box), box)
    cut = ImageChops.multiply(union, ImageChops.invert(ears.filter(ImageFilter.MaxFilter(25))))
    mono = ImageChops.lighter(cut, ears.filter(ImageFilter.MinFilter(5)))
    flat = [shape_of("navy", g) for g in components(mono)]
    return shapes, flat, band


# ── SVG 조립 ────────────────────────────────────────────────
def bbox(shapes):
    b = [s[3] for s in shapes]
    return min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b)


BANDS = []


def band_overlay(tail_d, defs):
    """꼬리 모양으로 잘라낸 아래쪽 진한 면."""
    lower = BANDS[0]
    pts = " L".join(f"{x + 4} {y + 4}" for x, y in BAND)
    defs.append(f'<clipPath id="tailClip"><path clip-rule="evenodd" d="{tail_d}"/></clipPath>')
    fill = "#FD4D00"
    if lower:
        defs.append(lower)
        fill = "url(#tailLow)"
    return f'<path clip-path="url(#tailClip)" fill="{fill}" d="M{pts} L534 730 L154 730 Z"/>'


def draw(shapes, color):
    defs, body = [], []
    for s in shapes:
        fill = color(s)
        if fill is None:
            continue
        if fill == "grad":
            defs.append(s[2][1])
            fill = f"url(#{s[2][0]})"
        seam = f' stroke="{fill}" stroke-width="1.2"' if is_ear(s) and fill == NAVY else ""
        body.append(f'<path fill="{fill}"{seam} fill-rule="evenodd" d="{s[1]}"/>')
        if BANDS and is_tail(s) and fill.startswith("url("):
            body.append(band_overlay(s[1], defs))
    return ("<defs>" + "".join(defs) + "</defs>" if defs else "") + "".join(body)


def svg(name, box, inner, pad=2):
    x0, y0, x1, y1 = box
    w, h = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    (OUT / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0 - pad:.1f} {y0 - pad:.1f} {w:.1f} {h:.1f}" '
        f'width="{w:.0f}" height="{h:.0f}">{inner}</svg>\n', encoding="utf-8")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    full = cut_out(Image.open(ROOT / "public" / "LEXiOX.png").convert("RGB"))
    shapes, flat, band = trace(full)
    BANDS[:] = [band[1]]
    split = SPLIT_X + 4
    sym = [s for s in shapes if s[3][0] < split]
    word = [s for s in shapes if s[3][0] >= split]
    ox = min(s[3][0] for s in word if s[0] == "orange")

    color = lambda s: "grad" if s[2] else {"navy": NAVY, "orange": ORANGE, "grey": GREY}[s[0]]
    rev = lambda s: ORANGE if s[0] == "orange" else (WHITE if s[3][0] < ox else None)
    mono = lambda c: (lambda s: c)

    sb, wb, ab = bbox(sym), bbox(word), bbox(shapes)
    svg("symbol.svg", sb, draw(sym, color))
    svg("wordmark.svg", wb, draw(word, color))
    svg("wordmark-reversed.svg", wb, draw(word, rev))
    svg("logo-horizontal.svg", ab, draw(shapes, color))
    svg("logo-mono-navy.svg", ab, draw(flat, mono(NAVY)))
    svg("logo-mono-white.svg", ab, draw(flat, mono(WHITE)))

    # 배지: 지름 = 심볼 긴 변 / 0.70
    side = max(sb[2] - sb[0], sb[3] - sb[1])
    r = side / 0.70 / 2
    cx, cy = (sb[0] + sb[2]) / 2, (sb[1] + sb[3]) / 2
    disc = f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{WHITE}"/>' + draw(sym, color)
    svg("symbol-badge.svg", (cx - r, cy - r, cx + r, cy + r), disc, pad=0)

    # 남색 배경용 가로형: 배지 높이 = 워드마크 높이의 1.9배
    wh = wb[3] - wb[1]
    k = wh * 1.9 / (2 * r)
    bx, by = wb[0] - 2 * r * k - wh * 0.26, (wb[1] + wb[3]) / 2 - r * k
    placed = f'<g transform="translate({bx - (cx - r) * k:.2f} {by - (cy - r) * k:.2f}) scale({k:.5f})">{disc}</g>'
    svg("logo-horizontal-reversed.svg", (bx, by, wb[2], by + 2 * r * k), placed + draw(word, rev), pad=0)

    # 세로형: 워드마크 0.82배, 간격 70
    s = 0.82
    ww = (wb[2] - wb[0]) * s
    tx = cx - ww / 2 - wb[0] * s
    ty = sb[3] + 70 - wb[1] * s
    low = f'<g transform="translate({tx:.2f} {ty:.2f}) scale({s})">{draw(word, color)}</g>'
    vb = (min(sb[0], cx - ww / 2), sb[1], max(sb[2], cx + ww / 2), sb[3] + 70 + wh * s)
    svg("logo-vertical.svg", vb, draw(sym, color) + low)

    for s in shapes:
        print(s[0], [round(v) for v in s[3]], "grad" if s[2] else "")


if __name__ == "__main__":
    main()
