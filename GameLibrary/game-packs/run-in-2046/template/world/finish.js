import * as T from 'three'
// Surface trim masks. R = safety ink, G = service markings, B = recesses.
// Each cell covers a full 2.55 x 3 m service panel in local running coordinates.
export function serviceMap() {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 1024
  const g = atlas.getContext('2d')
  g.fillStyle = 'black'
  g.fillRect(0, 0, 1024, 1024)
  const paint = '#00ff00',
    caution = '#ff0000',
    inset = '#0000ff'
  function box(x, y, w, h, t) {
    g.fillStyle = t
    g.fillRect(x, y, w, h)
  }
  function stroke(x, y, X, Y, k, t) {
    g.strokeStyle = t
    g.lineWidth = k
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(X, Y)
    g.stroke()
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      g.save()
      g.translate(i * 256, 256 * (j + 1))
      g.scale(1, -1)
      let id = j * 4 + i
      for (const [x, y] of [
        [12, 12],
        [244, 12],
        [12, 244],
        [244, 244],
      ]) {
        let a = x < 100 ? 1 : -1,
          b = y < 100 ? 1 : -1
        stroke(x, y, x + a * 19, y, 1.4, inset)
        stroke(x, y, x, y + b * 17, 1.4, inset)
        box(x + 5 * a - 2, y + 5 * b - 2, 4, 4, inset)
      }
      if (id % 3 === 0 || id === 11) {
        g.fillStyle = paint
        g.font = '900 20px Arial'
        g.fillText(['N 46', 'C 07', 'D 21', 'Q 04'][j], 37, 39, 49)
        for (let k = 0; k < 16; k++) box(38 + 3 * k, 44, k % 4 === 0 ? 2 : 1, 5, paint)
        box(31, 25, 2, 24, paint)
      }
      if (id % 3 === 1) {
        for (let k = 0; k < 6; k++) stroke(156 + 10 * k, 222, 163 + 10 * k, 211, 5, caution)
        box(154, 206, 64, 1.6, caution)
      }
      if (id % 2 === 0) {
        box(218, 73, 18, 88, inset)
        for (let k = 0; k < 9; k++) box(221, 77 + 9 * k, 13, 3, 'black')
        for (let k = 0; k < 3; k++) box(220 + k * 6, 163, 3, 7, paint)
      }
      if (id % 4 === 1 || id % 5 === 3) {
        for (let k = 0; k < 2; k++) {
          const t = k ? paint : inset
          stroke(24 + k, 198, 24 + k, 224, 1.8, t)
          stroke(24, 224 + k, 54, 224 + k, 1.8, t)
        }
      }
      g.restore()
    }
  let seed = 371
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  // Rubbed-off paint and short skid scratches vary between the sixteen panels.
  for (let i = 0; i < 18400; i++) {
    let x = random() * 1024,
      y = random() * 1024
    if (i < 950) stroke(x, y, x + random() * 2, y + random() * 17, 0.63, '#00000099')
    else box(x, y, random() * 2.9, random() * 1.9, '#000000ac')
  }
  const t = new T.CanvasTexture(atlas)
  t.flipY = false
  t.anisotropy = 8
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
// Tileable scratched and brushed substrate. R is bare steel, G is pitting, BA is a signed bump slope.
export function substrate() {
  const N = 512,
    p = (i, j) => (i & 511) + ((j & 511) << 9),
    h = new Float32Array(N * N),
    out = new Uint8ClampedArray(N * N * 4)
  let seed = 1204
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < N; y++) {
    const brush = (rand() - 0.5) * 0.34
    for (let x = 0; x < N; x++) {
      const i = p(x, y)
      h[i] = brush + 0.32 * (rand() - 0.5)
      out[4 * i + 1] = 64 + rand() * 119
    }
  }
  for (let k = 0; k < 1680; k++) {
    let x = rand() * N,
      y = rand() * N,
      a = k % 3 === 0 ? rand() * Math.PI : 0.16 * (rand() - 0.5)
    let L = 4 + Math.pow(rand(), 4) * 108
    for (let n = 0; n < L; n++) {
      let i = p(Math.floor(x + n * Math.cos(a)), Math.floor(y + n * Math.sin(a)))
      const w = Math.sin((Math.PI * n) / L) * (0.31 + rand() * 0.69)
      h[i] -= w
      out[4 * i] = Math.max(out[4 * i], w * 290)
    }
  }
  for (let i = 0; i < h.length; i++) {
    let x = i & 511,
      y = i >> 9
    out[i * 4 + 2] = 127.5 + 108 * (h[p(x - 1, y)] - h[p(x + 1, y)])
    out[i * 4 + 3] = 127.5 + 108 * (h[p(x, y - 1)] - h[p(x, y + 1)])
  }
  let t = new T.DataTexture(new Uint8Array(out.buffer), N, N)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
// A height and colour field from horizontal roof faces, used for diffuse sky occlusion and bounce.
// Static architecture only. Dynamic cars and moving objects have a parent transform.
export function roofs(scene) {
  const W = 320,
    H = 1280,
    grid = new Uint8ClampedArray(W * H * 4)
  for (const o of scene.children) {
    if (
      !o.geometry?.attributes?.tone ||
      o.position.lengthSq() > 0 ||
      o.rotation.x ||
      o.rotation.z ||
      o.rotation.y
    )
      continue
    const { position, tone, kind } = o.geometry.attributes,
      p = position.array,
      c = tone.array
    for (let j = 0; j < position.count; j += 4) {
      const k = j * 3,
        h = p[k + 1],
        type = kind.array[j]
      if (
        h < -26 ||
        type === 2 ||
        type === 3 ||
        type >= 7 ||
        Math.abs(p[k + 4] - h) + Math.abs(p[k + 7] - h) + Math.abs(p[k + 10] - h) > 0.06
      )
        continue
      const x = (p[k] + 80) * 2,
        z = (p[k + 2] + 580) * 2,
        ux = (p[k + 3] - p[k]) * 2,
        uz = (p[k + 5] - p[k + 2]) * 2,
        vx = (p[k + 9] - p[k]) * 2,
        vz = (p[k + 11] - p[k + 2]) * 2
      const det = ux * vz - vx * uz
      if (Math.abs(det) < 5) continue
      const L = Math.max(0, Math.floor(x + Math.min(0, ux) + Math.min(0, vx))),
        R = Math.min(W, x + Math.max(0, ux) + Math.max(0, vx))
      const A = Math.max(0, Math.floor(z + Math.min(0, uz) + Math.min(0, vz))),
        B = Math.min(H, z + Math.max(0, uz) + Math.max(0, vz))
      const val = Math.max(1, Math.min(255, Math.round((h + 30) * 2)))
      for (let b = A; b < B; b++)
        for (let a = L; a < R; a++) {
          const id = 4 * (b * W + a)
          if (grid[id + 3] >= val) continue
          const u = ((a + 0.5 - x) * vz - (b + 0.5 - z) * vx) / det,
            v = ((b + 0.5 - z) * ux - (a + 0.5 - x) * uz) / det
          if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
            grid[id] = c[k]
            grid[id + 1] = c[k + 1]
            grid[id + 2] = c[k + 2]
            grid[id + 3] = val
          }
        }
    }
  }
  let t = new T.DataTexture(new Uint8Array(grid.buffer), W, H)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
