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

P4 = [(86,55),(129,55),(86,83),(129,83),(172,83)]
P6 = [(240,50),(243,60),(240,75),(45,80),(50,90),(45,100),(60,105),(100,102),(200,100)]
def px(tag, pts):
    out = []
    for (x,y) in pts:
        out.append(hexc(cmd('document.pixel', {"x": x, "y": y})))
    print(tag, ' '.join(out), flush=True)

req('doc.open', {"path": '按钮-测试.psd'})
px('orig p4: ', P4)
px('orig p6: ', P6)

for d in (-8, -12, -16, -20):
    req('doc.open', {"path": '按钮-测试.psd'})
    cmd('layer.select', {"layer": '图层 38'})
    cmd('image.adjustments.hueSaturation', {"hue": 0, "saturation": 0, "lightness": d})
    cmd('layer.layerStyle.colorOverlay', {"layer": '图层 38', "color": "#53AAFC", "opacity": 100, "blend": "Color"})
    px(f'p4 L{d}: ', P4)
    req('doc.save', {"path": f"_t_p4_L{d}.png", "format": "png"})
    req('doc.close', {})

# p6 only overlay to see effect at p6 points
req('doc.open', {"path": '按钮-测试.psd'})
cmd('layer.layerStyle.colorOverlay', {"layer": '图层 89 拷贝', "color": "#53AAFC", "opacity": 100, "blend": "Color"})
px('p6 ov:  ', P6)
req('doc.save', {"path": "_t_p6ov.png", "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
