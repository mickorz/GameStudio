import { tr } from './ui/text.js'
import { scorebook } from './ui/scorebook.js'
import { Runner, circuit, names, clamp } from './core/course.js'
import { interfaceSound } from './audio/earcon.js'
import { score } from './ui/score.js'
import { soundscape } from './audio/soundscape.js'
import { display } from './render/view.js'
const $ = (id) => document.getElementById(id),
  show = (id, on) => ($(id).hidden = !on)
const dir = {
  daily: 'M3 6H21V21H3ZM3 10H21M7 3V7M17 3V7M8 15H11M15 15H16',
  guide: 'M2 5L8 3L16 6L22 4V19L16 21L8 18L2 20ZM8 3V18M16 6V21',
  up: 'M3 14L12 5L21 14M12 6V21',
  left: 'M13 3L4 12L13 21M5 12H22',
  right: 'M11 3L20 12L11 21M19 12H2',
  down: 'M3 10L12 19L21 10M12 18V3',
  ok: 'M3 12L9 18L21 5',
  pause: 'M8 5V19M16 5V19',
  sound: 'M3 9H7L13 4V20L7 15H3ZM17 8Q20 12 17 16M20 5Q25 12 20 19',
  mute: 'M3 9H7L13 4V20L7 15H3ZM17 9L22 15M17 15L22 9',
  play: 'M6 4L19 12L6 20Z',
}
function icon(name) {
  const node = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag)
  const svg = node('svg'),
    path = node('path')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 24 24')
  path.setAttribute('d', dir[name])
  svg.append(path)
  return svg
}
function el(tag, cls, ...nodes) {
  const item = document.createElement(tag)
  item.className = cls
  item.append(...nodes)
  return item
}
function glyph([k, text, cls = '', count, extra]) {
  const item = el('b', cls, icon(k), text)
  if (count != null) item.append(el('span', 'yield', el('i', 'core'), String(count)))
  if (extra === 'arrow') item.append(icon('right'))
  if (extra === 'gauge') item.append(el('i', 'gauge'))
  return item
}
const running = true,
  human = true
const safe = (key, d) => {
  try {
    return JSON.parse(board.storage.getItem(key)) ?? d
  } catch {
    return d
  }
}
const store = (key, v) => {
  try {
    board.storage.setItem(key, JSON.stringify(v))
  } catch {}
}
const key = 'run2046.endless',
  board = scorebook()
let events = safe(key + '.log', []),
  session = Math.random().toString(36).slice(2),
  seq = 0,
  run = 0,
  attempt = 0,
  prior = null
let ui,
  foley,
  ctx,
  track,
  muted = safe(key + '.mute', safe('run2046.v1', {})?.mute || false)
const live = () => running && human && !document.hidden
const audible = () => !muted && live()
let master
function unlock() {
  if (!audible()) return
  try {
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.connect(ctx.destination)
      foley = soundscape(ctx, master)
      ui = interfaceSound(ctx, master)
      track = score(ctx, master)
    }
    master.gain.value = 1
    foley.switchOn(state === 'run')
    if (ctx.state === 'suspended') ctx.resume()?.catch(() => {})
  } catch {}
}
function silence() {
  track?.stop()
  foley?.switchOn(false)
  if (master) master.gain.value = 0
  ctx?.suspend()?.catch(() => {})
}
function tone(hz, d = 0.1, vol = 0.043, end = hz, type = 'sine', delay = 0) {
  if (!ctx || !audible()) return
  let start = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(hz, start)
  osc.frequency.exponentialRampToValueAtTime(end, start + d)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.linearRampToValueAtTime(vol, start + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, start + d)
  osc.connect(g).connect(master)
  osc.start(start)
  osc.stop(start + d + 0.01)
}
function note(a) {
  a.forEach((h, i) => tone(h, 0.23, 0.05, h, 'triangle', i * 0.077))
}
function music() {
  if (state !== 'run' || !ctx || !audible()) return
  foley.move(r)
  track.tick(r)
}
const t = circuit(0),
  view = display($('world'), false)
