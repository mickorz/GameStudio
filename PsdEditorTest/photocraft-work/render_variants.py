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
L = {
    'p6': '图层 89 拷贝',
    's5': '形状 2 拷贝 3',
    'p4': '图层 38',
    's3': '圆角矩形 3 拷贝',
    's2': '圆角矩形 3',
}

def render(name, hide=(), show=None, edits=None):
    req('doc.open', {"path": src})
    for key, lname in L.items():
        vis = True
        if key in hide:
            vis = False
        if show is not None and key not in show:
            vis = False
        cmd('layer.setProps', {"layer": lname, "visible": vis})
    if edits:
        for c, prm in edits:
            print(name, c, json.dumps(cmd(c, prm), ensure_ascii=False)[:400])
    out = f'_variant_{name}.png'
    req('doc.save', {"path": out, "format": "png"})
    req('doc.close', {})
    print('rendered', out, flush=True)

try:
    render('no6', hide=('p6',))
    render('no4', hide=('p4',))
    render('no5', hide=('s5',))
    render('no2', hide=('s2',))
    render('no3', hide=('s3',))
    render('only3', show=('s3',))
    render('only2', show=('s2',))
    render('only4', show=('p4',))
    render('only6', show=('p6',))
    render('only5', show=('s5',))
    render('blue_fill3', edits=[('layer.fill.solidColor.set', {"layer": L['s3'], "color": "#3377ff"})])
finally:
    try:
        p.stdin.close()
    except Exception:
        pass
