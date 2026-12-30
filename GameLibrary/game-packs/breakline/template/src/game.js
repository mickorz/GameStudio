import { sound, burst } from './core/impact.js'

import { channel, shift } from './world/channel.js'

import { run, types, typeAt, letGo, sample, rank, goalsAt, season, recordFlight, badgeTotal } from './core/trials.js'

import { icons, short } from './world/pudong.js'

import { views, quay, oldRoofs } from './world/world.js'

import { takeoff, create, press, step, release } from './core/flight.js'

import { view } from './render/view.js'

import { all, starts, aim, zone, block, districts, cells, clamp } from './world/world.js'

const $ = (s) => document.getElementById(s),
  standalone = !0

const put = (id, s) => {
  $(id).textContent !== s && ($(id).textContent = s)
}

const secs = (ms) => (ms * 0.001).toFixed(2),
  v = view($('main'))

let g = create(),
  ai = !1,
  live = standalone,
  muted = !1,
  paused = !1,
  control = !1

let storage,
  book = {},
  t = 0,
  last = 0,
  acc = 0,
  duration = 0,
  offset = 0,
  castOffset = 0,
  autoTap = 0

let target,
  ready = !1,
  zoom = -1,
  forecastAt = 0,
  tilesOpen = !1,
  targetAt = 0,
  keys = new Set(),
  pointers = new Map(),
  regions = new Set(),
  recorded = !1,
  top = 0,
  right = 0,
  bot = 0

try {
  storage = localStorage
  book = JSON.parse(storage?.getItem('breakline.shanghai.4') || '{}') || {}
} catch {}

// Different city topology and swing rules: retain legacy records separately, never misplace an old roof.
if (book.classic == null) {
  try {
    const classic = JSON.parse(
      storage?.getItem('breakline.shanghai.3') ||
        storage?.getItem('breakline.crimson.2') ||
        storage?.getItem('breakline.v1') ||
        '{}',
    )
    book.classic = classic.best || classic.classic || 0
    !book.tiles && Array.isArray(classic.tiles) && (book.tiles = classic.tiles)
    book.mute = book.mute ?? classic.mute
    book.noMarkers = book.noMarkers ?? classic.noMarkers
  } catch {}
}

let explored = new Set(book.tiles || [])

if (standalone && book.city === 4) {
  const old = book.homeId != null ? all.find((a) => a.id === book.homeId && a.top) : oldRoofs[book.roof]
  const home = book.quay
    ? quay
    : (views[book.view] ?? (old?.top && !old.replaced ? old : old?.top ? takeoff(old.x, old.z) : null))
  if (home) {
    g = create(
      !book.quay && book.view == null && home === old && Number.isFinite(book.launchDir)
        ? {
            ...home,
            launchDir: book.launchDir,
          }
        : home,
    )
    book.homeId = home.id
    book.roof = home.idx
  }
}

book.best = book.best || 0

book.local = book.local || {}

const log = (book.skills ??= {
  pb: {},
  won: [],
  week: 0,
  trophies: 0,
})

standalone && location.hash === '#river' && (g = create(quay))

let trial = run(g.home),
  skills = !1,
  showTrial = g.home.view != null || (standalone && !!book.focus),
  upgraded = !1,
  cycle = season()

const totalStars = (districts.length + icons.length) * 3

const stars = (id, value = log.pb[id] || 0) => '★'.repeat(rank(id, value)) + '☆'.repeat(3 - rank(id, value))

function challengeText() {
  let [name, unit, , how] = types[trial.type],
    value = Math.floor(trial.value),
    best = log.pb[trial.id] || 0
  return name + ' ' + stars(trial.id, value) + ' · ' + value + unit + '  纪录 ' + best + unit + '。' + how + '。'
}

function persistTrial() {
  if (!ai && control && !offset && trial && trial.value > 0) {
    upgraded = recordFlight(log, trial, cycle) || upgraded
    save()
  }
}

function save() {
  if (!ai) {
    try {
      book.tiles = [...explored]
      storage?.setItem('breakline.shanghai.4', JSON.stringify(book))
    } catch {}
  }
}

let audio,
  master,
  interfaceBus,
  wind,
  filter,
  shared = !1

function signal(name) {
  if (!ai && live && !document.hidden) {
    burst(name)
    muted || sound(audio, interfaceBus, name)
  }
}

document.addEventListener(
  'click',
  (e) => {
    const b = e.target.closest('button')
    if (!b || ai || !live) {
      return
    }
    b.id !== 'sound' && enableAudio()
    const key = b.id
    key !== 'sound' && ['missions', 'visit', 'switch', 'markers'].includes(key) && signal('tab')
  },
  !0,
)

