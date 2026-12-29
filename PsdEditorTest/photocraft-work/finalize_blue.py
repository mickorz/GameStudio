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

req('doc.open', {"path": src})
cmd('layer.select', {"layer": '按钮_2'})
print(json.dumps(cmd('layer.newAdjustmentLayer.hueSaturation', {"hue": -168, "saturation": 10, "lightness": 0, "name": "蓝色按钮-色相饱和度"}), ensure_ascii=False))
req('doc.save', {"path": '按钮-测试-蓝色.psd'})
req('doc.save', {"path": '按钮-蓝色.png', "format": "png"})
req('doc.close', {})

try:
    p.stdin.close()
except Exception:
    pass
print('FINAL DONE')
