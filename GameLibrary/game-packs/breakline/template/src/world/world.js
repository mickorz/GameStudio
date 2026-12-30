import { bankDistance, riverAt, channel, shift } from './channel.js'
export { riverAt }
import { icons, construct, roofIds } from './pudong.js'
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t
export const TAU = Math.PI * 2,
  span = 80,
  N = 100,
  half = (span * N) / 2
export const districts = [
  '雾角',
  '远山',
  '星港',
  '铁塔',
  '岚湾',
  '松原',
  '浦江',
  '云端',
  '东隅',
  '东岬',
  '造船厂',
  '西埠',
  '陆家嘴',
  '东环',
  '棱镜',
  '白堤',
  '南岸',
  '博览',
  '高地',
  '银湾',
  '灯洲',
  '红桥',
  '新浦',
  '双子',
  '浮岛',
]
export const zone = (x, z) =>
  clamp(Math.floor((x + half) / 1600), 0, 4) + 5 * clamp(Math.floor((z + half) / 1600), 0, 4)
export const block = (x, z) =>
  clamp(Math.floor(x / 400) + 10, 0, 19) + 20 * clamp(Math.floor(z / 400) + 10, 0, 19)
export const kinds = [2, 4, 1, 6, 8, 3, 0, 1, 2, 7, 7, 3, 4, 5, 0, 8, 6, 7, 8, 1, 0, 5, 6, 4, 2]
export function water(i, j) {
  return (
    (i === -14 && j >= -19 && j < 0 && j % 6 !== 0) ||
    (j === -17 && i >= -12 && i < 2 && i % 4 !== 0) ||
    (j === 5 && i < 31 && i % 6 !== 0) ||
    (i === -13 && j < 24 && j % 7 !== 0) ||
    (j === -26 && i > 1 && i % 4 !== 0) ||
    (i === 38 && j > 4 && j % 5 !== 0)
  )
}
export const pitchX = 6,
  pitchY = 7.2
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const cells = [],
  all = [],
  starts = []
const rnd = random(21798),
  R = (a, b) => mix(a, b, rnd())
