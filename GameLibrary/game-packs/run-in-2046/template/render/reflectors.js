import * as T from 'three'
import { point, level, yaw, ease } from '../core/course.js'
import { stride } from '../player/stride.js'

const v = (...a) => new T.Vector3(...a),
  slot = (value) => ({ value })
const palettes = [
  [0xff6231, 0x42eaff],
  [0x6deaff, 0xff9323],
  [0x26ffdd, 0xffb13f],
  [0xff3389, 0x2cceff],
]
const tint = (s, side) => palettes[Math.min(3, Math.max(0, Math.floor(s / 144)))][+(side > 0)]
const panes = [
  [12, -1],
  [32, -1],
  [120, 1],
  [155, 1],
  [175, -1],
  [263, -1],
  [294, -1],
  [320, 1],
  [408, -1],
  [440, -1],
  [462, 1],
  [549, 1],
]
// Curved decks meet planar safety glass at the base trim. Keep mirror faces flat.
function pane(s, side) {
  const a = yaw(s),
    c = Math.cos(a),
    sn = Math.sin(a),
    o = v(...point(s, side * 4.04, 0)),
    normal = v(-c * side, 0, -sn * side)
  const bottom = level(s) - 0.11,
    lean = 0.337
  const x = o.x,
    y = level(s),
    zz = o.z
  const at = (z, h, depth = 0) => {
    const top = level(s + z) + h,
      offset = depth - lean * (top - y)
    return [x + z * sn - c * side * offset, top, zz - z * c - sn * side * offset]
  }
  const left = at(-3.75, -0.18),
    right = at(3.75, -0.18)
  const low = Math.min(left[1], right[1], bottom) - 0.09,
    high = Math.max(left[1], right[1], bottom) + 1.73
  o.y = (low + high) / 2
  o.addScaledVector(normal, -lean * (o.y - y))
  normal.y = lean
  normal.normalize()
  return { s, side, o, normal, at, w: 7.62, h: (high - low) * Math.hypot(1, lean) }
}
const guards = panes.map((p) => pane(...p))
export function glassPanels(scene, mat, Draw) {
  for (const g of guards) {
    const { at, s, side } = g,
      m = new Draw(),
      a = yaw(s),
      edge = tint(s, side)
    for (let k = 0; k < 3; k++) {
      let x = -3.735 + 2.49 * k,
        z = x + 2.468
      m.quad(at(x, 0.08), at(z, 0.08), at(z, 1.36), at(x, 1.36), 0x406075, 46)
      m.beam(at(x, 0.01), at(z, 0.01), 0.112, 0x14263a, 4)
      m.beam(at(x, 1.383), at(z, 1.383), 0.045, 0x23384a, 4)
      m.beam(at(x, 1.317, 0.015), at(z, 1.317, 0.015), 0.012, edge, 2)
      m.beam(at(x, 0.138, 0.062), at(x + 0.77, 0.138, 0.062), 0.024, edge, 47)
      for (const t of [x + 0.084, z - 0.084]) m.box(at(t, 0.163, 0.033), 0.09, 0.24, 0.113, 0x334253, a, 4)
    }
    for (let x of [-3.74, 3.734]) {
      m.beam(at(x, -0.04), at(x, 1.424), 0.056, 0x223148, 4)
      m.beam(at(x, 0.366, 0.067), at(x, 1.28, 0.067), 0.021, edge, 47)
    }
    m.finish(scene, mat).userData = { at: s, reach: 72 }
  }
}
// One physical housing for each line emitter. Every source shares the transform of its lens.
export function wetLight(a, j, k, w, pos, box, lamps) {
  if (a < 1 || a >= 575) return
  if (j && k !== j) return
  const mod = a % 12
  if (mod !== (k < 0 ? 3 : 10) && !(a % 144 > 114 && mod === (k < 0 ? 9 : 4))) return
  const x = k * (w * 0.5 + 0.062),
    s = a + 0.92,
    h = j ? 0.91 : 1.323,
    c = tint(s, k)
  const metal = 0x152135
  box(s, j, x, 0.1, 0.245, 0.48, 0.495, metal, 4)
  box(s, j, x, 0.69 * h, 0.153, h * 1.11, 0.264, metal, 4)
  box(s, j, x - 0.071 * k, 0.682 * h, 0.074, h * 0.77, 0.163, c, 47)
  box(s - 0.136, j, x, 0.738 * h, 0.067, h * 0.655, 0.028, c, 47)
  box(s, j, x, 1.245 * h, 0.232, 0.102, 0.393, metal, 4)
  box(s, j, x, 1.179 * h, 0.194, 0.044, 0.306, 0xf5fbff, 2)
  box(s, j, x, 0.25, 0.27, 0.076, 0.371, 0x42515a, 4)
  lamps.push({
    strip: true,
    s,
    position: new T.Vector4(...pos(s, j, x - 0.115 * k, 0.682 * h), h * 0.385),
    color: v((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255),
  })
}
export function lightBank(u, list, s) {
  let n = 0
  // Fade outside the reflection footprint before reusing a slot.
  for (let l of list)
    if (l.strip && l.s > s - 11 && l.s < s + 26) {
      const z = l.s - s,
        gain = ease(-11, -6, z) * (1 - ease(17, 26, z))
      u.tube.value[n].copy(l.position)
      u.radiance.value[n].copy(l.color).multiplyScalar(gain)
      if (++n === u.tube.value.length) break
    }
  for (; n < u.tube.value.length; n++) u.tube.value[n].w = 0
}

export function wetUniforms() {
  return {
    paneMap: slot(null),
    paneVP: slot(new T.Matrix4()),
    paneMix: slot(0),
    deckPlane: slot(new T.Vector4(0, 1, 0, 0)),
    mirrorReady: slot(0),
    tube: slot(Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0))),
    radiance: slot(Array.from({ length: 10 }, () => v())),
    wake: slot([new T.Vector4(0, 0, -10, 0), new T.Vector4(0, 0, -10, 0)]),
  }
}

