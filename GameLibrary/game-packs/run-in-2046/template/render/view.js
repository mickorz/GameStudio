import * as T from 'three'
import { optics } from './optics.js'
import { robot } from '../player/hero.js'
import { B, forkWidth, yaw, point, clamp, ease, mix } from '../core/course.js'
import { city } from '../world/city.js'
const V = (...p) => new T.Vector3(...p),
  pi = Math.PI
export function display(canvas, whitebox) {
  let gpu = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  let cam = new T.PerspectiveCamera(58, 1, 0.065, 600),
    scene,
    animate,
    coins,
    activeTrack
  const pipeline = optics(gpu, whitebox)
  let follow = 0,
    rise = 0,
    prevS = 0,
    prevState = '',
    leadX = 0
  let actor = robot(pipeline.u),
    shadow = new T.Group(),
    effects = [],
    particles = [],
    sparks = [],
    target = V(),
    time = 0,
    aspect = 1,
    eye = V(),
    k = 0,
    camX = 0
  // Feather contact on the ramp; the full silhouette comes from the depth pass.
  const patch = new T.Mesh(
    new T.PlaneGeometry(1.58, 1.22),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 q;void main(){gl_FragColor=vec4(.018,.053,.112,.63*exp(-dot(q,q)*4.3));}',
    }),
  )
  patch.rotation.x = -pi * 0.5
  shadow.add(patch)
  const material = (c) => new T.MeshBasicMaterial({ color: new T.Color(c).convertLinearToSRGB() })
  let gem = new T.Group()
  for (let [r, z, c] of [
    [0.31, 0.1, 0xf48209],
    [0.258, 0.117, 0xffdb00],
    [0.17, 0.128, 0xfffb9c],
  ]) {
    let o = new T.Mesh(new T.CylinderGeometry(r, r, z, 6), material(c))
    o.rotation.x = pi / 2
    gem.add(o)
  }
  let hole = new T.Mesh(new T.BoxGeometry(0.096, 0.2, 0.145), material(0xfe9100))
  hole.rotation.z = -0.33
  gem.add(hole)
  let trolley = new T.Group()
  for (let [x, y, w, h, d, c] of [
    [0, 0, 0.64, 0.24, 0.35, 0xffac15],
    [0, -0.124, 0.91, 0.075, 0.12, 0x573627],
    [0, 0.17, 0.45, 0.16, 0.31, 0x4d6984],
    [0, 0.19, 0.24, 0.065, 0.33, 0xa8ffff],
  ]) {
    let part = new T.Mesh(new T.BoxGeometry(w, h, d), material(c))
    part.position.set(x, y, 0)
    trolley.add(part)
  }
  let frag = new T.BoxGeometry(0.058, 0.058, 0.16)
  for (let i = 0; i < 72; i++)
    particles.push(new T.Mesh(frag, material([0xffbe00, 0xfff7ab, 0xff763e, 0x4affff, 0xffffff][i % 5])))
  function reset(track) {
    if (scene) {
      scene.remove(actor.group, shadow, trolley, ...particles, ...coins)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) o.material.dispose()
      })
    }
    scene = new T.Scene()
    scene.background = new T.Color(0x80d6ff)
    animate = city(scene, track, whitebox, pipeline.u)
    activeTrack = track
    coins = track.loot.map((g) => {
      let o = gem.clone()
      o.position.fromArray(point(g.d, track.center(g.d, g.side) + g.x, track.floor(g.d, g.side) + g.y))
      scene.add(o)
      return o
    })
    scene.add(actor.group, shadow, trolley, ...particles)
    for (let o of particles) o.visible = false
    effects = []
    prevState = 'home'
    camX = leadX = follow = rise = 0
  }
  function burst(n, feet = false) {
    for (let i = 0; i < n; i++) {
      let o = particles[k++ % particles.length]
      o.visible = true
      o.position.copy(actor.group.position)
      o.position.y += feet ? 0.22 : 1.16
      o.userData = {
        v: V((Math.random() - 0.5) * 6, Math.random() * 4, Math.random() * 5),
        life: 0.23 + Math.random() * 0.28,
      }
      o.rotation.set(Math.random() * 2, 0, Math.random() * pi)
    }
  }
  function resize() {
    let w = innerWidth,
      h = innerHeight
    aspect = w / h
    gpu.setPixelRatio(
      pipeline.software
        ? Math.min(1, Math.sqrt(152000 / (w * h)))
        : Math.min(devicePixelRatio, 1.8, Math.sqrt(2200000 / (w * h))) *
            (pipeline.u.economy.value && !whitebox ? 0.8 : 1),
    )
    gpu.setSize(w, h, false)
    cam.aspect = aspect
    pipeline.resize()
  }
  function render(r, dt, state, cover = 0) {
    time += dt
    let { s, x, side, y, t, act, phase: p, fallen } = r
    let tall = aspect <= 1,
      menu = state === 'home',
      end = state === 'win',
      still = menu || end
    let angle = yaw(s),
      floor = t.floor(s, side),
      lost = ['split', 'gap', 'launch'].includes(r.why)
    let fall = lost ? Math.min(18, 16 * fallen * fallen) : Math.min(0.35, fallen * fallen * 4)
    let drift = lost ? Math.min(3, fallen * 6) : 0
    const release = r.release || 0,
      rolling = r.rollPhase >= 0 ? Math.sin(pi * r.rollPhase) : 0
    let H = floor + y - fall + 0.47 * release
    if (act === 'jump' && r.rollPhase >= 0) H = floor + y * ease(0.81, 1, r.rollPhase)
    actor.group.position.fromArray(
      point(s + drift, x - (act === 'wall' ? side * 0.24 * (1 - ease(0.76, 0.985, p)) : 0), H),
    )
    actor.group.rotation.y = pi - angle
    if (still) {
      actor.group.rotation.y = -angle + pi + 0.35
      actor.pose({ ...r, s: 0.35 + 0.055 * Math.sin(time * 2.8), act: 'idle', mode: 'run' }, time, true)
    } else actor.animate(r, time, dt)
    if (menu && !whitebox) {
      actor.group.rotation.y = pi - angle + 0.17 + 0.065 * Math.sin(time * 0.82)
      actor.pose({ ...r, act: 'photo', s: 0.18 + 0.027 * Math.sin(time * 1.87) }, time)
      actor.group.position.y += 0.124 + 0.028 * Math.sin(time * 2.05)
    }
    if (cover) actor.pose({ ...r, act: 'photo', s: 0.18 }, time)
    if ((act === 'zip' || act === 'bar') && !fallen && !cover) {
      const rail = t.road(s, side)
      const u = act === 'bar' ? rail.a + 8.5 : s
      const lift = act === 'bar' ? 4.37 : 2.056 + 4.2 * p * (1 - p)
      const anchor = V(...point(u, t.center(u, side), t.floor(u, side) + lift))
      const weight =
        act === 'bar'
          ? ease(0.25, 0.429, p) * (1 - ease(0.57, 0.746, p))
          : ease(0.01, 0.084, p) * (1 - ease(0.84, 0.964, p)) * (1 - ease(0, 0.91, r.kick ? s - r.kickAt : 0))
      actor.group.position.addScaledVector(anchor.sub(actor.hands()), weight)
    }
    shadow.position.fromArray(point(s, x, floor + 0.046))
    shadow.scale.setScalar(0.9 + Math.min(0.55, y * 0.14))
    shadow.rotation.set(Math.atan((t.floor(s + 0.2, side) - t.floor(s - 0.2, side)) / 0.4), -angle, 0, 'YXZ')
    shadow.visible = !t.hole(s, side) && !lost && !cover && act !== 'wall'
    trolley.visible = act === 'zip'
    if (trolley.visible) {
      trolley.position.fromArray(point(s, x, floor + y + 2.18))
      trolley.rotation.y = -angle
    }
    if (activeTrack !== t) {
      activeTrack = t
      while (coins.length < t.loot.length) {
        const o = gem.clone()
        coins.push(o)
        scene.add(o)
      }
      t.loot.forEach((g, i) =>
        coins[i].position.fromArray(point(g.d, t.center(g.d, g.side) + g.x, t.floor(g.d, g.side) + g.y)),
      )
    }
    coins.forEach((o, i) => {
      if (!t.loot[i]) {
        o.visible = false
        return
      }
      o.visible = !r.taken.has(i) && Math.abs(s - t.loot[i].d) < 74
      if (o.visible) o.rotation.set(0.06, Math.sin(time * 3 + i * 0.46) * 0.88 - angle, time * 0.26)
    })
    if (dt > 0 && state === 'run' && (act === 'wall' || act === 'slide' || act === 'zip' || release > 0.08)) {
      const from = k
      burst(release > 0.08 ? 3 : 1, true)
      for (let i = from; i < k; i++) {
        let o = particles[i % particles.length]
        o.position.y += act === 'zip' ? 1.95 : release > 0.08 ? 0.64 : 0.025
        if (act === 'wall') o.position.add(V(side * Math.cos(angle) * 0.4, 0, side * Math.sin(angle) * 0.4))
        o.userData.v.set(
          -Math.sin(angle) * 4 + (Math.random() - 0.5) * 2,
          Math.random() * 1.6,
          Math.cos(angle) * 4,
        )
        o.userData.life = 0.19 + Math.random() * 0.105
        o.rotation.set(-0.15, -angle, 0)
      }
    }
    for (let o of particles)
      if (o.visible) {
        let a = o.userData
        a.life -= dt
        if (a.life < 0) {
          o.visible = false
          continue
        }
        o.position.addScaledVector(a.v, dt)
        a.v.y -= dt * 9
        o.scale.set(a.life * 2, a.life * 2, a.life * 4.6)
        o.rotation.z += dt * 6
      }
    let cut = 0
    if (cover) {
      let dist = cover === 1 ? 3.25 : 3.6
      cam.fov = 51
      eye.fromArray(point(s + dist, x + (cover === 1 ? -1.34 : 1.85), H + (cover === 1 ? 0.34 : 1.4)))
      target.copy(actor.group.position)
      target.y += 1.41
      actor.group.rotation.y += cover === 1 ? -0.24 : 0.64
    } else if (still) {
      cam.fov = tall ? 54 : 48
      let dx = tall ? 0 : Math.min(2.14, aspect * 0.674)
      let shift = menu && !tall ? dx : 0
      let dist = menu ? (tall ? 4.17 : aspect < 1.42 ? 3.57 : 3.02) : tall ? 4.38 : 3.43
      eye.fromArray(point(s + dist, x - 1.17 + 0.15 * Math.sin(0.52 * time), floor + 1.04))
      target.fromArray(point(s, x + shift, floor + (menu ? (tall ? 1.192 : 1.31) : tall ? 1.09 : 0.96)))
    } else {
      // Follow the runner's path, independent of body lean, rolls and collectibles.
      // Two cascaded exponential filters give a monotone response without overshoot.
      const snap = prevS > s + 0.1 || s - prevS > 4 || prevState === 'home' || s < 0.1
      const dtX = dt * 27,
        dtY = dt * 15
      const ex = snap ? 0 : Math.exp(-dtX),
        ey = snap ? 0 : Math.exp(-dtY)
      // Stay on the approach line when the runner steps sideways onto a wall.
      const axis = B + forkWidth,
        pathX = clamp(x, -axis, axis)
      camX = pathX + (camX - pathX + (leadX - pathX) * dtX) * ex
      leadX = mix(pathX, leadX, ex)
      const lift = y * (0.24 + 0.27 * ease(1.95, 4.8, y))
      follow = lift + (follow - lift + (rise - lift) * dtY) * ey
      rise = mix(lift, rise, ey)
      // A level horizon and fixed lens keep the skyline still during swipes and stunts.
      // Average the grade on the occupied road, without looking onto an unchosen branch.
      const ahead = t.floor(s + 5, side),
        behind = t.floor(s - 5, side)
      const ground = (ahead + 4 * floor + behind) / 6
      const dir = (yaw(s - 5) + 2 * angle + yaw(s + 9)) * 0.25
      const dist = tall ? 5.5 : 5.7,
        h = tall ? 3.58 : 3.7
      const dx = Math.sin(dir),
        dz = -Math.cos(dir)
      const base = ground + follow - Math.min(4, fall * 0.48)
      cam.fov = tall ? 70 : 64
      target.fromArray(point(s, camX, base + h))
      eye.copy(target)
      eye.x -= dx * dist
      eye.z -= dz * dist
      target.x += dx * 6.4
      target.z += dz * 6.4
      target.y += -h - 0.34 + 0.18 * (ahead - behind)
      cut = Math.max(
        0,
        eye.distanceTo(actor.group.position.clone().add(V(0, 1, 0))) -
          (act === 'slide' &&
          s > r.start + 1 &&
          t.gates.some((g) => g.type === 'down' && g.side === side && g.d <= s && s - g.d < 5)
            ? 0.16
            : 1.04),
      )
    }
    if (lost && fallen > 0) {
      // Pitch forward over the lip. Keep the roof out of the sight line down the shaft.
      const w = ease(0, 0.39, fallen)
      eye.lerp(V(...point(s + 1.78, x, floor + 4.7)), w)
      target.lerp(V(...point(s + 3.24, x, H + 0.65)), w)
      cut *= 1 - w
    }
    cam.position.copy(eye)
    cam.lookAt(target)
    if (menu) cam.rotateZ(-0.13)
    if (!still && cover) cam.rotateZ(cover === 1 ? 0.185 : -0.22)
    prevS = s
    prevState = state
    cam.updateProjectionMatrix()
    animate(time, cut, floor, s, t, r.nextTrack, r.routes)
    pipeline.u.poster.value = +(menu && !cover && !whitebox)
    pipeline.render(scene, cam, s, dt, floor, cut, time, still, r)
  }
  resize()
  return { reset, render, resize, burst }
}
