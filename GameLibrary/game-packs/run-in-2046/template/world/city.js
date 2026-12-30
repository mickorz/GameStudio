import * as T from 'three'
import { piece, collapse } from '../player/breakaway.js'
import { glassPanels, wetLight, lightBank } from '../render/reflectors.js'
import { market, plaster } from './market.js'
import { airspace } from './airspace.js'
import { roofs } from './finish.js'
import { districts } from './districts.js'
import { sky, surface } from './surface.js'
import { L, B, clamp, mix, ease, point, yaw, level } from '../core/course.js'
const V = (...p) => new T.Vector3(...p),
  TAU = 2 * Math.PI
const navy = 0x142f4e,
  ink = 0x092138,
  teal = 0x00dbc9,
  mint = 0x56ffeb,
  white = 0xf8fffa,
  blue = 0x1671eb,
  red = 0xff4b22,
  amber = 0xffac17
// The route and all buildings are solid meshes. Batch static faces by neighbourhood.
class Draw {
  constructor() {
    this.uv = []
    this.p = []
    this.c = []
    this.m = []
    this.i = []
  }
  quad(a, b, c, d, col, k = 0, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    this.uv.push(...uv)
    const n = this.p.length / 3
    this.p.push(...a, ...b, ...c, ...d)
    for (let i = 0; i < 4; i++) {
      this.c.push(col >> 16, (col >> 8) & 255, col & 255)
      this.m.push(k)
    }
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  solid(u, v, col, k) {
    this.quad(...u, col, k)
    this.quad(...v, col, k)
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4
      this.quad(u[i], v[i], v[j], u[j], col, k)
    }
  }
  box(p, w, h, d, c, t = 0, k = 0) {
    const [x, y, z] = p,
      A = Math.cos(t),
      S = Math.sin(t),
      R = (b) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => [x + (i * w * A - j * d * S) / 2, y + b, z + (i * w * S + j * d * A) / 2])
    this.solid(R(h / 2), R(-h / 2), c, k)
  }
  beam(a, b, r, col, k = 0) {
    const n = V(...b)
        .sub(V(...a))
        .normalize(),
      x = n
        .clone()
        .cross(Math.abs(n.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0))
        .normalize(),
      z = n.clone().cross(x)
    const ring = (o) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) =>
        V(...o)
          .addScaledVector(x, i * r)
          .addScaledVector(z, j * r)
          .toArray(),
      )
    this.solid(ring(a), ring(b), col, k)
  }
  finish(scene, mat) {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('tone', new T.Uint8BufferAttribute(this.c, 3, true))
    g.setAttribute('kind', new T.Uint8BufferAttribute(this.m, 1))
    g.setAttribute('unit', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.i)
    // Drop the transient double-precision arrays once uploaded into compact render buffers.
    this.uv.length = this.p.length = this.c.length = this.m.length = this.i.length = 0
    g.computeBoundingSphere()
    let obj = new T.Mesh(g, mat)
    obj.layers.enable(1)
    scene.add(obj)
    if (this.pieces) {
      obj.userData.pieces = this.pieces
      g.attributes.position.setUsage(T.DynamicDrawUsage)
    }
    return obj
  }
}
function skyline(scene, mat) {
  let seed = 46,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const trains = []
  for (let row = 0; row < 5; row++)
    for (let side of [-1, 1]) {
      let m = new Draw(),
        last = -45
      for (let s = -45; s < 665; s += 13 + rand() * 12) {
        if (s > last + 105) {
          m.finish(scene, mat).userData = { at: last + 52, reach: 257 }
          m = new Draw()
          last = s
        }
        const w = 8 + rand() * 9,
          d = 9 + rand() * 11,
          x = (27 + rand() * 9 + row * 22) * side
        let [X, , Z] = point(s, x)
        let top = -17 + rand() * (row === 0 ? 47 : row === 1 ? 66 : 102)
        for (let v = 0; v <= L; v += 6) {
          let [a, , b] = point(v)
          if (Math.hypot(a - X, b - Z) < 19) top = -36
        }
        const box = (i, y, z, width, h, depth, c, k) => m.box([X + i, y, Z + z], width, h, depth, c, 0, k)
        const paint = plaster[Math.max(0, Math.min(3, Math.floor(s / 144)))]
        const glass = paint,
          shell = paint
        rand()
        rand()
        box(0, top * 0.5 - 52, 0, w, 104 + top, d, glass, 1)
        box(0, top, 0, w + 0.7, 1.35, d + 0.7, shell)
        for (let i of [-1, 1]) {
          box(i * w * 0.47, top - 40, 0, w * 0.085, 79, d + 1, shell)
          box(0, top - 40, i * d * 0.5, 1.4, 82, 1, navy)
          if (!row) box(0, top - 24, i * (d * 0.5 + 0.57), 0.19, 45, 0.16, s < 310 ? 0xffb672 : 0x9cf5ff, 2)
          for (let j = 0; j < 4; j++)
            box(i * (w * 0.5 + 0.05), top - 2 - j * 1.1, 0, 0.3, 0.42, d * 0.95, shell)
        }
        for (let h = top - 9; h > -70; h -= 12 + rand() * 11) {
          box(0, h, 0, w + 1, 1.2, d + 1, shell)
          box(0, h - 0.85, 0, w + 0.6, 0.5, d + 0.6, navy)
          if (rand() < 0.3) box(0, h + 1, 0, w + 0.34, 0.38, d + 0.34, rand() < 0.6 ? mint : red, 2)
        }
        box(0, top + 2, 0, w * 0.63, 4, d * 0.68, navy)
        box(0, top + 4, 0, w * 0.65, 0.47, d * 0.7, shell)
        if (rand() < 0.65) {
          let h = 5 + rand() * 13
          box(0, top + 4 + h / 2, 0, 0.25, h, 0.25, shell)
          box(0, top + 4 + h, 0, 0.5, 0.6, 0.5, red, 2)
          for (let b of [-2, 2]) box(b, top + 6, 0, 1.5, 6, 1.6, shell)
        }
        if (row < 2) {
          let c = [teal, 0xffad50, 0xd495ff, 0x58ceff][Math.max(0, Math.min(3, Math.floor(s / 144)))]
          for (let j of [-1, 1]) {
            box(j * w * 0.34, top - 22, d * 0.5 + 0.34, 0.59, 44, 0.82, shell)
            for (let i = 0; i < 4; i++)
              box(j * w * 0.34, top - 5 - i * 8.6, d * 0.5 + 0.87, 0.26, 5.8, 0.29, c, 2)
          }
          if (rand() < 0.48) {
            let h = rand() * 18 + 4
            box(0, top + h / 2, 0, w * 0.38, h, d * 0.49, glass, 1)
            for (let k of [-1, 1]) box(k * w * 0.21, top + h * 0.5, 0, 0.54, h + 1.4, d * 0.56, shell)
            box(0, top + h + 0.31, 0, w * 0.47, 0.63, d * 0.55, c, 2)
            box(0, top + h + 2.1, 0, w * 0.3, 3.47, d * 0.36, navy)
          }
        }
      }
      m.finish(scene, mat).userData = { at: last + 52, reach: 257 }
    }
  let port = new Draw()
  for (let j = -5; j <= 5; j++) {
    let X = j * 12 + 2,
      Z = 40 + rand() * 52,
      H = 6 + rand() * 28
    port.box([X, -30, Z], 11, H * 2 + 60, 11, 0x347591, 0, 1)
    for (let i = 0; i < 8; i++) port.box([X, H - i * 6, Z], 11.6, 1.2, 11.6, white)
    for (let i of [-1, 1]) port.box([X + i * 4.7, H - 16, Z], 1.1, 34, 12, 0x9ab6c8)
    port.box([X, H + 1, Z], 7, 2, 7, navy)
    port.box([X, H + 6, Z], 0.27, 10, 0.27, navy)
    port.box([X, H + 11, Z], 0.46, 0.78, 0.46, red, 0, 2)
  }
  port.finish(scene, mat)
  for (let s of [-26, 33, 113, 188, 250, 314, 402, 472, 551]) {
    let m = new Draw(),
      h = level(s) + (s === -26 || s === 33 || s === 250 || s === 402 ? 14 : -13)
    const A = (x, y, z) => point(s + z, x, h + y)
    for (let z of [-2, 2]) {
      m.beam(A(-83, -1, z), A(83, -1, z), 0.69, navy)
      m.beam(A(-83, -0.33, z), A(83, -0.33, z), 0.32, white)
      m.beam(A(-83, -0.19, z), A(83, -0.19, z), 0.13, teal, 2)
    }
    for (let j = -58; j < 62; j += 4) m.beam(A(j, -1, -2), A(j, -1, 2), 0.3, ink)
    for (let x of [-38, -16, 16, 38]) m.beam(A(x, -1, 0), A(x, -97, 0), 1, navy)
    m.finish(scene, mat)
    let car = new Draw()
    for (let j = -1; j <= 1; j++) {
      car.box([j * 10, 1.6, 0], 9.86, 3.1, 3.6, white)
      car.box([j * 10, 1.92, 0], 9.92, 1.15, 3.66, ink)
      car.box([j * 10, 0.78, 0], 9.92, 0.46, 3.68, red, 2)
      for (let i = -4; i <= 4; i += 2) car.box([j * 10 + i, 1.92, 0], 0.18, 1.15, 3.7, 0x315270)
    }
    const obj = car.finish(scene, mat)
    obj.rotation.y = -yaw(s)
    trains.push((t) => obj.position.fromArray(A(((s * 5 + 154 + t * 21) % 154) - 77, 0, 0)))
  }
  // Harbour gantries, cable stays and turbine hoops identify each district.
  let pylon = new Draw()
  districts(scene, mat, Draw, trains)
  for (let s of [287, 314, 343, 393, 423, 477, 543, 557, 571]) {
    const hoop = s > 470 ? 10.8 : 14
    for (let k = 0; k < 36; k++) {
      let N = (i, r) => point(s, Math.cos((i * TAU) / 36) * r, level(s) + Math.sin((i * TAU) / 36) * r + 1)
      pylon.beam(N(k, hoop), N(k + 1, hoop), 0.65, k % 9 < 2 ? blue : navy)
      pylon.beam(N(k, hoop - 0.68), N(k + 1, hoop - 0.68), 0.135, s > 470 ? amber : mint, 2)
      pylon.beam(N(k, hoop + 0.96), N(k + 1, hoop + 0.96), 0.16, 0x94acbf, 4)
      if (k % 3 === 0) {
        pylon.beam(N(k, hoop + 0.4), N(k, hoop + 1.87), 0.4, 0xb8cada)
        pylon.beam(N(k, hoop + 1.88), N(k, hoop + 2.12), 0.31, s > 470 ? 0xff5789 : mint, 2)
      }
    }
  }
  pylon.finish(scene, mat)
  return trains
}
export function city(scene, t, whitebox, u) {
  const mat = surface(u, whitebox)
  sky(scene, u)
  let anim = whitebox ? [] : skyline(scene, mat)
  if (!whitebox) {
    market(scene, mat, Draw, anim)
    glassPanels(scene, mat, Draw)
  }
  if (!whitebox) {
    const cityField = roofs(scene)
    mat.uniforms.cityField.value = cityField
    airspace(scene, mat, Draw, anim, u)
    mat.addEventListener('dispose', () => cityField.dispose(), { once: true })
  }
  // Stream one span at a time. The skyline, citizens and lighting live across circuits.
  function* spans(scene, t, lamps) {
    let m = new Draw()
    const pos = (s, j, x = 0, y = 0) =>
      point(s, t.center(j && !t.fork(s) ? s - 0.00001 : s, j) + x, t.floor(s, j) + y)
    const box = (s, j, x, y, w, h, d, c, k = 0) => m.box(pos(s, j, x, y), w, h, d, c, yaw(s), k)
    function deck(a, b, j, x, w, h, depth, c, k = 0) {
      let slice = (d) => [
        pos(d, j, x - w / 2, h),
        pos(d, j, x + w / 2, h),
        pos(d, j, x + w / 2, h - depth),
        pos(d, j, x - w / 2, h - depth),
      ]
      m.solid(slice(a), slice(b), c, k)
    }
    function chev(s, j, x, y, sign, c, scale = 1, flat = false) {
      for (let l of [-1, 1])
        m.beam(
          pos(s, j, x - l * 0.48 * scale, y),
          pos(s + (flat ? 0.4 * sign * scale : 0), j, x, y + (flat ? 0 : 0.34 * sign * scale)),
          0.086 * scale,
          c,
          2,
        )
    }
    const lamp = (s, j, x, h, tint, radius) => {
      if (!whitebox)
        lamps.push({
          s,
          position: new T.Vector4(...pos(s, j, x, h), radius),
          color: new T.Vector3((tint >> 16) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255),
        })
    }
    if (!whitebox)
      for (let [s, j] of [
        [10, 1],
        [17, -1],
        [31, 1],
        [38, -1],
        [119, -1],
        [132, 1],
        [150, -1],
        [157, 1],
        [174, 1],
        [184, -1],
        [261, 1],
        [279, -1],
        [297, 1],
        [313, -1],
        [400, 1],
        [419, -1],
        [444, 1],
        [461, -1],
        [554, -1],
        [571, 1],
      ]) {
        lamps.push({
          s,
          accent: true,
          position: new T.Vector4(...point(s + 3.8, 4.45 * j, level(s) + 2.04), 6.71),
          color: new T.Vector3(1.56, 0.107, 0.043),
        })
      }
    // End each mesh at physical gaps and junctions, including the bearing structure.
    for (let a = -21; a < L + 28; a++) {
      for (let j of t.fork(a + 0.5) ? [-1, 1] : [0]) {
        if (t.hole(a + 0.5, j)) continue
        let w = j ? 3.55 : 7.65
        // Share edges on slopes. Longitudinal seams interlock until each tile releases.
        const columns = j ? 4 : 7
        for (let i = 0; i < columns; i++) {
          const start = m.p.length,
            col = i - (columns - 1) * 0.5
          const edge = (k, d) =>
            w * (k / columns - 0.5) + (k === 0 || k === columns ? 0 : Math.sin(k * 17 + d * 1.83) * 0.129)
          const row = (d, h) => [pos(d, j, edge(i, d), h), pos(d, j, edge(i + 1, d), h)]
          const [l, r] = row(a, 0.02),
            [u, v] = row(a + 1, 0.02),
            [L1, R1] = row(a, -0.61),
            [U1, V1] = row(a + 1, -0.61)
          const body = 0x344957
          m.quad(l, r, v, u, (Math.round((255 * w) / 20) << 16) + 0xe4ea, 3, [
            edge(i, a),
            a,
            edge(i + 1, a),
            a,
            edge(i + 1, a + 1),
            a + 1,
            edge(i, a + 1),
            a + 1,
          ])
          m.quad(l, r, R1, L1, body, 4)
          m.quad(u, v, V1, U1, body, 4)
          m.quad(l, u, U1, L1, body, 4)
          m.quad(r, v, V1, R1, body, 4)
          m.quad(L1, R1, V1, U1, navy, 4)
          // A recessed copper contact is revealed only by the separating faces.
          const x = (col * w) / columns,
            mid = (edge(i, a) + edge(i + 1, a)) * 0.5
          const contact = (z, h) => pos(a - 0.005, j, mid + (z * w) / columns, h)
          m.quad(
            contact(-0.35, -0.087),
            contact(0.12, -0.087),
            contact(0.12, -0.119),
            contact(-0.35, -0.119),
            i % 3 ? 0xc55c26 : 0x288cb1,
            47,
          )
          if (!j && a % 3 === 0 && Math.abs(col) === 1)
            deck(a, a + 1, j, (col * B) / 2, 0.065, 0.034, 0.02, white, 2)
          piece(m, start, a + 1, j, pos(a + 0.5, j, x), col)
          const chip = m.p.length
          box(a + 0.58, j, x + 0.18, -0.14, 0.17, 0.079, 0.145, 0x6189a2, 4)
          box(a + 0.42, j, x - 0.27, -0.079, 0.023, 0.022, 0.065, i % 2 ? 0xffab47 : 0x49ceea, 47)
          piece(m, chip, a + 1, j, pos(a + 0.5, j, x), col, 'chip')
        }
        for (let k of [-1, 1]) {
          const start = m.p.length
          deck(a, a + 1, j, k * (w / 2 - 0.09), 0.18, 0.065, 0.47, navy)
          deck(a, a + 1, j, k * (w / 2 - 0.245), 0.11, 0.032, 0.03, teal, 2)
          deck(a, a + 1, j, k * w * 0.5, 0.085, -0.31, 0.19, j ? teal : blue, 2)
          if (a % 4 === 0) {
            deck(a, a + 0.93, j, k * (w / 2 - 0.46), 0.19, 0.052, 0.025, 0x7092a5)
            for (let u of [0.25, 0.5, 0.75]) box(a + u, j, k * (w / 2 - 0.46), 0.067, 0.12, 0.01, 0.05, navy)
          }
          if (a % 5 === 0) box(a + 0.5, j, k * (w / 2 - 0.54), 0.039, 0.22, 0.02, 0.22, 0x66829c)
          if (a % 8 === 0) {
            box(a + 0.5, j, (k * w) / 2, -0.48, 0.33, 1.4, 0.78, ink)
            if (!whitebox) {
              const x = k * (w / 2 + 0.11),
                z = a + 0.5,
                co =
                  a < 142 ? 0x9ffff2 : a < 281 ? 0xffae48 : a < 431 ? 0x8ccfff : k < 0 ? 0xff6d9e : 0x53cfff
              box(z, j, x, 0.16, 0.31, 0.54, 0.59, 0x43556a, 4)
              box(z, j, x, 0.38, 0.25, 0.23, 0.47, co, 2)
              box(z, j, x, 0.53, 0.32, 0.082, 0.62, ink, 4)
              box(z, j, k * (w / 2 - 0.04), 0.083, 0.31, 0.064, 0.19, co, 2)
              lamp(z, j, x, 0.55, co, 2.83)
            }
          }
          if (!whitebox) {
            wetLight(a, j, k, w, pos, box, lamps)
            if (a % 2 === 0)
              deck(a + 0.08, a + 0.93, j, k * (w / 2 + 0.026), 0.114, -0.64, 0.237, 0x96a8b6, 4)
            if (a % 4 === 1) {
              const x = k * (w / 2 - 0.69)
              for (let q = 0; q < 4; q++)
                deck(a + 0.16 + 0.21 * q, a + 0.24 + 0.21 * q, j, x, 0.22, 0.045, 0.025, 0x24374a, 4)
            }
            if (a % 4 === 0) box(a + 0.5, j, k * (w / 2 + 0.12), -0.61, 0.19, 0.8, 0.35, 0x70869a, 4)
          }
          piece(m, start, a + 1, j, pos(a + 0.5, j, k * (w / 2 - 0.14)), k, 'rim')
        }
        if (!j && a % 11 === 0) {
          box(a + 0.5, j, 0, -47, 6.9, 91, 6.9, 0x22729a, 1)
          box(a + 0.5, j, 0, -1.47, 7.36, 1.1, 7.4, navy)
          for (let k of [-1, 1]) box(a + 0.5, j, k * 3.27, -43, 0.55, 82, 7.4, 0xafc8d2)
        }
        if (j && a % 13 === 0) {
          for (let k of [-1, 1]) m.beam(pos(a, j, k * 1.62, -0.8), pos(a, j, 0, -5), 0.21, navy)
          box(a, j, 0, -37, 0.82, 65, 0.87, 0x354358, 4)
          for (let h of [-5, -5.65, -13, -21]) box(a, j, 0, h, 1.13, 0.285, 1.17, 0x8ca9bd, 4)
        }
      }
      if (a % 32 === 31 || a === L + 27) {
        Object.assign(m.finish(scene, mat).userData, { at: a - 16, reach: 165 })
        m = new Draw()
        yield
      }
    }
    // Caution bands, track furniture and hand-painted directional symbols
    function stripes(d, j, w, y) {
      for (let a = -w / 2 + 0.3; a < w / 2 - 0.2; a += 0.52)
        m.beam(pos(d, j, a - 0.13, y - 0.14), pos(d, j, a + 0.13, y + 0.14), 0.092, ink)
    }
    for (let { d, side: j, type, x } of t.gates) {
      yield
      let w = j ? 3.54 : 7.62
      const start = m.p.length,
        detach = () => piece(m, start, d, j, pos(d, j), 0, 'mark')
      if (type === 'block') {
        box(d, j, x, 1.45, 2.47, 2.9, 1.9, 0xc54019, 5)
        for (let n = -4; n <= 4; n++) box(d - 0.959, j, x + n * 0.222, 1.45, 0.083, 2.58, 0.089, 0xe3531e, 6)
        for (let n of [-1, 1]) {
          box(d - 1, j, x, 1.45 + n * 1.23, 2.34, 0.163, 0.081, ink, 4)
          for (let k of [-1, 1])
            box(d - 1.05, j, x + k * 0.865, 1.45 + n * 1.22, 0.32, 0.072, 0.141, amber, 2)
        }
        lamp(d - 1.36, j, x, 1, red, 3.9)
        for (let i of [-1, 1]) {
          box(d, j, x + i * 1.08, 1.44, 0.19, 2.96, 2.02, ink)
          box(d - 1.046, j, x + i * 0.865, 1.45, 0.052, 2.34, 0.071, 0xbba37b, 4)
          for (let y of [0.46, 1.49, 2.41]) {
            box(d - 1.092, j, x + i * 0.866, y, 0.185, 0.106, 0.07, 0x263846, 4)
            for (let p of [-1, 1])
              box(d - 1.131, j, x + i * 0.865 + p * 0.058, y, 0.025, 0.035, 0.034, 0xebe1b7, 4)
          }
          box(d - 1.13, j, x + i * 0.765, 0.545, 0.27, 0.053, 0.073, 0xb57a43, 4)
          m.beam(pos(d - 1.06, j, x + i * 0.68, 0.75), pos(d - 1.06, j, x - i * 0.68, 2.12), 0.13, white, 2)
        }
        box(d, j, x, 2.89, 2.52, 0.2, 2, navy)
        detach()
        continue
      }
      let down = type === 'down'
      if (type === 'gap' || type === 'launch') {
        deck(d - 1.8, d, j, 0, w, 0.073, 0.14, type === 'gap' ? red : blue, 2)
        for (let k of j ? [0] : [-B, 0, B])
          for (let i = 0; i < 2; i++) chev(d - 1.54 + i * 0.69, j, k, 0.11, 1, white, 1, true)
        for (let i of [-1, 1]) {
          box(d, j, i * w * 0.49, 0.76, 0.19, 1.55, 0.26, ink)
          box(d, j, i * w * 0.49, 1.56, 0.22, 0.47, 0.3, amber, 2)
        }
        detach()
        continue
      }
      let h = down ? 1.07 : 0.05
      lamp(d - 0.7, j, 0, h + 0.61, down ? 0xff2663 : 0xff7e1a, 4.6)
      if (!whitebox)
        for (let i of [-1, 1]) {
          const x = i * (w / 2 - 0.155)
          box(d, j, x, h + 0.59, 0.297, 1.28, 0.87, ink, 4)
          box(d - 0.45, j, x, h + 0.7, 0.166, 0.67, 0.083, 0x8ca5b1, 4)
          for (let n of [0.25, 0.92]) box(d - 0.5, j, x, h + n, 0.097, 0.104, 0.042, 0xffffd1, 2)
          for (let k = 0; k < 5; k++)
            box(d - 0.333, j, i * (w / 2 - 0.51 - k * 0.073), h + 0.725, 0.04, 0.45, 0.048, 0x521826, 4)
          if (!j) box(d - 0.33, j, i * B * 0.5, h + 0.715, 0.029, 0.78, 0.17, ink, 4)
          for (let y of [h + 0.375, h + 1.038]) box(d - 0.34, j, 0, y, w - 0.57, 0.022, 0.04, 0xffcb9a, 6)
        }
      box(d, j, 0, h + 0.6, w, 1.16, 0.64, down ? 0xc51c68 : red, 6)
      box(d, j, 0, h + 0.16, w, 0.31, 0.7, amber, 2)
      stripes(d - 0.39, j, w, h + 0.16)
      box(d, j, 0, h + 1.16, w, 0.14, 0.74, ink)
      if (down) for (let i of [-1, 1]) box(d, j, i * (w / 2 - 0.08), 1.44, 0.25, 3, 0.94, navy)
      for (let k of j ? [0] : [-B, 0, B])
        chev(d - 0.39, j, k, h + (down ? 0.9 : 0.54), down ? -1 : 1, white, 1.27)
      detach()
    }
    for (let f of t.forks)
      for (let j of [-1, 1]) {
        yield
        let r = f.roads[j],
          c = r.tech ? blue : teal
        if (!whitebox) lamp(f.a, j, 0, 2, c, 4.4)
        for (let i of [-1, 1]) {
          let x = i * 1.71
          box(f.a + 0.3, j, x, 1.65, 0.14, 3.3, 0.24, navy)
          box(f.a + 0.3, j, x, 1.18, 0.25, 2.22, 0.37, ink, 4)
          for (let n of [0.3, 0.6, 0.9, 1.2, 1.5]) box(f.a + 0.09, j, x, n, 0.245, 0.067, 0.08, 0x99b5bc, 4)
          m.beam(pos(f.a + 0.3, j, x, 2.78), pos(f.a + 0.3, j, x * 0.68, 3.38), 0.097, 0x718899, 4)
          box(f.a + 0.3, j, x, 2.78, 0.23, 1.46, 0.29, c, 2)
        }
        box(f.a + 0.3, j, 0, 3.4, 3.64, 0.24, 0.33, c, 2)
        for (let i = 0; i < (r.tech ? 3 : 1); i++)
          box(f.a + 0.1, j, r.tech ? (i - 1) * 0.45 : 0, 3.4, 0.24, 0.32, 0.16, white, 2)
        if (!whitebox && r.type === 'tunnel') {
          for (let d = r.a + 3; d < r.b - 2; d++) {
            deck(d, d + 1, j, 0, 5.8, 5.15, 0.32, ink, 4)
            for (let k of [-1, 1]) {
              deck(d, d + 1, j, k * 1.17, 0.19, 4.83, 0.08, 0xffe8c2, 2)
              if (d % 4 === 0) {
                box(d, j, k * 2.21, 1.95, 0.36, 6.2, 0.56, 0x475d75, 4)
                box(d - 0.3, j, k * 2.21, 2.12, 0.13, 3.8, 0.06, teal, 2)
                m.beam(pos(d, j, k * 2.21, 3.61), pos(d, j, k * 1.25, 4.77), 0.15, 0x8eacc2, 4)
              }
            }
          }
        }
        if (r.type === 'wall') {
          // End the wall and its pylons at the takeoff and landing seams.
          for (let d = r.a; d < r.b; d++) {
            deck(d, d + 1, j, j * 1.05, 1.25, 5.7, 13, d % 4 ? 0x1e5682 : 0x194368, 5)
            for (let h of [-0.45, 3.4, 5.6]) deck(d, d + 1, j, j * 0.34, 0.23, h, 0.18, mint, 2)
            deck(d + 0.04, d + 0.98, j, j * 0.36, 0.15, 1.47, 1.52, blue, 5)
            if (d % 3 === 0)
              for (let k of [-1, 1])
                m.beam(pos(d, j, j * 0.2, 1.37 + k * 0.59), pos(d + 0.64, j, j * 0.2, 1.37), 0.087, white, 2)
            if (d % 4 === 0) deck(d, d + 0.31, j, j * 1.4, 1.2, 6.6, 21, navy)
            if (!whitebox) {
              deck(d + 0.05, d + 0.94, j, j * 0.37, 0.174, 5.29, 1.51, d % 3 ? 0x516478 : 0x2a6176, 4)
              for (let h of [1.82, 3.12, 5.46]) deck(d, d + 1, j, j * 0.284, 0.18, h, 0.078, 0x93aabb, 4)
              if (d % 3 === 1) {
                for (let h of [2.1, 2.3, 2.5, 2.7, 2.9])
                  deck(d + 0.12, d + 0.83, j, j * 0.31, 0.28, h, 0.116, ink, 4)
                lamp(d, j, -j * 0.59, 1.9, teal, 3)
              }
              if (d % 3 === 0) deck(d + 0.13, d + 0.78, j, j * 0.21, 0.27, 4.57, 0.26, 0xffecbe, 2)
            }
          }
        }
        if (r.type === 'bar') {
          let d = r.a + 8.5
          for (let i of [-1, 1]) {
            box(d, j, i * 1.9, 0.33, 0.23, 9, 0.32, ink)
            box(d, j, i * 1.9, 4.4, 0.55, 1.4, 0.55, 0xca8121, 4)
            for (let h of [3.67, 5.04]) {
              box(d, j, i * 1.9, h, 0.65, 0.185, 0.68, ink, 4)
              box(d - 0.37, j, i * 1.9, h, 0.38, 0.073, 0.063, 0xffba3c, 2)
            }
            for (let h of [3.89, 4.09, 4.68, 4.88]) box(d - 0.29, j, i * 1.9, h, 0.34, 0.076, 0.1, 0x503827)
            box(d, j, i * 1.9, 4.36, 0.71, 0.34, 0.75, 0x516a83, 4)
            box(d - 0.4, j, i * 1.9, 4.37, 0.136, 0.154, 0.14, white, 2)
            for (let h of [1, 1.2, 1.4, 2.8, 3]) box(d, j, i * 1.9, h, 0.32, 0.1, 0.42, 0x95b0c8, 4)
            box(d, j, i * 1.9, -32, 0.76, 56, 0.74, 0x495a71, 4)
            for (let n of [-1, 1])
              m.beam(
                pos(n < 0 ? r.a - 0.51 : r.b + 0.45, j, i * 1.71, -0.68),
                pos(d, j, i * 1.9, 3.4),
                0.045,
                ink,
                4,
              )
          }
          m.beam(pos(d, j, -2, 4.37), pos(d, j, 2, 4.37), 0.104, red, 2)
          m.beam(pos(d, j, -0.7, 4.37), pos(d, j, 0.7, 4.37), 0.118, navy)
        }
        if (r.type === 'zip') {
          for (let d of [r.a, r.b]) {
            for (let i of [-1, 1]) box(d, j, i * 1.53, 1.76, 0.24, 3.6, 0.35, navy)
            box(d, j, 0, 3.55, 3.42, 0.3, 0.45, amber)
            box(d, j, 0, 2.97, 0.171, 1.17, 0.19, 0x526780, 4)
            box(d, j, 0, 2.39, 0.52, 0.39, 0.44, ink, 4)
            box(d - 0.24, j, 0, 2.4, 0.29, 0.14, 0.08, mint, 2)
            for (let i of [-1, 1]) {
              box(d, j, i * 1.53, 2.97, 0.38, 0.8, 0.49, 0x7692ae, 4)
              for (let h of [2.72, 2.91, 3.1]) box(d - 0.26, j, i * 1.53, h, 0.33, 0.079, 0.054, 0xc5fcff, 2)
            }
          }
          for (let d = r.a; d < r.b; d++) {
            let p = (s) => (s - r.a) / (r.b - r.a),
              N = (s) => pos(s, j, 0, 2.18 + 4.2 * p(s) * (1 - p(s)))
            m.beam(N(d), N(d + 1), 0.065, ink)
          }
        }
      }
    // Matching luminous transfer bays at both ends conceal the change of origin.
    for (let range of [
      [-14, 0],
      [L - 3, L + 16],
    ])
      for (let d = range[0]; d < range[1]; d++) {
        for (let side of [-1, 1]) {
          box(d, 0, side * 4.15, 3.23, 0.36, 7.15, 1.05, ink)
          box(d, 0, side * 3.93, 1.09, 0.07, 0.132, 1.04, mint, 2)
          if (d % 2 === 0) box(d, 0, side * 3.92, 3.72, 0.14, 4.95, 0.14, teal, 2)
        }
        box(d, 0, 0, 6.45, 8.47, 0.5, 1.08, navy)
        if (d % 2 === 0) box(d, 0, 0, 6.14, 8.05, 0.12, 0.14, mint, 2)
      }
    for (let s of [0, 144, 288, 432, L]) {
      for (let j of [-1, 1]) {
        box(s, 0, j * 4.32, 2.75, 0.83, 6.45, 1.5, navy)
        box(s, 0, j * 4, 2.75, 0.33, 5.65, 1.55, mint, 2)
        box(s, 0, j * 4.46, 5.87, 0.93, 1.14, 1.64, white)
        box(s, 0, j * 4.32, 7, 0.13, 2.56, 0.2, ink)
      }
      box(s, 0, 0, 5.32, 8.2, 0.81, 1.2, ink)
      for (let i = -6; i <= 6; i++) box(s - 0.61, 0, i * 0.58, 5.3, 0.48, 0.34, 0.14, teal, 2)
    }
    m.finish(scene, mat)
  }
  const blocks = scene.children.filter((o) => o.userData.reach)
  function create(track) {
    const group = new T.Group(),
      lamps = []
    return { track, group, lamps, job: spans(group, track, lamps) }
  }
  function step(asset) {
    if (asset.job && asset.job.next().done) asset.job = null
  }
  function load(asset) {
    while (asset.job) step(asset)
  }
  function dispose(a) {
    if (a && a !== initial) {
      scene.remove(a.group)
      a.group.traverse((o) => o.geometry?.dispose())
      a.job?.return()
    }
  }
  const initial = create(t)
  load(initial)
  scene.add(initial.group)
  let active = initial,
    pending = null
  return (time, cut, base, s, track = t, next = null, routes = '') => {
    if (active.track !== track) {
      scene.remove(active.group)
      dispose(active)
      const current = track === t ? initial : pending?.track === track ? pending : create(track)
      if (current !== pending) dispose(pending)
      active = current
      pending = null
      load(active)
      scene.add(active.group)
    }
    if (!next && pending) {
      dispose(pending)
      pending = null
    }
    if (next) {
      if (pending?.track !== next) {
        dispose(pending)
        pending = create(next)
      }
      step(pending)
    }
    const lamps = active.lamps
    for (const o of active.group.children)
      if (o.userData.reach) o.visible = Math.abs(s - o.userData.at) < o.userData.reach
    for (const o of active.group.children) if (o.visible && o.userData.pieces) collapse(o, s, routes, track)
    if (!whitebox) {
      lightBank(u, lamps, s)
      const nearest = lamps
        .filter((l) => !l.strip && Math.abs(s + 2 - l.s) < 13)
        .sort((a, b) => Math.abs(a.s - s - 2) - Math.abs(b.s - s - 2))
      for (let i = 0; i < u.lamps.value.length; i++) {
        let l = nearest[i]
        if (!l) {
          u.lamps.value[i].w = 0
          continue
        }
        u.lamps.value[i].copy(l.position)
        u.rgb.value[i]
          .copy(l.color)
          .multiplyScalar(
            (1 - ease(8, 12, Math.abs(s + 2 - l.s))) *
              (l.accent ? 0.45 + 0.64 * Math.pow(0.5 + 0.5 * Math.cos(time * 1.64 + l.s), 4) : 1),
          )
      }
    }
    for (let o of blocks) o.visible = Math.abs(s - o.userData.at) < o.userData.reach
    anim.forEach((a) => a(time, s))
  }
}
