import { make } from './unit.js'
import * as T from 'three'
const motion = {
  joints: {
    Hips: [null, [0, 412, 10]],
    Spine: ['Hips', [0, 483, 6]],
    Chest: ['Spine', [0, 589, 2]],
    Neck: ['Chest', [0, 688, 2]],
    Head: ['Neck', [0, 735, 3]],
    LeftArm: ['Chest', [77, 655, 0]],
    LeftForeArm: ['LeftArm', [123, 517, 8]],
    LeftHand: ['LeftForeArm', [119, 388, 34]],
    LeftUpLeg: ['Hips', [46, 412, 10]],
    LeftLeg: ['LeftUpLeg', [65, 235, 5]],
    LeftFoot: ['LeftLeg', [71, 76, 0]],
    RightArm: ['Chest', [-77, 655, 0]],
    RightForeArm: ['RightArm', [-123, 517, 8]],
    RightHand: ['RightForeArm', [-119, 388, 34]],
    RightUpLeg: ['Hips', [-46, 412, 10]],
    RightLeg: ['RightUpLeg', [-65, 235, 5]],
    RightFoot: ['RightLeg', [-71, 76, 0]],
  },
}
const smooth = (a, b, x) => {
  let u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const names = Object.keys(motion.joints)
const index = Object.fromEntries(names.map((k, i) => [k, i]))
const { Hips, Spine, Chest, Head, Neck } = index
function weight(geo, part, center) {
  const p = geo.attributes.position
  const indices = new Uint16Array(p.count * 4),
    weights = new Float32Array(p.count * 4)
  const l = center > 0 ? 'Left' : 'Right'
  const thigh = index[l + 'UpLeg'],
    shin = index[l + 'Leg'],
    foot = index[l + 'Foot']
  const upper = index[l + 'Arm'],
    lower = index[l + 'ForeArm'],
    hand = index[l + 'Hand']
  function set(i, a, b = 0, mix = 0, c = 0, q = 0) {
    indices[i * 4] = a
    indices[i * 4 + 1] = b
    indices[i * 4 + 2] = c
    weights[i * 4] = (1 - mix) * (1 - q)
    weights[i * 4 + 1] = mix * (1 - q)
    weights[i * 4 + 2] = q
  }
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i),
      x = Math.abs(p.getX(i)),
      z = p.getZ(i)
    switch (part) {
      case 'Neck':
        set(i, Neck, Head, smooth(681, 743, y))
        break
      case 'Hood':
        set(i, Chest, Head, 0.15 + 0.85 * smooth(675, 744, y))
        break
      case 'Cranium':
      case 'Optics':
        set(i, Head)
        break
      case 'Pullover':
      case 'Chest_print':
      case 'Cord':
        if (y < 504) set(i, Hips, Spine, smooth(397, 504, y))
        else set(i, Spine, Chest, smooth(504, 625, y))
        break
      case 'Trouser':
        if (Math.abs(center) < 12) set(i, Hips)
        else if (y > 301) set(i, Hips, thigh, smooth(411, 311, y) * smooth(1, 36, x))
        else set(i, thigh, shin, smooth(298, 201, y))
        break
      case 'Shin':
        set(i, shin)
        break
      case 'Sneaker':
      case 'Outsole':
        set(i, foot)
        break
      case 'Sleeve':
        if (y > 584) set(i, Chest, upper, smooth(3, 94, Math.hypot(x - 34, (705 - y) * 0.78)))
        else set(i, upper, lower, smooth(571, 463, y))
        break
      case 'Fingers':
        set(i, hand)
        break
      default:
        throw Error(part)
    }
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
}
export function character(scene, mat, edge) {
  const unit = 1
  const origin = new T.Group()
  make(origin, mat, edge)
  let bones = {},
    base = {},
    joints = []
  for (let name of names) {
    const [p, org] = motion.joints[name]
    const b = new T.Bone()
    b.name = name
    base[name] = new T.Vector3(...org).multiplyScalar(unit)
    b.position.copy(base[name])
    if (p) b.position.sub(base[p])
    bones[name] = b
    joints.push(b)
    if (p) bones[p].add(b)
    else scene.add(b)
  }
  scene.updateMatrixWorld(true)
  const skeleton = new T.Skeleton(joints)
  skeleton.calculateInverses()
  let serial = 0
  for (let m of origin.children) {
    const g = m.geometry,
      outline = m.name.endsWith('-line')

    if (!outline) {
      g.computeBoundingBox()
      weight(g, m.name, (g.boundingBox.min.x + g.boundingBox.max.x) * 0.5)
    }
    let surface = m.material
    const mesh = new T.SkinnedMesh(g, surface)
    mesh.name = m.name + '_' + serial++
    mesh.frustumCulled = false
    mesh.renderOrder = m.renderOrder
    mesh.userData.outline = outline
    mesh.bind(skeleton, new T.Matrix4())
    scene.add(mesh)
  }
  return bones
}
