// P1 最小验证: headless 打开 PSD, 递归列出全部图层, 输出 JSON
// 用法: patchy --headless --run-script list-layers.js --script-output out.txt input.psd

function layerInfo(layer) {
    var info = {
        name: layer.name,
        type: layer.isGroup ? "group" : (layer.isText ? "text" : (layer.isShape ? "shape" : (layer.isSmartObject ? "smartObject" : "pixel"))),
        visible: layer.visible,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        bounds: layer.bounds
    };
    if (layer.isText) {
        info.text = layer.text;
        info.textFont = layer.textFont;
        // 每个 run 的字体/字号/颜色, 验证样式信息可读
        info.runs = [];
        var runs = layer.textRuns;
        for (var i = 0; i < runs.length; i++) {
            info.runs.push({
                text: runs[i].text,
                font: runs[i].font,
                style: runs[i].style,
                size: runs[i].size,
                color: runs[i].color,
                bold: runs[i].bold
            });
        }
    }
    if (layer.isGroup) {
        info.children = [];
        var kids = layer.children;
        for (var j = 0; j < kids.length; j++) {
            info.children.push(layerInfo(kids[j]));
        }
    }
    return info;
}

var doc = app.activeDocument;
var result = {
    file: doc.title,
    width: doc.width,
    height: doc.height,
    layerCount: doc.layers.length,
    layers: []
};

for (var i = 0; i < doc.layers.length; i++) {
    result.layers.push(layerInfo(doc.layers[i]));
}

console.log(JSON.stringify(result, null, 2));
