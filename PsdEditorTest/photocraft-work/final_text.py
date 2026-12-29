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

req('doc.open', {"path": '文字测试-1.psd'})
for lid in (3, 2):
    r = cmd('type.edit', {"layer": lid, "text": "青龙七对"})
    print('edit', lid, json.dumps(r, ensure_ascii=False)[:160])
    info = cmd('type.info', {"layer": lid})
    print('  ->', info.get('text'), 'bounds', info.get('bounds'), 'lines', [(l.get('x1'), l.get('start'), l.get('end')) for l in info.get('lines', [])])
insp = cmd('document.inspect')
for l in insp['layers']:
    for c in l.get('children', []):
        print('LAYER', c['id'], c['name'], c.get('text'))
req('doc.save', {"path": '文字测试-青龙七对.psd'})
req('doc.save', {"path": '文字测试-青龙七对.png', "format": "png"})
req('doc.close', {})
try:
    p.stdin.close()
except Exception:
    pass
print('TEXT DONE')
