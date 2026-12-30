import * as T from 'three'
const clamp = (n, l, h) => Math.max(l, Math.min(h, n))
// One spring at the nape and a looser one at the end of each lock.
// Each layer is a single draw. Only bend angles travel from CPU to GPU.
export function flowMaterial(root) {
  const m = root.clone()
  m.uniforms.bends = { value: new Float32Array(13 * 4) }
  m.vertexShader =
    `attribute float tuft; uniform vec4 bends[13];` +
    m.vertexShader
      .replace(
        'tint=color;P=position;n=normalMatrix*normal;',
        `
   tint=color;P=position;
   vec4 flex=bends[int(tuft+.5)];
   float u=smoothstep(.028,.214,-position.y);
   vec2 b=mix(flex.xy,flex.zw,u)*smoothstep(-.008,.124,-position.y);
   float ax=b.x,az=b.y;
   mat3 pitch=mat3(1.,0.,0.,0.,cos(ax),-sin(ax),0.,sin(ax),cos(ax));
   mat3 roll=mat3(cos(az),sin(az),0.,-sin(az),cos(az),0.,0.,0.,1.);
   mat3 R=roll*pitch;
   vec3 pivot=vec3(position.x,-.034,position.z);
   P=pivot+R*(position-pivot);
   n=normalMatrix*R*normal;`,
      )
      .replace('vec4(position,1.)', 'vec4(P,1.)')
  return m
}
export function mane(locks) {
  const strands = []
  for (let [layer, group] of locks.entries()) {
    const mesh = group.children[0],
      buffer = mesh.material.uniforms.bends.value
    let tags = new Float32Array(mesh.geometry.attributes.position.count)
    for (let i = 0; i < 13; i++) {
      tags.fill(i, (i * tags.length) / 13, ((i + 1) * tags.length) / 13)
      const seed = i * 3.73 + layer * 1.11
      strands.push({
        buffer,
        o: 4 * i,
        v: new Float32Array(4),
        seed,
        side: Math.sin(-2.36 + ((i + 0.31 * layer) / 12.65) * 4.72),
        loose: 0.83 + layer * 0.092 + 0.079 * Math.cos(seed),
      })
    }
    mesh.geometry.setAttribute('tuft', new T.BufferAttribute(tags, 1))
    mesh.frustumCulled = false
  }
  let previous = null,
    prevYaw = 0,
    prevV = 0,
    prevSpeed = 0
  return function move(g, time, delta) {
    const air = g.phase === 'air'
    let dt = clamp(delta, 1 / 240, 0.085)
    if (previous !== g) {
      for (let a of strands) {
        a.buffer.fill(0)
        a.v.fill(0)
      }
      previous = g
      prevYaw = g.course
      prevV = g.v
      prevSpeed = air ? g.speed : 0
    }
    const speed = air ? g.speed : 0
    const yaw = clamp(Math.atan2(Math.sin(g.course - prevYaw), Math.cos(g.course - prevYaw)) / dt, -3, 3)
    const acc = clamp((speed - prevSpeed) / dt, -38, 38),
      up = clamp((g.v - prevV) / dt, -45, 69)
    prevYaw = g.course
    prevSpeed = speed
    prevV = g.v
    const wind = clamp(speed / 43, 0, 1.24),
      weight = air ? 1 : 0
    const drag = wind * 0.62 + acc * 0.004 + weight * clamp(-g.v / 110 - up * 0.0017, -0.16, 0.39)
    const cross = -(0.14 * yaw + 0.31 * g.rolling) * wind
    const n = Math.ceil(dt * 120),
      h = dt / n
    for (let strand of strands) {
      let { buffer: b, o, v, loose, seed, side } = strand
      const gust = Math.sin(time * (air ? 11.1 : 2.3) + seed) + 0.39 * Math.sin(time * 17 + seed * 0.34)
      const x = clamp(0.018 + loose * drag + gust * (0.021 + 0.056 * wind), -0.07, 1.03)
      const z = clamp(
        cross + side * (0.04 + 0.13 * wind) + (0.019 + wind * 0.065) * Math.cos(time * 8 + seed),
        -0.6,
        0.6,
      )
      for (let j = 0; j < n; j++) {
        for (let k = 0; k < 4; k++) {
          let target = k < 2 ? (k === 0 ? x : z) * 0.59 : b[o + k - 2] * 0.72 + (k === 2 ? x : z) * 0.68
          const stiffness = (k < 2 ? 346 : 193) / loose
          v[k] += ((target - b[o + k]) * stiffness - v[k] * (k < 2 ? 21 : 12.4)) * h
          b[o + k] = clamp(b[o + k] + v[k] * h, k % 2 ? -0.73 : -0.12, k % 2 ? 0.73 : 1.19)
        }
      }
    }
  }
}
