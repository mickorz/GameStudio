import * as T from 'three'
export { T }
export const V = (x, y, z) => new T.Vector3(x, y, z),
  pi = Math.PI,
  { sin, cos } = Math
let seed = 653
export function reset() {
  seed = 653
}
export function rnd() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const palette = {
  sun: 'ffcf02 ffad00 bc6500',
  sunflower: 'ffcb03 f7a900 b16400',
  ochre: 'ffa706 d57a00 8a4106',
  ochre2: '995016 662807 371805',
  gold: 'ffea54 ffb505 a75200',
  blue: '00a5f5 007cce 004286',
  cyan: '00c9ff 00a2ec 005bae',
  blue2: '0066bc 004fa6 002e68',
  marine: '0a3774 072850 051833',
  carbon: '334558 1f2938 09101a',
  bolt: '5c7e95 38516a 132033',
  night: '151d29 0a0f19 03050b',
  ivory: 'ffffff e9faff aac7dc',
  lime: 'fff343 ffd20c f99001',
  k: '090e1b 050715 02040c',
  ink: '17202b 0e1521 080c16',
  n: '293142 161e2b 071426',
  f: '333941 181f2d 07101b',
  b: '485869 2e3949 101c2c',
  s: '667d83 394c56 1b2b3d',
  m: 'b8c7bd 688585 314754',
  w: 'fffbed b7ccc0 537978',
  i: 'fffffc ece9dc 879e92',
  y: 'ebfa04 a8db00 34621b',
  l: 'd8fc00 8ecb00 28601a',
  g: '9bd900 4aa926 13553c',
  j: '37d695 229667 115452',
  t: '19e8ef 0796bc 115675',
  r: 'ff7562 e94a41 902838',
  o: 'ffca40 f99730 ab4e21',
  a: 'eaa656 d8924c 8f512e',
  h: 'e5a054 bf713a 653722',
  u: '525c59 30383c 171c26',
  v: '30414a 192934 101522',
}
let M = new T.Matrix4(),
  batches = [],
  active
