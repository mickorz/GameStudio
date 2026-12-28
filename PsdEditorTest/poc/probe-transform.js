// 探针: transform matrix 的坐标基准是画布还是图层本地
var doc = app.activeDocument;
var shape = doc.findLayer("B8 shape");
console.log("before: " + JSON.stringify(shape.bounds));
// 纯放大 2 倍, 平移为 0
shape.transform({ matrix: [2, 0, 0, 1, 0, 0] });
console.log("after scale2 origin0: " + JSON.stringify(shape.bounds));