let r,
  state = 'boot',
  stamp = 0,
  gesture = null,
  last = performance.now(),
  cue = '',
  clock = 0
view.reset(t)
function log(type, data = '') {
  const e = {
    id: session + '-' + ++seq,
    session,
    run,
    attempt,
    prior,
    build: BUILD,
    lap: type === 'pass' && data === 4 ? r.lap : r.lap + 1,
    part: type === 'pass' ? data : r.idx + 1,
    m: r.distance,
    seconds: +r.clock.toFixed(3),
    at: Date.now(),
    type,
    data,
  }
  if (!events.some((o) => o.id === e.id)) events.push(e)
  if (events.length > 650) events.splice(0, events.length - 650)
  store(key + '.log', events)
}
const district = () => tr(['port', 'dock', 'sky', 'hub'][r.idx])
const lap = () => tr('lap', { n: r.lap + 1 })
function localize() {
  for (const id of ['rank', 'guide', 'again']) $(id).textContent = tr(id)
  $('unit').textContent = tr('pts')
  for (const id of ['pause', 'sound']) $(id).setAttribute('aria-label', tr(id))
  $('sector').dataset.key = ''
  if (r) {
    cue = ''
    hud()
    if (!$('panel').hidden) panel()
    if (r.distance < 4 && state === 'run') popup(tr('first'), 1.55)
  }
}
function popup(s, n = 1) {
  $('flash').textContent = s
  $('flash').classList.toggle('excellent', s.includes('+'))
  stamp = clock + n
  show('flash', true)
}
function emit(type, v) {
  if (type === 'gem') {
    tone([660, 784, 880, 990, 1175][r.score % 5], 0.16, 0.042)
    view.burst(5)
  }
  if (type === 'move') {
    tone(180, 0.105, 0.04, 440)
  }
  if (type === 'jump') tone(224, 0.21, 0.046, 711, 'triangle')
  if (type === 'slide') tone(360, 0.22, 0.029, 74, 'triangle')
  if (type === 'land') {
    view.burst(10, true)
    tone(110, 0.13, 0.058, 39)
  }
  if (type === 'queue') popup(tr('queue'), 0.65)
  if (type === 'trick') {
    view.burst(37, true)
    note([554, 880, 1108, 1318])
    popup(tr('trick'), 0.86)
    log('trick', v)
  }
  if (type === 'perfect') {
    view.burst(20, true)
    note([660, 988, 1318])
    popup(tr('perfect'), 0.82)
    log('perfect', r.perfect)
  }
  if (type === 'stunt') {
    view.burst(18)
    note([392, 587, 784])
    if (stamp < clock) popup(tr(v), 1)
  }
  if (type === 'route') {
    log('route', r.routes)
    popup(tr(v), 0.82)
    tone(610, 0.14, 0.045, 780)
  }
  if (type === 'check' || type === 'lap') {
    log('pass', type === 'lap' ? 4 : r.idx)
    log('enter')
    popup(
      type === 'lap' ? lap() + '  /  ' + r.pace.toFixed(1) + ' m/s' : '0' + (r.idx + 1) + '  /  ' + district(),
      1.4,
    )
    note([528, 660, 784])
  }
  if (type === 'fail') {
    log('fail', v)
    tone(245, 0.5, 0.12, 35, 'triangle')
    view.burst(27)
    board.finish(r)
    log('finish', {
      points: r.points,
      meters: r.distance,
      cores: r.score,
      perfect: r.perfect,
      tricks: r.tricks,
      played: !!board.last,
    })
    hud()
    change('fall')
  }
}
let origin = 'pause'
function change(next) {
  if (audible()) ui?.play(next === 'run' && state === 'pause' ? 'resume' : next === 'rank' ? 'guide' : next)
  $('screen').dataset.state = next
  if (next !== 'run') track?.stop()
  foley?.switchOn(next === 'run' && audible())
  state = next
  gesture = null
  cue = ''
  const active = state === 'run'
  show('panel', !active && state !== 'fall')
  show('hud', active || state === 'fall')
  show('pause', active)
  show('sound', active)
  show('cue', false)
  show('flash', false)
  stamp = 0
  if (!$('panel').hidden) panel()
}
function drawRanks() {
  const rows = board.ranks
  $('entries').replaceChildren()
  if (!rows.length) $('entries').textContent = tr('empty')
  let place = 0
  rows.forEach((row, i) => {
    if (!i || row.points !== rows[i - 1].points) place = i + 1
    const line = document.createElement('div')
    line.className = row.id === board.last?.id ? 'latest' : ''
    let d = new Date(row.at)
    const two = (n) => String(n).padStart(2, '0')
    for (const v of [
      two(place),
      line.className
        ? tr('current')
        : two(d.getMonth() + 1) + '/' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()),
      row.meters + ' m',
      row.points + ' ' + tr('pts'),
    ]) {
      const s = document.createElement('span')
      s.textContent = v
      line.append(s)
    }
    $('entries').append(line)
  })
  $('entries').scrollTop = 0
  $('scope').textContent = board.persisted ? tr('top') : tr('temp')
}
function panel() {
  const info = state === 'rank' || state === 'guide',
    lost = state === 'lose',
    top = board.personal
  show('actions', !info)
  show('again', state === 'pause')
  show('board', state === 'rank')
  show('summary', state !== 'rank')
  show('tally', !info)
  $('total').textContent = r.points + ' ' + tr('pts')
  $('best').textContent = tr(lost && board.last?.record ? 'record' : 'best') + '  ' + top
  $('overline').textContent =
    state === 'rank'
      ? '2046   /   TOP 10'
      : state === 'guide'
        ? '2046   /   GUIDE'
        : '2046   /   ' + lap() + '   /   ' + district()
  $('title').textContent = tr(
    state === 'rank' ? 'ranking' : state === 'guide' ? 'guide' : lost ? r.why : 'paused',
  )
  if (state === 'rank') drawRanks()
  else if (state === 'guide') $('summary').textContent = [1, 2, 3, 4, 5].map((i) => tr('help' + i)).join('\n')
  else
    $('summary').textContent =
      r.distance +
      ' m　' +
      r.score +
      ' ' +
      tr('cores') +
      '　' +
      r.perfect +
      ' ' +
      tr('accurate') +
      '　' +
      r.tricks +
      ' ' +
      tr('stunts') +
      '\n' +
      (lost
        ? tr(r.why + 'Tip') + (!board.last ? '\n' + tr('idle') : '')
        : tr('pace') + ' ' + r.pace.toFixed(1) + ' m/s　·　' + district())
  $('primary').textContent = tr(info ? 'back' : lost ? 'retry' : 'resume')
  document.querySelector('.card').scrollTop = 0
}
let fresh = true
function start() {
  fresh = true
  board.start()
  last = performance.now()
  track?.stop(true)
  prior = attempt || null
  attempt++
  run++
  r = new Runner(t, emit)
  if (prior) log('retry')
  log('start')
  log('enter')
  change('run')
  popup(tr('first'), 1.55)
  hud()
}
function main() {
  unlock()
  if (state === 'pause') {
    change('run')
    log('resume')
  } else if (state === 'guide' || state === 'rank') change(origin)
  else if (state === 'lose') start()
}
function pause() {
  if (state === 'run') {
    unlock()
    change('pause')
    log('pause')
  } else if (state === 'pause' || state === 'guide' || state === 'rank') main()
}
// Avoid a lost compatibility click after a pinch or a viewport change.
for (const btn of document.querySelectorAll('button')) {
  let start = null
  btn.addEventListener('pointerenter', (e) => {
    if (audible() && e.pointerType === 'mouse') ui?.play('over')
  })
  btn.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null
    },
    { passive: true },
  )
  btn.addEventListener('touchcancel', () => (start = null))
  btn.addEventListener(
    'touchend',
    (e) => {
      if (e.cancelable) e.preventDefault()
      let a = start,
        z = e.changedTouches[0]
      start = null
      if (
        !a ||
        !z ||
        a.identifier !== z.identifier ||
        e.touches.length ||
        Math.hypot(a.clientX - z.clientX, a.clientY - z.clientY) > 18
      )
        return
      if (btn.contains(document.elementFromPoint(z.clientX, z.clientY))) btn.click()
    },
    { passive: false },
  )
}
function audioIcon() {
  $('sound').replaceChildren(icon(muted ? 'mute' : 'sound'))
}
audioIcon()
$('pause').replaceChildren(icon('pause'))
$('sound').onclick = () => {
  muted = !muted
  store(key + '.mute', muted)
  if (muted) silence()
  unlock()
  ui?.mute(muted)
  if (!muted) ui?.play('sound')
  audioIcon()
}
$('primary').onclick = main
$('pause').onclick = pause
$('again').onclick = () => {
  log('exit', 'restart')
  start()
}
for (const name of ['guide', 'rank'])
  $(name).onclick = () => {
    origin = state
    unlock()
    change(name)
  }