export function steps(u, r, time) {
  const beat = Math.floor((r.s * 2) / stride),
    wake = u.wake.value
  if (beat < u.lastStep) for (let q of wake) q.z = -10
  if (beat !== u.lastStep && r.act === 'run' && r.mode === 'run' && !r.t.hole(r.s, r.side) && r.y < 0.07) {
    const d = (beat * stride) / 2
    const [x, , z] = point(d + 0.373, r.x + (beat % 2 ? 0.129 : -0.129))
    wake[beat % 2].set(x, z, time - (r.s - d) / r.pace, 0.97)
  }
  u.lastStep = beat
}
// Render only the portion of the world visible through a pane. The off-axis
// frustum starts on the glass so its framing and its back side cannot feed back.
export function paneCamera(renderer, u, mobile) {
  const cam = new T.PerspectiveCamera(),
    map = new T.WebGLRenderTarget(mobile ? 384 : 640, mobile ? 112 : 192)
  const center = v(),
    eye = v(),
    right = v(),
    viewport = new T.Frustum(),
    proj = new T.Matrix4(),
    bounds = new T.Box3()
  return (scene, camera, s) => {
    u.paneMix.value = 0
    u.paneMap.value = null
    const g = guards.find((g) => s > g.s - 16 && s < g.s + 4)
    if (!g) return
    const { o, normal, w, h, at } = g
    camera.updateMatrixWorld()
    viewport.setFromProjectionMatrix(
      proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    bounds.makeEmpty()
    for (const z of [-3.75, 3.75])
      for (const y of [0.05, 1.45]) bounds.expandByPoint(center.fromArray(at(z, y)))
    if (!viewport.intersectsBox(bounds)) return
    const dist = eye.subVectors(camera.position, o).dot(normal)
    if (dist < 0.15) return
    cam.position.copy(camera.position).addScaledVector(normal, -2 * dist)
    cam.lookAt(center.copy(cam.position).add(normal))
    cam.updateMatrixWorld()
    right.crossVectors(normal, cam.up).normalize()
    center.subVectors(o, cam.position)
    const x = right.dot(center),
      y = right.cross(normal).dot(center)
    cam.near = dist
    cam.far = 510
    cam.projectionMatrix.makePerspective(x - w / 2, x + w / 2, y + h / 2, y - h / 2, dist, cam.far)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    u.paneVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    u.under.value = 2
    renderer.setRenderTarget(map)
    renderer.render(scene, cam)
    u.under.value = 0
    u.paneMap.value = map.texture
    u.paneMix.value = ease(-16, -9, s - g.s) * (1 - ease(2, 4, s - g.s))
  }
}
