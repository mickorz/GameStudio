import { vapor } from '../render/vapor.js'
import { point, level, yaw } from '../core/course.js'
const tau = Math.PI * 2,
  black = 0x152139,
  ice = 0x98dbff,
  pearl = 0xe5ddc7,
  hot = 0xff623d
// Local +X points towards the nose. A separate mesh for each axle gives the drones real rotating propellers.
export function airspace(scene, mat, Draw, anim, u) {
  function craft(i) {
    let a = new Draw(),
      body = [0xf2a42b, 0xc65335, pearl, 0x45afba][i % 4]
    const span = (lo, hi, c, k = 9) => {
      const ring = ([x, y, width, h]) =>
        [
          [-1, 0],
          [-0.77, 1],
          [0.77, 1],
          [1, 0],
        ].map(([z, b]) => [x, y + h * b, z * width])
      a.solid(ring(lo), ring(hi), c, k)
    }
    let hull = [
      [-2.52, 0.03, 0.51, 0.29],
      [-1.64, -0.16, 1.06, 0.58],
      [1.28, -0.21, 0.97, 0.55],
      [2.46, 0.042, 0.69, 0.15],
    ]
    for (let k = 0; k < 3; k++) span(hull[k], hull[k + 1], body)
    span([-1.74, 0.39, 0.73, 0.02], [-0.63, 0.35, 0.92, 0.63], 0x132e40)
    span([-0.63, 0.35, 0.92, 0.63], [0.45, 0.35, 0.81, 0.6], 0x132e40)
    span([0.45, 0.35, 0.81, 0.6], [1.87, 0.28, 0.69, 0.034], 0x132e40)
    a.box([-0.12, 0.971, 0], 1.26, 0.072, 1.36, body, 0, 9)
    a.box([-0.15, -0.188, 0], 3.61, 0.21, 1.65, black, 0, 9)
    for (let j of [-1, 1]) {
      a.beam([0.54, 0.92, j * 0.64], [1.77, 0.34, j * 0.69], 0.04, body, 9)
      a.beam([-2.31, 0.03, j * 0.88], [-2.69, 0.8, j * 1.23], 0.11, body, 9)
      for (let x of [-1.49, 1.23]) {
        a.box([x, 0.012, j * 1.09], 1.2, 0.33, 0.5, black, 0, 9)
        a.box([x, 0.16, j * 1.12], 1.22, 0.098, 0.53, body, 0, 9)
        a.box([x, -0.144, j * 1.14], 0.94, 0.04, 0.4, ice, 0, 2)
      }
      a.box([2.478, 0.129, j * 0.455], 0.05, 0.09, 0.44, 0xe6faff, 0, 2)
      a.box([-2.09, 0, j * 1.07], 0.1, 0.17, 0.4, hot, 0, 2)
      a.beam([-2.17, -0.064, j * 1.12], [-3.69, -0.064, j * 1.12], 0.026, ice, 2)
    }
    const o = a.finish(scene, mat)
    o.layers.disable(1)
    return o
  }
  // Crossing lanes at different heights pass above the roofs. The second lane dives below the gaps.
  for (let [i, s] of [
    39, 62, 104, 126, 173, 207, 226, 266, 314, 334, 373, 397, 420, 485, 524, 557, 592,
  ].entries()) {
    const sign = i % 2 ? 1 : -1,
      h = level(s) + ([2, 6, 12, 14].includes(i) ? -5.4 : i % 3 === 1 ? 10.2 : 7.2)
    const o = craft(i)
    o.rotation.y = -yaw(s) + (sign < 0 ? Math.PI : 0)
    o.rotation.x = 0.108 * sign
    const v = 12 + (i % 5) * 1.8,
      pass = Math.max(0, s - 19) / (s < 144 ? 10 : s < 288 ? 10.19 : s < 432 ? 10.52 : 10.87)
    anim.push((time, at) => {
      o.visible = Math.abs(at - s) < 100
      if (o.visible)
        o.position.fromArray(
          point(
            s,
            sign * ((((((time - pass) * v + 9 + (i % 3) * 6) % 114) + 171) % 114) - 57),
            h + 0.31 * Math.cos(time * 1.74 + i),
          ),
        )
    })
  }
  for (let [i, s] of [
    31, 57, 92, 123, 155, 195, 218, 247, 294, 322, 361, 393, 428, 475, 512, 554, 581,
  ].entries()) {
    let a = new Draw(),
      rotors = new Draw(),
      j = i % 2 ? 1 : -1
    const hue = i % 3 === 1 ? hot : ice
    a.box([0, 0, 0], 0.85, 0.38, 0.69, pearl, 0, 9)
    a.box([0, -0.086, 0.2], 0.9, 0.18, 0.57, black, 0, 9)
    a.box([0, -0.095, 0.51], 0.31, 0.074, 0.071, hue, 0, 2)
    a.box([0, -0.318, 0], 0.355, 0.199, 0.38, black, 0, 9)
    for (let k of [-1, 1])
      for (let d of [-1, 1]) {
        const x = k * 0.785,
          z = d * 0.526
        a.beam([0, -0.102, 0], [x, 0.11, z], 0.056, black, 9)
        a.box([x, 0.11, z], 0.182, 0.198, 0.18, black, 0, 9)
        const rim = (n) => [x + 0.451 * Math.cos((tau * n) / 14), 0.173, z + 0.451 * Math.sin((tau * n) / 14)]
        for (let n = 0; n < 14; n++) a.beam(rim(n), rim(n + 1), 0.038, n < 5 ? hue : black, n < 5 ? 2 : 9)
        a.box([k * 0.413, -0.12, 0.48 * d], 0.094, 0.094, 0.07, hue, 0, 7)
      }
    let o = a.finish(scene, mat)
    o.layers.disable(1)
    rotors.box([0, 0, 0], 0.821, 0.042, 0.081, black, 0, 9)
    rotors.box([0, 0, 0], 0.08, 0.042, 0.821, black, 0, 9)
    const blades = rotors.finish(o, mat)
    blades.layers.disable(1)
    const hubs = [blades, blades.clone(), blades.clone(), blades.clone()]
    hubs.forEach((r, k) => {
      r.position.set(k % 2 ? 0.785 : -0.785, 0.176, k < 2 ? 0.526 : -0.526)
      o.add(r)
    })
    anim.push((time, at) => {
      o.visible = s - at > -7 && s - at < 61
      if (!o.visible) return
      const t = 0.875 * time + i * 5.43,
        lane = (s % 144 > 44 && s % 144 < 114 ? 10.2 : 6.39) + 0.6 * Math.cos(t)
      o.position.fromArray(
        point(s + 1.8 * Math.sin(t), j * lane, level(s) + 4.05 + 0.39 * Math.sin(2 * t) + (i % 3) * 0.52),
      )
      o.rotation.set(0.11 * Math.sin(t), -yaw(s) - j * 0.5 + 0.23 * Math.cos(t), 0.12 * Math.cos(t))
      hubs.forEach((r, k) => (r.rotation.y = time * 36 * (k % 3 ? 1 : -1)))
    })
  }
  // Stitched balloon gores, an open neck, suspension lines and a lit gondola.
  for (let [i, s] of [84, 139, 204, 274, 348, 408, 545, 607].entries()) {
    let a = new Draw(),
      j = [1, -1, 1, -1, 1, -1, 1, -1][i]
    const R = [
      [0.54, -4.59],
      [0.85, -4.1],
      [2.42, -2.52],
      [3.05, -1.39],
      [3.38, -0.35],
      [3.37, 0.71],
      [3.12, 1.77],
      [2.51, 2.62],
      [1.63, 3.17],
      [0.55, 3.48],
      [0, 3.52],
    ]
    const p = (y, n) => [R[y][0] * Math.cos((n * tau) / 32), R[y][1], R[y][0] * Math.sin((n * tau) / 32)]
    const hue = [0xe83a21, 0xe96532, 0x3fbcb6, 0xff8b1a, 0xc83628, 0x16a79b, 0xbc3644, 0xe58612][i]
    for (let k = 0; k < 32; k++) {
      for (let b = 0; b < R.length - 1; b++) {
        let c =
          b === 0 || b === 9 ? black : b === 2 || b === 6 ? pearl : b === 4 ? hue : k % 8 < 4 ? hue : 0xeeddbc
        a.quad(p(b, k), p(b + 1, k), p(b + 1, k + 1), p(b, k + 1), c, 9)
        if (k % 4 === 0) a.beam(p(b, k), p(b + 1, k), 0.015, black, 9)
      }
      if (k % 8 === 0)
        a.beam(
          p(1, k),
          [0.57 * Math.cos((k * tau) / 32), -5.94, 0.57 * Math.sin((k * tau) / 32)],
          0.022,
          black,
          9,
        )
    }
    a.box([0, -6.13, 0], 1.32, 0.89, 1.26, 0x492a1c, 0, 9)
    a.box([0, -5.814, 0], 1.4, 0.104, 1.34, 0xffad56, 0, 2)
    a.box([0, -4.97, 0], 0.29, 0.713, 0.29, 0xff871b, 0, 7)
    const o = a.finish(scene, mat)
    o.layers.disable(1)
    const x = [8.45, 9.8, 15, 12, 11, 12.9, 16, 10][i] * j,
      h = level(s) + [9.65, 8.42, 13, 9.3, 10.37, 9, 14, 8.5][i]
    o.scale.setScalar(i % 2 ? 0.84 : 1.05)
    anim.push((time, at) => {
      o.visible = s - at > -7 && s - at < 169
      if (!o.visible) return
      o.position.fromArray(
        point(
          s + 1.34 * Math.cos(time * 0.21 + i),
          x + 0.95 * Math.sin(time * 0.31 + i),
          h + 0.45 * Math.cos(time * 0.49 + i),
        ),
      )
      o.rotation.set(0, time * 0.065, 0.052 * Math.sin(time * 0.53 + i))
    })
  }
  vapor(scene, u)
}
