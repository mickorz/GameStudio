var doc = app.activeDocument;
var report = [];
for (var i = 0; i < doc.layers.length; i++) {
    var L = doc.layers[i];
    var b = L.bounds;
    var hasInk = true;
    var px = null;
    if (!L.isGroup) {
        px = L.getPixels();
        hasInk = px.width > 0;
    }
    report.push({
        name: L.name,
        type: L.isText ? "text" : (L.isGroup ? "group" : "pixel"),
        visible: L.visible,
        bounds: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) },
        hasPixels: hasInk,
        text: L.isText ? L.text : undefined
    });
}
console.log(JSON.stringify(report, null, 2));