function control(k) {
  if (state === 'run') {
    if (!live()) return
    unlock()
    fresh = false
    board.move(r)
    r.input(k)
    hud()
  }
}
addEventListener('keydown', (e) => {
  if (!live()) return
  if (
    (e.key === 'Enter' || e.key === ' ') &&
    e.target instanceof HTMLButtonElement &&
    e.target.matches(':focus-visible') &&
    e.target.offsetWidth
  )
    return
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
  const k = e.key.toLowerCase(),
    act = {
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
      arrowleft: 'left',
      arrowright: 'right',
      arrowup: 'up',
      arrowdown: 'down',
    }[k]
  if (act) control(act)
  else if (k === 'p' || k === 'escape') pause()
  else if (k === ' ' || k === 'enter') {
    if (state === 'run') control('up')
    else main()
  } else return
  e.preventDefault()
})
$('world').onpointerdown = (e) => {
  if (!live() || !e.isPrimary || e.button !== 0) return
  gesture = { x: e.clientX, y: e.clientY, id: e.pointerId }
  $('world').setPointerCapture(e.pointerId)
  unlock()
}
function swipe(e) {
  if (!gesture || e.pointerId !== gesture.id) return
  let x = e.clientX - gesture.x,
    y = e.clientY - gesture.y
  if (Math.max(Math.abs(x), Math.abs(y)) >= clamp(Math.min(innerHeight, innerWidth) * 0.052, 16, 31)) {
    gesture = null
    control(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down')
  }
}
$('world').onpointermove = swipe
$('world').onpointerup = (e) => {
  swipe(e)
  gesture = null
}
$('world').onpointercancel = () => (gesture = null)
addEventListener('resize', () => {
  gesture = null
  view.resize()
  view.render(r, 0, state, false)
})
addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'run') pause()
  if (document.hidden) silence()
  else if (audible()) unlock()
})
addEventListener('pagehide', () => {
  if (state === 'run') pause()
  if (state === 'pause' || (['guide', 'rank'].includes(state) && origin === 'pause')) {
    log('interrupt')
  }
})
function hud() {
  const portal = Math.max(0, 1 - (r.lap && r.s < 4 ? r.s : 576 - r.s) / 3)
  if (portal || $('gate').style.opacity !== '0') $('gate').style.opacity = portal * portal
  $('meters').textContent = r.distance
  $('points').textContent = r.points
  const compact = r.distance >= 1000 ? 'yes' : 'no'
  if ($('screen').dataset.wide !== compact) $('screen').dataset.wide = compact
  if ($('cores').dataset.n != r.score) {
    $('cores').replaceChildren(el('i', 'core'), String(r.score))
    $('cores').dataset.n = r.score
  }
  const meterKey = [r.lap, r.idx, board.personal].join('-')
  if ($('sector').dataset.key !== meterKey) {
    $('sector').dataset.key = meterKey
    $('screen').dataset.part = r.idx
    const best = document.createElement('em')
    best.textContent = tr('best') + ' ' + board.personal
    $('sector').replaceChildren(lap() + '　' + district(), best)
  }
  const target = board.target(r.points)
  show('target', !!target)
  if (target) $('target').textContent = tr('goal', { n: target - r.points })
  document.querySelectorAll('#line span').forEach((v, i) => (v.style.width = 100 * clamp(r.s / 144 - i) + '%'))
  const t = r.t
  const g = r.next,
    delta = g ? g.d - r.s : 99
  let h = []
  const range = g?.type === 'block' ? Math.max(14.85, r.pace * 1.35) : g?.type === 'split' ? 16 : 14.85
  if (g && delta < range) {
    let a = g.type
    const hint = (...args) => [args]
    if (a === 'split') {
      for (let i of [-1, 1]) {
        const v = g.f.roads[i],
          count = t.loot.filter((o) => o.side === i && o.d >= g.d && o.d < g.f.b).length
        h.push([i < 0 ? 'left' : 'right', tr(v.type), r.lane === i ? 'selected' : '', count])
      }
    } else if (a === 'block') {
      let ok = !t.gates.some((o) => o.d === g.d && Math.abs(r.lane * 2.55 - o.x) < 1.2)
      const blocks = t.gates.filter((o) => o.d === g.d)
      const dir = blocks.some((o) => o.x > 0) ? 'left' : 'right'
      const moves = Math.abs((dir === 'left' ? -1 : 1) - r.lane)
      h = ok
        ? hint('ok', tr('safe'), 'done')
        : blocks.length === 1
          ? hint('left', tr('dodge'), '', null, 'arrow')
          : hint(dir, tr('sidestep') + (moves === 2 ? ' ×2' : ''))
    } else {
      let ok = (r.until > g.d && (a === 'down' ? r.act === 'slide' : r.act === 'jump')) || r.queued
      h = ok
        ? hint('ok', tr(a === 'down' ? 'slide' : 'leap'), 'done')
        : hint(
            a === 'down' ? 'down' : 'up',
            tr(
              {
                gap: 'cross',
                launch: t.road(r.s, r.side)?.type === 'bar' ? 'swing' : 'boost',
                up: 'jump',
                down: 'slide',
              }[a],
            ),
            (a === 'launch' ? 'board ' : '') + (delta >= 3.6 && delta <= 6.7 ? 'timing' : ''),
          )
    }
  }
  if (['wall', 'zip'].includes(r.act) && !r.kick && !r.queued && r.until - r.s < 6.7 && r.until - r.s >= 2.6) {
    h = [['up', tr('kick'), 'optional']]
  } else if (h.length && g && !['split', 'block'].includes(g.type) && h[0][2] !== 'done') {
    h[0][4] = 'gauge'
    $('cue').style.setProperty('--beat', 100 * clamp(1 - delta / 14.85) + '%')
  }
  const id = JSON.stringify(h)
  if (id !== cue) {
    $('cue').replaceChildren(...h.map(glyph))
    cue = id
  }
  show('cue', !!h.length)
  show('flash', clock < stamp && (!h.length || innerHeight > 520))
}
function frame(dt) {
  if (state === 'run' || state === 'fall') {
    clock += dt
    r.advance(dt)
    music()
    if (state === 'run') hud()
    if (state === 'fall' && r.fallen > 0.85) change('lose')
  }
  view.render(r, ['pause', 'lose', 'guide', 'rank'].includes(state) ? 0 : dt, state, false)
}
function loop(now) {
  const dt = Math.min(0.08, (now - last) / 1000)
  last = now
  if (live() && (state === 'run' || state === 'fall')) frame(Math.max(0, dt))
  requestAnimationFrame(loop)
}
localize()
start()
// Rasterize the first action glyphs, timer and CJK text before the opening hurdle.
// Keep it out of hit-testing, screen readers, and the live in-game hint state.
{
  const warm = document.createElement('div')
  warm.className = 'cue-primer'
  warm.setAttribute('aria-hidden', 'true')
  warm.append(glyph(['up', tr('jump'), '', null, 'gauge']), glyph(['down', tr('slide')]))
  $('screen').append(warm)
  requestAnimationFrame(() => requestAnimationFrame(() => warm.remove()))
}
frame(0)
requestAnimationFrame((now) => {
  last = now
  loop(now)
})
