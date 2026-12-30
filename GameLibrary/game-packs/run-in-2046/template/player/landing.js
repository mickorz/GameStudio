import { Matrix4, Quaternion, Euler } from 'three'
import { ease, mix } from '../core/course.js'
import hull from '../support.json' with { type: 'json' }

// Roll over the outside of one shoulder and come up on the opposite foot.
// time, pitch, trunk curl, bank, twist, lead arm, elbow, far arm, elbow, lead hip, knee, far hip, knee
const keys = [
  [0, 0, 0.39, 0.02, 0.04, -0.84, -0.46, -0.29, -0.74, -0.48, 0.84, -0.24, 0.63],
  [0.11, 0.19, 0.79, 0.13, 0.17, -0.92, -0.32, -0.89, -0.45, -1.45, 1.84, -1.04, 1.71],
  [0.22, 0.79, 1.04, 0.33, 0.31, -1.46, -0.39, -1.38, -0.71, -2.15, 2.14, -1.76, 1.79],
  [0.31, 1.49, 1.12, 0.51, 0.42, -1.72, -1.29, -1.22, -1.37, -2.36, 2.2, -2.08, 1.73],
  [0.43, 2.49, 1.09, 0.67, 0.32, -1.44, -1.67, -1.12, -1.39, -2.49, 2.32, -2.27, 1.98],
  [0.55, 3.55, 1.02, 0.44, 0.1, -1.18, -1.26, -1.13, -1.47, -2.49, 2.4, -2.31, 2.13],
  [0.63, 4.63, 0.87, 0.21, -0.17, -1.12, -0.84, -1.24, -1.06, -2.06, 2.32, -1.93, 2.04],
  [0.77, 5.54, 0.84, 0.13, -0.22, -1.22, -0.49, -0.39, -1.43, -1.18, 2.26, -1.02, 1.78],
  [0.87, 6.05, 0.76, 0.06, -0.18, -1.03, -0.94, 0.44, -1.38, -0.29, 1.71, -1.15, 1.63],
  [1, Math.PI * 2, 0.3, 0, 0, -0.64, -1.19, 0.82, -1.33, 0.12, 1.51, -1.07, 1.1],
]
function sample(p, values) {
  let i = 1
  while (i < keys.length - 1 && p > keys[i][0]) i++
  const a = keys[i - 1],
    b = keys[i],
    prev = keys[Math.max(0, i - 2)],
    next = keys[Math.min(i + 1, keys.length - 1)]
  const d = b[0] - a[0],
    t = (p - a[0]) / d
  for (let j = 1; j < a.length; j++) {
    const v0 = (b[j] - prev[j]) / (b[0] - prev[0]),
      v1 = (next[j] - a[j]) / (next[0] - a[0])
    values[j] = mix(a[j], b[j], t * t * (3 - 2 * t)) + d * t * (1 - t) * ((1 - t) * v0 - t * v1)
  }
}
export function landingPose(b) {
  const joints = Object.values(b),
    world = new Map(joints.map((j) => [j, new Matrix4()]))
  const angles = new Float32Array(13),
    q = new Quaternion(),
    e = new Euler()
  // The support plane is evaluated in runner space, before the camera and track transform.
  function ground(slope, amount, phase) {
    let low = Infinity
    for (const j of joints) {
      j.updateMatrix()
      const m = world.get(j)
      if (j === b.Hips) m.copy(j.matrix)
      else m.multiplyMatrices(world.get(j.parent), j.matrix)
      const a = m.elements,
        v = hull[j.name]
      const x = a[1] - slope * a[2],
        y = a[5] - slope * a[6],
        z = a[9] - slope * a[10],
        h = a[13] - slope * a[14]
      for (let k = 0; k < v.length; k += 3) low = Math.min(low, h + x * v[k] + y * v[k + 1] + z * v[k + 2])
    }
    b.Hips.position.y += (5 + 8 * ease(0.26, 0.44, phase) * (1 - ease(0.61, 0.72, phase)) - low) * amount
  }
  return (r, slope) => {
    let p = r.rollPhase
    const ready = r.act !== 'run' && r.act !== 'slide' && r.mode === 'run' && r.until - r.s < 2.15
    if (!(p >= 0 || ready)) return
    const prepare = !(p >= 0),
      amt = prepare ? ease(2.15, 0, r.until - r.s) : 1 - ease(0.81, 1, p)
    if (prepare) p = 0
    const side = prepare ? r.side || r.lane || -r.rollSide : r.rollSide
    sample(p, angles)
    const [, pitch, curl, bank, twist] = angles
    const fold = ease(0.09, 0.32, p) * (1 - ease(0.63, 0.89, p))
    function pose(name, x, y = 0, z = 0, order = 'YXZ') {
      q.setFromEuler(e.set(x, y, z, order))
      b[name].quaternion.slerp(q, amt)
    }
    pose('Hips', pitch, side * twist, -side * bank, 'YXZ')
    pose('Spine', curl * 0.68, side * twist * 0.4, -side * fold * 0.32)
    pose('Chest', curl * 0.52, -side * twist * 0.61, -side * fold * 0.44)
    pose('Neck', -0.14 + fold * 1.03, -side * fold * 0.46, side * fold * 0.26)
    pose('Head', -0.1 + fold * 0.55, -side * fold * 0.27, side * fold * 0.18)
    for (let k of [-1, 1]) {
      const name = k === 1 ? 'Left' : 'Right',
        lead = k === side,
        i = lead ? 5 : 7
      pose(
        name + 'Arm',
        angles[i],
        k * fold * (lead ? 0.41 : -0.22),
        k * (0.19 + fold * (lead ? 0.49 : 0.16)),
      )
      pose(name + 'ForeArm', angles[i + 1], k * fold * 0.18)
      pose(name + 'Hand', 0.36 * ease(0.08, 0.18, p) * (1 - ease(0.23, 0.32, p)), 0.08 * k)
      pose(name + 'UpLeg', angles[i + 4], k * 0.08, k * (0.075 + 0.22 * fold))
      pose(name + 'Leg', angles[i + 5])
      pose(
        name + 'Foot',
        -0.36 + 0.64 * fold + (lead ? 0.22 : 0) - 0.97 * ease(0.02, 0.11, p) * (1 - ease(0.18, 0.33, p)),
      )
    }
    b.Hips.position.x = side * fold * 32 * Math.cos(Math.PI * p)
    ground(Math.tan(slope), prepare ? amt : r.act === 'run' ? 1 - ease(0.91, 1, p) : amt, p)
  }
}
