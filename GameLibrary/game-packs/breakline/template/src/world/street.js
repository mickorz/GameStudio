import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random, riverAt } from './world.js'

function colored(geo, c) {
  let a = geo.index ? geo.toNonIndexed() : geo,
    col = new T.Color(c),
    colors = []
  a.deleteAttribute('uv')
  for (let i = 0; i < a.attributes.position.count; i++) colors.push(col.r, col.g, col.b)
  a.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return a
}
export function traffic(scene) {
  const groups = [[], []],
    vehicle = [[], []],
    m = new T.Matrix4(),
    paint = new T.Color(),
    tint = [0x27292a, 0x995548, 0xbfbeb7, 0x484f55, 0xdee1e2, 0x363b43, 0xe7af46]
  function add(geo, c) {
    groups[c ? 1 : 0].push(colored(geo, c || 0xffffff))
  }
  function trim(x, y, z, w, h, d, c, angle = 0) {
    add(new T.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), c)
  }
  trim(0, 0.64, 0, 4.39, 0.64, 1.827, 0)
  trim(0, 0.31, 0, 4.14, 0.12, 1.78, 0x15171a)
  trim(-0.16, 1.21, 0, 2.14, 0.61, 1.64, 0x293844)
  trim(-0.18, 1.534, 0, 2.2, 0.075, 1.68, 0)
  trim(1.1, 1.17, 0, 0.876, 0.14, 1.62, 0x283540, -0.82)
  trim(-1.46, 1.16, 0, 0.814, 0.15, 1.63, 0x27303a, 0.89)
  trim(2.198, 0.55, 0, 0.02, 0.187, 1.26, 0x15171a)
  for (let k of [-1, 1]) {
    trim(0.01, 1.23, 0.821 * k, 0.105, 0.56, 0.06, 0x15171b)
    trim(0.89, 1.11, k * 0.998, 0.18, 0.14, 0.24, 0)
    trim(2.2, 0.826, k * 0.66, 0.085, 0.213, 0.5, 0xffefe5)
    trim(-2.2, 0.76, k * 0.65, 0.065, 0.14, 0.45, 0xff2815)
    trim(2.223, 0.39, k * 0.72, 0.04, 0.056, 0.23, 0xf8dcba)
    for (let sign of [-1, 1]) {
      add(
        new T.CylinderGeometry(0.363, 0.363, 0.24, 12)
          .rotateX(Math.PI / 2)
          .translate(sign * 1.46, 0.37, 0.856 * k),
        0x101214,
      )
      add(
        new T.CylinderGeometry(0.22, 0.22, 0.024, 10)
          .rotateX(Math.PI / 2)
          .translate(sign * 1.46, 0.37, 0.981 * k),
        0x52505a,
      )
      trim(sign * 0.66, 0.852, k * 0.92, 0.22, 0.04, 0.03, 0x6a6969)
    }
  }
  for (let i = 0; i < 2; i++) {
    let b = new T.InstancedMesh(
      mergeGeometries(groups[i]),
      i ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }),
      640,
    )
    b.receiveShadow = true
    b.frustumCulled = false
    b.count = 0
    scene.add(b)
    vehicle[i] = b
  }
  // Through traffic takes alternating avenues along the orthogonal grid.
  return (p, t) => {
    let n = 0
    for (let orient of [0, 1]) {
      const across = orient ? p.x : p.z,
        along = orient ? p.z : p.x
      for (let i = Math.round(across / 80) - 4; i <= Math.round(across / 80) + 4; i++) {
        if (Math.abs(i) >= 50) continue
        for (let sign of [-1, 1]) {
          let base = i * 80 + sign * (orient ? -7.2 : 7.2),
            speed = (((i + 31) % 3) + 8) * sign,
            slide = t * speed
          let u = Math.round((along - slide) / 44)
          for (let j = u - 7; j <= u + 7; j++) {
            let s = (i * 7423 + j * 11657 + orient * 42 + sign * 891) >>> 0,
              offset = j * 44 + (s % 173) / 7 + slide
            if (
              riverAt(orient ? base : offset, orient ? offset : base) ||
              Math.abs(offset) > 3987 ||
              Math.abs(across - base) + Math.abs(along - offset) > 385 ||
              s % 5 === 0
            )
              continue
            m.makeRotationY(-Math.PI * 0.5 * orient + (sign < 0 ? Math.PI : 0))
            m.setPosition(orient ? base : offset, 0, orient ? offset : base)
            vehicle[0].setMatrixAt(n, m)
            vehicle[0].setColorAt(n, paint.set(tint[s % 7]))
            vehicle[1].setMatrixAt(n, m)
            n++
          }
        }
      }
    }
    for (let b of vehicle) {
      b.count = n
      b.instanceMatrix.needsUpdate = true
      if (b.instanceColor) b.instanceColor.needsUpdate = true
    }
  }
}
export function foliage() {
  const r = random(85801),
    canopy = []
  for (let i = 0; i < 10; i++) {
    let a = new T.IcosahedronGeometry(i ? 0.24 : 0.49, i ? 0 : 1)
    const pos = a.attributes.position,
      colors = []
    for (let j = 0; j < pos.count; j++) {
      let x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j)
      let noise = Math.sin(32 * x + 7 * y) * Math.cos(42 * z + 18 * x),
        scale = 0.994 + noise * 0.216
      pos.setXYZ(j, x * scale, y * scale, z * scale)
      let v = 0.69 + 0.24 * r() + y * 0.57 + noise * 0.19
      colors.push(v, v, v)
    }
    if (i) a.translate(0.338 * Math.sin(i * 2.4), r() * 0.56 - 0.25, 0.34 * Math.cos(i * 2.4))
    a.deleteAttribute('uv')
    a.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    canopy.push(a)
  }
  return mergeGeometries(canopy)
}
