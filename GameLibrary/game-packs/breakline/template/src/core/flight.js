import { riverAt, nearestRoof, clamp, mix, near, ray, aim, block, starts, half } from '../world/world.js'
const length = Math.hypot
export function create(a = starts[12]) {
  let yaw =
    a.launchDir ??
    [
      -0.092, -1.148, -0.436, -0.852, -0.194, -1.694, -0.438, -0.252, -0.276, -0.89, -0.43, -0.774, -0.412,
      0.74, -1.45, 0.634, -1.128, -1.258, 0.45, -0.804, -0.438, 0.74, -0.852, -0.32, 0.644,
    ][starts.indexOf(a)] ??
    -0.39
  return {
    home: a,
    x: a.x0 + 2,
    y: a.y + 1,
    z: a.z0 + 0.68,
    yaw,
    course: yaw,
    sweep: 0,
    turn: 0,
    steer: 0,
    speed: 28,
    v: 0,
    rolling: 0,
    age: 0,
    meters: 0,
    chain: 0,
    hits: 0,
    held: false,
    hook: null,
    phase: 'roof',
    path: [],
    blocks: new Set(),
    next: 0,
    fall: 0,
    wall: 0,
    boost: 0,
    dive: false,
    cue: 0,
    previous: -1,
    reason: '',
  }
}
// Validate the runway at selection time. No automatic inputs during actual play.
export function takeoff(x, z) {
  return nearestRoof(x, z, (roof) => {
    let test = create(roof)
    press(test)
    for (let k = 0; k < 360 && test.phase !== 'over'; k++) step(test, 1 / 120)
    return !!test.chain && test.phase === 'air'
  })
}
function catchHook(g) {
  g.next = g.age + 0.075
  const h = aim(g)
  if (!h) return
  h.len = length(h.x - g.x, h.y - g.y, h.z - g.z)
  h.initial = h.len
  h.slack = 0
  h.pitch = 0
  h.arch = 0
  h.peak = 0
  h.time = 0
  h.start = g.y
  h.force = 0
  h.low = h.y < g.y + 6
  g.hook = h
  g.chain++
  g.previous = h.id
  g.cue = 0.24
}
export function press(g) {
  if (g.held || g.phase === 'over') return
  if (g.phase === 'roof') {
    g.phase = 'air'
    g.v = 1.4
    g.course = g.yaw
  }
  g.held = true
  g.spent = false
  catchHook(g)
}
export function release(g) {
  if (g.held && g.hook?.force > 22 && g.hook.time > 0.48) {
    let p = clamp(g.hook.force / 74, 0, 1)
    g.v = Math.min(30, g.v + 4.3 * p)
    g.speed = Math.min(54, g.speed + 3.4 * p)
    g.boost = 0.62
  }
  g.hook = null
  g.held = false
}
function cut(g) {
  g.hook = null
  g.spent = true
  g.loose = 0.32
}
function end(g, why) {
  g.phase = 'over'
  g.reason = why
  g.held = false
  g.hook = null
}
export function step(g, dt) {
  if (g.phase === 'over') return
  g.turn = mix(g.turn, g.steer, 1 - Math.exp(-dt * 9))
  g.yaw += g.turn * dt * (g.phase === 'roof' ? 2 : 1.66)
  if (g.phase === 'roof') {
    g.course = g.yaw
    return
  }
  g.age += dt
  g.loose = Math.max(0, (g.loose || 0) - dt)
  g.wall = Math.max(0, g.wall - dt)
  g.boost = Math.max(0, g.boost - dt)
  g.cue = Math.max(0, g.cue - dt)
  if (g.held && !g.hook && !g.spent && g.age >= g.next) catchHook(g)
  let fx = Math.sin(g.yaw),
    fz = -Math.cos(g.yaw),
    lift = 0,
    pull = 0,
    bank = 0
  if (g.hook) {
    let h = g.hook,
      dx = h.x - g.x,
      dz = h.z - g.z,
      dy = h.y - g.y,
      dist = length(dx, dy, dz)
    let f = fx * dx + fz * dz,
      side = fx * dz - fz * dx
    h.time += dt
    if (f < -32 || h.time > 2.83 || dist < 4 || ray(g.x, g.y, g.z, dx, dy, dz) < 0.985) cut(g)
    else {
      // Free plunge, then a winch-assisted pendulum. A fast drop or low roof engages sooner.
      let inward = (f * g.speed + dy * g.v) / dist
      let urgency = clamp((62 - g.y) / 34 + (-g.v - 22) / 32, 0, 1)
      let reel = clamp((h.time - 0.42 + urgency * 0.79) / 0.56, 0, 1)
      let wind = h.low && dy < 3 ? 9 : 6 + g.speed * 0.25 + reel * 19
      h.len = Math.max(17, h.len - dt * wind)
      let taut = clamp((dist - h.len + 5) / 5, 0, 1)
      let acceleration = (dist - h.len) * 5.8 + (wind * 0.75 - inward) * 2.1 + Math.max(0, -g.v) * 1.25
      h.force = clamp(acceleration * taut * (0.32 + 0.68 * reel), 0, 132)
      h.slack = clamp((h.len - dist) / 9, 0, 1)
      h.pitch = Math.atan2(f, Math.max(0.1, dy))
      h.arch = Math.max(h.arch, h.start - g.y)
      lift = Math.max(-6, (h.force * dy) / dist)
      pull = (h.force * f) / dist
      bank = clamp((side / dist) * h.force * 0.015, -0.86, 0.86)
      g.yaw += bank * dt * 0.57
      h.peak = Math.max(h.peak, h.force)
    }
  }
  g.sweep = mix(g.sweep, bank * 0.57, 1 - Math.exp(-dt * 4.1))
  let offset = Math.atan2(Math.sin(g.yaw - g.course), Math.cos(g.yaw - g.course))
  g.course += (offset * 8.6 + g.sweep) * dt
  fx = Math.sin(g.course)
  fz = -Math.cos(g.course)
  g.rolling = mix(g.rolling, g.sweep + 0.68 * g.turn, 1 - Math.exp(-dt * 5.8))
  g.v = clamp(g.v + dt * (lift - 30.5 - (g.dive ? 34 : 0)), -54, 29)
  g.speed = clamp(
    g.speed + dt * ((30 - g.speed) * 0.49 - 0.39 * g.v + pull * 0.42 - Math.abs(g.turn) * 2.7),
    19,
    58,
  )
  let x = g.x,
    y = g.y,
    z = g.z
  g.x += fx * g.speed * dt
  g.z += fz * g.speed * dt
  g.y += g.v * dt
  if (g.y < 1) {
    g.y = 1
    end(g, riverAt(g.x, g.z) ? '落水' : '街面着陆')
  }
  if (Math.abs(g.x) > half + 48 || Math.abs(g.z) > half + 48) {
    g.course = g.yaw = Math.atan2(-g.x, g.z)
    cut(g)
  }
  near(g.x, g.z, 2, (a) => {
    let pad = 0.63
    if (
      g.y >= a.y + 1 ||
      g.y < a.base ||
      g.x < a.x0 - pad ||
      g.x > a.x1 + pad ||
      g.z < a.z0 - pad ||
      g.z > a.z1 + pad
    )
      return
    if (y >= a.y + 0.999 && g.x >= a.x0 && g.x <= a.x1 && g.z >= a.z0 && g.z <= a.z1) {
      g.y = a.y + 1
      end(g, '屋顶着陆')
      return true
    }
    if (g.y > a.y + 0.08) return
    let nx = g.x < a.x0 ? -1 : g.x > a.x1 ? 1 : 0,
      nz = g.z < a.z0 ? -1 : g.z > a.z1 ? 1 : 0
    if (nx && nz) {
      if (Math.abs(g.x - a.x) - a.w * 0.5 > Math.abs(g.z - a.z) - a.d * 0.5) nz = 0
      else nx = 0
    }
    if (!nx && !nz) {
      if (y >= a.y || g.y > a.y - 0.3) {
        g.y = a.y + 1
        end(g, '屋顶着陆')
        return true
      }
      if (Math.abs(g.x - a.x) - a.w * 0.5 > Math.abs(g.z - a.z) - a.d * 0.5) nx = Math.sign(g.x - a.x) || 1
      else nz = Math.sign(g.z - a.z) || 1
    }
    if (nx) g.x = a.x + nx * (a.w / 2 + pad + 0.01)
    if (nz) g.z = a.z + nz * (a.d / 2 + pad + 0.01)
    if (fx * nx + fz * nz < 0) {
      if (!g.wall) {
        g.hits++
        g.speed = Math.max(21, g.speed * 0.9)
      }
      g.wall = 0.28
      let side = nx ? fz : fx
      let s = Math.abs(side) < 0.08 ? (g.turn >= 0 ? 1 : -1) * (nx ? -nx : nz) : Math.sign(side)
      g.course = g.yaw = Math.atan2(nx ? nx * 0.18 : s, nz ? -nz * 0.18 : -s)
    }
  })
  g.meters += length(g.x - x, g.z - z)
  if (g.age >= g.path.length * 0.2) {
    g.path.push([g.x, g.z])
    g.blocks.add(block(g.x, g.z))
  }
}