function volume() {
  interfaceBus &&
    interfaceBus.gain.setTargetAtTime(
      muted || !live || ai || document.hidden ? 0 : 0.78,
      audio.currentTime,
      0.012,
    )
  master &&
    master.gain.setTargetAtTime(
      muted || !live || paused || ai || document.hidden ? 0 : 0.65,
      audio.currentTime,
      0.02,
    )
  put('sound', muted ? '声音关' : '声音开')
}

function enableAudio(prepare = !1) {
  if (!muted && !ai && live) {
    try {
      if (!audio) {
        audio = new AudioContext({
          latencyHint: 'interactive',
        })
        prepare && !shared && audio.state === 'running' && audio.suspend().catch(() => {})
        master = audio.createGain()
        master.connect(audio.destination)
        interfaceBus = audio.createGain()
        interfaceBus.connect(audio.destination)
        let buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate),
          samples = buffer.getChannelData(0)
        for (let i = 0; i < samples.length; i++) {
          samples[i] = Math.random() * 2 - 1
        }
        let src = audio.createBufferSource()
        src.buffer = buffer
        src.loop = !0
        wind = audio.createGain()
        wind.gain.value = 0
        filter = audio.createBiquadFilter()
        filter.frequency.value = 440
        src.connect(filter)
        filter.connect(wind)
        wind.connect(master)
        src.start()
      }
      prepare || shared || audio.state === 'running' || audio.resume().catch(() => {})
      volume()
    } catch {}
  }
}

function begin() {
  if (!ai && !control && g.phase !== 'over') {
    control = !0
    offset = g.age
    castOffset = g.chain
    duration = 0
    g.meters = 0
    g.blocks.clear()
    g.path = []
    regions.clear()
  }
}

function clear() {
  pointers.clear()
  keys.clear()
  autoTap = 0
  g.steer = 0
  g.dive = !1
}

function reset(a = g.home, focus = !1) {
  ai || signal('new')
  persistTrial()
  let keep = showTrial && a === g.home
  clear()
  g = create(a)
  trial = run(a)
  cycle = season()
  upgraded = !1
  showTrial = keep || focus || a.view != null
  rendered = -1
  forecastAt = 0
  if (!ai && standalone) {
    book.city = 4
    book.quay = !!a.quay
    book.focus = showTrial
    book.roof = a.idx
    book.homeId = a.id
    book.launchDir = a.launchDir
    book.view = a.view
    save()
  }
  duration = offset = castOffset = acc = 0
  recorded = control = paused = !1
  targetAt = 0
  target = null
  $('mapShade').hidden = !0
  volume()
  last = performance.now()
}

function finish() {
  if (!control || recorded || ai) {
    return
  }
  persistTrial()
  recorded = !0
  const pb = duration > book.best
  book.best = Math.max(book.best, duration)
  book.runs = (book.runs || 0) + 1
  let q = zone(g.home.x, g.home.z)
  book.local[q] = Math.max(book.local[q] || 0, duration)
  book.tracks = [
    ...(book.tracks || []).slice(-4),
    g.path.filter((p, i) => i % Math.max(2, Math.ceil(g.path.length / 280)) === 0),
  ]
  save()
  panel(!0, pb)
}

let tour = !1

$('river').onclick = () => reset(quay)

$('missions').onclick = () => {
  skills = !skills
  tour = !1
  tilesOpen = !1
  zoom = -1
  route()
  fitPanel()
}

$('visit').onclick = () => {
  tour = !tour
  skills = !1
  tilesOpen = !1
  zoom = -1
  route()
}

$('switch').onclick = () => {
  tour = skills = !1
  zoom >= 0 ? (zoom = -1) : (tilesOpen = !tilesOpen)
  route()
}

$('grid').onclick = (e) => {
  if (!tilesOpen || zoom < 0) {
    return
  }
  const rect = $('grid').getBoundingClientRect()
  const i = clamp(Math.floor(((e.clientX - rect.x) / rect.width) * 4), 0, 3) + (zoom % 5) * 4
  const j = clamp(Math.floor(((e.clientY - rect.y) / rect.height) * 4), 0, 3) + Math.floor(zoom / 5) * 4
  reset(takeoff(i * 400 - 3800, j * 400 - 3800))
}

let mapBase

