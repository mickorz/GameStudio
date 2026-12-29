#!/usr/bin/env bash
# P5 跨平台一致性套件：同一组输入与参数，分别在 Windows / Linux Patchy 1.62 上执行
# 用法（在 PsdEditorTest/poc 目录下）：
#   PATCHY_USER_FONTS_DIR=<字体目录> bash ../tools/p5/p5-suite.sh <patchy 可执行> <输出目录>
set -u

P="$1"
OUT="$2"
mkdir -p "$OUT"
fail=0

run() {
  local name="$1"; shift
  echo "== $name"
  "$P" --headless "$@" > "$OUT/$name.stdout.log" 2> "$OUT/$name.stderr.log"
  local code=$?
  echo "exit=$code" >> "$OUT/$name.stderr.log"
  if [ "$code" -ne 0 ]; then echo "  FAIL exit=$code (see $OUT/$name.stderr.log)"; fail=1; fi
}

# ---- P1 读图层 ----
run p1-list-layers --run-script list-layers.js --script-output "$OUT/p1-list-layers.txt" photoshop-compound-text.psd

# ---- 字体探测 ----
run p2-probe-fonts --run-script probe-fonts.js --script-output "$OUT/p2-probe-fonts.txt"

# ---- P2 改文字：拉丁（Arial 原生） ----
run p2-latin --run-script edit-text.js --script-output "$OUT/p2-latin.txt" \
  --script-arg "text=PLAY NOW" --script-arg "preview=$OUT/out-latin.png" --script-arg "output=$OUT/out-latin.psd" \
  photoshop-text-point-anchors.psd

# ---- P2 改文字：中文 + 显式指定 FZLTHPro Global ----
run p2-fz --run-script edit-text.js --script-output "$OUT/p2-fz.txt" \
  --script-arg "text=开始游戏" --script-arg "font=FZLTHPro Global" \
  --script-arg "preview=$OUT/out-fz.png" --script-arg "output=$OUT/out-fz.psd" \
  photoshop-text-point-anchors.psd

# ---- P2 改文字：中文不指定字体（观察回退差异） ----
run p2-cjk-nofont --run-script edit-text.js --script-output "$OUT/p2-cjk-nofont.txt" \
  --script-arg "text=开始游戏" --script-arg "preview=$OUT/out-cjk-nofont.png" \
  photoshop-text-point-anchors.psd

# ---- 引擎级字体确认（读回 out-fz.psd） ----
run p2-resolved-fz --run-script check-resolved.js --script-output "$OUT/p2-resolved-fz.txt" "$OUT/out-fz.psd"

# ---- P3 矢量按钮自适应 ----
run p3-normal --run-script button-adapt.js --script-output "$OUT/p3-normal.txt" \
  --script-arg "text=开始游戏" --script-arg "preview=$OUT/btn-normal.png" --script-arg "output=$OUT/btn-normal.psd" \
  photoshop-compound-text.psd
run p3-long --run-script button-adapt.js --script-output "$OUT/p3-long.txt" \
  --script-arg "text=开始新的冒险旅程" --script-arg "preview=$OUT/btn-long.png" --script-arg "output=$OUT/btn-long.psd" \
  photoshop-compound-text.psd
run p3-autofit --run-script button-adapt.js --script-output "$OUT/p3-autofit.txt" \
  --script-arg "text=开启全新冒险篇章进入更大的世界冒险" --script-arg "maxWidth=300" \
  --script-arg "preview=$OUT/btn-autofit.png" --script-arg "output=$OUT/btn-autofit.psd" \
  photoshop-compound-text.psd

# ---- P3b 位图按钮三切片 ----
run p3b-normal --run-script button-adapt-bitmap.js --script-output "$OUT/p3b-normal.txt" \
  --script-arg "text=开始游戏" --script-arg "preview=$OUT/bit-normal.png" --script-arg "output=$OUT/bit-normal.psd" \
  圆角底图.png
run p3b-long --run-script button-adapt-bitmap.js --script-output "$OUT/p3b-long.txt" \
  --script-arg "text=开始新的冒险旅程" --script-arg "preview=$OUT/bit-long.png" --script-arg "output=$OUT/bit-long.psd" \
  圆角底图.png
run p3b-autofit --run-script button-adapt-bitmap.js --script-output "$OUT/p3b-autofit.txt" \
  --script-arg "text=开启全新冒险篇章进入更大的世界冒险" --script-arg "maxWidth=1200" \
  --script-arg "preview=$OUT/bit-autofit.png" --script-arg "output=$OUT/bit-autofit.psd" \
  圆角底图.png
run p3c-stroke --run-script button-adapt-bitmap.js --script-output "$OUT/p3c-stroke.txt" \
  --script-arg "text=开始游戏" --script-arg "color=#ffffff" --script-arg "strokeColor=#5c0a16" --script-arg "strokeWidth=8" \
  --script-arg "preview=$OUT/bit-stroke.png" --script-arg "output=$OUT/bit-stroke.psd" \
  圆角底图.png

exit $fail
