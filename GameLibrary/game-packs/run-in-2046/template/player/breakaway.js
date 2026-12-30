import * as T from 'three'
import { yaw, clamp } from '../core/course.js'

// All passes (including shadow and reflection) see the same falling geometry.
// Keep complete batches in front. Upload changed ranges only, no per-tile draws.
export function piece(batch, start, station, side, origin, column = 0, kind = 'tile') {
  const seed = Math.abs(Math.imul(Math.round(station * 8) + 997 + column * 733 + side * 139, 16807)) % 65521
  const noise = ((seed * 311 + seed * seed) % 997) / 997
  ;(batch.pieces ??= []).push({
    start,
    end: batch.p.length,
    station,
    side,
    origin,
    column,
    kind,
    noise,
    age: 0,
  })
}
const axis = new T.Vector3(),
  spin = new T.Vector3(),
  q = new T.Quaternion(),
  twist = new T.Quaternion(),
  rot = new T.Matrix4()
export function collapse(batch, s, routes, track) {
  const attr = batch.geometry.attributes.position
  let changed = false
  for (const p of batch.userData.pieces) {
    const { start, end, station, side, origin, column, noise, kind } = p
    const gap = s - station
    if (gap < 0.05 && !p.age) continue
    const sign = noise < 0.5 ? -1 : 1
    const rim = kind === 'rim',
      loose = kind === 'chip',
      fixed = kind === 'mark'
    const delay = loose ? 0.04 : rim ? 0.32 + noise * 0.26 : fixed ? 0.23 : 0.065 + 0.39 * noise
    const used = !side || routes[track.fork(station - 0.1)?.i] === (side < 0 ? 'L' : 'R')
    const t = used ? clamp(gap - delay, 0, 7) : 0
    if (t === p.age) continue
    p.age = t
    if (!t) {
      attr.array.set(p.home, start)
      p.home = null
    } else {
      p.home ??= attr.array.slice(start, end)
      const { home } = p,
        [x, y, z] = origin
      const a = yaw(station - 0.5),
        c = Math.cos(a),
        sn = Math.sin(a)
      // The couplings tear in sequence. Rotate each plate about its own crossbar.
      const pitch = loose ? sign * 3.9 * t : fixed ? 0.24 * t : t * (0.35 + 0.49 * noise)
      const roll = loose ? 4 * t : fixed ? 0 : sign * t * (0.25 + 0.53 * noise)
      q.setFromAxisAngle(axis.set(c, 0, sn), pitch)
      q.multiply(twist.setFromAxisAngle(spin.set(sn, 0, -c), roll))
      const m = rot.makeRotationFromQuaternion(q).elements
      const dx = loose ? sign * t * 0.26 : Math.sign(column) * 0.106 * t * t + sign * 0.085 * t
      const dz = loose ? 0.03 * t : t * (0.092 + 0.08 * noise)
      const drop = loose ? t * (0.56 * t - 0.78 * noise - 0.31) : t * (0.18 + (0.168 + noise * 0.29) * t)
      for (let i = start, k = 0; i < end; i += 3, k += 3) {
        const X = home[k] - x,
          Y = home[k + 1] - y,
          Z = home[k + 2] - z
        attr.array[i] = x + c * dx - sn * dz + m[0] * X + m[4] * Y + m[8] * Z
        attr.array[i + 1] = y - drop + m[1] * X + m[5] * Y + m[9] * Z
        attr.array[i + 2] = z + sn * dx + c * dz + m[2] * X + m[6] * Y + m[10] * Z
      }
    }
    attr.addUpdateRange(start, end - start)
    changed = true
  }
  if (changed) attr.needsUpdate = true
}
