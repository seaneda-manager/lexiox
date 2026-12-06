"""BI 가이드와 명함 시안(HTML)을 만든다.
실행: apps/web 에서  python docs/brand/build_docs.py
명함에 실제 정보를 넣으려면 people.sample.csv 를 people.csv 로 복사해 채우고 다시 실행한다.
확정안은 A. 결과물은 namecard-final.pdf (사람당 앞·뒤 2쪽).
"""
import csv
import shutil
import subprocess
import tempfile
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent

FONT = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
BASE = f"""<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<link rel="stylesheet" href="{FONT}">
<style>
:root{{--navy:#001E54;--orange:#FC6600;--deep:#FC4800;--amber:#FC8400;--ink:#1C2333;--gray:#6B7385;--mist:#F3F5F9;--line:#DDE2EC}}
*{{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
body{{font-family:Pretendard,'Malgun Gothic',sans-serif;color:var(--ink);word-break:keep-all}}
"""

# ── BI 가이드 ────────────────────────────────────────────────
GUIDE_CSS = """
@page{size:A4;margin:0}
.page{width:210mm;height:296.8mm;padding:18mm 16mm;position:relative;overflow:hidden;page-break-after:always}
@media screen{body{background:#9aa}.page{background:#fff;margin:6mm auto}}
h1{font-size:30pt;color:var(--navy);letter-spacing:-.02em}
h2{font-size:17pt;color:var(--navy);margin-bottom:2mm;border-left:5px solid var(--orange);padding-left:3mm}
h3{font-size:11pt;margin:6mm 0 2.5mm}
p,li,td,th{font-size:9.5pt;line-height:1.65}
ul{padding-left:5mm}.sub{color:var(--gray);margin-bottom:5mm}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.box{border:1px solid var(--line);border-radius:3mm;height:48mm;display:flex;align-items:center;justify-content:center;position:relative}
.box img{width:78%;height:68%;object-fit:contain}
.box span{position:absolute;left:3mm;bottom:2mm;font-size:8pt;color:var(--gray)}
.dark{background:var(--navy);border-color:var(--navy)}.dark span{color:#B9C4DD}
.sw{border-radius:3mm;overflow:hidden;border:1px solid var(--line)}
.sw .c{height:30mm}.sw .t{padding:3mm;font-size:8.5pt;line-height:1.6}.sw b{display:block;font-size:10.5pt}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid var(--line);padding:1.8mm 2mm;text-align:left;vertical-align:top}th{background:var(--mist)}
.foot{position:absolute;bottom:8mm;left:16mm;right:16mm;display:flex;justify-content:space-between;font-size:8pt;color:var(--gray)}
"""


def foot(n):
    return f'<div class="foot"><span>LEXiOX Brand Identity Guide · 초안 v0.1</span><span>{n}</span></div>'


def box(img, label, dark=False):
    return f'<div class="box{" dark" if dark else ""}"><img src="assets/{img}"><span>{label}</span></div>'


def swatch(hexv, name, role, rgb, cmyk):
    return (f'<div class="sw"><div class="c" style="background:{hexv}"></div><div class="t"><b>{name}</b>'
            f"{role}<br>HEX {hexv}<br>RGB {rgb}<br>CMYK {cmyk} (참고)</div></div>")


