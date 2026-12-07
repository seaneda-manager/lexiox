"""
기출 듣기 음원 + 대본 PDF 로 문항별 말속도(WPM)·길이를 잰다 (규격서 LISTENING_GRADE_MAP §11 방식).

Usage (apps/web 에서, ffmpeg·pdftotext 필요):
  python -I scripts/listening-lab/analyze_exam_audio.py <음원.mp3> <듣기대본.pdf>

방법: ffmpeg 무음 검출로 문항 사이 10초 무음을 경계로 문항을 나누고, 한국어 안내(문항 번호+발문)가 끝난
지점(8~16초 사이 1.5초 이상 무음의 끝)부터 영어 구간만 계산한다. 단어 수는 대본 기준.
  발화 중 WPM = 단어 / (영어 구간 - 구간 안 무음)   — 말하는 시간만
  휴지 포함 WPM = 단어 / 영어 구간                   — 화자 교대 쉼 포함
한국어/영어 경계는 근사치(±1초). 16~17번 세트(2회 청취)는 단어 수 분할이 불확실해 제외.
"""
import re, subprocess, sys, glob, os

def find_ffmpeg():
    for p in glob.glob(os.path.expanduser("~/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/ffmpeg.exe")):
        return p
    return "ffmpeg"

def main(mp3, pdf, skip=0, minpause=9.5):
    txt = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True).stdout.decode("utf-8", "ignore")
    words = {}
    def count(c):
        c = re.sub(r"\[Pause\]|\[[^\]]*\]", "", c)
        ls = [l for l in c.split(chr(10)) if re.search(r"\b[A-Za-z]{3,}", l) and not l.strip().startswith("Signal")]
        s = re.sub(r"\b(ANN|M|W|Man|Woman|[A-Z][a-z]+):", "", " ".join(ls))
        return len(re.findall(r"[A-Za-z0-9$'’\-]+", s))
    if re.search(r"\(\d+ seconds?\)", txt):
        # 형식 A: 문항 끝마다 "(10 seconds)" 표시 (전국연합학력평가)
        chunks = re.split(r"\(\d+ seconds?\)", txt)
        for i, c in enumerate(chunks[:-1], 1):
            words[i] = count(c)
    else:
        # 형식 B: "N." 번호 제목으로 문항 구분 (수능·모의평가 대본)
        pos = [(m.start(), int(m.group(1))) for m in re.finditer(r"(?m)^\s*(\d{1,2})\.\s", txt)]
        seq, nxt = [], 1
        for st, n in pos:
            if n == nxt and n <= 17:
                seq.append((st, n)); nxt += 1
        for j, (st, n) in enumerate(seq):
            en = seq[j + 1][0] if j + 1 < len(seq) else len(txt)
            words[n] = count(txt[st:en])

    r = subprocess.run([find_ffmpeg(), "-hide_banner", "-nostats", "-i", mp3, "-af", "silencedetect=noise=-38dB:d=0.35", "-f", "null", "-"],
                       capture_output=True)
    L = r.stderr.decode("utf-8", "ignore")
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", L)]
    ends = re.findall(r"silence_end: ([\d.]+) \| silence_duration: ([\d.]+)", L)
    sil = [(a, float(e), float(d)) for a, (e, d) in zip(starts, ends)]
    big = [s for s in sil if s[2] >= minpause][skip:]
    dur = re.search(r"Duration: (\d+):(\d+):([\d.]+)", L)
    print("음원 길이: %d분 %.0f초 / 10초 무음 %d개 / 대본 문항 단어 수 파싱: %d개" % (int(dur.group(2)) + 60 * int(dur.group(1)), float(dur.group(3)), len(big), len(words)))

    tw = ta = tg = 0
    print("번호 | 영어 시작(s) | 구간(s) | 발화(s) | 단어 | 발화중 WPM | 휴지포함 WPM")
    for k in range(1, min(15, len(big))):
        st, en = big[k - 1][1], big[k][0]
        cand = [s for s in sil if st + 8 <= s[0] <= st + 16 and s[2] >= 1.5]
        es = cand[0][1] if cand else st + 11
        inner = sum(s[2] for s in sil if s[0] >= es and s[1] <= en and s[2] < 9)
        g = en - es; a = g - inner; w = words.get(k + 1, 0)
        if w == 0 or a <= 0: continue
        print("%2d | %.1f | %.1f | %.1f | %d | %d | %d" % (k + 1, es - st, g, a, w, w / (a / 60), w / (g / 60)))
        tw += w; ta += a; tg += g
    if ta: print("평균: 발화중 %d WPM / 휴지포함 %d WPM" % (tw / (ta / 60), tw / (tg / 60)))

if __name__ == "__main__":
    # 선택 인자: 3번째 = 앞쪽에서 건너뛸 긴 무음 개수(시험 안내 구간), 4번째 = 문항 끝 무음 최소 길이(초)
    a = sys.argv
    main(a[1], a[2], int(a[3]) if len(a) > 3 else 0, float(a[4]) if len(a) > 4 else 9.5)