export function cell(x, z) {
  return x < -50 || x >= 50 || z < -50 || z >= 50 ? null : cells[(z + 50) * 100 + x + 50]
}
export function near(x, z, r, fn) {
  for (const m of icons) {
    if (Math.abs(x - m.x) > r + 74 || Math.abs(z - m.z) > r + 74) continue
    for (let a of m.pieces) {
      if (x + r < a.x0 || z + r < a.z0 || x - r > a.x1 || z - r > a.z1) continue
      if (fn(a)) return a
    }
  }
  for (let j = Math.max(-50, Math.floor((z - r) / 80)); j <= Math.min(49, Math.floor((z + r) / 80)); j++)
    for (let i = Math.max(-50, Math.floor((x - r) / 80)); i <= Math.min(49, Math.floor((x + r) / 80)); i++)
      for (let a of cell(i, j).pieces) if (fn(a)) return a
}
const add = (c, id, x, z, w, d, base, y, style, top) => {
  let a = {
    x,
    z,
    w,
    d,
    base,
    y,
    x0: x - w / 2,
    x1: x + w / 2,
    z0: z - d / 2,
    z1: z + d / 2,
    id,
    style,
    top,
    idx: all.length,
    seed: rnd(),
  }
  c.pieces.push(a)
  all.push(a)
  return a
}
let serial = 0
export function tower(x, z) {
  return cell(Math.floor(x / 80), Math.floor(z / 80))?.pieces.find(
    (a) => a.top && x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1,
  )
}
for (let j = -50; j < 50; j++)
  for (let i = -50; i < 50; i++) {
    let x = i * 80 + 40,
      z = j * 80 + 40,
      q = kinds[zone(x, z)]
    const c = { i, j, x, z, q, pieces: [], seed: rnd(), park: false, water: water(i, j), area: zone(x, z) }
    cells.push(c)
    if (c.water) continue
    const spawn = ((i % 20) + 20) % 20 === 0 && ((j % 20) + 20) % 20 === 0
    let k = Math.hypot(Math.abs(((x + 4000) % 1600) - 800), Math.abs(((z + 4000) % 1600) - 800))
    let strength = clamp(1 - k / 1080, 0, 1),
      tall = rnd() < 0.155
    let split =
      rnd() < [0.48, 0.12, 0.72, 0.42, 0.22, 0.44, 0.38, 0.23, 0.46][q] &&
      !spawn &&
      !(Math.abs(i) <= 1 && Math.abs(j) <= 2)
    if (!spawn && !tall && rnd() < (q === 7 ? 0.13 : 0.036) && k > 210) {
      c.park = true
      continue
    }
    let along = rnd() < 0.5
    let shift = R(-3.2, 3.2),
      lot = R(-3, 3)
    for (let l = 0; l < (split ? 2 : 1); l++) {
      let dx = x + shift + (split && along ? (l - 0.5) * 27 : 0),
        dz = z + lot + (split && !along ? (l - 0.5) * 27 : 0)
      let w = split && along ? R(18, 24) : R(29, 52),
        d = split && !along ? R(18, 24) : R(28, 51)
      let style = [
        [2, 3, 6, 4],
        [0, 1, 1, 5],
        [2, 4, 6, 4],
        [3, 3, 2, 7],
        [0, 5, 1, 2, 6],
        [0, 4, 5, 4],
        [3, 7, 7, 2],
        [0, 5, 2, 7],
        [6, 1, 2, 4],
      ][q]
      let s = style[Math.floor(rnd() * style.length)]
      let scale = [0.81, 1.23, 0.86, 0.58, 1.18, 0.98, 0.55, 0.83, 0.96][q]
      let height =
        scale * (0.94 + (c.area % 6) * 0.065) * (R(23, 85) + R(15, 103) * strength ** 1.4) +
        (tall ? R(49, 94) : 0)
      if (split) height *= 0.78
      if (Math.abs(i) <= 1 && Math.abs(j) <= 2) height = R(88, 182)
      if (i === -1 && j === -1) height = 128
      if (i === 0 && j === -1) height = 153
      if (i % 20 === 0 && (j + 1) % 20 === 0) height = [136, 184, 128, 104, 153, 144, 98, 130, 155][q]
      if (spawn) {
        dx = x
        dz = z
        w = 42
        d = 44
        height = [114, 143, 94, 78, 127, 105, 72, 88, 116][q] + (c.area % 3) * 3.6
        s = q === 4 ? 1 : s
      }
      if (i === 0 && j === -1) {
        height = 181
        s = 0
        dx = 46
      }
      if (i === -1 && j === -2) {
        height = 198
        s = 5
      }
      if (i === 0 && j === -2) {
        height = 101
      }
      if (i === -1 && j === 0) {
        height = 103
        s = 3
      }
      if (i === -1 && j === -1) {
        height = 110
        s = 2
      }
      height = Math.round(height / 3.6) * 3.6
      const id = serial++,
        form = spawn ? 0 : tall ? 3 : Math.floor(rnd() * 8)
      let tiers = form === 3 ? 3 : form === 2 ? 2 : form === 4 ? 4 : form === 7 ? 5 : 1
      if (height < 58) tiers = 1
      let base = 0,
        last,
        faceSeed = rnd()
      for (let tier = 0; tier < tiers; tier++) {
        let roof =
          tier === tiers - 1
            ? height
            : Math.round(
                (height *
                  (form === 7
                    ? [0.38, 0.56, 0.72, 0.88][tier]
                    : form === 2
                      ? 0.23
                      : form === 3
                        ? [0.16, 0.81][tier]
                        : [0.54, 0.73, 0.9][tier])) /
                  3.6,
              ) * 3.6
        last = add(c, id, dx, dz, w, d, base, roof, s, tier === tiers - 1)
        last.seed = faceSeed
        last.form = form
        last.area = c.area
        let a = form === 7 ? 0.87 : form === 4 ? 0.86 : 0.76,
          b = form === 7 ? 0.94 : form === 4 ? 0.89 : 0.8
        if (form === 7) {
          dx += (1 - a) * w * 0.48 * (id % 2 ? 1 : -1)
          dz -= (1 - b) * d * 0.46
        }
        base = roof
        w *= a
        d *= b
      }
      if (spawn) starts[c.area] = last
    }
  }