function atlas() {
  if (mapBase) {
    return mapBase
  }
  mapBase = document.createElement('canvas')
  mapBase.width = 1680
  mapBase.height = 1200
  const c = mapBase.getContext('2d')
  c.scale(2, 2)
  c.fillStyle = '#151928'
  c.fillRect(0, 0, 840, 600)
  c.beginPath()
  for (const side of [-1, 1]) {
    for (let i = 0; i < channel.length; i++) {
      const p = channel[side < 0 ? i : channel.length - 1 - i],
        a = shift(p, p.r * side)
      c.lineTo((a.x + 4000) * 0.105, (a.z + 4000) * 0.075)
    }
  }
  c.closePath()
  c.fillStyle = '#207e9b'
  c.fill()
  c.lineWidth = 0.82
  c.strokeStyle = '#bbdfea9a'
  c.stroke()
  for (const m of icons) {
    c.beginPath()
    c.arc((m.x + 4000) * 0.105, (m.z + 4000) * 0.075, 4, 0, 6.284)
    c.fillStyle = '#ffe6a3'
    c.fill()
  }
  for (let k of cells) {
    for (let a of k.pieces) {
      if (!a.decor && a.base === 0) {
        c.fillStyle = k.q === 3 || k.q === 6 ? '#593940' : k.q === 7 ? '#31545c' : '#3c405a'
        c.fillRect((a.x0 + 4000) * 0.105, (a.z0 + 4000) * 0.075, a.w * 0.105, a.d * 0.075)
      }
    }
  }
  return mapBase
}

