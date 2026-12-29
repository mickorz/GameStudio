#!/usr/bin/env python3
"""P5 跨平台输出对比：PNG 像素 diff + JSON 指标对比。在容器内运行（/work 挂载）。"""
import os, sys, json
from PIL import Image, ImageChops

base = "/work/poc"
win, lin = os.path.join(base, "p5-win"), os.path.join(base, "p5-linux")

PAIRS = [
    "out-latin.png", "out-fz.png", "out-cjk-nofont.png",
    "btn-normal.png", "btn-long.png", "btn-autofit.png",
    "bit-normal.png", "bit-long.png", "bit-autofit.png", "bit-stroke.png",
]

print("=== PNG 像素对比 ===")
for name in PAIRS:
    pw, pl = os.path.join(win, name), os.path.join(lin, name)
    if not (os.path.exists(pw) and os.path.exists(pl)):
        print(f"{name}: MISSING win={os.path.exists(pw)} linux={os.path.exists(pl)}")
        continue
    iw, il = Image.open(pw).convert("RGBA"), Image.open(pl).convert("RGBA")
    if iw.size != il.size:
        print(f"{name}: SIZE DIFF win={iw.size} linux={il.size}")
        continue
    diff = ImageChops.difference(iw, il)
    bbox = diff.getbbox()
    # 逐像素统计
    d = diff.convert("RGB")
    px = d.load()
    w, h = iw.size
    n_diff = 0
    maxc = 0
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = max(r, g, b)
            if m > 0:
                n_diff += 1
                if m > maxc:
                    maxc = m
    pct = n_diff * 100.0 / (w * h)
    status = "IDENTICAL" if n_diff == 0 else ("CLOSE" if pct < 0.5 else "DIFF")
    print(f"{name}: {iw.size[0]}x{iw.size[1]} diffPx={n_diff} ({pct:.3f}%) maxChannelDiff={maxc} bbox={bbox} -> {status}")

print("\n=== JSON 指标对比（剔除输出路径前缀）===")
def load(d, f):
    raw = open(os.path.join(d, f), encoding="utf-8").read().split("[done]")[0]
    return json.loads(raw)
def norm(o):
    s = json.dumps(o, ensure_ascii=False).replace("p5-win/", "").replace("p5-linux/", "")
    return json.loads(s)

for f in ["p1-list-layers.txt", "p2-latin.txt", "p2-fz.txt", "p2-cjk-nofont.txt", "p2-resolved-fz.txt",
          "p3-normal.txt", "p3-long.txt", "p3-autofit.txt",
          "p3b-normal.txt", "p3b-long.txt", "p3b-autofit.txt", "p3c-stroke.txt"]:
    try:
        a, b = norm(load(win, f)), norm(load(lin, f))
    except Exception as e:
        print(f"{f}: LOAD ERROR {e}")
        continue
    if a == b:
        print(f"{f}: SAME")
    else:
        print(f"{f}: DIFF")
        for k in sorted(set(a) | set(b)):
            if a.get(k) != b.get(k):
                print(f"   {k}: win={a.get(k)!r} | linux={b.get(k)!r}")

# 字体探测：仅比较 FZ 字体是否注入
try:
    pw = load(win, "p2-probe-fonts.txt")
    pl = load(lin, "p2-probe-fonts.txt")
    fw = [x["family"] for x in pw.get("fzhits", [])]
    fl = [x["family"] for x in pl.get("fzhits", [])]
    print("\n=== 字体注入 ===")
    print(f"win totalFamilies={pw.get('totalFamilies')} fzhits={fw}")
    print(f"linux totalFamilies={pl.get('totalFamilies')} fzhits={fl}")
    print("FZLTHPro Global 注入:", "OK" if "FZLTHPro Global" in fl else "MISSING")
except Exception as e:
    print("probe compare error", e)
