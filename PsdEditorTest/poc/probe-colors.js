var doc = app.activeDocument;
var px = doc.layers[0].getPixels();
var d = new Uint8Array(px.data);
function sample(x, y) {
    var i = (y * px.width + x) * 4;
    return "#" + [d[i], d[i+1], d[i+2]].map(function(v){return ("0"+v.toString(16)).slice(-2);}).join("");
}
console.log(JSON.stringify({
    左上: sample(5, 5), 右上: sample(px.width-6, 5),
    左下: sample(5, px.height-6), 右下: sample(px.width-6, px.height-6),
    中心: sample(Math.floor(px.width/2), Math.floor(px.height/2)),
    中上: sample(Math.floor(px.width/2), 5)
}, null, 2));
