import subprocess, json, sys, os

os.chdir('/root/photocraft-work')
cli = '/usr/bin/photocraft-cli'
p = subprocess.Popen([cli, 'serve', '--automation-read-root', '/root/photocraft-work', '--automation-write-root', '/root/photocraft-work'],
                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding='utf-8', bufsize=1)
counter = 0

def req(method, params=None):
    global counter
    counter += 1
    obj = {"id": counter, "method": method}
    if params is not None:
        obj["params"] = params
    p.stdin.write(json.dumps(obj, ensure_ascii=False) + '\n')
    p.stdin.flush()
    while True:
        line = p.stdout.readline()
        if not line:
            raise RuntimeError('EOF')
        try:
            r = json.loads(line)
        except Exception:
            continue
        if r.get('id') == counter:
            if not r.get('ok', False):
                raise RuntimeError(f'{method} failed: {r}')
            return r.get('result')

def cmd(command, params=None):
    return req('engine.execute', {"command": command, "params": params or {}})

src = '按钮-测试.psd'
S2, S3, S5 = '圆角矩形 3', '圆角矩形 3 拷贝', '形状 2 拷贝 3'
P4, P6 = '图层 38', '图层 89 拷贝'

def style_edits(overlay_color, overlay_blend, s2fill="#155DC3"):
    cmd('shape.edit', {"layer": S3, "fill": "#3486F9"})
    cmd('shape.edit', {"layer": S2, "fill": s2fill})
    cmd('shape.edit', {"layer": S5, "fill": "#2578ED"})
    cmd('layer.layerStyle.dropShadow', {"layer": S3, "color": "#2575E4"})
    cmd('layer.select', {"layer": S3})
    cmd('layer.layerStyle.innerShadow', {"color": "#8DBCFF"})
    cmd('layer.layerStyle.bevelEmboss', {"layer": S3, "highlightColor": "#3589FF"})
    cmd('layer.layerStyle.colorOverlay', {"layer": P4, "color": overlay_color, "opacity": 100, "blend": overlay_blend})
    cmd('layer.layerStyle.colorOverlay', {"layer": P6, "color": overlay_color, "opacity": 100, "blend": overlay_blend})

# D3: Hue blend
req('doc.open', {"path": src})
style_edits("#3B82F6", "Hue")
req('doc.save', {"path": "_variant_blue_D3.png", "format": "png"})
req('doc.close', {})

# D4: Color blend, deeper blue, base #1E63CC
req('doc.open', {"path": src})
style_edits("#2F6FE0", "Color", "#1E63CC")
req('doc.save', {"path": "_variant_blue_D4.png", "format": "png"})
req('doc.close', {})

# E: adjustment layer hue -168 sat +10
req('doc.open', {"path": src})
cmd('layer.select', {"layer": '按钮_2'})
cmd('layer.newAdjustmentLayer.hueSaturation', {"hue": -168, "saturation": 10, "lightness": 0})
req('doc.save', {"path": "_variant_blue_E.png", "format": "png"})
req('doc.close', {})

# F: try image.adjustments on pixel layer only (should affect only that layer) - skip

try:
    p.stdin.close()
except Exception:
    pass