// Profiled landmarks occupy existing city lots. The same sections drive collision and anchors.
export const landmarks = []
for (const [area, a] of starts.entries()) {
  const q = kinds[area]
  const u = (a.x - 40) / 80,
    v = (a.z - 40) / 80
  const profile = [
    [
      2,
      258,
      [
        [0.24, 1],
        [0.72, 0.89],
        [0.84, 0.76],
        [0.92, 0.62],
        [1, 0.49],
      ],
    ],
    [
      0,
      312,
      [
        [0.13, 1],
        [0.94, 0.84],
        [1, 0.75],
      ],
    ],
    [
      4,
      202,
      [
        [0.28, 1],
        [0.55, 0.88],
        [0.79, 0.76],
        [1, 0.64],
      ],
    ],
    [
      3,
      162,
      [
        [0.16, 1],
        [0.7, 0.8],
        [0.87, 0.61],
        [1, 0.39],
      ],
    ],
    [
      1,
      274,
      [
        [0.12, 1],
        [0.9, 0.82],
        [1, 0.75],
      ],
    ],
    [
      5,
      264,
      [
        [0.3, 1],
        [0.61, 0.88],
        [0.85, 0.75],
        [1, 0.6],
      ],
    ],
    [
      7,
      124,
      [
        [0.39, 1],
        [0.77, 0.85],
        [1, 0.66],
      ],
    ],
    [
      0,
      208,
      [
        [0.17, 1],
        [0.79, 0.73],
        [1, 0.71],
      ],
    ],
    [
      6,
      248,
      [
        [0.2, 1],
        [0.57, 0.82],
        [0.82, 0.64],
        [1, 0.51],
      ],
    ],
  ][q]
  for (let order = 0; order < 3; order++) {
    let c = cell(u + [-1, 1, 3][order], v + [-3, -4, 2][order]),
      [s, h, tiers] = profile
    if (c.water) continue
    let old = c.pieces.splice(0),
      id = old[0]?.id ?? serial++
    for (let b of old) b.replaced = true
    c.park = false
    if (order === 1) {
      s = (s + 4) % 8
      h *= 0.79
      tiers = [
        [0.15, 1],
        [0.84, 0.76],
        [0.96, 0.7],
        [1, 0.58],
      ]
    }
    if (order === 2) {
      s = (s + 2) % 8
      h *= 0.82
      tiers = [
        [0.23, 1],
        [1, 0.81],
      ]
    }
    let base = 0
    for (let [f, k] of tiers) {
      let y = Math.round(((h + area * 1.8) * f) / 3.6) * 3.6,
        l = add(c, id, c.x, c.z, (51 - (area % 6)) * k, (46 + (area % 5)) * k, base, y, s, f === 1)
      l.area = area
      l.seed = c.seed
      l.form = 8 + (area % 6)
      l.special = order === 0 ? q + 1 : order === 1 ? 10 : 11
      if (l.top) landmarks.push(l)
      base = y
    }
  }
}
// Round crowns use layered inset envelopes. Collision and attachment surfaces agree to within one ring.
for (const c of cells) {
  for (let a of c.pieces.slice()) {
    if (!a.top || a.special || starts.includes(a) || (c.z < 0 && c.z > -686 && c.x > -430 && c.x < 80))
      continue
    let type = (a.id + c.area * 5) % 14
    if (![3, 6, 8, 13].includes(type)) continue
    let scale = Math.min(a.w, a.d),
      levels = type === 8 ? 5 : Math.min(14, 4 + Math.floor(a.seed * 12))
    a.crown = { type, levels, scale }
    // Five chord strips follow the cylindrical footprint. Only the upper ring accepts a roof selection.
    for (let band = 0; band < 2; band++) {
      let lo = band === 0 ? 0 : Math.floor(levels * 0.55),
        hi = band === 0 ? Math.floor(levels * 0.55) : levels
      let t = ((lo + hi - 1) * 0.5) / levels,
        diam = scale * (type === 6 ? 0.86 : 1 - t * 0.36)
      for (let n = -2; n <= 2; n++) {
        let dx = n * diam * 0.2,
          dz = diam * Math.sqrt(1 - 4 * n * n * 0.04)
        let r = add(
          c,
          a.id,
          a.x + dx + (type === 13 ? t * 5 : 0),
          a.z,
          diam * 0.2,
          dz,
          a.y + 4.12 * lo,
          a.y + 4.12 * hi,
          a.style,
          false,
        )
        r.decor = true
        r.area = c.area
        r.seed = a.seed
        r.band = band
      }
    }
  }
}
// Reserve plazas and view corridors. All ordinary towers keep their own footprints.
for (const c of cells) {
  let m = icons.find(
    (a) => a.key < 8 && Math.hypot(a.x - c.x, a.z - c.z) < (a.key === 3 ? 83 : a.key >= 6 ? 118 : 107),
  )
  if (m) {
    for (let a of c.pieces) a.replaced = true
    c.pieces = []
    c.plaza = true
    c.park = false
    continue
  }
  let slope = (c.x - 21) / (19 - c.z)
  if (c.z < 0 && c.z > -686 && slope > -0.92 && slope < 0.05) {
    const cap = 105 + Math.abs(c.z) * 0.065 + 19 * c.seed
    for (let a of c.pieces) {
      let max = Math.max(...c.pieces.filter((b) => b.id === a.id).map((b) => b.y))
      if (max > cap) {
        let scale = cap / max
        for (let b of c.pieces)
          if (b.id === a.id) {
            b.y *= scale
            b.base *= scale
            b.crown = null
            b.special = 0
          }
      }
    }
  }
}
// Preserve indices for saves made before the riverside plazas were present.
export const oldRoofs = all.filter((a) => !a.replaced)
for (const c of cells) {
  const bund = (c.x === -1240 || c.x === -1160) && c.z >= -1080 && c.z <= -600
  const expo = Math.hypot(c.x - 760, c.z - 1240) < 135
  if (bund || expo) {
    for (const a of c.pieces) a.replaced = true
    c.pieces = []
    c.plaza = true
    c.park = false
  } else if (c.x >= -1480 && c.x <= -1320 && c.z >= -1160 && c.z <= -520) {
    let top = Math.max(1, ...c.pieces.map((a) => a.y))
    let f = Math.min(1, (31 + c.seed * 24 + 0.38 * (-1320 - c.x)) / top)
    for (const a of c.pieces) {
      a.y *= f
      a.base *= f
      a.special = 0
      a.crown = null
      a.style = 3
    }
  }
}
for (let i = landmarks.length - 1; i >= 0; i--)
  if (landmarks[i].replaced || !landmarks[i].special) landmarks.splice(i, 1)