guide = BASE + GUIDE_CSS + f"""</style><title>LEXiOX BI 가이드 초안</title></head><body>

<section class="page" style="background:var(--navy);color:#fff;display:flex;flex-direction:column;justify-content:center;align-items:center">
  <img src="assets/svg/logo-horizontal-reversed.svg" style="width:130mm">
  <p style="margin-top:14mm;font-size:15pt;letter-spacing:.3em">BRAND IDENTITY GUIDE</p>
  <p style="margin-top:3mm;color:#B9C4DD">초안 v0.1 · 2026.12</p>
</section>

<section class="page"><h2>학원 브랜드 · LEXI 어학원</h2><p class="sub">학원은 <b>LEXI</b>, 학습 시스템은 <b>LEXiOX</b>. 여우 심볼은 함께 쓴다.</p>
<h3>기본형</h3><div class="box" style="height:58mm"><img src="assets/svg/lexi/lexi-academy.svg"><span>가로형 (간판·명함·서식 기본)</span></div>
<div class="grid" style="margin-top:4mm">{box("svg/lexi/lexi-academy-vertical.svg","세로형")}{box("svg/lexi/lexi.svg","한글 없는 형")}{box("svg/lexi/lexi-academy-reversed.svg","남색 배경용",True)}{box("svg/lexi/lexi-academy-mono-white.svg","1도 흰색 (시트 커팅)",True)}</div>
<h3>어느 이름을 쓰나</h3><table><tr><th>상황</th><th>로고</th></tr>
<tr><td>간판, 매장, 원장·선생님 명함, 학부모 안내물</td><td>LEXI 어학원 (powered by LEXiOX 포함)</td></tr>
<tr><td>웹·앱, 앱 아이콘, 본사 명함, 가맹 모집 자료</td><td>LEXiOX</td></tr></table>
<p style="margin-top:3mm">학원 이름은 <b>LEXI 어학원</b>(LEXI 는 모두 대문자), 시스템 이름은 <b>LEXiOX</b>(i 만 소문자)로 쓴다.</p>
<p style="margin-top:3mm">"powered by LEXiOX" 는 로고의 일부다. 떼거나 다시 타이핑하지 않는다. 폭 40mm 보다 작으면 읽기 어려우므로 심볼만 쓴다.</p>
{foot(2)}</section>

<section class="page"><h2>1. 학습 시스템 로고 · LEXiOX</h2><p class="sub">남색·주황 여우 심볼 + LEXiOX 워드마크가 원형이다.</p>
<h3>기본형</h3><div class="grid">{box("svg/logo-horizontal.svg","가로형 (기본)")}{box("svg/logo-vertical.svg","세로형")}{box("svg/symbol.svg","심볼 단독")}{box("svg/wordmark.svg","워드마크 단독")}</div>
<h3>배경·인쇄 조건별</h3><div class="grid">{box("svg/logo-horizontal-reversed.svg","남색 배경용",True)}{box("svg/symbol-badge.svg","어두운 배경용 심볼 배지",True)}{box("svg/logo-mono-navy.svg","1도 남색")}{box("svg/logo-mono-white.svg","1도 흰색",True)}</div>
<p style="margin-top:4mm">컬러 심볼은 흰 배경(또는 흰 배지) 위에서만 쓴다. 로고 원본은 assets/svg 의 SVG 를 쓴다(원본 PNG 를 자동 추적한 것으로, 대형 시공 전 디자이너 정리 권장).</p>
{foot(3)}</section>

<section class="page"><h2>2. 사용 규칙</h2><p class="sub">어느 가맹점에서 만들어도 같은 모습이 되도록.</p>
<h3>여백</h3><p>로고 사방에 <b>심볼 높이의 1/4</b> 이상을 비운다. 이 안에는 글자·도형·재단선을 두지 않는다.</p>
<div style="margin-top:4mm;display:flex;justify-content:center"><div style="border:1.5px dashed var(--orange);padding:8mm"><div style="outline:1px solid var(--line)"><img src="assets/svg/logo-horizontal.svg" style="width:100mm;display:block"></div></div></div>
<h3>최소 크기</h3><table><tr><th>형태</th><th>인쇄 (폭)</th><th>화면 (폭)</th></tr><tr><td>가로형</td><td>25mm</td><td>110px</td></tr><tr><td>세로형</td><td>15mm</td><td>72px</td></tr><tr><td>심볼</td><td>8mm</td><td>32px (그보다 작으면 단순화한 전용 아이콘)</td></tr></table>
<h3>금지</h3><ul><li>비율을 늘리거나 줄여 찌그러뜨리지 않는다.</li><li>색을 임의로 바꾸거나 그림자·외곽선·효과를 넣지 않는다.</li><li>심볼과 워드마크의 간격·배열을 바꾸지 않는다.</li><li>복잡한 사진 위에 바로 올리지 않는다. 흰 판이나 남색 판을 깐다.</li><li>"LEXiOX" 표기는 <b>i 만 소문자</b>. Lexiox, LEXIOX 로 쓰지 않는다(본문 한글 표기는 별도 확정).</li></ul>
<h3>지점명 결합</h3><div style="border:1px solid var(--line);border-radius:3mm;padding:7mm;display:flex;align-items:center;gap:6mm;justify-content:center"><img src="assets/svg/lexi/lexi-academy.svg" style="width:82mm"><div style="width:1px;height:16mm;background:var(--line)"></div><b style="font-size:17pt;color:var(--navy)">○○점</b></div>
<p style="margin-top:2mm">지점명은 로고 오른쪽에 구분선을 두고 Pretendard Bold, 남색. 간판 명칭 표기는 관할 교육청 규정을 먼저 확인한다.</p>
{foot(4)}</section>

<section class="page"><h2>3. 색상</h2><p class="sub">원본 로고에서 추출한 값. CMYK는 계산 참고치이며 인쇄 교정으로 확정한다.</p>
<div class="grid" style="grid-template-columns:1fr 1fr">{swatch("#001E54","Lexiox Navy","주색 · 글자, 배경","0 / 30 / 84","100 / 85 / 35 / 35")}{swatch("#FC6600","Fox Orange","강조색 · OX, 버튼, 포인트","252 / 102 / 0","0 / 72 / 100 / 0")}{swatch("#FC4800","Deep Orange","꼬리 그라데이션 끝","252 / 72 / 0","0 / 83 / 100 / 0")}{swatch("#FC8400","Amber","꼬리 그라데이션 시작","252 / 132 / 0","0 / 58 / 100 / 0")}{swatch("#F3F5F9","Mist","연한 배경","243 / 245 / 249","4 / 2 / 1 / 0")}{swatch("#1C2333","Ink","본문 글자","28 / 35 / 51","85 / 75 / 55 / 60")}</div>
<h3>배분</h3><div style="display:flex;height:12mm;border-radius:3mm;overflow:hidden;border:1px solid var(--line)"><div style="flex:60;background:#fff"></div><div style="flex:30;background:var(--navy)"></div><div style="flex:10;background:var(--orange)"></div></div>
<p style="margin-top:2mm">흰색·연한 배경 60 / 남색 30 / 주황 10. 주황은 강조에만 쓴다. 흰 배경 위의 주황 <b>작은 글씨</b>는 대비가 낮으므로 쓰지 않는다.</p>
{foot(5)}</section>

<section class="page"><h2>4. 서체</h2><p class="sub">Pretendard (SIL Open Font License · 상업적 사용 가능). 웹 서비스에서 이미 쓰고 있다.</p>
<div style="color:var(--navy);margin-bottom:5mm"><p style="font-size:28pt;font-weight:800;line-height:1.4">배운 것을 잊지 않게</p><p style="font-size:16pt;font-weight:600">LEXiOX English Learning System 0123456789</p></div>
<table><tr><th>용도</th><th>굵기</th><th>인쇄 크기</th></tr><tr><td>제목</td><td>ExtraBold 800</td><td>18pt 이상</td></tr><tr><td>소제목·이름</td><td>Bold 700</td><td>11–14pt</td></tr><tr><td>본문</td><td>Regular 400</td><td>9–10pt</td></tr><tr><td>작은 정보 (명함 연락처)</td><td>Medium 500</td><td>7pt 이상</td></tr></table>
<p style="margin-top:3mm">로고의 LEXiOX 글자는 서체로 다시 타이핑하지 않고 반드시 로고 파일을 쓴다.</p>
<h2 style="margin-top:12mm">5. 목소리</h2><p class="sub">슬로건은 후보이며 확정 전이다.</p>
<table><tr><th>후보 슬로건</th><td>① 배운 것을 잊지 않게 &nbsp; ② 오늘 할 영어가 보인다 &nbsp; ③ Remember every word</td></tr><tr><th>말투</th><td>쉽고 분명하게. 확인할 수 없는 성과(점수 보장 등)는 말하지 않는다.</td></tr><tr><th>마스코트</th><td>기존 마스코트 여우는 심볼과 그림체가 달라, 심볼 기준으로 다시 그리기 전까지 인쇄물·간판에 쓰지 않는다.</td></tr></table>
{foot(6)}</section>

<section class="page"><h2>6. 남은 작업</h2><p class="sub">이 가이드를 확정본으로 올리기 위해 필요한 것.</p>
<table><tr><th>항목</th><th>내용</th><th>담당</th></tr>
<tr><td>벡터 정리</td><td>SVG 자동 추적본 완성. 대형 간판·상표 출원 전에 곡선 매듭 정리, 글자 직선 보정, AI 원본 저장</td><td>디자이너</td></tr>
<tr><td>상표</td><td>선행 상표 검색 후 문자·도형 출원. 로고를 이미지 생성 도구로 만들었다면 권리 관계 확인</td><td>대표 · 변리사</td></tr>
<tr><td>인쇄 색 확정</td><td>CMYK·별색 지정, 교정쇄 확인</td><td>인쇄소</td></tr>
<tr><td>웹 색상</td><td>에메랄드 중심 화면을 브랜드 색으로 단계 전환</td><td>개발</td></tr>
<tr><td>인쇄·매장물</td><td>봉투, 상담 파일, 교재 표지, 리포트 양식, 간판, 배너</td><td>다음 단계</td></tr></table>
{foot(7)}</section>
</body></html>"""

