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

PTS = [(86,55),(129,55),(86,83),(129,83),(172,83),(172,111),(250,60),(37,92)]
def px(tag):
    out = []
    for (x,y) in PTS:
        out.append(hexc(cmd('document.pixel', {"x": x, "y": y})))
    print(tag, ' '.join(out))

req('doc.open', {"path": '按钮-测试.psd'})
px('orig      ')
cmd('layer.select', {"layer": '图层 38'})
print('yellows+160:', json.dumps(cmd('image.adjustments.hueSaturation', {"yellows": {"hue": 160, "saturation": 0, "lightness": 0}}), ensure_ascii=False)[:200])
px('after yel ')
print('reds+180:', json.dumps(cmd('image.adjustments.hueSaturation', {"reds": {"hue": 180, "saturation": 0, "lightness": 0}}), ensure_ascii=False)[:200])
px('after red ')
req('doc.save', {"path": "_t_ranges.png", "format": "png"})
req('doc.close', {})

# colorize test
req('doc.open', {"path": '按钮-测试.psd'})
cmd('layer.select', {"layer": '图层 38'})
print('colorize 205:', json.dumps(cmd('image.adjustments.hueSaturation', {"colorize": True, "hue": 205, "saturation": 88, "lightness": 0}), ensure_ascii=False)[:200])
px('after col ')
req('doc.save', {"path": "_t_colorize.png", "format": "png"})
req('doc.close', {})

# p6 test
req('doc.open', {"path": '按钮-测试.psd'})
cmd('layer.select', {"layer": '图层 89 拷贝'})
print('p6 reds-160:', json.dumps(cmd('image.adjustments.hueSaturation', {"reds": {"hue": -160, "saturation": 0, "lightness": 0}}), ensure_ascii=False)[:200])
print('p6 yellows+158:', json.dumps(cmd('image.adjustments.hueSaturation', {"yellows": {"hue": 158, "saturation": 0, "lightness": 0}}), ensure_ascii=False)[:200])
px('after p6  ')
req('doc.save', {"path": "_t_p6.png", "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
