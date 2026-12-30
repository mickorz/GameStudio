import * as T from 'three'
import { clamp } from '../world/world.js'
// Crosswind bends the slack section. The pulse travels from the grip and damps as the winch loads.
const N = 78,
  K = 7,
  V = T.Vector3
export function cable(scene) {
  const geo = new T.BufferGeometry(),
    buf = new Float32Array((N + 1) * K * 3),
    cols = [],
    inds = []
  const section = Array.from({ length: K }, (_, j) => [
    Math.cos((2 * Math.PI * j) / K),
    Math.sin((2 * Math.PI * j) / K),
  ])
  for (let i = 0; i <= N; i++)
    for (let j = 0; j < K; j++) {
      const l = 0.57 + 0.43 * Math.max(0, Math.cos((2 * Math.PI * (j - 1)) / K)),
        w = (i % 4 === 0 ? 0.71 : 1) * l
      cols.push(w, w * 0.862, w * 0.652)
      if (i) {
        let a = (i - 1) * K + j,
          b = (i - 1) * K + ((j + 1) % K)
        inds.push(a, b, b + K, a, b + K, a + K)
      }
    }
  const position = new T.BufferAttribute(buf, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.setIndex(inds)
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  // Underlay only the silhouette, so backlit glass cannot erase the line.
  const rim = new T.BufferAttribute(new Float32Array(buf.length), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('rim', rim)
  const edge = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      depthWrite: false,
      vertexShader: `attribute vec3 rim;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    p.xyz+=mat3(modelViewMatrix)*rim*min(.078,max(.002,-p.z*.00122));
    gl_Position=projectionMatrix*p;
   }`,
      fragmentShader: `void main(){gl_FragColor=vec4(.017,.009,.021,1.);}`,
    }),
  )
  edge.frustumCulled = false
  edge.renderOrder = -1
  mesh.add(edge)
  const pts = Array.from({ length: N + 1 }, () => new V()),
    tangent = new V(),
    axis = new V(),
    up = new V(),
    side = new V(),
    dir = new V()
  function move(start, h, g, t) {
    mesh.visible = true
    dir.subVectors(h, start)
    let span = dir.length(),
      a = h.time
    const slack = 1 - clamp(h.force / 91, 0, 1),
      load = slack * 0.79 + h.slack * 0.31
    let pulse = Math.exp(-a * 3.5),
      length = Math.min(span, 78)
    side.set(-dir.z, 0, dir.x)
    if (side.lengthSq() < 0.08) side.set(Math.cos(g.yaw), 0, Math.sin(g.yaw))
    side.normalize()
    let sag = length * (0.006 + load * 0.041)
    for (let i = 0; i <= N; i++) {
      let u = i / N,
        f = u * (0.19 + 0.81 * u),
        p = pts[i],
        envelope = 4 * f * (1 - f)
      let gust = Math.sin(5.6 * t - 5 * f + g.yaw) * (0.16 + 0.36 * load) + 0.118 * Math.sin(8.3 * t - 11 * f)
      let wave = Math.sin(f * 11 - a * 20) * pulse
      let flex =
        length * (0.014 + 0.024 * load) * (-h.side * 0.74 - g.rolling * 0.67 + gust) + wave * 0.034 * length
      // Only a few metres of the line fit in the chase camera. A localised travelling
      // bend leaves the wrist, with a short wavelength and much less amplitude under load.
      let d = f * span,
        phase = d * 0.63 - a * 5.35
      let bend =
        (0.079 + 0.255 * load + 0.15 * pulse) *
        Math.sin(phase + 0.4 * h.side) *
        (1 - Math.exp(-d * 0.79)) *
        Math.exp(-d * 0.099) *
        (1 - f)
      p.copy(start)
        .addScaledVector(dir, f)
        .addScaledVector(side, envelope * flex + bend)
      p.y -= bend * 0.42 + envelope * (sag + 0.19 * Math.sin(f * 8 - a * 7) * load + wave * 0.008 * length)
    }
    for (let i = 0; i <= N; i++) {
      let p = pts[i],
        radius = 0.017 + 0.058 * (i / N) * (0.19 + (0.81 * i) / N)
      tangent.subVectors(pts[Math.min(i + 1, N)], pts[Math.max(i - 1, 0)]).normalize()
      axis.crossVectors(tangent, side).normalize()
      up.crossVectors(tangent, axis).normalize()
      for (let j = 0; j < K; j++) {
        let x = section[j][0] * radius,
          y = section[j][1] * radius
        rim.setXYZ(
          i * K + j,
          (x * axis.x + y * up.x) / radius,
          (x * axis.y + y * up.y) / radius,
          (x * axis.z + y * up.z) / radius,
        )
        position.setXYZ(
          i * K + j,
          p.x + x * axis.x + y * up.x,
          p.y + x * axis.y + y * up.y,
          p.z + x * axis.z + y * up.z,
        )
      }
    }
    position.needsUpdate = rim.needsUpdate = true
  }
  return { move, mesh, pts }
}