# ── 명함 시안 (90×50mm, 재단 여분 1mm → 92×52mm) ─────────────
ACADEMY = "LEXI 어학원"
PEOPLE = [
    dict(name="홍길동", en="Gildong Hong", title="대표", org="LEXiOX 본사"),
    dict(name="홍길동", en="Gildong Hong", title="원장", org="LEXI 어학원 ○○점"),
    dict(name="홍길동", en="Gildong Hong", title="선생님", org="LEXI 어학원 ○○점"),
]
CONTACT = [("M", "010-0000-0000"), ("E", "name@example.com"), ("A", "○○시 ○○구 ○○로 00, 0층"), ("W", "www.example.com")]

CARD_CSS = """
@page{size:92mm 52mm;margin:0}
.card{width:92mm;height:51.9mm;position:relative;overflow:hidden;page-break-after:always;background:#fff}
@media screen{body{background:#9aa}.card{margin:5mm auto;box-shadow:0 2px 10px #0004}}
.abs{position:absolute}
.name{font-size:13pt;font-weight:800;color:var(--navy);letter-spacing:.04em}
.title{font-size:7.5pt;font-weight:600;color:var(--ink);margin-left:2mm;letter-spacing:0}
.en{font-size:6.5pt;color:var(--gray);margin-top:.6mm}
.org{font-size:7.5pt;font-weight:700;color:var(--navy)}
.info{font-size:7pt;font-weight:500;line-height:1.75}.info i{font-style:normal;font-weight:800;color:var(--orange);display:inline-block;width:4mm}
"""

