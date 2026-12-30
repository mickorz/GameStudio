// x east, -z north. Relative layout derived from the Huangpu skyline, in metres.
export const icons = [
  { key: 0, name: '上海中心', x: -316, z: -510, h: 632 },
  { key: 1, name: '金茂大厦', x: -245, z: -694, h: 420.5 },
  { key: 2, name: '环球金融中心', x: -80, z: -607, h: 492 },
  { key: 3, name: '东方明珠', x: -852, z: -1150, h: 468 },
  { key: 4, name: '白玉兰广场', x: -1480, z: -1800, h: 320 },
  { key: 5, name: '世茂国际广场', x: -2200, z: -680, h: 333 },
  { key: 6, name: '上海国际会议中心', x: -840, z: -840, h: 62 },
  { key: 7, name: '中华艺术宫', x: 360, z: 1480, h: 63 },
  { key: 8, name: '海关大楼', x: -1240, z: -840, h: 90, bank: true },
  { key: 9, name: '汇丰银行大楼', x: -1240, z: -718, h: 60, bank: true },
  { key: 10, name: '和平饭店', x: -1240, z: -1000, h: 77, bank: true },
  { key: 11, name: '梅赛德斯-奔驰文化中心', x: 760, z: 1240, h: 40 },
]
export const short = [
  '上海中心',
  '金茂',
  '环球',
  '东方明珠',
  '白玉兰',
  '世茂',
  '会议中心',
  '艺术宫',
  '海关钟楼',
  '汇丰',
  '和平饭店',
  '文化中心',
]
// Roof IDs are stable within this map seed. The interaction tests assert
// that the very first rope from each faces the corresponding landmark.
export const roofIds = [5963, 5712, 5838, 4933, 3864, 5678, 5444, 9050, 20008, 20009, 20010, 20011]
export const steps = [0, 45, 87, 125, 161, 194, 224, 251, 275, 296, 314, 330, 344, 356, 366, 374, 380, 385]
export const jinR = (k) => 38 - k * 1.43
export function twist(y, a) {
  let t = y / 632,
    theta = a - t * 2.0943951,
    r = (55 - 26 * t) * (1 + 0.112 * Math.cos(3 * a) + 0.026 * Math.sin(a))
  return [r * Math.cos(theta) + t * 7, r * Math.sin(theta)]
}
export function blade(y) {
  let t = y / 492
  return [45 - 10 * t, 43 - 36 * t ** 1.52, Math.max(0, 10 - 10 * t)]
}
export function portal(y) {
  return y < 425 || y > 478 ? 0 : 14 + (y - 425) * 0.225
}
// Each tower has its own broad phase. Bands share the renderer's taper. The
// blade splits into two independent piers to leave the sky portal traversable.
export function construct(append) {
  for (let m of icons) {
    const band = (y, h, x, z, w, d) => append(m, m.x + x, m.z + z, w, d, y, y + h)
    if (m.key === 0) {
      for (let j = 0; j < 40; j++) {
        let h = 632 / 40,
          y = (j + 0.5) * h,
          pts = Array.from({ length: 60 }, (_, i) => twist(y, (i * Math.PI) / 30))
        let left = Math.min(...pts.map((p) => p[0])),
          right = Math.max(...pts.map((p) => p[0]))
        for (let k = 0; k < 7; k++) {
          let w = (right - left) / 7,
            x = left + (k + 0.5) * w,
            z = []
          for (let i = 0; i < 60; i++) {
            let a = pts[i],
              b = pts[(i + 1) % 60]
            if ((x - a[0]) * (x - b[0]) < 0) z.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]))
          }
          band(j * h, h, x, (z[0] + z[1]) * 0.5, w, Math.abs(z[1] - z[0]))
        }
      }
    } else if (m.key === 1) {
      for (let i = 0; i < steps.length - 1; i++) {
        let y = steps[i],
          h = steps[i + 1] - y,
          r = jinR(i)
        band(y, h, 0, 0, r * 1.2, 2 * r)
        for (let s of [-1, 1]) band(y, h, s * r * 0.8, 0, r * 0.4, 1.31 * r)
      }
      band(385, 14, 0, 0, 14, 14)
      band(399, 21.5, 0, 0, 2.5, 2.5)
    } else if (m.key === 2) {
      let stack = [...Array.from({ length: 26 }, (_, i) => 17 * i), 434, 443, 452, 461, 470, 478, 492]
      for (let j = 1; j < stack.length; j++) {
        let a = stack[j - 1],
          h = stack[j] - a,
          y = a + h * 0.5,
          [w, d] = blade(y),
          hole = portal(y)
        if (!hole) band(a, h, 0, 0, w * 2, d * 2)
        else for (let s of [-1, 1]) band(a, h, (s * (w + hole)) / 2, 0, w - hole, d * 2)
      }
    } else {
      if (m.bank) {
        // East-facing facades. Local width points north along the Bund.
        if (m.key === 8) {
          band(0, 44, 0, 0, 40, 52)
          band(44, 8, 0, 0, 29, 33)
          band(52, 23, 6, 0, 15, 15)
          band(75, 8, 6, 0, 8, 8)
          band(83, 7, 6, 0, 1, 1)
        } else if (m.key === 9) {
          band(0, 32, 0, 0, 52, 102)
          band(32, 6, 0, 0, 38, 52)
          band(38, 10, 0, 0, 26, 26)
          band(48, 7, 0, 0, 20, 20)
          band(55, 5, 0, 0, 4, 4)
        } else {
          band(0, 43, 0, 0, 55, 44)
          band(43, 8, 0, 0, 42, 35)
          for (let i = 0; i < 6; i++) band(51 + 3 * i, 3, 7, 0, 24 - i * 3.5, 24 - i * 3.5)
          band(69, 8, 7, 0, 3, 3)
        }
      } else if (m.key === 11) {
        band(0, 10, 0, 0, 89, 74)
        for (let j = 0; j < 7; j++) {
          let rad = [48, 55, 61, 67, 71, 71, 57][j]
          for (let k = -4; k <= 4; k++) {
            const d = (rad * 0.85 * 2) / 9
            band(10 + 4 * j, 4, 0, k * d, 2 * rad * Math.sqrt(1 - (k / 4.5) ** 2), d)
          }
        }
        band(38, 2, 0, 0, 59, 46)
      } else if (m.key === 4) {
        band(0, 18, 0, 0, 86, 60)
        for (let j = 0; j < 14; j++) {
          let y = 18 + 20 * j
          band(y, 20, 0, 0, 64 - j * 0.8, 43 - j * 0.4)
        }
        band(298, 13, 0, 0, 54, 38)
        for (let side of [-1, 1]) band(311, 9, side * 21, 0, 11, 29)
      } else if (m.key === 5) {
        band(0, 26, 0, 0, 85, 77)
        band(26, 226, 0, 0, 57, 48)
        for (let j = 0; j < 5; j++) band(252 + j * 7, 7, 0, -j * 2, 57 - j * 1.8, 48 - j * 4)
        for (let s of [-1, 1]) band(287, 46, s * 18, -9, 2, 2)
      } else if (m.key === 6) {
        band(0, 12, 0, 0, 134, 56)
        band(12, 27, 0, -9, 114, 36)
        for (let k of [-1, 1]) {
          const radius = k < 0 ? 25 : 19
          for (let i = -3; i <= 3; i++) {
            let r = 2 * radius * Math.sqrt(1 - (4 * i * i) / 49)
            band(37 + ((i * 2 - 1) * radius) / 7, (radius * 2) / 7, 43 * k, 16, r, r)
          }
        }
      } else if (m.key === 7) {
        band(0, 5, 0, 0, 132, 132)
        for (let k of [-1, 1]) for (let l of [-1, 1]) band(5, 25, 27 * k, l * 27, 19, 19)
        for (let i = 0; i < 11; i++) band(30 + 3 * i, 3, 0, 0, 78 + i * 5, 78 + i * 5)
      } else {
        for (let i = 0; i < 3; i++) band(0, 290, 12 * Math.cos(i * 2.094), 12 * Math.sin(i * 2.094), 9, 9)
        band(290, 164, 0, 0, 9, 9)
        band(454, 14, 0, 0, 2, 2)
        for (let [y, r] of [
          [92, 25],
          [268, 22.5],
          [350, 8],
        ]) {
          for (let i = -3; i <= 3; i++) {
            let w = 2 * r * Math.sqrt(1 - (4 * i * i) / 49)
            band(y + ((2 * i - 1) * r) / 7, (2 * r) / 7, 0, 0, w, w)
          }
        }
      }
    }
  }
}
