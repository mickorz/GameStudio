export const L = 576,
  B = 2.55,
  names = ['云港外环', '悬空船坞', '天际缆线', '轨道枢纽']
export const clamp = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)),
  mix = (a, b, t) => a + (b - a) * t
export function ease(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
// Movement, footfalls and skeletal phase share the same distance clock.
export const paceScale = 1.2,
  forkWidth = 3.35
export const sections = [0, 144, 288, 432]
const headings = [
  [0, 0],
  [31, 0.06],
  [81, 0.84],
  [122, 0.4],
  [172, -0.35],
  [226, -0.31],
  [282, -0.94],
  [332, -0.42],
  [355, 0.15],
  [386, 0.15],
  [430, 0.79],
  [488, 0.24],
  [539, -0.66],
  [566, -0.48],
]
export function yaw(s) {
  let y = 0
  for (let i = 1; i < headings.length; i++) {
    let [a, b] = headings[i],
      p = headings[i - 1]
    y += ease(p[0], a, s) * (b - p[1])
    if (s <= a) break
  }
  return y
}
const centers = [[0, 0]]
for (let i = 1; i < 670; i++) {
  let t = yaw(i - 0.5)
  centers.push([centers[i - 1][0] + Math.sin(t), centers[i - 1][1] - Math.cos(t)])
}
export function point(s, x = 0, h = 0) {
  const i = clamp(Math.floor(s), 0, 668),
    [X, Z] = centers[i],
    t = yaw(s),
    ds = s - i
  return [X + ds * Math.sin(t) + x * Math.cos(t), h, Z - ds * Math.cos(t) + x * Math.sin(t)]
}
export function level(s) {
  return (
    4 * ease(27, 60, s) +
    4 * ease(142, 184, s) -
    3 * ease(242, 267, s) +
    5 * ease(307, 338, s) -
    7 * ease(347, 388, s) +
    6 * ease(420, 466, s) -
    3 * ease(538, 564, s)
  )
}
export function map(day = 0) {
  const forks = [],
    gates = [],
    loot = [],
    voids = []
  function gate(d, type, side = 0, x = 0) {
    gates.push({ d, type, side, x })
    if (type === 'gap') voids.push([d, d + 5, side])
  }
  function gems(a, n, side = 0, x = 0, y = 0.92, step = 2.25) {
    for (let i = 0; i < n; i++) loot.push({ d: a + step * i, side, x, y })
  }
  const variants = [
    ['wall', 'tunnel'],
    ['bridge', 'bar'],
    ['zip', 'gates'],
    ['spring', 'wall'],
  ]
  const flip = (k) => (day && (Math.imul(day ^ (k * 179), 1103515245) >>> 17) & 1 ? -1 : 1)
  sections.forEach((base, i) => {
    const a = base + 48,
      f = { a, b: a + 64, i, roads: {} }
    forks.push(f)
    for (let side of [-1, 1]) {
      let type = variants[i][(side * flip(i) + 1) / 2],
        tech = ['bar', 'spring', 'gates', 'wall'].includes(type) && !(i === 0 && type === 'wall')
      let r = { type, side, tech, f, a: a + 18, b: a + 44 }
      f.roads[side] = r
      if (['wall', 'bar', 'zip', 'spring'].includes(type)) {
        if (type === 'bar' || type === 'spring') {
          r.b = a + 36
          gate(a + 17, 'launch', side)
        }
        voids.push([r.a, r.b, side])
        if (i === 3 && type === 'wall') gate(a + 53, 'down', side)
      } else if (type === 'tunnel') gate(a + 30, 'down', side)
      else if (type === 'bridge') gate(a + 28, 'up', side)
      else {
        gate(a + 19, 'down', side)
        gate(a + 40, 'gap', side)
      }
      if (type === 'bar' || type === 'spring') gems(a + 39, 7, side)
      else if (type === 'gates') {
        gems(a + 23, 5, side)
        gems(a + 51, 2, side)
      } else if (i === 3 && type === 'wall') gems(a + 44, 3, side)
      else if (type === 'wall' || type === 'zip') gems(a + 23, 4, side, 0, 1, 4.5)
      else gems(a + 35, 3, side)
    }
    for (let side of [-1, 1]) gems(a - 9, 4, 0, side * B)
    gems(a + 119 - 48, 3)
  })
  gate(22, 'up')
  gems(5, 5)
  gate(129, 'gap')
  gate(162, 'down')
  gate(181, 'block', 0, 0)
  gate(270, 'up')
  gate(306, 'gap')
  gate(326, 'up')
  gate(415, 'down')
  gate(450, 'block', 0, -B * flip(4))
  gate(450, 'block', 0, 0)
  gems(447, 4, 0, B * flip(4))
  gate(468, 'down')
  gate(562, 'gap')
  if (day) {
    for (let i of [0, 1, 2]) {
      let g = gates.find((g) => g.d === [22, 162, 326][i])
      if (flip(8 + i) < 0) g.type = g.type === 'up' ? 'down' : 'up'
    }
  }
  gates.sort((a, b) => a.d - b.d)
  function fork(s) {
    return forks.find((f) => s >= f.a && s < f.b)
  }
  function road(s, side) {
    return fork(s)?.roads[side]
  }
  function center(s, side) {
    let r = road(s, side)
    if (!r) return 0
    let d = s - r.f.a
    return (
      side *
      (B +
        forkWidth * ease(0, 16, d) * (1 - ease(46, 64, d)) +
        (r.type === 'wall' ? 0.92 * ease(14, 20, d) * (1 - ease(42, 48, d)) : 0))
    )
  }
  function floor(s, side) {
    let r = road(s, side)
    if (!r) return level(s)
    let d = s - r.f.a
    return (
      level(s) +
      (r.type === 'wall'
        ? 2.9
        : r.type === 'zip'
          ? 0
          : r.type === 'tunnel'
            ? -1.6
            : r.type === 'gates'
              ? 2
              : 1.5) *
        ease(0, 18, d) *
        (1 - ease(45, 64, d))
    )
  }
  function hole(s, side) {
    return voids.some(([a, b, l]) => l === side && s >= a && s < b)
  }
  return { forks, gates, voids, loot, fork, road, center, floor, hole, day }
}
// Endless circuits keep the first four forks intact. Later circuits share a
// deterministic sequence across players. A given circuit is the same on retry.
export function circuit(lap) {
  let seed = lap ? Math.imul(lap, 0x45d9f3b) >>> 0 : 0
  if (lap) seed = (seed ^ (seed >>> 16)) >>> 0
  const t = map(seed)
  t.lap = lap
  // Vary obstacle spacing without moving a fork, launch pad or a landing.
  if (lap) {
    const choice = (n) => (seed >>> n) & 3
    for (const g of t.gates)
      if (!g.side && [22, 162, 270, 326, 415, 468].includes(g.d)) {
        if ([270, 415].includes(g.d) && choice(g.d % 17) > 1) g.type = g.type === 'up' ? 'down' : 'up'
        g.d += choice(g.d % 14) - 1
      }
  }
  return t
}
export class Runner {
  constructor(track, emit = () => {}) {
    this.t = track
    this.emit = emit
    this.reset()
  }
  reset(save) {
    Object.assign(this, {
      s: save?.s || 0,
      lane: 0,
      x: 0,
      side: 0,
      y: 0,
      act: 'run',
      phase: 0,
      tilt: 0,
      mode: 'run',
      taken: new Set(save?.taken),
      perfect: save?.perfect || 0,
      routes: save?.routes || '',
      start: -30,
      until: -30,
      land: -30,
      previous: '',
      kick: false,
      kickAt: 0,
      rollSide: 1,
      rollLength: 0,
      tricks: save?.tricks || 0,
      queued: null,
      clock: 0,
      why: '',
      fallen: 0,
    })
    this.save = save || { s: 0 }
    this.lap = this.t.lap || 0
    this.banked = 0
    this.nextTrack = null
  }
  fail(why) {
    if (this.mode !== 'run') return
    this.why = why
    this.mode = 'out'
    this.emit('fail', why)
  }
  // Landing is a visual layer. It never locks the lanes or changes the score clock.
  get rollPhase() {
    if (!this.rollLength || this.mode !== 'run') return -1
    const age = this.s - this.land
    if (age < 0 || age >= this.rollLength) return -1
    if (this.act === 'jump') {
      // Compress the recovery when another jump was already buffered.
      const delay = Math.max(0, this.start - this.land)
      const duration = Math.min(this.rollLength - delay, 3.8)
      return clamp((delay + ((age - delay) * (this.rollLength - delay)) / duration) / this.rollLength)
    }
    return this.act === 'run' || this.act === 'slide' ? age / this.rollLength : -1
  }
  get release() {
    return this.kick ? Math.sin(Math.PI * clamp((this.s - this.kickAt) / (this.until - this.kickAt))) : 0
  }
  get idx() {
    return Math.min(3, Math.floor(this.s / 144))
  }
  get pace() {
    const sector = 4 * this.lap + this.idx
    const base =
      this.t.lap === undefined
        ? 10 + this.idx * 0.55 + (this.t.day ? 1.15 : 0)
        : Math.min(16.5, 10 + 0.55 * Math.min(sector, 4) + 0.31 * Math.max(0, sector - 4))
    return base * paceScale
  }
  get distance() {
    return Math.floor(this.lap * L + this.s)
  }
  get score() {
    return this.banked + this.taken.size
  }
  get points() {
    return this.distance + 10 * this.score + 25 * this.perfect + 50 * this.tricks
  }
  wrap() {
    this.banked += this.taken.size
    this.taken.clear()
    this.lap++
    this.t = this.nextTrack || circuit(this.lap)
    this.nextTrack = null
    this.s -= L
    this.start -= L
    this.until -= L
    this.land -= L
    this.save = { s: 0 }
    this.routes = ''
    this.side = 0
    this.emit('lap', this.lap)
  }
  get next() {
    const { t, s, side } = this
    let g = t.gates.find((o) => o.d > s && o.side === side)
    let f = t.forks.find((o) => o.a > s)
    return f && (!g || f.a < g.d) ? { type: 'split', d: f.a, f } : g
  }
  input(k) {
    if (this.mode !== 'run') return
    let { s, t, side } = this
    if (k === 'left' || k === 'right') {
      if (side) return
      let dir = k === 'left' ? -1 : 1,
        f = t.forks.find((f) => f.a >= s && f.a - s < 16)
      this.lane = f ? dir : clamp(this.lane + dir, -1, 1)
      this.emit('move', this.lane)
      return
    }
    if (
      (this.act === 'wall' || this.act === 'zip') &&
      k === 'up' &&
      this.until - s < 6.7 &&
      this.until - s >= 2.6 &&
      !this.queued &&
      !this.kick
    ) {
      this.kick = true
      this.kickAt = s
      this.tricks++
      this.emit('trick', this.act)
      return
    }
    if (this.act === 'wall' && k === 'down' && this.next?.d - s < 15) {
      this.queued = k
      this.emit('queue')
      return
    }
    if (!['run', 'jump', 'slide'].includes(this.act)) return
    if (this.act === 'jump') {
      if (s >= this.until - 1.25 || (this.next?.d - s < 15 && this.until <= this.next.d)) this.queued = k
      return
    }
    if (this.act === 'slide' && k === 'down' && s < this.until - 2) {
      if (this.next?.d - s < 15 && this.until <= this.next.d) this.queued = k
      return
    }
    let down = k === 'down',
      g = t.gates.find(
        (g) =>
          g.side === side &&
          g.d > s &&
          g.d - s < 15 &&
          (down ? g.type === 'down' : ['up', 'gap', 'launch'].includes(g.type)),
      )
    let gap = g?.type === 'gap',
      d = g ? g.d - s : 0
    this.act = down ? 'slide' : 'jump'
    this.start = s
    this.until = s + (down ? Math.max(8, d + 2) : Math.max(11, d + (gap ? 6 : 3)))
    this.emit(this.act)
  }
  step(dt) {
    if (this.mode === 'out') {
      this.fallen += dt
      return
    }
    if (this.mode !== 'run') return
    let { t, s, side } = this
    let old = s
    s += this.pace * dt
    this.s = s
    this.clock += dt
    let f = t.fork(s)
    if (!f && side) {
      // The bridge ends on the corresponding outer lane. Only input can change lanes.
      this.side = side = 0
      this.emit('merge')
    }
    if (f && !side) {
      if (this.lane === 0) return this.fail('split')
      this.side = side = this.lane
      this.routes += side === -1 ? 'L' : 'R'
      this.emit('route', f.roads[side].type)
    }
    let dest = side ? t.center(s, side) : this.lane * B
    this.x += clamp(dest - this.x, -dt * 14, dt * 14)
    this.tilt = mix(this.tilt, clamp(dest - this.x, -1, 1), dt * 14)
    if (this.idx * 144 > this.save.s) {
      this.save = {
        s: 144 * this.idx,
        taken: [...this.taken],
        routes: this.routes,
        perfect: this.perfect,
        tricks: this.tricks,
      }
      this.emit('check', this.idx)
    }
    if (s >= this.until && this.act !== 'run') {
      this.land = s
      this.previous = this.act
      this.rollSide = side || this.lane || -this.rollSide
      this.rollLength =
        this.act === 'slide'
          ? 0
          : Math.min(8.2, (this.pace / paceScale) * (this.act === 'jump' ? 0.57 : 0.65))
      this.kick = false
      this.emit('land', this.act)
      this.act = 'run'
      if (this.queued) {
        this.input(this.queued)
        this.queued = null
      }
    }
    for (let o of t.gates)
      if (o.d > old && o.d <= s && o.side === side) {
        let type = o.type
        if (type === 'block') {
          if (Math.abs(this.x - o.x) < 1.43) return this.fail('block')
          continue
        }
        if (type === 'down' ? this.act !== 'slide' : this.act !== 'jump') return this.fail(type)
        if (o.d - this.start >= 3.6 && o.d - this.start <= 6.7) {
          this.perfect++
          this.emit('perfect')
        }
        if (type === 'launch') {
          this.start = s
          this.act = f.roads[side].type
          this.until = f.roads[side].b
          this.emit('stunt', this.act)
        } else this.emit('clear', type)
      }
    let r = f?.roads[side]
    if (r && s >= r.a && s < r.b && ['wall', 'zip'].includes(r.type) && this.act !== r.type) {
      this.start = s
      this.act = r.type
      this.until = r.b
      this.emit('stunt', this.act)
    }
    if (t.hole(s, side) && ['run', 'slide'].includes(this.act)) return this.fail('gap')
    this.phase = clamp((s - this.start) / Math.max(0.01, this.until - this.start))
    const p = this.phase
    this.y = ({ jump: 1.95, wall: 0.85, bar: 3.15, spring: 5.3, zip: 1.05 }[this.act] || 0) * 4 * p * (1 - p)
    if (this.act === 'bar') this.y += 0.9 * Math.cos(p * 2 * Math.PI) * Math.sin(p * Math.PI)
    for (let [i, v] of t.loot.entries()) {
      if (this.taken.has(i) || v.side !== side || Math.abs(s - v.d) > 0.63) continue
      if (Math.abs(this.x - (side ? dest : v.x)) < 1.18 && this.y < 1.8) {
        this.taken.add(i)
        this.emit('gem', i)
      }
    }
    if (t.lap !== undefined) {
      if (s > 188 && !this.nextTrack) this.nextTrack = circuit(this.lap + 1)
      if (s >= L) this.wrap()
    } else if (s >= L) {
      this.mode = 'win'
      this.emit('win')
    }
  }
  advance(seconds) {
    while (seconds > 1e-7) {
      let dt = Math.min(seconds, 1 / 120)
      this.step(dt)
      seconds -= dt
    }
  }
}