export function batch(tag) {
  active = { tag, p: [], n: [], c: [], d: [], e: [], ix: [], width: [], finish: [] }
  batches.push(active)
}
export function group(pos, rot, fn, scale = [1, 1, 1]) {
  const old = M
  M = M.clone().multiply(
    new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...rot, 'YXZ'))
      .scale(V(...scale))
      .setPosition(...pos),
  )
  fn()
  M = old
}
export function at(p) {
  return V(...p)
    .applyMatrix4(M)
    .toArray()
}
function put(g, col, width) {
  g.applyMatrix4(M)
  let { p, n, c, d, e, ix, width: W } = active,
    off = p.length / 3
  let [a, b = a, f = b] = (palette[col] || col).split(' ').map((s) => parseInt(s, 16))
  let P = g.attributes.position.array,
    N = g.attributes.normal.array
  for (let k = 0; k < P.length; k += 3) {
    p.push(P[k], P[k + 1], P[k + 2])
    active.finish.push(
      col === 'a' || col === 'h' || /^f[14]a/.test(col)
        ? 1
        : ['m', 's', 'o'].includes(col)
          ? 2
          : active.tag === 'hair'
            ? 3
            : !col.includes(' ') && col.length === 6
              ? 4
              : 0,
    )
    n.push(N[k], N[k + 1], N[k + 2])
    W.push(width)
    c.push(a >> 16, (a >> 8) & 255, a & 255)
    d.push(b >> 16, (b >> 8) & 255, b & 255)
    e.push(f >> 16, (f >> 8) & 255, f & 255)
  }
  let start = ix.length
  if (g.index) for (let j of g.index.array) ix.push(j + off)
  else for (let j = 0; j < P.length / 3; j++) ix.push(j + off)
  if (M.determinant() < 0)
    for (let j = start; j < ix.length; j += 3) {
      let a = ix[j]
      ix[j] = ix[j + 1]
      ix[j + 1] = a
    }
}
export function bake(scene, material, edge) {
  for (let { tag, p, n, c, d, e, ix, width, finish } of batches) {
    if (!p.length) continue
    let g = new T.BufferGeometry()
    for (let [name, data] of Object.entries({ position: p, normal: n, weight: width, finish }))
      g.setAttribute(name, new T.Float32BufferAttribute(data, name === 'weight' || name === 'finish' ? 1 : 3))
    for (let [name, data] of Object.entries({ lit: c, halfTone: d, shade: e }))
      g.setAttribute(name, new T.Uint8BufferAttribute(data, 3, true))
    g.setIndex(ix)
    g.computeBoundingSphere()
    let mesh = new T.Mesh(g, material)
    mesh.name = tag
    mesh.castShadow = tag === 'figure'
    mesh.receiveShadow = tag !== 'city'
    scene.add(mesh)
    if (edge && width.some((x) => x > 0)) {
      let outline = new T.Mesh(g, edge)
      outline.name = tag + '-line'
      outline.renderOrder = 2
      scene.add(outline)
    }
  }
  batches = []
}
export function ball(p, r, c, w = 0.16, a = 16, b = 10) {
  put(new T.SphereGeometry(1, a, b).scale(...r).translate(...p), c, w)
}
export function box(p, r, c, w = 0) {
  put(new T.BoxGeometry(...r).translate(...p), c, w)
}
export function rod(a, b, r, c, w = 0.1, top = r, n = 10) {
  let A = V(...a),
    B = V(...b),
    v = B.clone().sub(A),
    o = A.lerp(B, 0.5)
  put(
    new T.CylinderGeometry(top, r, v.length(), n)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()))
      .translate(o.x, o.y, o.z),
    c,
    w,
  )
}
export function line(pts, r, c, w = 0, samples = 0, n = 7) {
  if (!pts.flat().every(Number.isFinite)) throw Error(JSON.stringify(pts))
  let curve = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
  put(new T.TubeGeometry(curve, samples || pts.length * 3, r, n, false), c, w)
}
export function geo(points, ix, c, w = 0) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  put(g, c, w)
}
const pow = (x, k) => Math.sign(x) * Math.pow(Math.abs(x), k)
export function loft(rows, c, w = 0.2, N = 32, power = 1, opening = 0) {
  function surface(a, y, ext = 0) {
    let j = 1
    while (j < rows.length - 1 && rows[j][0] < y) j++
    let L = rows[j - 1],
      H = rows[j],
      t = (y - L[0]) / (H[0] - L[0]),
      v = (i) => (L[i] || 0) * (1 - t) + (H[i] || 0) * t
    let s = pow(sin(a), power),
      q = pow(cos(a), power),
      fold = v(7) * (0.52 * sin(6 * a + y * 0.051) + 0.33 * cos(9 * a - y * 0.061) + 0.24 * sin(4 * a))
    return [v(1) + s * (v(3) + ext + fold), y + s * v(5) + q * v(6), v(2) + q * (v(4) + ext + fold)]
  }
  let P = [],
    I = []
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < N; i++) {
      P.push(surface((i * 2 * pi) / N, rows[j][0]))
      if (j) {
        let a = (j - 1) * N + i,
          b = (j - 1) * N + ((i + 1) % N)
        I.push(a, b, a + N, b, b + N, a + N)
      }
    }
  if (opening) {
    const Q = [],
      J = []
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < N; i++) {
        Q.push(surface((i * 2 * pi) / N, rows[j][0], -0.52))
        if (j) {
          let a = (j - 1) * N + i,
            b = (j - 1) * N + ((i + 1) % N)
          J.push(a, a + N, b, b, a + N, b + N)
        }
      }
    for (let k of [0, rows.length - 1]) {
      let start = Q.length
      for (let i = 0; i < N; i++) Q.push(P[k * N + i])
      for (let i = 0; i < N; i++) {
        let u = (i + 1) % N,
          a = k * N + i,
          b = k * N + u
        J.push(a, b, start + i, b, start + i, start + u)
      }
    }
    geo(Q, J, 'ink')
  }
  for (let k of [0, rows.length - 1]) {
    if (opening & (k ? 2 : 1)) continue
    let start = P.length
    P.push([rows[k][1], rows[k][0], rows[k][2]])
    for (let i = 0; i < N; i++) P.push(P[k * N + i])
    for (let i = 0; i < N; i++) {
      let a = start + 1 + i,
        b = start + 1 + ((i + 1) % N)
      I.push(start, k ? b : a, k ? a : b)
    }
  }
  geo(P, I, c, w)
  // Interpolate sewn detail on the same triangles as the garment.
  return (a, y, ext = 0) => {
    let j = 1
    while (j < rows.length - 1 && rows[j][0] < y) j++
    let u = ((((a / (2 * pi)) % 1) + 1) % 1) * N,
      i = Math.floor(u) % N,
      b = u - Math.floor(u),
      t = (y - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0])
    let l = (j - 1) * N + i,
      r = (j - 1) * N + ((i + 1) % N)
    let p = b + t <= 1 ? [P[l], P[r], P[l + N]] : [P[r + N], P[l + N], P[r]]
    if (b + t > 1) {
      b = 1 - b
      t = 1 - t
    }
    return p[0].map((v, k) => v * (1 - b - t) + p[1][k] * b + p[2][k] * t + ext * [sin(a), 0, cos(a)][k])
  }
}
export function patch(S, uv, c, h = 0.18, div = 2) {
  let P = [],
    I = []
  function tri(a, b, d, i) {
    if (
      i &&
      Math.max(Math.abs(a[0] - b[0]), Math.abs(b[0] - d[0]), Math.abs(a[0] - d[0])) < 0.092 &&
      Math.max(Math.abs(a[1] - b[1]), Math.abs(b[1] - d[1]), Math.abs(a[1] - d[1])) < 5
    )
      i = 0
    if (!i) {
      let j = P.length
      P.push(S(...a, h), S(...b, h), S(...d, h))
      I.push(j, j + 1, j + 2)
      return
    }
    let mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
      ab = mid(a, b),
      bd = mid(b, d),
      da = mid(d, a)
    tri(a, ab, da, i - 1)
    tri(b, bd, ab, i - 1)
    tri(d, da, bd, i - 1)
    tri(ab, bd, da, i - 1)
  }
  for (let t of T.ShapeUtils.triangulateShape(
    uv.map((p) => new T.Vector2(...p)),
    [],
  ))
    tri(...t.map((k) => uv[k]), div)
  geo(P, I, c)
}
export function seam(S, uv, r, c, h = 0.22, w = 0) {
  let pts = []
  for (let j = 1; j < uv.length; j++) {
    let [a, b] = uv[j - 1],
      [x, y] = uv[j],
      n = Math.ceil(Math.abs(x - a) * 10 + Math.abs(y - b) * 0.16)
    for (let k = 0; k < n; k++) pts.push(S(a + ((x - a) * k) / n, b + ((y - b) * k) / n, h))
  }
  pts.push(S(...uv.at(-1), h))
  line(pts, r, c, w, pts.length * 2)
}
export function strip(S, a, b, y, z, c, h = 0.16) {
  let n = Math.ceil(Math.abs(a - b) * 10)
  for (let j = 0; j < n; j++) {
    let x = a + ((b - a) * j) / n,
      u = a + ((b - a) * (j + 1)) / n
    patch(
      S,
      [
        [x, y],
        [u, y],
        [u, z],
        [x, z],
      ],
      c,
      h,
      1,
    )
  }
}
export function ring(p, r, t, c, w = 0.08, rot = [0, 0, 0]) {
  group(p, rot, () => put(new T.TorusGeometry(r, t, 8, 28), c, w))
}
export function disk(p, r, d, c, w = 0.1) {
  rod([p[0], p[1], p[2] - d / 2], [p[0], p[1], p[2] + d / 2], r, c, w, r, 24)
}
export function plate(pts, z, d, c, w = 0.1, bevel = 0.08) {
  let shape = new T.Shape(pts.map((p) => new T.Vector2(...p)))
  put(
    new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    }).translate(0, 0, z),
    c,
    w,
  )
}