info = "".join(f"<div><i>{k}</i>{v}</div>" for k, v in CONTACT)


def who(p):
    return f'<div class="name">{p["name"]}<span class="title">{p["title"]}</span></div><div class="en">{p["en"]}</div>'


def card_a(p):  # 화이트: 상단 로고, 주황 띠. 어학원 소속은 LEXI, 본사는 LEXiOX
    if p["org"].startswith(ACADEMY):
        branch = p["org"][len(ACADEMY):].strip()
        return f"""<div class="card">
<img class="abs" src="assets/svg/lexi/lexi-academy.svg" style="left:5.5mm;top:5mm;width:46mm">
<div class="abs org" style="right:6mm;top:21.5mm">{branch}</div>
<div class="abs" style="left:6mm;top:20.5mm">{who(p)}</div>
<div class="abs info" style="left:6mm;bottom:4.6mm">{info}</div>
<div class="abs" style="left:0;bottom:0;width:100%;height:2.4mm;background:var(--orange)"></div></div>
<div class="card" style="background:var(--navy);display:flex;align-items:center;justify-content:center">
<img src="assets/svg/lexi/lexi-academy-reversed.svg" style="width:68mm"></div>"""
    return f"""<div class="card">
<img class="abs" src="assets/svg/logo-horizontal.svg" style="left:6mm;top:6mm;width:31mm">
<div class="abs org" style="right:6mm;top:9mm">{p["org"]}</div>
<div class="abs" style="left:6mm;top:18mm">{who(p)}</div>
<div class="abs info" style="left:6mm;bottom:5mm">{info}</div>
<div class="abs" style="left:0;bottom:0;width:100%;height:2.4mm;background:var(--orange)"></div></div>
<div class="card" style="background:var(--navy);display:flex;align-items:center;justify-content:center">
<img src="assets/svg/logo-horizontal-reversed.svg" style="width:56mm"></div>"""


