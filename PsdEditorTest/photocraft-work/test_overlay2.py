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

PTS = [(86,55),(129,55),(86,83),(129,83),(172,83),(250,60),(37,92),(250,50)]
def px(tag):
    out = []
    for (x,y) in PTS:
        out.append(hexc(cmd('document.pixel', {"x": x, "y": y})))
    print(tag, ' '.join(out), flush=True)

req('doc.open', {"path": '按钮-测试.psd'})
px('orig             ')

def test(tag, c4, c6, blend='Color'):
    req('doc.open', {"path": '按钮-测试.psd'})
    cmd('layer.layerStyle.colorOverlay', {"layer": '图层 38', "color": c4, "opacity": 100, "blend": blend})
    if c6:
        cmd('layer.layerStyle.colorOverlay', {"layer": '图层 89 拷贝', "color": c6, "opacity": 100, "blend": blend})
    px(tag + ' ')
    req('doc.save', {"path": f"_t_ov_{tag}.png", "format": "png"})
    req('doc.close', {})

test('A_0a6be0', '#0A6BE0', '#0A6BE0')
test('B_005fd9', '#005FD9', '#005FD9')
test('C_1a78f0', '#1A78F0', '#1A78F0')
test('D_53aafc', '#53AAFC', '#53AAFC')

try:
    p.stdin.close()
except Exception:
    pass
