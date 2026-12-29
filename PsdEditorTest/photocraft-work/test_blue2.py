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

def s3effects():
    insp = cmd('document.inspect')
    for l in insp['layers']:
        for c in l.get('children', []):
            if c['name'] == S3:
                return c.get('effects')
    return None

# ---------- C: hue/saturation adjustment layer ----------
for hue, tag in ((-170, 'C190'), (-167, 'C193')):
    req('doc.open', {"path": src})
    cmd('layer.select', {"layer": '按钮_2'})
    try:
        print('C', tag, json.dumps(cmd('layer.newAdjustmentLayer.hueSaturation', {"hue": hue, "saturation": 0, "lightness": 0}), ensure_ascii=False)[:300])
        req('doc.save', {"path": f"_variant_blue_{tag}.png", "format": "png"})
    except Exception as e:
        print('ERR C', tag, e)
    req('doc.close', {})

# ---------- D: layer style edits in place ----------
req('doc.open', {"path": src})
cmd('shape.edit', {"layer": S3, "fill": "#3486F9"})
cmd('shape.edit', {"layer": S2, "fill": "#155DC3"})
cmd('shape.edit', {"layer": S5, "fill": "#2578ED"})
print('D dropShadow modify ->', json.dumps(cmd('layer.layerStyle.dropShadow', {"layer": S3, "color": "#2575E4"}), ensure_ascii=False)[:300])
cmd('layer.select', {"layer": S3})
print('D innerShadow modify ->', json.dumps(cmd('layer.layerStyle.innerShadow', {"color": "#8DBCFF"}), ensure_ascii=False)[:300])
print('D bevel modify ->', json.dumps(cmd('layer.layerStyle.bevelEmboss', {"layer": S3, "highlightColor": "#3589FF"}), ensure_ascii=False)[:300])
print('D s3 effects after:', json.dumps(s3effects(), ensure_ascii=False))
req('doc.save', {"path": "_variant_blue_D1.png", "format": "png"})

print('D colorOverlay p4 ->', json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P4, "color": "#3B82F6", "opacity": 100, "blend": "Color"}), ensure_ascii=False)[:300])
print('D colorOverlay p6 ->', json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P6, "color": "#3B82F6", "opacity": 100, "blend": "Color"}), ensure_ascii=False)[:300])
req('doc.save', {"path": "_variant_blue_D2.png", "format": "png"})

insp = cmd('document.inspect')
for l in insp['layers']:
    for c in l.get('children', []):
        print('  ', c['name'], 'effects=', json.dumps(c.get('effects'), ensure_ascii=False)[:300])
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