function route() {
  put('missions', skills ? '返回城区' : '飞行挑战')
  $('missions').setAttribute('aria-pressed', String(skills))
  $('visit').setAttribute('aria-pressed', String(tour))
  put('visit', tour ? '返回城区' : '上海地标')
  $('places').classList.toggle('tour', tour || skills)
  $('places').classList.toggle('skills', skills)
  put('switch', zoom >= 0 ? '返回全城' : tilesOpen ? '全区屋顶' : '街区选点')
  put(
    'summary',
    tour ? '临楼起跳' : zoom >= 0 ? districts[zoom] + ' · 点格起跳' : tilesOpen ? '选择城区' : '选择起点',
  )
  $('places').hidden = zoom >= 0
  let c = $('grid').getContext('2d')
  c.save()
  if (zoom >= 0) {
    c.scale(5, 5)
    c.translate((-zoom % 5) * 168, 120 * -Math.floor(zoom / 5))
  }
  c.drawImage(atlas(), 0, 0, 840, 600)
  const X = (x) => (x + 4000) * 0.105,
    Z = (z) => (z + 4000) * 0.075
  if (tilesOpen) {
    c.fillStyle = '#09192760'
    c.fillRect(0, 0, 840, 600)
    for (let k = 0; k < 400; k++) {
      c.strokeStyle = '#ffffff36'
      c.lineWidth = 1.6
      c.strokeRect((k % 20) * 42 + 1, Math.floor(k / 20) * 30 + 1, 40, 28)
      if (!explored.has(k)) {
        c.fillStyle = '#e8f6ff66'
        c.fillRect((k % 20) * 42 + 20, Math.floor(k / 20) * 30 + 14, 2, 2)
      }
    }
  }
  c.fillStyle = tilesOpen ? '#74c4dda9' : '#73c7db65'
  for (let b of explored) {
    c.fillRect((b % 20) * 42, Math.floor(b / 20) * 30, 41, 29)
  }
  const trail = (path, col, w) => {
    c.lineWidth = w
    c.strokeStyle = col
    c.beginPath()
    for (let [x, z] of path) {
      c.lineTo(X(x), Z(z))
    }
    c.stroke()
  }
  for (let path of book.tracks || []) {
    trail(path, '#92d9e8aa', 3)
  }
  trail(g.path, '#ffb862', 5)
  c.fillStyle = '#ffbf65'
  c.beginPath()
  c.arc(X(g.x), Z(g.z), 7, 0, 7)
  c.fill()
  c.restore()
  if (zoom >= 0) {
    c.textAlign = 'center'
    c.font = '600 32px Arial'
    for (let k = 0; k < 16; k++) {
      let i = (k % 4) + (zoom % 5) * 4,
        j = Math.floor(k / 4) + Math.floor(zoom / 5) * 4,
        b = i + j * 20
      c.fillStyle = explored.has(b) ? '#ffffff' : '#a8bdcc'
      c.fillText(String.fromCharCode(65 + j) + (i + 1), (k % 4) * 210 + 105, Math.floor(k / 4) * 150 + 87)
    }
    put('help', '浅蓝色标出已到访街区。点任意一格，从附近屋顶重新起跳。')
  } else {
    put(
      'help',
      tilesOpen
        ? '选择一区放大查看 16 个街区。浅蓝色标出已经飞过的范围。'
        : g.phase === 'over'
          ? '身体上摆时松手，越过楼角再按住抓索。小菱形预告下一处抓点。'
          : '按住挂索，上摆松开，再按换索。左右拖动转向。落到屋顶或街面都会结束本次计时。',
    )
  }
  $('places').replaceChildren()
  if (tour || skills) {
    put('help', '从地标旁的屋顶起跳。按住第一索，沿外墙上摆，再松手换向。')
    if (skills) {
      let pair = [cycle.first, cycle.second]
        .map((i) => types[i][0] + (cycle.week === log.week && log.won.includes(i) ? '✓' : ''))
        .join('、')
      put(
        'help',
        '本周 · ' +
          pair +
          ' 各得两星赢奖杯。已获 ' +
          log.trophies +
          ' 杯 · ' +
          badgeTotal(log) +
          '/' +
          totalStars +
          ' ★',
      )
    }
    for (let m of icons) {
      let button = document.createElement('button')
      button.id = (skills ? 'task' : 'visit') + m.key
      const line = [
        'M13 54Q17 24 14 6L24 4Q29 20 30 54ZM14 52Q33 27 17 6',
        'M6 54V42H9V31H12V23H15V15H18V10H22V15H25V23H28V31H31V42H34V54ZM20 1V10M11 34H29M13 26H27M9 45H31',
        'M9 54L12 4H28L31 54ZM15 8H25L23 16H17Z',
        'M8 54L18 42V25H22V42L32 54M20 1V17M20 17a4 4 0 1 1 0 8a4 4 0 1 1 0-8M20 37a6 6 0 1 1 0 12a6 6 0 1 1 0-12',
        'M7 54L10 4Q20 17 30 4L33 54ZM14 8L13 53M26 8L27 53M20 12V54',
        'M5 54L8 20L14 10V1M26 1V10L32 20L35 54ZM14 10L26 10M9 22H31',
        'M2 47V35H38V47ZM2 24a10 10 0 1 1 0 .1M23 28a7 7 0 1 1 0 .1M12 14V34M30 21V35',
        'M1 13H39L32 31H8ZM4 19H36M6 25H34M10 31V48H16V31M24 31V48H30V31M3 48H37',
        'M2 54V27H12V12H28V27H38V54ZM20 1V12M20 14a5 5 0 1 1 0 10a5 5 0 1 1 0-10M12 33V51M20 33V51M28 33V51',
        'M1 49V24H39V49ZM9 24Q10 8 20 8Q30 8 31 24M20 1V8M11 27V47M17 27V47M23 27V47M29 27V47',
        'M4 54V23H8V17H12L20 3L28 17H32V23H36V54ZM8 23H32M11 27V50M20 27V50M29 27V50',
        'M1 21Q20 11 39 21Q37 34 29 38H11Q3 34 1 21ZM2 24H38M10 39V44H30V39',
      ][m.key]
      button.innerHTML =
        '<svg viewBox="0 0 40 56"><path d="' + line + '"/></svg><b>' + m.name + '</b><small>' + m.h + ' m</small>'
      button.querySelector('b').textContent =
        m.key === 11 ? '世博文化中心' : m.key === 6 ? '国际会议中心' : m.name
      button.title = m.name
      if (skills) {
        const n = 25 + m.key,
          skill = types[typeAt(n)]
        button.classList.toggle('weekly', cycle.first === typeAt(n) || cycle.second === typeAt(n))
        button.querySelector('b').textContent = skill[0]
        button.querySelector('small').textContent =
          ['中心', '金茂', '环球', '明珠', '白玉兰', '世茂', '会议', '艺术宫', '海关', '汇丰', '和平', '世博'][
            m.key
          ] +
          ' ' +
          stars(n)
        button.title = skill[3]
      }
      button.onclick = () => reset(views[m.key])
      $('places').append(button)
    }
    fitPanel()
  } else {
    for (let [i, name] of districts.entries()) {
      let el = document.createElement('button')
      el.id = 'area' + i
      el.title = types[typeAt(i)][0] + ' · ' + types[typeAt(i)][3]
      el.innerHTML = name + '<small>' + (tilesOpen ? Math.round(starts[i].y) + ' m' : stars(i)) + '</small>'
      el.setAttribute('aria-current', String(i === zone(g.x, g.z)))
      el.onclick = () => {
        if (tilesOpen) {
          zoom = i
          route()
          fitPanel()
        } else {
          reset(starts[i], !0)
        }
      }
      $('places').append(el)
    }
  }
}

