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

def hexc(v):
    a = v[3] if len(v) > 3 else 1.0
    return '#%02x%02x%02x/a%.2f' % (max(0, min(255, round(v[0]*255))), max(0, min(255, round(v[1]*255))), max(0, min(255, round(v[2]*255))), a)

S2, S3, S5 = '圆角矩形 3', '圆角矩形 3 拷贝', '形状 2 拷贝 3'
P4, P6 = '图层 38', '图层 89 拷贝'

req('doc.open', {"path": '按钮-测试.psd'})

print('shape s3', json.dumps(cmd('shape.edit', {"layer": S3, "fill": "#53AAFC"}), ensure_ascii=False)[:120])
print('shape s2', json.dumps(cmd('shape.edit', {"layer": S2, "fill": "#1A64BA"}), ensure_ascii=False)[:120])
print('shape s5', json.dumps(cmd('shape.edit', {"layer": S5, "fill": "#2F8CEC"}), ensure_ascii=False)[:120])

print('s3 dropShadow', json.dumps(cmd('layer.layerStyle.dropShadow', {"layer": S3, "color": "#1F6FCC"}), ensure_ascii=False)[:120])
cmd('layer.select', {"layer": S3})
print('s3 innerShadow', json.dumps(cmd('layer.layerStyle.innerShadow', {"color": "#B9E1FF"}), ensure_ascii=False)[:120])
print('s3 bevel', json.dumps(cmd('layer.layerStyle.bevelEmboss', {"layer": S3, "highlightColor": "#9BD3FF"}), ensure_ascii=False)[:120])

cmd('layer.select', {"layer": P4})
print('p4 darken', json.dumps(cmd('image.adjustments.hueSaturation', {"hue": 0, "saturation": 0, "lightness": -10}), ensure_ascii=False)[:120])
print('p4 overlay', json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P4, "color": "#53AAFC", "opacity": 100, "blend": "Color"}), ensure_ascii=False)[:120])
print('p6 overlay', json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P6, "color": "#53AAFC", "opacity": 100, "blend": "Color"}), ensure_ascii=False)[:120])

insp = cmd('document.inspect')
for l in insp['layers']:
    for c in l.get('children', []):
        print('LAYER', c['name'], 'effects=', json.dumps(c.get('effects'), ensure_ascii=False))

pts = [(86,55),(129,55),(86,83),(129,83),(172,83),(240,50),(45,80),(50,90),(60,105),(250,98),(150,103),(45,70),(61,68)]
print('PIX', ' '.join(hexc(cmd('document.pixel', {"x": x, "y": y})) for x, y in pts))

req('doc.save', {"path": '按钮-测试-蓝色.psd'})
req('doc.save', {"path": '按钮-蓝色.png', "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
print('FINAL2 DONE')
