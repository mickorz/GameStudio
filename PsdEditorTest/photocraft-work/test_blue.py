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

req('doc.open', {"path": src})
for nm in (S2, S3, S5):
    print(nm, json.dumps(cmd('shape.info', {"layer": nm}), ensure_ascii=False)[:800])

print('--- shape.edit s3 fill blue')
print(json.dumps(cmd('shape.edit', {"layer": S3, "fill": "#3486F9"}), ensure_ascii=False)[:600])
print('--- shape.edit s2 fill blue')
print(json.dumps(cmd('shape.edit', {"layer": S2, "fill": "#155DC3"}), ensure_ascii=False)[:600])
print('--- shape.edit s5 fill blue')
print(json.dumps(cmd('shape.edit', {"layer": S5, "fill": "#2578ED"}), ensure_ascii=False)[:600])

print('--- dropShadow modify')
try:
    print(json.dumps(cmd('layer.layerStyle.dropShadow', {"layer": S3, "add": True, "color": "#2575E4"}), ensure_ascii=False)[:600])
except Exception as e:
    print('ERR', e)
print('--- innerShadow modify')
try:
    print(json.dumps(cmd('layer.select', {"layer": S3}), ensure_ascii=False)[:300])
    print(json.dumps(cmd('layer.layerStyle.innerShadow', {"add": True, "color": "#8DBCFF"}), ensure_ascii=False)[:600])
except Exception as e:
    print('ERR', e)
print('--- bevelEmboss modify')
try:
    print(json.dumps(cmd('layer.layerStyle.bevelEmboss', {"layer": S3, "add": True, "highlightColor": "#3589FF"}), ensure_ascii=False)[:600])
except Exception as e:
    print('ERR', e)

req('doc.save', {"path": "_variant_blue_v1.png", "format": "png"})
print('saved blue_v1')

# inspect effects summary
insp = cmd('document.inspect')
for l in insp['layers']:
    for c in l.get('children', []):
        if c['name'] == S3:
            print('s3 effects now:', json.dumps(c.get('effects'), ensure_ascii=False))

# v2: add color overlay on p4 p6 on top of v1
try:
    print('--- colorOverlay p4')
    print(json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P4, "color": "#3B82F6", "opacity": 100, "blend": "Color", "add": True}), ensure_ascii=False)[:500])
    print('--- colorOverlay p6')
    print(json.dumps(cmd('layer.layerStyle.colorOverlay', {"layer": P6, "color": "#3B82F6", "opacity": 100, "blend": "Color", "add": True}), ensure_ascii=False)[:500])
    req('doc.save', {"path": "_variant_blue_v2.png", "format": "png"})
except Exception as e:
    print('ERR v2', e)

try:
    p.stdin.close()
except Exception:
    pass