for (let m of icons) {
  m.id = serial++
  m.pieces = []
}
construct((m, x, z, w, d, b, y) => {
  let piece = add(m, m.id, x, z, w, d, b, y, 1, false)
  piece.icon = m.key
  piece.area = zone(x, z)
  piece.seed = 0.19 + m.key * 0.21
  piece.special = 12 + m.key
  if (y >= m.h - 0.0001 && !landmarks.some((a) => a.id === m.id)) landmarks.push(piece)
})
// Set back the two waterfront departure terraces from the cantilevers.
for (const [i, height] of [
  [6, 41],
  [7, 32],
]) {
  let terrace = all.filter((a) => a.id === roofIds[i])
  let scale = height / Math.max(...terrace.map((a) => a.y))
  for (let a of terrace) {
    a.base *= scale
    a.y *= scale
    let shift = i === 6 ? 52 : 24
    let previous = cell(Math.floor(a.x / 80), Math.floor(a.z / 80))
    a.z -= shift
    a.z0 -= shift
    a.z1 -= shift
    let next = cell(Math.floor(a.x / 80), Math.floor(a.z / 80))
    if (next !== previous) {
      previous.pieces.splice(previous.pieces.indexOf(a), 1)
      next.pieces.push(a)
    }
  }
}
// Distinct departure roofs front the river promenade and the arena forecourt.
for (let [i, x, z, h] of [
  [8, -1169, -815, 25],
  [9, -1158, -694, 22],
  [10, -1169, -976, 22],
  [11, 786, 1365, 19],
]) {
  const c = cell(Math.floor(x / 80), Math.floor(z / 80))
  for (const p of c.pieces) p.replaced = true
  c.pieces = []
  c.park = false
  c.plaza = true
  const a = add(c, roofIds[i], x, z, 21, 33, 0, h, 3, true)
  a.area = c.area
  a.seed = 0.55
}
// Keep seed generation stable. Remove former canals and release whole building
// footprints where the curved quay crosses an existing block.
for (const c of cells) {
  const edge = bankDistance(c.x, c.z)
  if (c.water) c.park = edge > 48
  c.water = edge < 0
  c.shore = edge < 68
  if (!c.shore) continue
  c.park = false
  c.plaza = true
  const remove = new Set()
  for (const p of c.pieces)
    if (p.id < 20000 && bankDistance(p.x, p.z) < 0.5 * Math.hypot(p.w, p.d) + 6) remove.add(p.id)
  for (const a of c.pieces) if (remove.has(a.id)) a.replaced = true
  c.pieces = c.pieces.filter((a) => !a.replaced)
}
for (let i = landmarks.length - 1; i >= 0; i--) if (landmarks[i].replaced) landmarks.splice(i, 1)
// Masts along the two walks can take a line over the water. Their silhouette
// is separate from the procedural buildings and they never become spawn roofs.
export const masts = []
for (let i = 2; i < channel.length - 1; i += 5)
  for (let side of [-1, 1]) {
    let p = channel[i + (side > 0 ? 2 : 0)]
    if (!p) continue
    let { x, z } = shift(p, side * (p.r + 3.7)),
      c = cell(Math.floor(x / 80), Math.floor(z / 80))
    if (!c || Math.abs(x) > 3985 || Math.abs(z) > 3985) continue
    if (icons.some((m) => Math.hypot(m.x - x, m.z - z) < 83)) continue
    if (x < -910 && x > -1210 && z < -580 && z > -1130) continue
    let a = add(c, serial++, x, z, 1.1, 1.1, 0, 40 + (i % 3) * 5, 3, false)
    a.mast = true
    a.area = c.area
    a.seed = 0.4
    masts.push(a)
  }
