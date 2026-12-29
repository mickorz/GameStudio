// P3b 位图按钮自适应: 圆角底图 PNG 做三切片 (左右固定角 + 中间水平拉伸), 文字居中, 导出 PNG
// 用法: PATCHY_USER_FONTS_DIR=<字体目录> patchy --headless --run-script button-adapt-bitmap.js
//       --script-output out.txt --script-arg text=开始游戏 --script-arg preview=btn.png
//       --script-arg output=btn.psd 圆角底图.png
// 可选参数: cap=切片宽(默认 图高*0.32) fontSize=字号(默认 图高*0.28) pad=边距(默认 图高*0.25)
//           maxWidth=按钮宽上限(触发自动缩字号) font=字体名 color=文字颜色

var doc = app.activeDocument;
var text = patchy.args.text || "开始游戏";
var font = patchy.args.font || "FZLTHPro Global";

// 1. 底图层 = 第一个非文字层
var bg = doc.layers[0];
for (var i = 0; i < doc.layers.length; i++) {
    if (!doc.layers[i].isText) { bg = doc.layers[i]; break; }
}
if (bg.isText) throw new Error("文档里没有位图底图层");

// 2. 读底图像素 (RGBA8)
var src = bg.getPixels();
if (!src.width || !src.height) throw new Error("底图层没有像素");
var W = src.width, H = src.height;
var sdata = new Uint8Array(src.data);

// 3. 参数默认值按图高推导 (大尺寸 2x 素材自适应)
var H0 = patchy.args.cap ? 0 : 0; // 占位, 实际推导在下面
var capW = Number(patchy.args.cap || Math.round(H * 0.32));
var fontSize = Number(patchy.args.fontSize || Math.round(H * 0.28));
var pad = Number(patchy.args.pad || Math.round(H * 0.25));
var maxW = Number(patchy.args.maxWidth || 0);
var color = patchy.args.color || "#1a1a1a";
var strokeColor = patchy.args.strokeColor || "";
var strokeWidth = Number(patchy.args.strokeWidth || 6);

// 4. 加文字层并量宽
var tl = doc.addTextLayer(text, { font: font, size: fontSize, color: color, x: 10, y: 10 });
function rect(r) { return { x: r.x, y: r.y, w: r.width, h: r.height }; }
var tb = rect(tl.bounds);

// 5. autoFit: 超过 maxWidth 按比例缩字号
if (maxW > 0 && tb.w > maxW) {
    fontSize = Math.floor(fontSize * maxW / tb.w);
    tl.setTextRuns([{ text: text, font: font, size: fontSize, color: color }]);
    tb = rect(tl.bounds);
}

// 6. 目标按钮宽 = 文字宽 + 左右边距
var targetW = Math.ceil(tb.w + pad * 2);

// 7. 三切片: 切片宽上限保护
if (capW * 2 >= Math.min(W, targetW)) capW = Math.floor(Math.min(W, targetW) / 3);

var out = new Uint8Array(targetW * H * 4);
function copyColumn(dx, sx) {
    var sBase = sx * 4, dBase = dx * 4;
    for (var y = 0; y < H; y++) {
        var si = y * W * 4 + sBase;
        var di = y * targetW * 4 + dBase;
        out[di] = sdata[si];
        out[di + 1] = sdata[si + 1];
        out[di + 2] = sdata[si + 2];
        out[di + 3] = sdata[si + 3];
    }
}
// 左角固定, 右角固定, 中间按比例采样拉伸
for (var x = 0; x < capW; x++) copyColumn(x, x);
var srcMid = W - 2 * capW, dstMid = targetW - 2 * capW;
for (var xr = 0; xr < capW; xr++) copyColumn(targetW - capW + xr, W - capW + xr);
for (var xm = 0; xm < dstMid; xm++) {
    var sm = capW + Math.min(srcMid - 1, Math.floor(xm * srcMid / dstMid));
    copyColumn(capW + xm, sm);
}

// 8. 写回底图层, 画布收紧到按钮 (左上角锚定, 底图在 0,0)
bg.setPixels({ x: src.x, y: src.y, width: targetW, height: H, data: out.buffer });
doc.resizeCanvas(targetW, H, { anchor: "topLeft" });

// 9. 文字居中
tb = rect(tl.bounds);
tl.x += doc.width / 2 - (tb.x + tb.w / 2);
tl.y += doc.height / 2 - (tb.y + tb.h / 2);

// 9.5 文字描边: 必须在文字定位之后取字形轮廓, 画在文字层下方独立图层 (外侧一半为可见描边)
var strokeInfo = null;
if (strokeColor) {
    var strokeLayer = doc.addLayer("文字描边");
    // 移到文字层下方 (图层自下而上: 底图 0, 描边 1, 文字 2)
    doc.moveLayers([strokeLayer], { parentId: null, index: 1 });
    var wp = tl.createWorkPath();
    var outline = wp.getPath();
    strokeLayer.strokePath(outline, {
        tool: "brush", color: strokeColor,
        size: Math.round(strokeWidth * 2), softness: 0, opacity: 100
    });
    wp.remove();
    strokeInfo = { color: strokeColor, width: strokeWidth };
}

// 10. 导出
if (patchy.args.preview) doc.exportAs(patchy.args.preview);
if (patchy.args.output) doc.exportAs(patchy.args.output);

console.log(JSON.stringify({
    text: text, font: font, fontSize: fontSize, color: color,
    stroke: strokeInfo,
    srcImage: { w: W, h: H },
    capW: capW,
    textW: Math.ceil(tb.w),
    buttonW: targetW,
    finalCanvas: { w: doc.width, h: doc.height },
    preview: patchy.args.preview || null, output: patchy.args.output || null
}, null, 2));