function panel(result = !1, pb = !1) {
  if (!result && !paused) {
    paused = !0
    clear()
    volume()
  }
  $('mapShade').hidden = !1
  $('panel').dataset.pb = pb ? 'yes' : 'no'
  signal(result ? (pb ? 'record' : 'land') : 'menu')
  $('panel').scrollTop = 0
  put('subtitle', result ? (pb ? '个人新纪录' : '飞越陆家嘴  /  本次滞空') : '飞越陆家嘴  /  CINDY')
  put('headline', result ? g.reason : '自由探索')
  $('numbers').innerHTML = [
    [secs(duration) + ' s', '滞空'],
    [Math.floor(g.meters) + ' m', '距离'],
    [g.chain - castOffset, '挂索'],
    [explored.size + '/400', '探索街区'],
  ]
    .map(([n, s]) => '<div><b>' + n + '</b><small>' + s + '</small></div>')
    .join('')
  skills = tour = tilesOpen = !1
  zoom = -1
  route()
  put(
    'help',
    result
      ? g.chain - castOffset < 2
        ? '上摆时松手。再按换索，白色菱形预告下一根索的方向。'
        : '松手后仍可用方向杆转弯。低处提前挂索，留足回升距离。'
      : '按住挂索，回升时松手，再按换索。左右拖动转向，保持滞空。屋顶和街面都会结束本次计时。',
  )
  put(
    'help',
    result || showTrial
      ? offset
        ? '接手飞行只计滞空。原地重试，从屋顶起跳挑战星章。'
        : (upgraded ? '新星章！' : '') + challengeText()
      : '选择城区或地标，挑战飞行技巧。已获 ' + badgeTotal(log) + ' / ' + totalStars + ' ★。',
  )
  $('action').replaceChildren()
  function btn(id, txt, fn, main) {
    let b = document.createElement('button')
    b.id = id
    b.textContent = txt
    b.onclick = fn
    main && (b.className = 'go')
    $('action').append(b)
  }
  result || btn('resume', '继续', resume, !0)
  btn('repeat', '原地重试', () => reset(g.home), result)
  ;(result || g.phase === 'air') && btn('nearby', '附近屋顶', () => reset(takeoff(g.x, g.z)))
  let q = zone(g.home.x, g.home.z),
    bestQ = Object.keys(book.local).find((k) => book.local[k] === book.best)
  put(
    'record',
    '个人最佳 ' +
      secs(book.best) +
      ' s' +
      (bestQ != null ? ' · ' + districts[bestQ] : '') +
      '\n起跳区 ' +
      districts[q] +
      ' · ' +
      (book.local[q] ? secs(book.local[q]) + ' s' : '暂无纪录') +
      (book.classic ? '\n旧版纪录 ' + secs(book.classic) + ' s' : ''),
  )
  $('markers').hidden = !0
  fitPanel()
}

function fitPanel() {
  if ($('mapShade').hidden) {
    return
  }
  const panel = $('panel')
  panel.classList.remove('compact')
  ;(panel.scrollHeight > panel.clientHeight + 1 || innerHeight <= 430) && panel.classList.add('compact')
  panel.scrollTop = 0
}

new ResizeObserver(fitPanel).observe($('mapShade'))

function resume() {
  if (paused) {
    paused = !1
    signal('back')
    clear()
    $('mapShade').hidden = !0
    last = performance.now()
    volume()
  }
}

$('map').onclick = $('pause').onclick = () => {
  !ai && live && g.phase !== 'over' && panel()
}

$('sound').onclick = () => {
  muted = !muted
  enableAudio()
  volume()
  muted || signal('tab')
  if (standalone) {
    book.mute = muted
    save()
  }
}

standalone && (muted = !!book.mute)

function joy() {
  let rot = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'))
  let hook = keys.has('Space') || keys.has('KeyE') || autoTap > 0,
    dive = keys.has('KeyQ') || keys.has('KeyS') || keys.has('ArrowDown')
  for (let p of pointers.values()) {
    if (p.id === 'dive') {
      dive = !0
    } else {
      p.id === 'hook' && (hook = !0)
      ;(Math.abs(p.dx) > 0.02 || p.id === 'steer') && (rot = p.dx)
    }
  }
  g.steer = rot
  g.dive = dive
  if (hook && !g.held) {
    begin()
    press(g)
  }
  if (!hook && g.held && g.age < 0.14 && g.hook && g.chain === 1) {
    autoTap = 0.36 - g.age
  } else if (!hook && g.held) {
    letGo(trial, g)
    g.hook && signal('throw')
    release(g)
  }
}