const active = all.filter((a) => !a.replaced)
all.length = 0
for (let a of active) {
  a.idx = all.length
  all.push(a)
}
export const views = icons.map((m, i) => {
  let a = all.find((b) => b.id === roofIds[i] && b.top)
  // Start facing a clear tangent to the facade, with the hook on the inside of the arc.
  const bearing = Math.atan2(m.x - a.x0 - 2, a.z0 + 0.68 - m.z)
  return {
    ...a,
    bearing,
    launchDir:
      i === 6
        ? 0.766816232934
        : i === 7
          ? -0.422647610327
          : i >= 8
            ? bearing + [1.014, 0.975, 1.053, 1.443][i - 8]
            : bearing + [-0.5, 0.4, -0.4, -0.35, 0.15, -0.35][i],
    view: i,
  }
})
export const quay = { ...views[9], view: undefined, launchDir: (68 * Math.PI) / 180, quay: true }
export const stats = {
  buildings: new Set(all.map((a) => a.id)).size,
  sections: all.filter((a) => !a.decor).length,
  parks: cells.filter((c) => c.park).length,
  water: cells.filter((c) => c.water).length,
  landmarks: landmarks.length,
  anchors: all.reduce(
    (n, a) =>
      n +
      (a.decor
        ? 0
        : 2 * (Math.ceil(a.w / pitchX) + Math.ceil(a.d / pitchX)) * Math.ceil((a.y - a.base) / pitchY)),
    0,
  ),
}
export function nearestRoof(x, z, canLaunch = () => true) {
  let candidates = []
  const tile = (x + 3800) % 400 === 0 && (z + 3800) % 400 === 0
  near(x, z, tile ? 246 : 158, (a) => {
    if (
      a.top &&
      !a.crown &&
      a.y > (tile ? 26 : 39) &&
      (tile
        ? block(a.x0 + 2, a.z0 + 0.68) === block(x, z)
        : Math.abs(a.x - x) < 158 && Math.abs(a.z - z) < 158)
    )
      candidates.push(a)
  })
  candidates.sort(
    (a, b) =>
      Number(a.y <= 39) * 500 -
      Number(b.y <= 39) * 500 +
      Math.hypot(x - a.x, z - a.z) -
      Math.hypot(x - b.x, z - b.z),
  )
  let found = candidates.find(
    (a) =>
      aim({ x: a.x0 + 2, y: a.y + 1, z: a.z0 + 0.68, yaw: -0.39, previous: -1, turn: 0 }) && canLaunch(a),
  )
  if (found) return found
  for (let a of candidates)
    for (let dir of [0.11, 0.56, 1.2, -1.12, -2.3, 2.8]) {
      if (starts.includes(a)) continue
      let angled = { ...a, launchDir: dir }
      if (canLaunch(angled)) return angled
    }
  return candidates[0] || starts[zone(x, z)]
}
// Intersection fraction along a finite segment; boxes are shared by geometry, hook and camera.
export function fraction(x, y, z, dx, dy, dz, a, pad = 0) {
  let t = 0,
    b = 1
  let x0 = a.x0 - pad,
    x1 = a.x1 + pad,
    z0 = a.z0 - pad,
    z1 = a.z1 + pad
  if (Math.abs(dx) < 1e-7) {
    if (x < x0 || x > x1) return 2
  } else {
    let lo = (x0 - x) / dx,
      hi = (x1 - x) / dx
    t = Math.max(t, Math.min(lo, hi))
    b = Math.min(b, Math.max(lo, hi))
  }
  if (t > b) return 2
  if (Math.abs(dz) < 1e-7) {
    if (z < z0 || z > z1) return 2
  } else {
    let lo = (z0 - z) / dz,
      hi = (z1 - z) / dz
    t = Math.max(t, Math.min(lo, hi))
    b = Math.min(b, Math.max(lo, hi))
  }
  if (t > b) return 2
  if (Math.abs(dy) < 1e-7) {
    if (y < a.base - pad || y > a.y + pad) return 2
  } else {
    let lo = (a.base - pad - y) / dy,
      hi = (a.y + pad - y) / dy
    t = Math.max(t, Math.min(lo, hi))
    b = Math.min(b, Math.max(lo, hi))
  }
  return t <= b ? t : 2
}
export function ray(x, y, z, dx, dy, dz, pad = 0) {
  let best = 1
  near(x, z, Math.max(Math.abs(dx), Math.abs(dz)) + pad, (a) => {
    best = Math.min(best, fraction(x, y, z, dx, dy, dz, a, pad))
  })
  return best
}
export function aim(g) {
  let fx = Math.sin(g.yaw),
    fz = -Math.cos(g.yaw),
    best = Infinity,
    p = null
  const test = (x, y, z, a) => {
    let dx = x - g.x,
      dz = z - g.z,
      dy = y - g.y,
      flat = Math.sqrt(dx * dx + dz * dz)
    if (dy < -51 || flat < 9 || flat > 176 || flat * flat + dy * dy > 34225) return
    if (dy < 6 && (g.y < 54 || flat < 40 || flat < -dy * 1.19)) return
    let f = (fx * dx + fz * dz) / flat
    if (f < -0.09) return
    let side = dx * -fz + dz * fx
    let cost =
      (1 - f) * 68 +
      Math.abs(flat - 56) * 0.35 +
      Math.abs(dy - 49) * 0.48 +
      Math.abs(Math.abs(side) - 20) * 0.46
    if (g.home?.view >= 8 && g.chain === 0 && g.phase !== 'over' && a.icon === g.home.view) cost -= 114
    if (a.id === g.previous) cost += 18
    if (g.turn * side < 0) cost += Math.abs(g.turn) * 22
    if (dy < 6) cost += 49 - dy * 0.54
    if (cost >= best || ray(g.x, g.y, g.z, dx, dy, dz) < 0.995) return
    best = cost
    p = { x, y, z, id: a.id, idx: a.idx, side: Math.sign(side) || 1 }
  }
  near(g.x, g.z, 177, (a) => {
    if (a.decor || a.y < g.y - 51 || a.base > g.y + 110) return
    if (a.icon !== undefined) {
      let level = clamp(g.y + 49, 2, a.icon === 11 ? 33.99 : a.icon === 9 ? 53 : icons[a.icon].h - 0.12)
      if (a.base > level || a.y < level) return
    }
    const levels = Math.ceil((a.y - a.base) / pitchY),
      spacing = (a.y - a.base) / levels
    let y = a.y - 0.52 - clamp(Math.round((a.y - g.y - 49) / spacing), 0, levels - 1) * spacing
    const xs = Math.ceil(a.w / pitchX),
      zs = Math.ceil(a.d / pitchX)
    if (g.x < a.x0 || g.x > a.x1) {
      let x = g.x < a.x0 ? a.x0 - 0.03 : a.x1 + 0.03
      for (let i = 0; i < zs; i++) test(x, y, a.z0 + ((i + 0.5) * a.d) / zs, a)
    }
    if (g.z < a.z0 || g.z > a.z1) {
      let z = g.z < a.z0 ? a.z0 - 0.03 : a.z1 + 0.03
      for (let i = 0; i < xs; i++) test(a.x0 + ((i + 0.5) * a.w) / xs, y, z, a)
    }
  })
  return p
}
