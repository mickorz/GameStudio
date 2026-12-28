// 引擎级确认: 读回 PSD, 检查文字图层实际渲染字体
var doc = app.activeDocument;
function firstText(layers) {
    for (var i = 0; i < layers.length; i++) {
        if (layers[i].isText) return layers[i];
        if (layers[i].isGroup) { var f = firstText(layers[i].children); if (f) return f; }
    }
    return null;
}
var layer = firstText(doc.layers);
console.log(JSON.stringify({
    text: layer.text,
    storedFont: layer.textFont,
    resolved: layer.resolvedTextFonts()
}, null, 2));
