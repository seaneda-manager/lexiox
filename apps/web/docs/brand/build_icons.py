"""벡터 심볼로 앱 아이콘과 파비콘을 만든다.
실행: apps/web 에서  python docs/brand/build_icons.py   (Chrome 필요)
"""
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public"
ICONS = PUBLIC / "icons"
NAVY, WHITE = "#001E54", "#FFFFFF"


def compose(disc: float, fill: float, bg: str | None) -> str:
    """1000x1000 아이콘 SVG. disc=흰 원 지름 비율, fill=원 안에서 심볼 긴 변 비율."""
    src = (HERE / "assets" / "svg" / "symbol.svg").read_text(encoding="utf-8")
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', src).group(1).split())
    inner = src[src.index(">") + 1 : src.rindex("</svg>")]
    k = 1000 * disc * fill / max(w, h)
    back = f'<rect width="1000" height="1000" fill="{bg}"/>' if bg else ""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">'
        f'{back}<circle cx="500" cy="500" r="{500 * disc:.0f}" fill="{WHITE}"/>'
        f'<g transform="translate({500 - (x + w / 2) * k:.2f} {500 - (y + h / 2) * k:.2f}) scale({k:.5f})">{inner}</g></svg>\n'
    )


def render(svg: str, size: int = 1254) -> Image.Image:
    chrome = shutil.which("chrome") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page, shot = Path(tmp) / "i.html", Path(tmp) / "i.png"
        sized = svg.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
        page.write_text(f'<body style="margin:0">{sized}</body>', encoding="utf-8")
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={Path(tmp) / 'p'}",
             "--hide-scrollbars", "--default-background-color=00000000",
             f"--window-size={size},{size}", f"--screenshot={shot}", page.as_uri()],
            check=True, capture_output=True, timeout=90,
        )
        return Image.open(shot).convert("RGBA").crop((0, 0, size, size))


def main():
    # 앱 아이콘: 남색 바탕 + 흰 원. 지름 0.80 은 maskable 안전 영역에 맞춘 값
    app = render(compose(0.80, 0.74, NAVY)).convert("RGB")
    app.save(ICONS / "app-icon-source.png")
    for name, size in (("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)):
        app.resize((size, size), Image.LANCZOS).save(ICONS / f"{name}.png")

    # 파비콘: 투명 바탕 + 흰 원(어두운 탭에서도 남색이 보이게), 심볼은 크게
    fav_svg = compose(1.0, 0.82, None)
    (ICONS / "favicon.svg").write_text(fav_svg, encoding="utf-8")
    fav = render(fav_svg, 512)
    fav.resize((32, 32), Image.LANCZOS).save(ICONS / "favicon-32.png")
    fav.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("ok")


if __name__ == "__main__":
    main()