def card_final(p):  # 확정안 A, 사람마다 연락처가 다르다
    rows = [("M", p["mobile"]), ("E", p["email"]), ("A", p["address"]), ("W", p["web"])]
    own = "".join(f"<div><i>{k}</i>{v}</div>" for k, v in rows if v)
    return card_a(p).replace(info, own)


def load_people():
    path = HERE / "people.csv"
    if not path.exists():
        path = HERE / "people.sample.csv"
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = [{k: escape((v or "").strip()) for k, v in r.items()} for r in csv.DictReader(f)]
    print(f"명함 입력: {path.name} ({len(rows)}명)")
    return rows


def to_pdf(name):
    chrome = shutil.which("chrome") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}",
             "--no-pdf-header-footer", "--virtual-time-budget=10000",
             f"--print-to-pdf={HERE / (name + '.pdf')}", (HERE / (name + ".html")).as_uri()],
            check=True, capture_output=True, timeout=90,
        )


def card_b(p):  # 네이비 패널: 왼쪽 심볼
    return f"""<div class="card">
<div class="abs" style="left:0;top:0;width:30mm;height:100%;background:var(--navy)"></div>
<img class="abs" src="assets/svg/symbol-badge.svg" style="left:5mm;top:15.5mm;width:21mm">
<div class="abs" style="left:35mm;top:7mm">{who(p)}</div>
<div class="abs org" style="left:35mm;top:20mm">{p["org"]}</div>
<div class="abs info" style="left:35mm;bottom:6mm">{info}</div></div>
<div class="card"><img class="abs" src="assets/svg/logo-vertical.svg" style="left:29mm;top:8mm;width:34mm">
<div class="abs" style="left:0;bottom:0;width:100%;height:5mm;background:var(--navy)"></div></div>"""


def cards(fn, label, people):
    return BASE + CARD_CSS + f"</style><title>{label}</title></head><body>" + "".join(map(fn, people)) + "</body></html>"


(HERE / "bi-guide.html").write_text(guide, encoding="utf-8")
(HERE / "namecard-a.html").write_text(cards(card_a, "LEXiOX 명함 A", PEOPLE), encoding="utf-8")
(HERE / "namecard-b.html").write_text(cards(card_b, "LEXiOX 명함 B", PEOPLE), encoding="utf-8")
(HERE / "namecard-final.html").write_text(cards(card_final, "LEXiOX 명함", load_people()), encoding="utf-8")
for doc in ("bi-guide", "namecard-final"):
    to_pdf(doc)
print("ok")
