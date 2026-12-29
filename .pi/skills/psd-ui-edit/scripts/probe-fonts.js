// 字体探测: 列出 Patchy 可用字体中的方正/兰亭相关家族, 确认用户字体加载成功
// 用法: PATCHY_USER_FONTS_DIR=<字体目录> patchy --headless --run-script probe-fonts.js --script-output out.txt

var fonts = app.listFonts();
var hits = [];
for (var i = 0; i < fonts.length; i++) {
    var f = fonts[i].family;
    if (/FZ|LTH|LanTing|兰亭|Global/i.test(f)) {
        hits.push({
            family: f,
            styles: fonts[i].styles,
            writingSystems: fonts[i].writingSystems
        });
    }
}

console.log(JSON.stringify({
    totalFamilies: fonts.length,
    fzhits: hits,
    // 顺带确认常见 CJK 系统字体在不在
    cjkCheck: (function () {
        var names = [];
        for (var j = 0; j < fonts.length; j++) {
            if (/YaHei|SimSun|DengXian|Noto Sans SC|Noto Sans CJK/i.test(fonts[j].family)) {
                names.push(fonts[j].family);
            }
        }
        return names;
    })()
}, null, 2));
