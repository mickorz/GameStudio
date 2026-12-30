// Neighbourhood-scale sets. Local X is across the line, local Z points toward the runner.
import { plaster } from './market.js'
import { point, level, yaw } from '../core/course.js'
const ink = 0x102238,
  iron = 0x35485d,
  alloy = 0x97adc0,
  salt = 0xe6e5d6,
  teal = 0x26dcdd,
  gold = 0xffae3f,
  lamp = 0xffebbc,
  red = 0xef5b34,
  rose = 0xff487b,
  cold = 0x82faff,
  blue = 0x1266a8,
  TAU = Math.PI * 2
function kit(m, p, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  const P = (x, y, z) => [p[0] + x * c - z * s, p[1] + y, p[2] + z * c + x * s]
  const box = (x, y, z, w, h, d, col, k = 0) => m.box(P(x, y, z), w, h, d, col, a, k)
  const bar = (from, to, r, col, k = 0) => m.beam(P(...from), P(...to), r, col, k)
  const face = (x, y, z, w, h, id) => {
    box(x, y, z, w + 0.15, h + 0.13, 0.21, ink)
    m.quad(
      ...[
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) => P(x + w * i * 0.5, y + h * j * 0.5, z + 0.112)),
      salt,
      10 + id,
    )
  }
  function pipe(x, y, z, r, h, col, k = 4, n = 10, r2 = r) {
    let A = (i, f) =>
      P(
        x + Math.cos((i * TAU) / n) * (f ? r2 : r),
        y + (f - 0.5) * h,
        z + Math.sin((i * TAU) / n) * (f ? r2 : r),
      )
    for (let i = 0; i < n; i++) {
      m.quad(A(i, 0), A(i + 1, 0), A(i + 1, 1), A(i, 1), col, k)
      if (i < n / 2) m.quad(A(i, 1), A(i + 1, 1), A(n - i - 1, 1), A(n - i, 1), col, k)
    }
  }
  function loop(x, y, z, r, t, col, k = 4, n = 18) {
    const at = (i) => [x + r * Math.cos((TAU * i) / n), y + r * Math.sin((TAU * i) / n), z]
    for (let i = 0; i < n; i++) bar(at(i), at(i + 1), t, col, k)
  }
  function rail(x, y, z, w) {
    for (let dy of [0.39, 0.87]) box(x, y + dy, z, w, 0.055, 0.066, alloy, 4)
    for (let j = 0; j <= Math.floor(w / 2); j++)
      box(x - w * 0.5 + (w * j) / Math.floor(w / 2), y + 0.46, z, 0.072, 0.92, 0.078, iron, 4)
  }
  function crate(x, y, z, w, h, d, color) {
    box(x, y, z, w, h, d, color, 5)
    for (let i of [-1, 1]) {
      box(x + i * (w / 2 - 0.09), y, z, 0.19, h + 0.09, d + 0.14, iron, 4)
      box(x, y + i * (h / 2 - 0.09), z, w + 0.06, 0.17, d + 0.11, color)
      for (let j of [-1, 1])
        box(x + i * w * 0.43, y + j * h * 0.42, z + d / 2 + 0.076, 0.37, 0.18, 0.08, gold)
    }
    for (let i = -w / 2 + 0.43; i < w / 2 - 0.25; i += 0.41)
      box(x + i, y, z + d / 2, 0.113, h - 0.31, 0.108, color)
    if (color !== 0x968558)
      face(x - w * 0.2, y + 0.17, z + d / 2 + 0.09, 1.48, 0.74, color === 0xb04724 ? 13 : 5)
  }
  return { P, box, bar, pipe, face, loop, rail, crate }
}
export function districts(scene, material, Draw, animate) {
  let seed = 84375
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function finish(m, s, reach = 112) {
    const obj = m.finish(scene, material)
    obj.userData = { at: s, reach }
    return obj
  }
  // Low-polygon crowns of the gardens. Each cluster has its own trunk, canopy and sun-facing tips.
  function tree(m, P, x, y, z, h) {
    const pt = (a, b, c) => P(x + a * h, y + b * h, z + c * h)
    m.beam(pt(0, 0, 0), pt(0, 0.77, 0), 0.032 * h, 0x573e2a)
    for (let i = 0; i < 12; i++) {
      let a = i * 2.4,
        t = 0.27 * rand(),
        X = t * Math.cos(a),
        Z = t * Math.sin(a),
        Y = 0.58 + rand() * 0.31,
        r = 0.119 + 0.156 * rand()
      let leaf = [0x168571, 0x4b995c, 0x99c352, 0x629f42][i % 4]
      let edge = (j, l) =>
        pt(X + r * Math.cos(1.57 * j + a) * l, Y + 0.03 * (j % 2), Z + r * Math.sin(1.57 * j + a) * l)
      for (let j = 0; j < 4; j++) {
        let p = edge(j, 1),
          q = edge((j + 1) % 4, 1)
        m.quad(p, q, pt(X + 0.02, Y + r * 0.69, Z), p, leaf, 8)
        m.quad(p, q, pt(X - 0.02, Y - r * 0.59, Z), p, 0x216847, 8)
        const az = a + j * 1.57 + 0.58 * i,
          dx = Math.cos(az),
          dz = Math.sin(az)
        const leafP = (u, v, k) => pt(X + r * (dx * u + dz * v), Y + r * k, Z + r * (dz * u - dx * v))
        const ridge = leafP(1, 0.0, 0.55),
          tip = leafP(1.51, 0, 0.2 + Math.sin(az) * 0.23)
        m.quad(
          leafP(0.21, 0, 0.07),
          leafP(0.89, 0.31, 0.33),
          tip,
          ridge,
          [0x49bf75, 0x589940, 0x209354, 0x95c945][(i + j) % 4],
          8,
        )
        m.quad(leafP(0.21, 0, 0.07), ridge, tip, leafP(0.82, -0.39, 0.23), leaf, 8)
      }
    }
  }
  // Layered apartment blocks, maintenance balconies, ventilation, structural ribs and utility risers.
  for (let i = -1; i < 31; i++)
    for (let side of [-1, 1]) {
      let s = i * 20 + side * 4,
        zone = Math.min(3, Math.max(0, Math.floor(s / 144)))
      if ((zone === 2 && i % 3 !== 0) || (zone === 1 && i % 2 === 0) || (zone === 3 && i % 3 === 0)) continue
      let m = new Draw(),
        top = level(s) + (rand() < 0.49 ? -4 - rand() * 6 : 9 + rand() * 13)
      let d = 4 + rand() * 2,
        w = 11 + rand() * 4,
        x = side * (14 + rand() * 1.6)
      const { P, box, bar, pipe, face, loop, rail } = kit(m, point(s, x, top), yaw(s) + side * Math.PI * 0.5)
      let col = plaster[zone],
        accent = [0x158288, 0xd5782b, 0x675b8c, 0x1973b1][zone]
      box(0, -44, 0, w, 88, d, ink)
      box(0, -31, d * 0.5, w - 0.66, 61, 0.18, 0x296482, 1)
      let z = d * 0.5
      for (let j of [-1, 1]) {
        box(j * (w / 2 - 0.37), -29, z + 0.12, 0.74, 58, 0.95, col)
        box(j * (w / 2 - 0.25), -26, z + 0.65, 0.16, 52, 0.16, accent, 4)
        box(0, -36, j * z, w + 0.28, 72, 0.22, 0x275e81, 1)
      }
      for (let h = 0; h >= -47; h -= 5.6) {
        box(0, h - 0.56, 0, w + 0.63, 1.04, d + 1.1, col)
        box(0, h - 1.23, z + 0.39, w + 0.47, 0.37, 0.36, iron, 4)
        box(0, h - 0.91, z + 0.6, w * 0.71, 0.09, 0.11, zone === 1 ? lamp : cold, 2)
        box(0, h - 2.98, z + 0.33, 0.36, 4.39, 0.49, iron)
        if (h >= -25 && i % 2 !== 0) {
          box(-1, h - 0.14, z + 1.1, w * 0.69, 0.39, 1.66, iron)
          rail(-1, h + 0.04, z + 1.87, w * 0.69)
          if (zone === 0 && i % 3 === 0) {
            box(-1, h + 0.33, z + 1.1, w * 0.64, 0.6, 1.29, 0x725b41)
            for (let t = -3; t <= 2; t++) tree(m, P, t * 1.36, h + 0.46, z + 1.08, 1.1 + rand() * 1.88)
          }
        }
      }
      for (let k = 0; k < 3; k++) {
        let a = w * 0.5 - k * 0.47 - 1.1
        box(a, -22, z + 0.48, 0.29, 44, 0.44, k === 1 ? accent : iron, 4)
        for (let h = -3; h >= -35; h -= 5.6) box(a, h, z + 0.49, 0.38, 0.23, 0.53, alloy, 4)
      }
      if (top > level(s)) {
        let h = level(s) - top + 3
        face(-1, h, z + 1.8, 5.4, 2.7, zone + (i % 2 === 0 ? 4 : 8))
        for (let j of [-1, 1]) bar([-1 + j * 2, h, z + 0.1], [-1 + j * 2, h, z + 1.82], 0.16, iron)
      }
      for (let j of [-1, 1]) {
        let f = j * 2.71
        box(f, 1.26, 0, 4.12, 2.5, 3.24, iron)
        box(f, 2.49, 0, 4.31, 0.23, 3.43, col)
        box(f, 1.23, 1.64, 3.68, 1.85, 0.16, ink)
        loop(f, 1.25, 1.81, 0.85, 0.076, alloy, 4, 12)
        for (let k = 0; k < 7; k++)
          bar(
            [f, 1.25, 1.77],
            [f + 0.76 * Math.cos((k * TAU) / 7), 1.25 + 0.76 * Math.sin((k * TAU) / 7), 1.8],
            0.107,
            iron,
          )
        for (let v = -0.66; v <= 0.7; v += 0.22) box(f + j * 1.32, 1.23 + v, 1.84, 0.7, 0.079, 0.17, alloy)
      }
      pipe(0, 3, 0, 0.094, 6, alloy)
      box(0, 6, 0, 0.21, 0.29, 0.21, rose, 7)
      finish(m, s, 136)
    }
  // A local axis system for each set prevents side facades entering either branch at bends.
  function rig(s, x = 0, y = 0, angle = 0) {
    let m = new Draw()
    return { ...kit(m, point(s, x, level(s) + y), yaw(s) + angle), m, end: (dist) => finish(m, s, dist) }
  }
  // Sky gardens and split-level concourses near the start.
  for (let s of [-15, 27, 58, 93]) {
    let { m, box, bar, P, face, rail, end } = rig(s),
      h = s === -15 ? 7.4 : s === 27 ? 9.1 : -8
    for (let j of [-1, 1]) {
      box(j * 10.35, h - 25, 0, 1.24, 50, 2.5, iron)
      box(j * 10.35, h - 5, 1.28, 0.16, 9.1, 0.1, cold, 2)
      for (let i = 0; i < 3; i++)
        bar([j * 10.35, h - 6, 0.74 - i * 0.7], [j * 5.9, h - 1, 0.74 - i * 0.7], 0.21, alloy)
      let y = h > 0 ? -0.93 : -2.5
      box(j * 10, y - 1.1, 0, 3.1, 1.85, 7, alloy)
      box(j * 10, y, 0, 3.2, 0.56, 7.16, ink)
      for (let i = 0; i < 6; i++)
        tree(m, P, j * (9.84 + rand() * 0.58), y + 0.26, 3 - i * 1.13, 1.9 + rand() * 2.5)
    }
    box(0, h - 1, 0, 26, 0.87, 4.42, ink)
    box(0, h - 0.39, 0, 26, 0.45, 4.51, salt)
    box(0, h - 0.72, 2.3, 26, 0.091, 0.13, cold, 2)
    rail(0, h, 2.1, 26)
    for (let i = -11; i <= 11; i += 2) tree(m, P, i, h - 0.18, 1, 1.2 + 2.2 * rand())
    if (h > 0) {
      face(0, h - 0.48, 2.42, 4.3, 2.15, 4)
      for (let i of [-1, 1]) face(i * 7.19, h - 0.43, 2.44, 3, 1.5, 0)
    }
    end()
  }
  // Dock gantries suspend ribbed cargo pods from spreader bars, with lattice towers on the quays.
  for (let i = 0; i < 6; i++) {
    let s = 137 + i * 26,
      j = i % 2 ? 1 : -1,
      { box, bar, face, crate, end } = rig(s),
      x = j * 12.8,
      h = 12 + (i % 3) * 2.5
    for (let u of [-1, 1]) {
      box(x + u * 1.56, h - 37, 0, 0.56, 74, 1.26, 0xca641f, 4)
      for (let a = h - 31; a < h - 1; a += 3.1)
        bar([x + u * 1.56, a, 0], [x - u * 1.56, a + 3.1, 0], 0.126, 0xe4762f)
      box(1 * j, h + u * 0.82, 0, 37, 0.4, 1.2, 0xf28226, 4)
      bar([x, h + 6, 0], [x + u * (u === j ? 6 : 25), h + 0.86, 0], 0.066, iron)
    }
    for (let a = -16; a < 15; a += 2) {
      bar([a, h - 0.78, 0.36], [a + 1, h + 0.78, 0.36], 0.113, 0xd87927)
      bar([a + 1, h + 0.78, 0.36], [a + 2, h - 0.78, 0.36], 0.113, 0xd87927)
    }
    box(x, h + 2.3, 0, 0.35, 7.9, 0.66, iron)
    box(x, h + 6.4, 0, 0.37, 0.42, 0.49, rose, 7)
    box(x, h - 1.36, 0, 4.4, 2.96, 2.96, iron)
    face(x, h - 1.28, 1.55, 3.65, 1.825, 1)
    let a = -j * (i % 2 ? 6 : 3),
      base = h - 5.6
    box(a, h, 0, 4.1, 1.98, 2.23, iron)
    for (let side of [-1, 1]) {
      bar([a + side * 1.35, h, 0], [a + side * 2.44, base + 1.42, 0], 0.055, ink)
      box(a + side * 1.53, h - 0.88, 1.18, 0.62, 0.24, 0.1, lamp, 2)
    }
    box(a, base + 1.41, 0, 5.82, 0.37, 2.54, gold)
    crate(a, base, 0, 5.81, 2.45, 2.51, i % 2 ? 0x993e26 : 0x285971)
    for (let side of [-1, 1]) {
      box(side * 13, -18, 0, 7, 22, 14, iron)
      for (let n = 0; n < 3; n++)
        for (let row = 0; row < 2 + ((n + i) % 3); row++) {
          crate(
            side * 12.8,
            -5.68 + row * 2.61,
            (n - 1) * 3.5,
            6.6,
            2.52,
            3.24,
            [0x226883, 0xb04724, 0x968558][(n + i + row) % 3],
          )
        }
    }
    end(161)
  }
  // Wind farm. Conical shafts, three pitched blades and insulators feeding the suspended cables.
  for (let i = 0; i < 7; i++) {
    let s = 283 + i * 22,
      j = i % 2 ? -1 : 1,
      x = j * (16 + (i % 3) * 2.4),
      y = i % 3 === 1 ? 3 : 10
    let { pipe, box, face, end } = rig(s, x, y)
    pipe(0, -35, 0, 2.8, 70, salt, 4, 14, 0.79)
    for (let h of [-2, -9, -16, -23]) {
      pipe(0, h, 0, 1.01 - h * 0.031, 0.81, iron)
      pipe(0, h + 0.46, 0, 1.02 - h * 0.031, 0.132, cold, 2)
    }
    box(0, 0, 0, 2.55, 2.1, 4.7, salt)
    face(0, -4.66, 1.47, 3.3, 1.65, 6)
    box(0, 1.24, -1, 0.3, 0.41, 0.3, rose, 7)
    end(169)
    let rotor = new Draw()
    const at = (a, d, w, z) => [Math.cos(a) * d - Math.sin(a) * w, Math.sin(a) * d + Math.cos(a) * w, z]
    for (let i = 0; i < 3; i++) {
      let a = (i * TAU) / 3
      rotor.beam(at(a, 0.09, 0, 0), at(a, 2, 0, 0), 0.39, iron)
      for (let [r, r2, w, w2, c] of [
        [1.4, 3, 0.36, 0.85, salt],
        [3, 7.04, 0.85, 0.35, salt],
        [7.04, 7.6, 0.35, 0.29, red],
        [7.6, 8.25, 0.29, 0.19, salt],
      ]) {
        const section = (d, w) =>
          [
            [1, 0],
            [-1, 0.34],
            [-1, 0.5],
            [1, 0.16],
          ].map(([l, z]) => at(a, d, w * l, z))
        rotor.solid(section(r, w), section(r2, w2), c)
      }
    }
    kit(rotor, [0, 0, 0], 0).loop(0, 0, 0.47, 0.77, 0.19, cold, 2, 14)
    rotor.box([0, 0, 0.23], 1.31, 1.31, 0.81, iron)
    let obj = finish(rotor, s, 169)
    obj.position.fromArray(point(s - 2.5, x, level(s) + y))
    obj.rotation.order = 'YXZ'
    obj.rotation.y = -yaw(s)
    animate.push((t) => (obj.rotation.z = t * (0.44 + 0.09 * i) + i * 3.47))
  }
  for (let j of [-1, 1])
    for (let s of [286, 335, 384]) {
      let { m, box, bar, pipe, end } = rig(s, j * 11.6)
      pipe(0, -13, 0, 0.71, 49, alloy)
      for (let h of [7, 10, 11.6]) {
        box(0, h, 0, 5.6, 0.34, 0.6, iron)
        for (let i of [-1, 1]) {
          pipe(i * 2.3, h - 0.45, 0, 0.22, 0.85, blue)
          for (let t of [0.15, 0.39, 0.64]) pipe(i * 2.3, h - t, 0, 0.38, 0.111, cold, 2, 7)
        }
      }
      for (let a of [-1, 1])
        for (let h of [6.24, 9.23]) {
          let prev
          for (let k = 0; k <= 20; k++) {
            let t = k / 20,
              p = point(s + t * 49, j * 11.6 + a * 2.3, level(s + t * 49) + h - 14 * t * (1 - t))
            if (prev) m.beam(prev, p, 0.039, ink)
            prev = p
          }
        }
      end()
    }
  // Terminal. Rib vaults leave openings over the split, with platform lamps in staggered rows.
  for (let s of [433, 441, 449, 457, 465, 473, 481, 489, 499, 509, 519, 529, 539, 549, 559, 569, 579, 589]) {
    let wide = s >= 489 && s < 549
    let { box, bar, rail, face, end } = rig(s, 0, wide ? 2.3 : 0),
      w = wide ? 12.6 : 8.68
    for (let j of [-1, 1]) {
      let x = w * j,
        tint = j < 0 ? 0xf75894 : 0x3ce3ff
      box(x, -18, 0, 0.91, 47, 1.34, iron, 4)
      box(x, 2.7, 0.71, 0.43, 6.17, 0.08, tint, 2)
      for (let k of [-1, 1]) {
        bar([x + j * k * 0.28, 4.79, 0], [x * 0.56 + j * k * 0.21, 9, 0], 0.25, alloy, 4)
        bar([x, 3.8, k * 3.45], [x, 5.57, 0], 0.17, iron, 4)
      }
      bar([x * 0.92, 5.2, 0.37], [x * 0.53, 8.88, 0.37], 0.073, tint, 2)
      box(x, 5.76, 0, 1.64, 0.57, 10.14, ink)
      box(x - j * 0.8, 5.57, 0, 0.16, 0.16, 9.9, cold, 2)
      box(x, -1.7, 0, 3.6, 0.67, 10.15, alloy)
      box(x - j * 1.81, -1.75, 0, 0.09, 0.18, 10, tint, 2)
      rail(x, -1.35, 1, 3.5)
      if (!wide) {
        box(x + j * 1.5, 2, 0, 1.68, 7.3, 8.09, 0x154977, 1)
        for (let y of [0, 3.81]) box(x + j * 0.54, y, 0, 0.22, 0.24, 8.6, iron)
        box(x * 0.5, 9.89, 0, w, 0.29, 8.23, ink)
        for (let d of [0.18, 0.45, 0.73]) box(x * d, 9.54, 0, 0.17, 0.26, 8.7, d < 0.35 ? lamp : tint, 2)
        for (let z of [-2, 2]) bar([x, 5.74, z], [x * 0.6, 9.61, z], 0.087, iron)
      }
      if (s % 3 === 1 || s === 579) {
        face(j * (w - 0.97), 3.01, 1.28, 3.85, 1.925, j > 0 ? 7 : 11)
        for (let k of [-1, 1])
          bar([x + k * 1.31 - j * 0.97, 3.96, 1.26], [x + k * 1.31 - j * 0.97, 5.77, 1.26], 0.051, alloy)
      }
    }
    box(0, 9.15, 0, 1.21 * w, 0.71, 1, iron)
    box(0, 8.74, 0, w, 0.112, 0.85, lamp, 2)
    if (s === 579) face(0, 7.49, 0.73, 6.1, 3.05, 15)
    end()
  }
  // Arrival concourse closes the line behind the final arch.
  const { box, face, bar, end } = rig(603)
  box(0, 2, 0, 35, 21, 1.1, 0x355276, 1)
  for (let i = -4; i <= 4; i++) {
    box(i * 3.41, 5, 1, 1.1, 17, 1.22, iron, 4)
    box(i * 3.41, 6.5, 1.68, 0.19, 11, 0.09, i % 2 ? rose : cold, 2)
    box(i * 3.41, -1, 5, 3.5, 1.94, 10, iron, 4)
    for (let h of [0.38, 1.25, 10.51]) box(i * 3.41, h, 1.81, 3.42, 0.17, 0.18, alloy, 4)
  }
  face(0, 4.6, 2.12, 8.44, 4.22, 12)
  for (let j of [-1, 1]) {
    face(j * 8.95, 4.6, 2.23, 5.8, 2.9, 3)
    bar([j * 4.6, 1.2, 2.09], [j * 6.6, 6.8, 2.09], 0.26, lamp, 2)
  }
  end()
}
