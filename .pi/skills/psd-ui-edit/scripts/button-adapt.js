// P3 最小验证: 按钮背景根据文字宽度自适应, 文字居中, 导出透明 PNG
// 策略: 优先 updateShape 重设几何 (圆角原样保留); 原始 path 形状则重建为 live 圆角矩形
// 用法: PATCHY_USER_FONTS_DIR=<字体目录> patchy --headless --run-script button-adapt.js
//       --script-output out.txt --script-arg text=开始游戏 --script-arg preview=btn.png
//       --script-arg output=btn.psd [--script-arg maxWidth=400] [--script-arg pad=28]
//       [--script-arg radius=12] 输入.psd

var doc = app.activeDocument;
var text = patchy.args.text || "开始游戏";
var font = patchy.args.font || "FZLTHPro Global";
var fontSize = Number(patchy.args.fontSize || 24);
var pad = Number(patchy.args.pad || 28);
var maxW = Number(patchy.args.maxWidth || 400);
var radius = Number(patchy.args.radius || 12);
var shapeName = patchy.args.shape || "B8 shape";

function rect(r) { return { x: r.x, y: r.y, w: r.width, h: r.height }; }

// 1. 定位按钮形状层, 隐藏其余非文字层 (导出透明背景)
var shape = doc.findLayer(shapeName);
if (!shape) throw new Error("未找到按钮形状层: " + shapeName);
for (var i = 0; i < doc.layers.length; i++) {
    var L = doc.layers[i];
    if (L !== shape && !L.isText) L.visible = false;
}

// 2. 确保按钮是 live 形状: 有实时几何直接用; 原始 path 则重建圆角矩形并继承填充
var st = shape.getShape();
var geo = (st && st.liveShapes && st.liveShapes.length) ? st.liveShapes[0].geometry : null;
var rebuilt = false;
if (!geo) {
    var sb0 = rect(shape.bounds);
    var fill = st && st.fill ? st.fill : "#4a90d9";
    shape.remove();
    shape = doc.addShape(shapeName, {
        type: "roundedRectangle",
        x: sb0.x, y: sb0.y, width: sb0.w, height: sb0.h, radius: radius
    }, { fill: fill });
    geo = shape.getShape().liveShapes[0].geometry;
    rebuilt = true;
}

// 3. 添加文字层
var tl = doc.addTextLayer(text, { font: font, size: fontSize, x: 10, y: 10 });

// 4. 量宽, 超过最大宽度则按比例缩小字号 (autoFit)
var tb = rect(tl.bounds);
if (tb.w > maxW) {
    fontSize = Math.floor(fontSize * maxW / tb.w);
    tl.setTextRuns([{ text: text, font: font, size: fontSize }]);
    tb = rect(tl.bounds);
}

// 5. 目标按钮宽 = 文字宽 + 左右内边距, 高度不变
var sb = rect(shape.bounds);
var targetW = Math.ceil(tb.w + pad * 2);
var shapeH = sb.h;

// 6. 重设矢量几何: 只改 x 与 width, 圆角半径等参数原样保留
var isPrim = (geo.type === "rectangle" || geo.type === "roundedRectangle" || geo.type === "ellipse");
if (!isPrim) throw new Error("不支持的几何类型: " + geo.type);
var newGeo = {
    type: geo.type,
    x: doc.width / 2 - targetW / 2, y: sb.y,
    width: targetW, height: geo.height
};
if (geo.radius !== undefined) newGeo.radius = geo.radius;
if (geo.radii !== undefined) newGeo.radii = geo.radii;
shape.updateShape({ geometry: newGeo });

// 7. 文字居中到形状中心
sb = rect(shape.bounds);
tb = rect(tl.bounds);
tl.x += sb.x + sb.w / 2 - (tb.x + tb.w / 2);
tl.y += sb.y + sb.h / 2 - (tb.y + tb.h / 2);

// 8. 画布收紧到按钮, trim 兜底
doc.resizeCanvas(targetW, Math.round(shapeH), { anchor: "center" });
doc.trim({ basedOn: "transparent" });

// 9. 导出
if (patchy.args.preview) doc.exportAs(patchy.args.preview);
if (patchy.args.output) doc.exportAs(patchy.args.output);

console.log(JSON.stringify({
    text: text, font: font, fontSize: fontSize,
    geoType: geo.type, geoRadius: geo.radius || geo.radii || null,
    rebuilt: rebuilt,
    textW: Math.ceil(tb.w),
    buttonW: targetW, buttonH: Math.round(shapeH),
    finalCanvas: { w: doc.width, h: doc.height },
    preview: patchy.args.preview || null, output: patchy.args.output || null
}, null, 2));