function allowed() {
  return live && !ai && !paused && g.phase !== 'over'
}

function interact() {
  enableAudio()
}

addEventListener('pointerdown', (e) => {
  if (!allowed() || e.target.closest('button,#panel') || e.button !== 0) {
    return
  }
  e.preventDefault()
  interact()
  let id = e.target.closest('#steer,#dive')?.id || 'hook'
  let b = $('steer').getBoundingClientRect(),
    origin = id === 'steer' ? b.left + b.width / 2 : e.clientX
  pointers.set(e.pointerId, {
    id,
    origin,
    dx: clamp((e.clientX - origin) / 42, -1, 1),
  })
  try {
    e.target.setPointerCapture(e.pointerId)
  } catch {}
  joy()
})

addEventListener('pointermove', (e) => {
  let p = pointers.get(e.pointerId)
  if (!p) {
    return
  }
  let dx = e.clientX - p.origin,
    r = p.id === 'steer' ? 40 : Math.min(120, innerWidth * 0.19)
  p.dx = clamp((dx - Math.sign(dx) * Math.min(6, Math.abs(dx))) / r, -1, 1)
  Math.abs(dx) > r + 6 && p.id === 'hook' && (p.origin = e.clientX - Math.sign(dx) * (r + 6))
})

for (let e of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  addEventListener(e, (m) => {
    pointers.delete(m.pointerId) && allowed() && joy()
  })
}

addEventListener('contextmenu', (e) => e.preventDefault())

addEventListener('keydown', (e) => {
  if (!(!live || ai || e.ctrlKey || e.altKey || e.metaKey)) {
    if (!['Escape', 'KeyM', 'KeyP'].includes(e.code) || e.repeat || g.phase === 'over') {
      if ((e.code !== 'KeyR' && (g.phase !== 'over' || e.code !== 'Space')) || e.repeat) {
        if (
          allowed() &&
          ['KeyA', 'KeyD', 'KeyS', 'KeyQ', 'KeyE', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(
            e.code,
          )
        ) {
          e.preventDefault()
          if (!e.repeat) {
            interact()
            keys.add(e.code)
            joy()
          }
        }
      } else {
        e.preventDefault()
        reset()
      }
    } else {
      paused ? resume() : panel()
    }
  }
})

addEventListener('keyup', (e) => {
  keys.delete(e.code) && allowed() && joy()
})

addEventListener('blur', () => {
  clear()
  allowed() && control && panel()
})

addEventListener('resize', () => v.resize())

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clear()
    save()
    allowed() && control && panel()
  }
  last = performance.now()
  volume()
})

function tick() {
  if (ai) {
    g.age % 1.92 < 1.6 ? g.held || press(g) : g.held && release(g)
  } else {
    autoTap -= 1 / 120
    joy()
    if (!control && g.phase === 'air') {
      return
    }
  }
  step(g, 1 / 120)
  duration = Math.round(1000 * (g.age - offset))
  if (ai) {
    ;(g.age > 10.8 || g.phase === 'over') && reset(starts[12])
  } else if (control) {
    let previousRank = rank(trial.id, trial.value)
    offset || sample(trial, g)
    if (rank(trial.id, trial.value) > previousRank) {
      persistTrial()
      showTrial && signal('rank')
    }
    let tile = block(g.x, g.z)
    if (!explored.has(tile)) {
      explored.add(tile)
      save()
    }
    regions.add(zone(g.x, g.z))
    if (g.cue > 0.21 && !g.hook?.sounded && g.hook && g.age - (g.lastPulse || -1) > 0.19) {
      g.lastPulse = g.age
      g.hook.sounded = !0
      signal('grab')
    }
    g.phase === 'over' && finish()
  }
}

let forecastGrip = -1,
  forecastDive = !1,
  forecastIntent = 0

function anticipate() {
  if (g.phase !== 'air') {
    g.risk = null
    g.second = null
    return
  }
  let grip = g.hook?.idx ?? -1
  if (
    t < forecastAt &&
    grip === forecastGrip &&
    g.dive === forecastDive &&
    Math.abs(g.steer - forecastIntent) < 0.28
  ) {
    return
  }
  forecastGrip = grip
  forecastDive = g.dive
  forecastIntent = g.steer
  forecastAt = t + 0.092
  g.risk = null
  g.second = null
  // Estimate the next 1.4 seconds with current input. No state is committed.
  let ghost = {
    ...g,
    hook: g.hook && {
      ...g.hook,
    },
    path: {
      length: 1 / 0,
    },
  }
  for (let i = 0; i < 168; i++) {
    step(ghost, 1 / 120)
    if (ghost.phase === 'over') {
      g.risk = {
        roof: ghost.reason === '屋顶着陆',
        water: ghost.reason === '落水',
        at: g.age + (i + 1) / 120,
      }
      break
    }
    if (i === 30 && g.hook && g.hook.time > 0.58) {
      let next = aim(ghost)
      next && next.id !== g.hook.id && (g.second = next)
    }
  }
}

