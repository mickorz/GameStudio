import * as T from 'three'
import { point, level, yaw } from '../core/course.js'
const iron = 0x182634,
  cream = 0xe3d6b5,
  rust = 0xb95830,
  red = 0xbc2b21,
  sea = 0x699da8
// One mineral paint per neighbourhood, encoded into the wall vertices. Light is independent.
export const plaster = [0x499dba, 0xcc7855, 0x4eab94, 0x8983b8]
const zone = (s) => Math.min(3, Math.max(0, Math.floor(s / 144))),
  tau = 2 * Math.PI
function resident(scene, mat, Draw, anim, P, angle, s, j, id, walk) {
  const root = new T.Group(),
    skin = 0xe5a382,
    hair = [0x221726, 0x462422, 0x24303a, 0x382922][id % 4]
  const top = [0xf69a99, 0xe8d5a9, 0x49b3c3, 0xe5763d, 0xe6dfdc][id % 5],
    pants = [0x295278, 0x2b2432, 0x764333][id % 3]
  scene.add(root)
  root.name = 'resident-' + id
  function piece(x, y, z, fn) {
    let m = new Draw()
    const box = (x, y, z, w, h, d, c) => m.box([x, y, z], w, h, d, c, 0, 9)
    function section(rows, color, n = 9) {
      let at = (k, i) => [
        Math.sin((i * tau) / n) * rows[k][1],
        rows[k][0],
        Math.cos((i * tau) / n) * rows[k][2] + (rows[k][3] || 0),
      ]
      for (let k = 1; k < rows.length; k++)
        for (let i = 0; i < n; i++) m.quad(at(k - 1, i), at(k - 1, i + 1), at(k, i + 1), at(k, i), color, 9)
    }
    fn(box, section)
    const o = m.finish(root, mat)
    o.position.set(x, y, z)
    return o
  }
  const body = piece(0, 0.85, 0, (b, h) => {
    h(
      [
        [-0.055, 0, 0],
        [0, 0.24, 0.17],
        [0.31, 0.172, 0.143],
        [0.5, 0.25, 0.157],
        [0.585, 0.18, 0.124],
        [0.61, 0.088, 0.09],
      ],
      top,
    )
    h(
      [
        [0.53, 0.084, 0.1],
        [0.68, 0.078, 0.073],
        [0.715, 0, 0],
      ],
      skin,
    )
    b(0, 0.01, 0, 0.411, 0.12, 0.261, pants)
    b(-0.098, 0.378, 0.14, 0.097, 0.089, 0.029, cream)
    b(0, 0.306, -0.186, 0.36, 0.388, 0.134, iron)
    for (let k of [-1, 1]) b(k * 0.145, 0.448, 0.108, 0.04, 0.263, 0.067, iron)
  })
  const head = piece(0, 1.53, 0, (b, h) => {
    h(
      [
        [-0.082, 0.04, 0.045, 0.05],
        [0, 0.152, 0.135, 0.024],
        [0.157, 0.165, 0.168],
        [0.25, 0.065, 0.1],
      ],
      skin,
    )
    h(
      [
        [0.104, 0.172, 0.18, -0.017],
        [0.232, 0.177, 0.173, -0.015],
        [0.292, 0.1, 0.12],
        [0.309, 0, 0],
      ],
      hair,
    )
    b(0, 0.04, -0.102, 0.289, 0.231, 0.15, hair)
    for (let k of [-1, 1]) {
      b(k * 0.062, 0.044, 0.153, 0.02, 0.032, 0.021, iron)
      b(k * 0.155, 0.072, 0.041, 0.044, 0.14, 0.144, hair)
    }
    if (id % 2 === 0) b(0, -0.1, -0.198, 0.15, 0.442, 0.158, hair)
    else b(0, 0.141, 0.124, 0.334, 0.047, 0.246, top)
  })
  const feet = [],
    arms = []
  for (let k of [-1, 1]) {
    feet.push(
      piece(k * 0.109, 0.877, 0, (b, h) => {
        h(
          [
            [-0.81, 0.06, 0.073],
            [-0.414, 0.087, 0.079, 0.031],
            [-0.11, 0.117, 0.123],
            [0.029, 0.115, 0.109],
          ],
          pants,
        )
        b(0, -0.794, 0.044, 0.147, 0.126, 0.249, id % 2 ? cream : red)
        b(0, -0.855, 0.044, 0.156, 0.034, 0.26, cream)
      }),
    )
    arms.push(
      piece(k * 0.226, 1.352, 0, (b, h) => {
        h(
          [
            [-0.294, 0.082, 0.071],
            [0.014, 0.097, 0.108],
            [0.051, 0.03, 0.041],
          ],
          top,
        )
        b(0, -0.363, 0.026, 0.107, 0.176, 0.108, skin)
        b(0, -0.452, 0.089, 0.105, 0.092, 0.195, skin)
        if (!walk && k === 1) b(0, -0.526, 0.146, 0.092, 0.06, 0.153, iron)
      }),
    )
  }
  root.scale.setScalar(id % 2 ? 0.96 : 1.035)
  anim.push((time, at) => {
    root.visible = s - at > -10 && s - at < 56
    if (!root.visible) return
    const phase = time * 0.52 + id * 0.75,
      move = walk ? 0.63 + Math.sin(phase) * 1.78 : -1.32
    root.position.fromArray(P(move, walk ? 0.026 * Math.abs(Math.cos(time * 4)) : 0, walk ? 1.97 : 1.308))
    const face = walk ? 1.57 * Math.tanh(6 * Math.cos(phase)) : Math.PI + 0.338
    root.rotation.y = -angle + face
    const looking = at > s - 11 && at < s + 2
    head.rotation.y = 0.26 * Math.sin(time * 0.94 + id) + (looking ? (walk ? -face * 0.48 : 0.56) : 0)
    head.rotation.x = walk ? -0.025 : 0.155 + 0.073 * Math.sin(time)
    body.scale.y = 1 + 0.009 * Math.cos(time * 3)
    const stride = walk ? 0.383 * Math.sin(time * 5.06 + id) * Math.abs(Math.cos(phase)) : 0
    feet[0].rotation.x = stride
    feet[1].rotation.x = -stride
    arms[0].rotation.x = -stride
    arms[1].rotation.x = walk ? stride : -1.17 + 0.079 * Math.sin(time * 2)
    if (walk && looking) {
      arms[1].rotation.x = -2.4
      arms[1].rotation.z = 0.43 + 0.32 * Math.sin(time * 7)
    }
  })
}
export function market(scene, mat, Draw, anim) {
  const stalls = [
    [-9, -1],
    [10, 1],
    [17, -1],
    [31, 1],
    [38, -1],
    [56, -1],
    [69, 1],
    [85, -1],
    [104, 1],
    [119, -1],
    [132, 1],
    [150, -1],
    [157, 1],
    [174, 1],
    [184, -1],
    [203, -1],
    [230, 1],
    [242, -1],
    [261, 1],
    [279, -1],
    [297, 1],
    [313, -1],
    [341, -1],
    [362, 1],
    [382, -1],
    [400, 1],
    [419, -1],
    [444, 1],
    [461, -1],
    [478, 1],
    [501, -1],
    [531, 1],
    [554, -1],
    [571, 1],
  ]
  for (let [id, [s, j]] of stalls.entries()) {
    const m = new Draw(),
      wide = s % 144 > 39 && s % 144 < 120
    const x = (wide ? 12.82 : s > 432 ? 8.79 : 7.59) * j,
      h = level(s) + (wide ? 1.12 : -0.34)
    const angle = yaw(s) + j * Math.PI * 0.5,
      [X, , Z] = point(s, x, h),
      c = Math.cos(angle),
      sn = Math.sin(angle)
    const P = (a, b, d) => [X + c * a - sn * d, h + b, Z + c * d + sn * a]
    const box = (x, y, z, w, h, d, col, k = 27) => m.box(P(x, y, z), w, h, d, col, angle, k)
    const beam = (p, q, r, col = iron, k = 27) => m.beam(P(...p), P(...q), r, col, k)
    const wall = plaster[zone(s)]
    const paint = (x, y, z, w, h, d) =>
      box(x, y, z, w, h, d, wall, h === 49 ? 52 + (id % 3) : w === 11.74 ? 51 : h === 44 ? 55 : 26)
    const sign = (x, y, z, w, h, id, forward = false) => {
      const face = (a, b) => (forward ? P(x + j * 0.082, y + b, z - j * a) : P(x + a, y + b, z + 0.082))
      box(x, y, z, forward ? 0.15 : w + 0.065, h + 0.064, forward ? w + 0.065 : 0.15, iron)
      m.quad(
        ...[
          [-1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ].map(([a, b]) => face((a * w) / 2, (b * h) / 2)),
        cream,
        30 + id,
      )
    }
    const curve = (p, q, sag, depth, r, col = iron) => {
      let last = p
      for (let k = 1; k <= 9; k++) {
        let t = k / 9,
          b = t * (1 - t) * 4,
          pt = p.map((v, i) => v * (1 - t) + t * q[i])
        pt[1] -= sag * b
        pt[2] += depth * b
        beam(last, pt, r, col)
        last = pt
      }
    }
    function lamp(x, y, z, r) {
      const rings = [
        [-1.29, 0.47],
        [-1, 0.73],
        [-0.64, 0.952],
        [0, 1],
        [0.64, 0.95],
        [1, 0.73],
        [1.26, 0.47],
      ]
      const pt = (k, i) =>
        P(
          x + r * rings[k][1] * Math.cos((i * tau) / 12),
          y + r * rings[k][0],
          z + r * rings[k][1] * Math.sin((i * tau) / 12),
        )
      for (let b = 0; b < 6; b++)
        for (let k = 0; k < 12; k++) m.quad(pt(b, k), pt(b, k + 1), pt(b + 1, k + 1), pt(b + 1, k), red, 29)
      for (let k of [-1, 1]) box(x, y + k * r * 1.28, z, 1.07 * r, 0.183 * r, 1.05 * r, iron)
      box(x, y + 0.52, z, 0.035, 0.68, 0.035, iron)
    }
    // The shopfronts, concrete walks and balconies have actual thickness and open drops.
    paint(0, -14, -2.1, 11.6, 49, 4.16)
    for (let floor of [-9.2, -4.6, 0, 4.6, 9.2]) {
      paint(0, floor - 0.331, 1.08, 11.74, 0.65, 2.72)
      box(0, floor - 0.68, 1.26, 11.7, 0.053, 2.29, iron)
      box(0, floor + 0.982, 2.408, 11.69, 0.065, 0.065, rust, 28)
      box(0, floor + 0.08, 2.408, 11.69, 0.062, 0.062, rust, 28)
      for (let n = -12; n <= 12; n++) {
        box(n * 0.475, floor + 0.518, 2.408, 0.034, 0.96, 0.034, rust, 28)
        if (n % 4 === 0 && floor === 0) box(n * 0.475, 0.075, 2.408, 0.098, 0.146, 0.092, 0x693829)
      }
      for (let a of [-3.5, 0.16, 3.35]) {
        box(a, floor + 2, 0.038, 2.42, 2.55, 0.103, iron)
        box(a, floor + 2, 0.097, 2.24, 2.4, 0.03, 0x16374a, 1)
        for (let k of [-1, 1]) box(a + k * 0.53, floor + 2, 0.118, 0.037, 2.43, 0.06, sea)
        box(a, floor + 2.49, 0.11, 2.34, 0.052, 0.06, sea)
      }
    }
    paint(-4.68, -10, 0.29, 2.15, 44, 1.22)
    for (let z of [0.53, 0.98]) {
      const offset = z > 0.7 ? -3.845 : 4.966
      box(offset, -5, z, 0.125, 28, 0.133, cream)
      for (let y = -10; y < 9; y += 1.83) box(offset, y, z, 0.168, 0.073, 0.168, rust)
      for (let y of [2.89, 8.24, -1.82]) {
        beam([offset, y, z], [offset + 0.32, y + 0.39, z], 0.066, cream)
        beam([offset + 0.32, y + 0.39, z], [offset + 0.85, y + 0.39, z], 0.066, cream)
      }
    }
    for (let dy of [-4.6, 0, 4.6]) {
      box(-4.54, dy + 2.59, 1.22, 1.56, 0.995, 0.713, 0xb6c6bf)
      sign(-4.78, dy + 2.59, 1.58, 0.92, 0.89, 12)
      for (let n = 0; n < 7; n++) box(-4.044, dy + 2.42 + n * 0.048, 1.59, 0.303, 0.018, 0.034, iron)
      curve([-4.03, dy + 2.12, 1.38], [-4.88, dy + 2.18, 1.34], 0.64, 0.19, 0.037)
      curve([-5.24, dy + 2.27, 1.49], [-3.99, dy + 2.091, 1.32], 0.94, -0.04, 0.025)
      curve([3.94, dy + 3.98, 0.232], [-3.6, dy + 3.97, 1.123], 0.58, 0.08, 0.023)
      box(3.67, dy + 2.18, 0.43, 1.46, 0.92, 0.81, 0xacc2bd)
      sign(3.67, dy + 2.18, 0.854, 0.88, 0.86, 12)
      for (let k of [-1, 1])
        beam([3.67 + k * 0.42, dy + 1.68, 0.032], [3.67 + k * 0.42, dy + 1.68, 0.78], 0.038, rust)
    }
    // Insulated refrigeration lines with ferrules and a small junction cabinet.
    for (let a of [-1, 1]) {
      const px = 4.55 * a,
        zz = a < 0 ? 1.035 : 0.31
      box(px, 2.15, zz, 0.091, 7.4, 0.091, 0x354248)
      for (let y of [-1.32, 0.36, 1.65, 3.65, 5.65]) box(px, y, zz, 0.143, 0.064, 0.152, 0x623c2e)
      box(px + 0.19, 1.414, zz + 0.074, 0.465, 0.63, 0.34, 0xa6bbc0)
      box(px + 0.19, 1.433, zz + 0.276, 0.347, 0.493, 0.06, 0x2e4246)
      for (let t = 0; t < 4; t++) box(px + 0.19, 1.26 + t * 0.063, zz + 0.31, 0.267, 0.022, 0.03, cream)
      curve([px + 0.31, 1.119, zz + 0.16], [px + 0.82, 0.234, zz - 0.08], 0.494, 0.13, 0.027)
      curve([px + 0.064, 1.12, zz + 0.16], [px - 0.32, 0.288, zz - 0.08], 0.317, 0.11, 0.023)
      for (let n = 0; n < 2; n++)
        curve([px, 5.333 + n * 0.08, zz], [-px, 5.54 + n * 0.09, zz], 0.63 + n * 0.16, 0.21, 0.018)
    }
    for (let z of [1.02, 2.03]) {
      box(-1.01, 3.858, z, 7.35, 0.078, 0.073, iron)
      for (let n = -4; n <= 2; n++) box(n, 3.89, z, 0.085, 0.102, 0.12, cream)
    }
    // Hooded shop lights: exposed diffuser, edge clips, and dark canopy.
    for (const ax of [-1.42, 2.08]) {
      const color = ax < 0 ? (id % 3 === 2 ? 0xff9e43 : 0x6addff) : 0xffb95b
      box(ax, 3.734, 0.481, 1.773, 0.124, 0.41, iron)
      box(ax, 3.649, 0.563, 1.665, 0.073, 0.248, color, 47)
      for (const clip of [-0.68, 0.68]) box(ax + clip, 3.789, 0.39, 0.043, 0.212, 0.679, 0x304052)
    }
    if (id % 3 !== 2) {
      box(-1.37, 1, 0.457, 1.26, 2, 0.863, red)
      sign(-1.37, 1.036, 0.872, 1.176, 1.811, 13)
    } else {
      box(-1.57, 1.04, 0.382, 2.756, 2.084, 0.672, 0x39282a)
      for (let n = 0; n < 5; n++)
        box(-2.576 + n * 0.52, 1.28, 0.743, 0.489, 1.56, 0.064, n % 2 ? 0x945337 : 0x69351f)
      for (let n = 0; n < 5; n++) box(-2.54 + n * 0.51, 1.925, 0.819, 0.49, 0.64, 0.07, 0x263451)
      sign(-1.5, 2.605, 0.806, 2.88, 0.712, 8 + (id % 4))
    }
    box(-2.775, 0.47, 0.65, 0.58, 0.942, 0.62, 0x31709e)
    box(-2.775, 0.94, 0.65, 0.647, 0.085, 0.697, iron)
    box(1.28, 1.24, 0.17, 1.344, 2.48, 0.28, 0x182c36)
    box(1.28, 1.27, 0.328, 1.189, 2.3, 0.072, 0x254553)
    sign(1.28, 1.64, 0.408, 0.707, 0.48, 15)
    box(1.71, 0.942, 0.448, 0.19, 0.036, 0.042, cream)
    sign(0.17, 5.906, 0.54, 3.6, 1.71, 8 + (id % 4))
    for (let k of [-1, 1]) {
      const a = 0.17 + k * 1.21
      beam([a, 6.994, 0.075], [a, 7.26, 1.21], 0.048)
      box(a, 7.117, 1.21, 0.39, 0.19, 0.381, iron)
      box(a, 7.008, 1.21, 0.312, 0.047, 0.317, cream, 2)
    }
    // Stretched fabric awnings alternate with pendant lamps.
    if (id % 3 === 0) {
      for (let k = -4; k <= 4; k++) {
        const a = 1.37 + 0.48 * k,
          col = k % 2 ? 0x943129 : 0xe7cfa2
        m.quad(
          P(a - 0.24, 3.252, 0.114),
          P(a + 0.24, 3.252, 0.114),
          P(a + 0.24, 2.918, 1.722),
          P(a - 0.24, 2.918, 1.722),
          col,
          9,
        )
        box(a, 2.82, 1.704, 0.48, 0.228, 0.044, col, 9)
      }
    }
    sign(2.717, 1.96, 0.852, 1.031, 0.862, 9)
    sign(-3.02, 2.19, 0.62, 0.84, 1.467, 14)
    for (let v of id % 3 === 0 ? [-3.25, -2.43] : id % 3 === 1 ? [-1.25, 0, 1.25] : [1.98])
      lamp(0.43 + v, 3.31, 1.84, id % 3 === 2 ? 0.376 : 0.268)
    // Blade signs project perpendicular to the shop, readable from the running direction.
    let sx = -j * 4.09
    sign(sx, 3.04, 2.94, 1.014, 4.4, id === 1 ? 0 : id === 3 ? 7 : id === 2 ? 2 : id % 8, true)
    for (let y of [1.16, 4.23]) beam([sx, y, 0.26], [sx, y, 2.38], 0.061, rust)
    if (id % 2) sign(-sx, 6.132, 2.15, 0.864, 2.92, (id + 3) % 8, true)
    if (id % 3 !== 1) sign(1.73, 0.48, 2.48, 1.89, 0.867, id % 2 ? 10 : 15)
    curve([-3.8, -0.77, 2.48], [0.34, -4.74, 2.16], 0.84, 0.19, 0.084, cream)
    // Cloth and overhead cables deliberately stay clear of the branches and the jump envelope.
    if (!wide && id % 2 === 0) {
      for (let n = 0; n < 5; n++) {
        const z = n * 0.213 + 1.03
        curve(
          [3.32 + n * 0.24, 8 + n * 0.24, z],
          [3.34 + n * 0.11, 7.8 + n * 0.102, Math.abs(x) * 2 - z],
          1.16 + 0.31 * (n % 3),
          -0.24,
          0.019 + n * 0.004,
        )
      }
    }
    if ([10, 119, 157, 261, 313, 419, 461, 554].includes(s)) {
      const length = Math.abs(x) * 2
      paint(4.53, 6.37, Math.abs(x), 2.45, 0.69, length)
      for (let k of [-1, 1]) {
        box(4.53 + k * 1.19, 7.72, Math.abs(x), 0.052, 0.062, length, rust, 28)
        for (let z = 1; z < length; z += 0.54) box(4.53 + k * 1.19, 7.2, z, 0.042, 1, 0.042, rust, 28)
        beam([4.53 + k * 1.036, 5.946, 0.364], [4.53 + k * 1.036, 5.946, length], 0.054, iron)
      }
      for (let z = 2; z < length - 2; z += 2.8) lamp(4.53 + j, 5.61, z, 0.249)
    }
    const o = m.finish(scene, mat)
    o.userData = { at: s, reach: 87 }
    resident(scene, mat, Draw, anim, P, angle, s, j, id, id % 3 !== 1)
    if (id % 3 === 1)
      resident(
        scene,
        mat,
        Draw,
        anim,
        (a, b, d) => P(a + 1.44, b, Math.min(2.12, d + 0.05)),
        angle,
        s,
        j,
        id + 4,
        true,
      )
  }
}
