// Traced by eye from the World Imagery and SkySat views, north is -Z.
// The local bends and width are compressed to keep both quays reachable.
const nodes = [
  [-1900, 4560, 117],
  [-1200, 3480, 108],
  [-462, 2390, 103],
  [-142, 1690, 101],
  [-54, 1230, 104],
  [-116, 798, 103],
  [-308, 420, 111],
  [-596, 60, 118],
  [-845, -268, 112],
  [-1000, -546, 105],
  [-1060, -767, 90],
  [-1067, -960, 85],
  [-1043, -1168, 90],
  [-923, -1319, 99],
  [-690, -1390, 102],
  [-400, -1405, 110],
  [10, -1395, 103],
  [670, -1360, 110],
  [1270, -1354, 111],
  [1744, -1382, 109],
  [2210, -1556, 121],
  [2790, -1916, 126],
  [3460, -2500, 124],
  [4620, -3420, 120],
]
export const channel = []
const grid = new Map(),
  key = (i, j) => i + 256 * j
for (let i = 0; i < nodes.length - 1; i++) {
  const [a, b, c, d] = [nodes[i - 1] || nodes[i], nodes[i], nodes[i + 1], nodes[i + 2] || nodes[i + 1]]
  const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 16)
  for (let j = 0; j < count; j++) {
    const u = j / count
    const [x, z, r] = b.map(
      (v, k) =>
        v +
        0.5 *
          u *
          (c[k] - a[k] + u * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + u * (3 * (v - c[k]) + d[k] - a[k]))),
    )
    const prev = channel.at(-1)
    const s = prev ? prev.s + Math.hypot(x - prev.x, z - prev.z) : 0
    channel.push({ x, z, r, s })
  }
}
export const span = channel.at(-1).s
for (let i = 0; i < channel.length; i++) {
  const p = channel[i],
    a = channel[i - 1] || p,
    b = channel[i + 1] || p
  const n = Math.hypot(b.x - a.x, b.z - a.z)
  p.tx = (b.x - a.x) / n
  p.tz = (b.z - a.z) / n
  if (p === b) break
  const m = 225
  for (let x = Math.floor((p.x - m) / 96); x <= Math.floor((p.x + m) / 96); x++)
    for (let z = Math.floor((p.z - m) / 96); z <= Math.floor((p.z + m) / 96); z++) {
      let k = key(x, z)
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(i)
    }
}
export function bankDistance(x, z) {
  const list = grid.get(key(Math.floor(x / 96), Math.floor(z / 96)))
  if (!list) return 9999
  let best = 1e9,
    r = 0
  for (let j = 0; j < list.length; j++) {
    const i = list[j],
      p = channel[i],
      b = channel[i + 1],
      dx = b.x - p.x,
      dz = b.z - p.z
    const a = x - p.x,
      c = z - p.z,
      u = Math.min(1, Math.max(0, (a * dx + c * dz) / (dx * dx + dz * dz)))
    const h = a - dx * u,
      v = c - dz * u,
      s = h * h + v * v
    if (s < best) {
      best = s
      r = p.r + (b.r - p.r) * u
    }
  }
  return Math.sqrt(best) - r
}
export const riverAt = (x, z) => bankDistance(x, z) < 0
export function shift(p, w) {
  return { x: p.x - p.tz * w, z: p.z + p.tx * w }
}
export function sample(s, lane = 0) {
  s = ((s % span) + span) % span
  let i = 0,
    j = channel.length - 1
  while (j - i > 1) {
    let m = (i + j) >> 1
    if (channel[m].s <= s) i = m
    else j = m
  }
  const a = channel[i],
    b = channel[j],
    t = (s - a.s) / (b.s - a.s)
  const tx = a.tx + (b.tx - a.tx) * t,
    tz = a.tz + (b.tz - a.tz) * t
  return { x: a.x + (b.x - a.x) * t - tz * lane, z: a.z + (b.z - a.z) * t + tx * lane, tx, tz }
}
export const clockBend = channel.reduce((a, p) =>
  Math.hypot(p.x + 1060, p.z + 845) < Math.hypot(a.x + 1060, a.z + 845) ? p : a,
).s