// The objective may wrap. Cache the actual readout bounds, not per-frame layout reads.
let readRight = 0,
  readBottom = 0

function sizeReadout() {
  let r = $('read').getBoundingClientRect()
  readRight = r.right + 25
  readBottom = r.bottom + 22
}

new ResizeObserver(sizeReadout).observe($('read'))

function draw(dt) {
  anticipate()
  v.draw(g, t, dt)
  let flying = g.phase === 'air',
    idle = g.phase === 'roof',
    rise = !!(g.hook && g.v > 6 && g.hook.force > 20 && g.hook.time > 0.5)
  $('read').classList.toggle('standby', idle && !ai && !control)
  $('quest').hidden = ai || !showTrial
  if (showTrial && !ai) {
    let [name, unit, , how] = types[trial.type],
      current = Math.floor(trial.value),
      goals = goalsAt(trial.id)
    let star = rank(trial.id, current)
    $('quest').classList.toggle('won', star === 3)
    put(
      'quest',
      idle
        ? name + ' · ' + how
        : name + ' ' + current + (star === 3 ? '' : ' / ' + goals[star]) + unit + '  ' + stars(trial.id, current),
    )
  }
  $('ui').hidden = paused || g.phase === 'over'
  $('control').hidden = $('nav').hidden = ai
  put('watch', (duration / 1000).toFixed(2).padStart(5, '0'))
  put('info', Math.floor(g.meters) + ' m   /   ' + Math.max(0, g.chain - castOffset) + ' 索')
  put(
    'course',
    idle
      ? '个人最佳 ' + secs(book.best) + ' s'
      : Math.round(g.y) +
          ' m  ' +
          (g.v < -1 ? '↓' : g.v > 1 ? '↑' : '·') +
          '  ' +
          Math.round(Math.hypot(g.speed, g.v) * 3.6) +
          ' km/h',
  )
  put(
    'compass',
    ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][((Math.round((g.yaw / Math.PI) * 4) % 8) + 8) % 8],
  )
  put(
    'district',
    idle && g.home.quay ? '黄浦江' : idle && g.home.view != null ? short[g.home.view] : districts[zone(g.x, g.z)],
  )
  $('hint').hidden = ai || control
  put('keys', innerWidth > 670 ? '空格 / 鼠标挂索　 A D 转向　 S 俯冲　 M 地图' : '横拖转向，再按换索')
  if (t >= targetAt && !g.hook) {
    target = aim(g)
    targetAt = t + (idle ? 0.1 : 0.094)
  }
  let p = v.project(g.hook || target),
    m = $('mark')
  m.hidden = !p || paused || g.phase === 'over'
  if (p) {
    let x = clamp(p[0], 33, innerWidth - right - 54)
    let low = Math.max(
      top + (x < 182 ? (innerWidth > 670 ? 166 : 141) : innerWidth <= 670 ? 118 : 92),
      x < readRight ? readBottom : 0,
    )
    let y = clamp(p[1], low, Math.max(low, innerHeight - bot - 114))
    m.className = (y > p[1] ? 'edge ' : '') + (g.hook ? 'locked' : '')
    let anchor = g.hook || target
    m.dataset.distance =
      !g.hook || g.hook.time < 0.55
        ? Math.round(Math.hypot(anchor.x - g.x, anchor.y - g.y, anchor.z - g.z)) + ' m'
        : ''
    m.style.left = x + 'px'
    m.style.top = y + 'px'
  }
  let second = v.project(g.second),
    spot = $('nextPoint')
  spot.hidden =
    ai ||
    !second ||
    !!g.risk ||
    second[0] < 24 ||
    second[0] > innerWidth - right - 25 ||
    second[1] < Math.max(top + 119, second[0] < readRight ? readBottom : 0) ||
    second[1] > innerHeight - bot - 130
  if (!spot.hidden) {
    spot.style.left = second[0] + 'px'
    spot.style.top = second[1] + 'px'
  }
  let guide = $('castGuide')
  guide.hidden = paused || !idle || !p || ai || m.hidden
  if (!guide.hidden) {
    let a = v.project({
      x: g.x + target.side * 0.26 * Math.cos(g.yaw),
      y: g.y + 0.39,
      z: g.z + target.side * 0.26 * Math.sin(g.yaw),
    })
    let dx = parseFloat(m.style.left) - a[0],
      dy = parseFloat(m.style.top) - a[1]
    guide.style.cssText =
      'left:' +
      a[0] +
      'px;top:' +
      a[1] +
      'px;width:' +
      Math.max(0, Math.hypot(dx, dy) - 15) +
      'px;transform:rotate(' +
      Math.atan2(dy, dx) +
      'rad)'
  }
  $('knob').style.transform = 'translateX(' + g.steer * (innerWidth > 450 ? 34 : 24) + 'px)'
  $('hook').className = idle
    ? 'idle'
    : g.spent && g.held
      ? 'cut'
      : g.held && !g.hook
        ? 'seeking'
        : g.hook
          ? 'active ' + (rise ? 'fire' : '')
          : ''
  g.hook && $('pullArc').setAttribute('stroke-dashoffset', Math.max(0, 100 - Math.round(g.hook.time * 67)))
  put('hookText', rise ? '松手' : g.hook ? '牵引' : g.held && g.spent ? '松开' : g.held ? '寻锚' : '按住')
  let cue =
    g.held && g.spent
      ? '已脱索 · 松开再按'
      : g.wall > 0
        ? '沿墙转向'
        : g.hook?.low && g.hook.y < g.y
          ? '保持牵引，下摆蓄力'
          : rise
            ? '上摆 · 松手抛飞'
            : g.held && !g.hook
              ? '寻找高处锚点'
              : !g.held && g.v < -9 && target
                ? '按住挂索'
                : ''
  g.hook && all[g.hook.idx].icon != null && !cue && (cue = icons[all[g.hook.idx].icon].name + ' · 牵引')
  if (g.risk) {
    let sec = Math.max(0.1, g.risk.at - g.age)
    let how = g.dive
      ? '停止俯冲'
      : g.risk.roof && sec < 0.81 && !g.hook
        ? '侧转并挂索'
        : g.hook
          ? g.risk.roof && g.hook.time < 1.42
            ? '转向避开'
            : '松开再挂'
          : g.held && g.spent
            ? '松开再按'
            : g.held
              ? '转向找锚'
              : '按住挂索'
    cue = (g.risk.roof ? '屋顶' : g.risk.water ? '落水' : '着地') + '  ' + sec.toFixed(1) + ' s · ' + how
  }
  $('cue').className = g.risk ? 'warning' : ''
  $('cue').hidden = !cue || ai || !flying || !control
  put('cue', cue)
  if (wind) {
    wind.gain.setTargetAtTime(flying && !paused ? 0.06 + 0.002 * g.speed : 0, audio.currentTime, 0.07)
    filter.frequency.setTargetAtTime(280 + g.speed * 12 + Math.abs(g.v) * 9, audio.currentTime, 0.09)
  }
}