// Grid-fitted team number, in the coordinate system of the garment.
export function race(S, u, y, span, height, color = 'w', level = 0.55) {
  const shapes = [
    [
      [0, 7],
      [0, 8.32],
      [1.57, 10],
      [5.63, 10],
      [6.66, 8.75],
      [6.66, 6.05],
      [2.47, 2.38],
      [6.6, 2.38],
      [6.6, 0],
      [0, 0],
      [0, 2.92],
      [4.16, 6.64],
      [4.16, 7.84],
      [2.51, 7.84],
      [2.51, 7],
    ],
    [
      [7.43, 7.7],
      [9.9, 10],
      [11.91, 10],
      [11.91, 2.38],
      [13.17, 2.38],
      [13.17, 0],
      [7.4, 0],
      [7.4, 2.38],
      [9.24, 2.38],
      [9.24, 6.72],
      [7.43, 5.28],
    ],
  ]
  for (let stroke of shapes)
    patch(
      S,
      stroke.map(([x, z]) => [
        u + (span * (x - 6.58 + (z - 5) * 0.205)) / 13.16,
        y + ((z - 5) * height) / 10,
      ]),
      color,
      level,
      3,
    )
}
export function blitz(S, u, y, span, h, col = 'y', level = 0.39) {
  for (let i = 0; i < 3; i++) {
    const d = u + (i - 1) * span * 0.32
    patch(
      S,
      [
        [d - span * 0.21, y - h / 2],
        [d - span * 0.03, y - h / 2],
        [d + span * 0.22, y + h / 2],
        [d + span * 0.04, y + h / 2],
      ],
      col,
      level,
      2,
    )
  }
}
export const flat = (x, y, z) => [x, y, z]
