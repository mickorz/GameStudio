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

S3 = '圆角矩形 3 拷贝'
req('doc.open', {"path": '按钮-测试.psd'})

ds = {"layer": S3, "enabled": True, "color": "#1F6FCC", "opacity": 100, "blend": "normal",
      "angle": 90, "useGlobalLight": False, "distance": 1, "spread": 0, "size": 0,
      "contour": "Linear", "antiAlias": False, "noise": 0, "knocksOut": True}
try:
    print('dropShadow:', json.dumps(cmd('layer.layerStyle.dropShadow', ds), ensure_ascii=False)[:300])
except Exception as e:
    print('ERR dropShadow', e)

cmd('layer.select', {"layer": S3})
ins = {"enabled": True, "color": "#B9E1FF", "opacity": 66, "blend": "normal",
       "angle": 90, "distance": 2, "choke": 0, "size": 0,
       "contour": "Linear", "antiAlias": False, "noise": 0}
try:
    print('innerShadow:', json.dumps(cmd('layer.layerStyle.innerShadow', ins), ensure_ascii=False)[:300])
except Exception as e:
    print('ERR innerShadow', e)

bev = {"layer": S3, "enabled": True, "style": "inner", "technique": "smooth",
       "highlightBlend": "screen", "highlightColor": "#9BD3FF", "highlightOpacity": 98,
       "shadowBlend": "multiply", "shadowColor": "#000000", "shadowOpacity": 0,
       "depth": 126, "direction": "up", "size": 1, "soften": 0,
       "angle": 90, "altitude": 30, "useGlobalLight": True}
try:
    print('bevelEmboss:', json.dumps(cmd('layer.layerStyle.bevelEmboss', bev), ensure_ascii=False)[:300])
except Exception as e:
    print('ERR bevelEmboss', e)

req('doc.save', {"path": '_t_eff.psd'})
req('doc.save', {"path": '_t_eff.png', "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
print('EFF TEST DONE')