let frozen = !1,
  slow = 0,
  samples = 0,
  rendered = 0,
  lastFrame = 0,
  quality = 1,
  prevChange = 0

function loop(now) {
  requestAnimationFrame(loop)
  if (now - lastFrame < 12.4) {
    return
  }
  lastFrame = now
  let dt = Math.min(0.092, Math.max(0, now - last) * 0.001)
  last = now
  if (!frozen && live && !document.hidden && !paused && g.phase !== 'over') {
    t += dt
    acc += dt
    while (acc >= 1 / 120 && g.phase !== 'over') {
      acc -= 1 / 120
      tick()
    }
    if (!(g.phase === 'roof' && t - rendered < 0.034) || g.steer) {
      rendered = t
      draw(dt)
      if (g.phase === 'air') {
        slow += dt > 0.03 ? 1 : 0
        if (++samples >= 45) {
          let next = slow > 10 ? Math.max(0.64, quality - 0.16) : slow < 2 ? Math.min(1, quality + 0.08) : quality
          if (Math.abs(next - quality) > 0.035 && now - prevChange > 3500) {
            quality = next
            v.resize(quality)
            prevChange = now
          }
          samples = slow = 0
        }
      }
    }
  }
}

volume()

const loaded =
  document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise((resolve) =>
        addEventListener('load', resolve, {
          once: !0,
        }),
      )

const programs = v.prepare(g)

standalone && !muted && enableAudio(!0)

Promise.allSettled([programs, loaded]).then(() => {
  draw(0.01)
  requestAnimationFrame(() => {
    ready = !0
    last = performance.now()
    requestAnimationFrame(loop)
  })
})
