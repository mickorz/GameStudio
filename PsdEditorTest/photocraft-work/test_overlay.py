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
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(c*255))) for c in v[:3])

PTS = [(86,55),(129,55),(86,83),(129,83),(172,83)]
def px(tag):
    out = []
    for (x,y) in PTS:
        out.append(hexc(cmd('document.pixel', {"x": x, "y": y})))
    print(tag, ' '.join(out), flush=True)

req('doc.open', {"path": '按钮-测试.psd'})
px('orig              ')

def test(tag, overlay_color, blend, opacity=100):
    req('doc.open', {"path": '按钮-测试.psd'})
    cmd('layer.layerStyle.colorOverlay', {"layer": '图层 38', "color": overlay_color, "opacity": opacity, "blend": blend})
    px(tag + ' ')
    req('doc.save', {"path": f"_t_ov_{tag}.png", "format": "png"})
    req('doc.close', {})

test('color_53aafc', '#53AAFC', 'Color')
test('hue_53aafc', '#53AAFC', 'Hue')
test('color_2a7fe8', '#2A7FE8', 'Color')
test('hue_2a7fe8', '#2A7FE8', 'Hue')
test('norm70_53aafc', '#53AAFC', 'Normal', 70)
test('norm50_53aafc', '#53AAFC', 'Normal', 50)

# colorize
req('doc.open', {"path": '按钮-测试.psd'})
cmd('layer.select', {"layer": '图层 38'})
print('colorize:', json.dumps(cmd('image.adjustments.hueSaturation', {"colorize": True, "hue": -155, "saturation": 88, "lightness": 0}), ensure_ascii=False)[:200])
px('colorize205       ')
req('doc.save', {"path": "_t_colorize205.png", "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
