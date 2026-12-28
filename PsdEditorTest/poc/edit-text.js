// P2 最小验证: 修改文字图层, 验证字体样式保留, 导出 PNG 和 PSD 副本
// 用法: patchy --headless --run-script edit-text.js --script-output out.txt
//       --script-arg text=开始游戏 --script-arg preview=button.png --script-arg output=button.psd input.psd

function findFirstTextLayer(layers) {
    for (var i = 0; i < layers.length; i++) {
        if (layers[i].isText) return layers[i];
        if (layers[i].isGroup) {
            var found = findFirstTextLayer(layers[i].children);
            if (found) return found;
        }
    }
    return null;
}

var doc = app.activeDocument;
var layer = findFirstTextLayer(doc.layers);

if (!layer) {
    throw new Error("文档中没有文字图层");
}

var before = layer.textRuns;
var beforeSummary = [];
for (var i = 0; i < before.length; i++) {
    beforeSummary.push({ text: before[i].text, font: before[i].font, style: before[i].style, size: before[i].size, color: before[i].color });
}

// 修改文字, 触发原生文字重渲染; 指定 font 时用 setTextRuns 显式换字体 (CJK 场景)
var newText = patchy.args.text || "开始游戏";
if (patchy.args.font) {
    layer.setTextRuns([{ text: newText, font: patchy.args.font }]);
} else {
    layer.text = newText;
}

// 改后样式: 应继承原第一个字符的格式 (字体/字号/颜色不变)
var after = layer.textRuns;
var afterSummary = [];
for (var j = 0; j < after.length; j++) {
    afterSummary.push({ text: after[j].text, font: after[j].font, style: after[j].style, size: after[j].size, color: after[j].color });
}

var result = {
    layerName: layer.name,
    before: { text: beforeSummary.map(function (r) { return r.text; }).join(""), runs: beforeSummary },
    after: { text: layer.text, runs: afterSummary },
    fontPreserved: beforeSummary.length > 0 && afterSummary.length > 0 &&
        beforeSummary[0].font === afterSummary[0].font &&
        beforeSummary[0].size === afterSummary[0].size
};

// 导出 PNG 预览 (不动文档自身) 和可编辑 PSD 副本
if (patchy.args.preview) {
    doc.exportAs(patchy.args.preview);
    result.preview = patchy.args.preview;
}
if (patchy.args.output) {
    doc.exportAs(patchy.args.output);
    result.output = patchy.args.output;
}

console.log(JSON.stringify(result, null, 2));
