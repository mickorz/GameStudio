import * as T from 'three'
import { clamp, mix, ray, aim } from '../world/world.js'
import { metropolis } from '../world/city.js'
import { film } from './light.js'
import { athlete } from '../player/athlete.js'
export function view(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer: false,
  })
  let scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.14, 2200)
  scene.background = new T.Color(0x251527)
  const compose = film(renderer)
  const city = metropolis(scene, renderer),
    hero = athlete(scene)
  const point = new T.Vector3(),
    target = new T.Vector3()
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x171823, transparent: true, opacity: 0.15 }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.scale.set(0.31, 0.25, 1)
  scene.add(shade)
  let quality = 1,
    unprimed = true
  function resize(q = quality) {
    quality = q
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.68, Math.sqrt(1520000 / (innerWidth * innerHeight))) * q,
    )
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  let yaw = null,
    pitch = 0,
    dist = 0,
    home = null,
    wallLift = 0,
    peek = 0,
    shoulder = 0
  function draw(g, t, dt, custom = null, warm = false) {
    let air = g.phase === 'air',
      fx = Math.sin(g.yaw),
      fz = -Math.cos(g.yaw),
      narrow = camera.aspect < 0.88,
      reset = home !== g.home || !air
    let start = g.phase === 'roof'
    let leeway = clamp(g.age * 1.33, 0, 1)
    let overlook = start && g.home.view != null
    let vista = start && Math.abs(g.x - 21) < 0.1 && Math.abs(g.z - 18.68) < 0.1
    if (reset) {
      yaw = vista
        ? g.yaw + 0.037
        : overlook
          ? g.yaw + (g.home.bearing - g.home.launchDir) * (g.home.view >= 8 ? 0.964 : 0.8)
          : g.yaw
      pitch = g.home.quay
        ? 0.255
        : vista
          ? -0.321
          : g.home.view === 8 || g.home.view === 10
            ? -0.61
            : overlook
              ? g.home.view >= 6
                ? -0.104
                : -0.735
              : 0.124
      wallLift = peek = shoulder = 0
      dist = narrow ? 4.32 : 4.15
    }
    home = g.home
    if (air) {
      // Look into the clearer exit when a wall fills the view. Never steer the player.
      const reach = clamp(g.speed * 0.67, 18, 32)
      const opening = (angle) =>
        ray(g.x, g.y, g.z, Math.sin(angle) * reach, g.v * 0.38, -Math.cos(angle) * reach)
      const front = opening(g.yaw)
      let offset = 0
      if (front < 0.91 && !g.wall) {
        const right = opening(g.yaw + 1.24),
          left = opening(g.yaw - 1.24)
        const sign =
          Math.abs(g.turn) > 0.2
            ? Math.sign(g.turn)
            : Math.abs(right - left) < 0.055
              ? Math.sign(peek) || 1
              : Math.sign(right - left)
        offset = sign * clamp((0.91 - front) * 1.52, 0, 1.12)
      }
      peek = mix(peek, offset, 1 - Math.exp(-dt * 13))
      let angle = g.yaw + peek - yaw
      yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * (g.wall ? 12 : 7.6)))
      pitch = mix(
        pitch,
        g.risk?.roof
          ? mix(0.55, 0.17, clamp((g.risk.at - g.age - 0.53) / 0.87, 0, 1))
          : (g.hook ? -0.036 : 0.079) - clamp(g.v * 0.007, -0.24, 0.196),
        1 - Math.exp(-dt * (g.risk ? 8 : g.age < 0.72 ? 2.45 : 4.6)),
      )
      dist = mix(dist, (narrow ? 4.12 : 4.92) + g.speed * 0.027, 1 - Math.exp(-dt * 4.2))
    }
    camera.fov = air
      ? mix(g.home.quay ? 79 : g.home.view != null ? 98 : 59, 62 + g.speed * 0.19, leeway)
      : g.home.quay
        ? 79
        : vista
          ? 68
          : overlook
            ? 98
            : 59
    camera.updateProjectionMatrix()
    let dx = -Math.sin(yaw) * dist,
      dz = Math.cos(yaw) * dist,
      dy = dist * Math.tan(pitch) + (vista ? 1.71 : overlook ? 1.87 : 0.58)
    if (overlook) dy = g.home.view >= 6 ? 0.84 : -0.54
    if (air && g.home.view != null && g.age < 0.78) dy = mix(g.home.view >= 6 ? 0.84 : -0.54, dy, leeway)
    if (air) {
      let free = ray(g.x, g.y, g.z, fx * 22, g.v * 0.48, fz * 22)
      wallLift = mix(wallLift, clamp((1 - free) * 1.44, 0, 1), 1 - Math.exp(-dt * (free < 1 ? 9.5 : 4.2)))
      dy += wallLift * 2.25
      // A ray along the centreline alone misses the sleeve and the window reveals.
      const sx = Math.cos(yaw),
        sz = Math.sin(yaw)
      const left = ray(g.x, g.y + 0.2, g.z, -sx * 2.6, 0, -sz * 2.6)
      const right = ray(g.x, g.y + 0.2, g.z, sx * 2.6, 0, sz * 2.6)
      shoulder = mix(shoulder, right - left, 1 - Math.exp(-dt * 18))
      dx += sx * shoulder * 2.1
      dz += sz * shoulder * 2.1
    }
    let gap = clamp(ray(g.x, g.y + 0.14, g.z, dx, dy, dz, 0.21) - 0.026, 0.026, 1)
    // Slide the camera out along a facade before reducing the follow distance.
    if (gap < 0.78) {
      let best = gap,
        ox = dx,
        oz = dz
      for (let delta of [0.37, -0.37, 0.74, -0.74, 1.11, -1.11, 1.51, -1.51]) {
        let u = -Math.sin(yaw + delta) * dist,
          w = Math.cos(yaw + delta) * dist
        let open = ray(g.x, g.y + 0.14, g.z, u, dy, w, 0.15) - 0.03
        let score = open - Math.abs(delta) * 0.39
        if (score > best) {
          gap = open
          best = score
          ox = u
          oz = w
        }
      }
      dx = ox
      dz = oz
    }
    if (gap < 0.25 && ray(g.x, g.y, g.z, 0, 3.3, 0, 0.16) > 0.99) {
      dy = 3.3
      dx *= 0.14
      dz *= 0.14
      gap = 1
    }
    if (start && dy < -0.57) dy = -0.57
    camera.position.set(g.x + dx * gap, g.y + 0.14 + dy * gap, g.z + dz * gap)
    target.set(
      g.x + Math.sin(yaw) * 3,
      g.y + (vista ? 0.48 : narrow && start ? 0.34 : 0.69) - Math.tan(pitch) * 3,
      g.z - Math.cos(yaw) * 3,
    )
    if (gap < 0.6) target.y -= 0.54 * (1 - gap)
    camera.lookAt(target)
    camera.rotateZ(g.rolling * 0.118)
    if (custom) custom(camera, hero)
    hero.body.visible = true
    hero.pose(g, t, Math.cos(yaw) * shoulder * 0.56, Math.sin(yaw) * shoulder * 0.56)
    shade.visible = start
    shade.position.set(g.x - 0.075, g.home.y + 0.009, g.z + 0.06)
    city(g, camera, t)
    if (warm) {
      // Precompile even when the climber is standing on the starting roof.
      hero.cord.mesh.visible = true
      let programs = Promise.all([renderer.compileAsync(scene, camera), compose.warmup()])
      hero.cord.mesh.visible = false
      return programs
    }
    // ANGLE can defer the actual driver pipeline until a draw. Start with
    // zero-area triangles while the cord buffer is still empty.
    if (unprimed) {
      if (!g.hook) hero.cord.mesh.visible = true
      unprimed = false
    }
    compose(scene, camera)
    if (!g.hook) hero.cord.mesh.visible = false
  }
  function project(h) {
    if (!h) return null
    point.set(h.x, h.y, h.z).project(camera)
    return point.z > 1 || point.z < 0
      ? null
      : [(0.5 + 0.5 * point.x) * innerWidth, (0.5 - 0.5 * point.y) * innerHeight]
  }
  return { renderer, camera, scene, hero, draw, project, resize, prepare: (g) => draw(g, 0, 0, null, true) }
}
