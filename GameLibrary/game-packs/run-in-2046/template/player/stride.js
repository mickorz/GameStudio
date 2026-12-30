// Model units are millimetre-like drawing units. Fit the sole support function once at load.
import { Vector3 } from 'three'
import { clamp, ease, mix } from '../core/course.js'
export const stride = 4.48,
  scale = 1.85 / 835
export function shoeProfile(model) {
  const pos = model.children.find((o) => o.name.startsWith('Outsole_')).geometry.attributes.position
  const table = Float32Array.from({ length: 113 }, (_, i) => {
    let angle = i * 0.02 - 0.6,
      h = 0
    for (let j = 0; j < pos.count; j++)
      h = Math.max(h, (76 - pos.getY(j)) * Math.cos(angle) + pos.getZ(j) * Math.sin(angle))
    return h
  })
  return (angle) => {
    const n = clamp((angle + 0.6) * 50, 0, 111.999),
      i = Math.floor(n)
    return mix(table[i], table[i + 1], n - i)
  }
}
const cycle = [
  // stride phase, forward ankle coordinate in model units, height above contact, toe pitch
  [0.18, -187, 0, 0.66],
  [0.255, -226, 74, 1.11],
  [0.37, -204, 165, 1.35],
  [0.49, -117, 212, 1.25],
  [0.61, 10, 213, 0.86],
  [0.75, 150, 164, 0.35],
  [0.86, 211, 80, -0.01],
  [0.944, 214, 32, -0.19],
  [1, 177, 0, -0.14],
]
function airborne(t, j) {
  let i = 1
  while (i < cycle.length - 1 && cycle[i][0] < t) i++
  const A = cycle[i - 1],
    B = cycle[i],
    P = cycle[Math.max(0, i - 2)],
    Q = cycle[Math.min(i + 1, cycle.length - 1)]
  let h = B[0] - A[0],
    f = (t - A[0]) / h
  let inSlope = (B[j] - P[j]) / (B[0] - P[0]),
    outSlope = (Q[j] - A[j]) / (Q[0] - A[0])
  if (j === 2 && i === 1) inSlope = 0
  if (i === cycle.length - 1) outSlope = j === 1 ? -stride / scale : 0
  return mix(A[j], B[j], f * f * (3 - 2 * f)) + f * (1 - f) * h * (inSlope * (1 - f) - outSlope * f)
}
export function stepPose(phase, hips, shoe, slope) {
  let contact = phase < 0.18
  const z = contact ? 177 - (stride * phase) / scale : airborne(phase, 1)
  const pitch =
    (contact ? -0.14 * (1 - ease(0, 0.05, phase)) + 0.66 * ease(0.107, 0.18, phase) : airborne(phase, 3)) -
    slope
  const lift = contact ? 0 : Math.max(0, airborne(phase, 2))
  const foot = shoe(pitch + slope) / Math.cos(slope) + (z + 10) * Math.tan(slope) + 0.021 / scale + lift
  // Two-bone inverse kinematics, including the rest offsets of the shin and ankle.
  const a = Math.hypot(177, 5),
    b = Math.hypot(159, 5),
    y = hips - foot,
    reach = clamp(Math.hypot(y, z), 24, a + b - 0.01)
  const bend = Math.acos(clamp((reach * reach - a * a - b * b) / (2 * a * b), -1, 1))
  const swing = -Math.atan2(z, y) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend))
  const thigh = swing - Math.atan2(5, 177),
    shin = bend + Math.atan2(5, 177) - Math.atan2(5, 159)
  return { thigh, shin, ankle: pitch - thigh - shin, contact, lift }
}
export function grip(model, b) {
  const a = new Vector3(),
    c = new Vector3()
  return () => {
    model.updateWorldMatrix(true, true)
    a.set(0, -16, 0).applyMatrix4(b.LeftHand.matrixWorld)
    c.set(0, -16, 0).applyMatrix4(b.RightHand.matrixWorld)
    return a.lerp(c, 0.5)
  }
}
