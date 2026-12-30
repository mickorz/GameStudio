import { riverfront } from './riverfront.js'
import { skyline } from './skyline.js'
import * as T from 'three'
import { traffic, foliage } from './street.js'
import { cell, near, random, starts, views } from './world.js'
import { lighting } from '../render/light.js'
import { atmosphere, envelope, clock } from '../render/glass.js'
const cube = new T.BoxGeometry(),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  leaf = foliage(),
  mat = new T.Matrix4(),
  color = new T.Color()
function batch(scene, geometry, material, amount, shadow = true) {
  let b = new T.InstancedMesh(geometry, material, amount)
  b.castShadow = shadow
  b.receiveShadow = true
  b.count = 0
  b.frustumCulled = false
  b.put = (x, y, z, w, h, d, c) => {
    if (b.count >= amount) return
    b.setMatrixAt(b.count, mat.makeScale(w, h, d).setPosition(x, y, z))
    b.setColorAt(b.count++, typeof c === 'object' ? c : color.set(c))
  }
  b.finish = () => {
    if (!b.count) return
    for (const a of [b.instanceMatrix, b.instanceColor]) {
      if (!a) continue
      a.clearUpdateRanges()
      a.addUpdateRange(0, b.count * a.itemSize)
      a.needsUpdate = true
    }
  }
  scene.add(b)
  return b
}
export function metropolis(scene, renderer) {
  const sky = atmosphere(scene)
  skyline(scene)
  const shipping = riverfront(scene)
  const ambient = new T.HemisphereLight(0xd5d9ff, 0xb279a8, 0.93),
    sun = new T.DirectionalLight(0xff735c, 2.75)
  sun.position.set(-80, 25, -149)
  scene.add(ambient, sun)
  const signs = lighting(scene)
  const buildings = batch(scene, cube, envelope(), 3750, false),
    metal = new T.MeshLambertMaterial({ color: 0x74707b }),
    kit = batch(scene, cube, metal, 16500),
    tanks = batch(scene, pole, metal, 1900),
    green = batch(scene, leaf, new T.MeshLambertMaterial({ vertexColors: true }), 2500),
    cars = traffic(scene)
  // Render after the opaque city and athlete. Blend continuous opacity in
  // linear space, preserving the depth test on overlapping opaque fittings.
  metal.transparent = true
  metal.depthWrite = true
  kit.renderOrder = 1
  tanks.renderOrder = 1
  // Balcony lips and railings extend beyond collision volumes. Fade only those
  // fittings that come between the lens and the actor, including the camera end.
  const focus = { value: new T.Vector3() }
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.tetherFocus = focus
    shader.fragmentShader =
      'uniform vec3 tetherFocus;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
    #include <clipping_planes_fragment>
    if(vViewPosition.z<10.){
     vec3 axis=(viewMatrix*vec4(tetherFocus,1.)).xyz;
     float f=clamp(-dot(vViewPosition,axis)/max(dot(axis,axis),.01),0.,1.);
     vec3 delta=vViewPosition+axis*f;
     float coverage=smoothstep(.86,2.27,length(delta)/(f+.48));
     if(coverage<=.001)discard;
     diffuseColor.a*=coverage;
    }
  `,
      )
  }
  const round = batch(scene, new T.CylinderGeometry(0.5, 0.5, 1, 24), new T.MeshBasicMaterial(), 2800, false)
  const beams = batch(scene, cube, new T.MeshBasicMaterial(), 1024, false)
  const up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    quat = new T.Quaternion()
  function beam(x, y, z, dx, dy, dz, thick, c) {
    if (beams.count >= 1024) return
    dir.set(dx, dy, dz)
    let d = dir.length()
    mat
      .makeRotationFromQuaternion(quat.setFromUnitVectors(up, dir.normalize()))
      .scale(dir.set(thick, d, thick))
      .setPosition(x + dx * 0.5, y + dy * 0.5, z + dz * 0.5)
    beams.setMatrixAt(beams.count, mat)
    beams.setColorAt(beams.count++, color.set(c))
  }
  let ocean = new T.Mesh(new T.PlaneGeometry(13500, 13500), new T.MeshBasicMaterial({ color: 0x28152c }))
  ocean.rotation.x = -Math.PI / 2
  ocean.position.y = -9
  scene.add(ocean)
  let scenicRoofs = new Set(views.map((s) => s.id))
  let prevX = Infinity,
    prevZ = Infinity
  function fill(x, z, launch) {
    for (let batch of [buildings, kit, tanks, green, round, beams]) batch.count = 0
    signs.start()
    let box = kit.put,
      cyl = tanks.put,
      led = signs.tube
    for (let j = Math.max(-50, Math.floor(z / 80) - 14); j <= Math.min(49, Math.floor(z / 80) + 14); j++)
      for (let i = Math.max(-50, Math.floor(x / 80) - 14); i <= Math.min(49, Math.floor(x / 80) + 14); i++) {
        let c = cell(i, j),
          u = c.x,
          v = c.z,
          r = random(Math.floor(c.seed * 8773332)),
          dist = Math.hypot(u - x, v - z)
        if (dist > 1056) continue
        buildings.put(u, -0.11, v, 80, 0.22, 80, color.setRGB(c.park ? -3 : -2, 0, 0))
        for (let a of c.pieces) {
          if (a.decor || a.mast) continue
          let { x: X, z: Z, y: Y, w, d, style: s, seed, top } = a
          buildings.put(
            X,
            (a.base + Y) * 0.5,
            Z,
            w,
            Y - a.base,
            d,
            color.setRGB(s, seed, (a.special || 0) + a.area * 16),
          )
          if (dist > 600 || scenicRoofs.has(a.id) || a.id === launch) continue
          let ink = [0xf45e38, 0x389fff, 0xffce8c, 0x32e1fe, 0xff3976, 0x9085ff, 0xd3e8ff][
            Math.floor(seed * 317 + c.area) % 7
          ]
          if (top && !starts.includes(a)) {
            let type = a.special ? -1 : (a.id + c.area * 5) % 14
            if (a.crown) {
              // Roof volumes have independent height, taper, trim and silhouette per lot.
              let { levels, scale } = a.crown
              for (let k = 0; k < levels; k++) {
                let t = k / levels,
                  radius = scale * (type === 6 ? 0.86 : 1 - t * 0.37)
                let cx = X + (type === 13 ? t * 5 : 0)
                round.put(cx, Y + 2.08 + 4.12 * k, Z, radius, 4.14, radius, 0x19243a)
                round.put(
                  cx,
                  Y + 4.07 + 4.12 * k,
                  Z,
                  radius + 0.37,
                  k % 3 === 0 ? 0.25 : 0.14,
                  radius + 0.37,
                  k % 3 === 0 ? ink : 0x63829e,
                )
              }
              if (type === 6 || type === 3)
                for (let k = 0; k < 14; k++) {
                  let t = (k * Math.PI * 2) / 14,
                    rad = scale * 0.503
                  beam(
                    X + rad * Math.cos(t),
                    Y,
                    Z + rad * Math.sin(t),
                    type === 6 ? 0 : -0.356 * rad * Math.cos(t),
                    levels * 4.12,
                    type === 6 ? 0 : -0.356 * rad * Math.sin(t),
                    0.23,
                    0x40546c,
                  )
                }
            } else if ((type === 2 || type === 9 || a.special === 5) && Y > 59) {
              let r = 0.44 * Math.min(w, d),
                h = 10 + seed * 38
              for (let k of [-1, 1]) {
                beam(X - r, Y, Z + k * r, r * 2, h, 0, 0.59, ink)
                beam(X + r, Y, Z + k * r, 0, h, 0, 0.74, 0x696a80)
                beam(X + r, Y + h, Z - r, 0, 0, 2 * r, 0.37, ink)
                for (let t = 0; t < 7; t++) beam(X + r, Y + (t * h) / 7, Z - r, 0, 0, 2 * r, 0.14, 0x485069)
              }
            }
            if ((seed > 0.63 || a.special) && dist < 410) {
              let side = a.id % 4,
                h = Math.min(7, w / 5, d / 5)
              signs.sign(
                X + (side === 1 ? 1 : side === 3 ? -1 : 0) * (w * 0.5 + 1.35),
                Y - h * 0.74 - 1,
                Z + (side === 0 ? 1 : side === 2 ? -1 : 0) * (d * 0.5 + 1.35),
                h * 3.6,
                h,
                side,
                a.id,
              )
            }
            if (a.special || Y > 155) led(X, Y + 21 + seed * 32, Z, 0.79, 0.69, 0.79, 0xff2f27)
          }
          if (!a.base && dist < 228 && a.id % 3 === 0)
            signs.sign(X - w * 0.5 - 1.28, 8, Z, Math.min(d * 0.58, 18), 3.62, 3, a.id)
          if (
            top &&
            dist < 415 &&
            (c.area === 10 || c.area === 11 || c.area === 16) &&
            !a.crown &&
            w > 34 &&
            a.id % 5 === 0
          ) {
            let h = 21 + seed * 17,
              r = w * 0.42
            for (let k of [-1, 1]) {
              box(X + 4 * k, Y + h * 0.5, Z, 1.4, h, 1.4, 0xbd6031)
              for (let l = 0; l < 5; l++) beam(X - 4, Y + (l * h) / 5, Z, 8, h / 5, 0.1, 0.32, 0x99623c)
              beam(X, Y + h + 8, Z, r * k, -8, 0, 0.18, 0x9a918c)
            }
            box(X, Y + h, Z, w, 1.3, 2, 0xc37036)
            led(X, Y + h + 0.74, Z, w, 0.16, 0.23, 0xf04e26)
            box(X, Y + h + 3.7, Z, 1.8, 8, 2, 0x955937)
            led(X, Y + h + 8, Z, 1, 0.6, 1, 0xfb2121)
          }
          if (a.form === 7 && dist < 410) led(X, Y + 0.18, Z + d * 0.5 + 0.19, w, 0.22, 0.35, ink)
          let light = seed > 0.45 ? 0xa8abac : 0x858686,
            dark = seed < 0.35 ? 0x4a4746 : 0x343c40
          if (top && a.special) {
            let type = a.special
            if (type === 1 || type === 4 || type === 9) {
              for (let k = 0; k < 4; k++) {
                box(
                  X,
                  Y + 2 + k * 4,
                  Z,
                  w * (0.92 - k * 0.15),
                  4,
                  d * (0.92 - k * 0.15),
                  k % 2 ? 0xac9b87 : 0x706f6c,
                )
                box(X, Y + 3.7 + k * 4, Z, w * (0.95 - k * 0.15), 0.46, d * (0.95 - k * 0.15), 0xdcd4c5)
              }
              cyl(X, Y + 23, Z, w * 0.29, 14, w * 0.29, 0x9e9383)
              cyl(X, Y + 36, Z, w * 0.18, 14, w * 0.18, 0xb8b5ac)
              cyl(X, Y + 60, Z, 0.64, 48, 0.64, 0xe4e4de)
            } else if (type === 7) {
              for (let i = 0; i < 3; i++) {
                let l = X + (i - 1) * w * 0.338
                for (let k = 0; k < 10; k++)
                  cyl(l, Y + 3 + k * 6, Z, 5 - k * 0.22, 6, 5 - k * 0.22, k % 2 ? 0xac4f31 : 0xd1c6ad)
              }
            } else if (type === 8 || type === 11) {
              cyl(X, Y + 8, Z, 17, 16, 17, 0x30393e)
              for (let f = 0; f < 5; f++) cyl(X, Y + 4 + f * 3, Z, 19, 0.65, 19, 0xced2d1)
              cyl(X, Y + 34, Z, 5, 45, 5, 0x9e9e9a)
              cyl(X, Y + 60, Z, 32, 8, 32, 0x303d45)
              for (let f of [-1, 1]) cyl(X, Y + 60 + f * 4, Z, 36, 1, 36, 0xcccccc)
              cyl(X, Y + 78, Z, 2, 33, 2, 0xbcbaba)
            } else {
              for (let k of [-1, 1])
                for (let l of [-1, 1]) {
                  let m = type === 5 ? 48 : type === 2 ? 36 : 15
                  box(X + k * (w * 0.5 - 0.8), Y + m * 0.5, Z + l * (d * 0.5 - 0.8), 1.5, m, 1.5, 0xd1d3cf)
                  box(X + k * (w * 0.5 - 0.8), Y + m, Z + l * (d * 0.5 - 0.8), 0.78, 2, 0.78, 0x9e3023)
                  for (let t = 1; t < 4; t++)
                    box(X + k * (w * 0.5 - 0.8), Y + (m * t) / 4, Z, 0.62, 0.72, d - 1, 0x8d9397)
                }
              for (let k = 0; k < 6; k++)
                box(
                  X,
                  Y + 2 + k * 4,
                  Z,
                  w * (0.87 - k * 0.061),
                  4,
                  d * (0.87 - k * 0.061),
                  k % 2 ? 0x525b65 : 0x85939b,
                )
              cyl(X, Y + 41, Z, 0.61, 45, 0.61, 0xbdbebf)
            }
          } else if (top && !a.crown) {
            let h = 2.5 + seed * 4
            box(X, Y + h * 0.5, Z, w * 0.43, h, d * 0.39, light)
            box(X, Y + h, Z, w * 0.43 + 0.44, 0.37, d * 0.39 + 0.44, dark)
            if ((a.id % 7 === 0 || Y > 170) && Y > 68) {
              let height = 14 + seed * 32
              cyl(X, Y + h + height / 2, Z, 0.27, height, 0.27, 0xdadada)
              for (let k = 1; k <= 5; k++)
                cyl(X, Y + h + (height * k) / 7, Z, 0.64, 1, 0.64, k % 2 ? 0xad3a1a : 0xd5d2c5)
              box(X, Y + h + 3, Z, 3.8, 6, 3.8, dark)
            } else if (s === 3 || s === 7) {
              cyl(X, Y + h + 3, Z, 5, 6, 5, s === 3 ? 0x665141 : 0x919292)
              for (let f = 1; f < 6; f += 2) cyl(X, Y + h + f, Z, 5.18, 0.19, 5.18, dark)
            }
            if (dist < 310) {
              for (let k = -1; k <= 1; k += 2) {
                box(X + k * w * 0.215, Y + h * 0.51, Z, 0.21, h * 0.61, d * 0.34, dark)
                box(X, Y + h * 0.45, Z + k * d * 0.196, w * 0.39, h * 0.69, 0.16, dark)
                for (let p = -2; p <= 2; p++)
                  box(
                    X + w * 0.075 * p,
                    Y + h * 0.45,
                    Z + k * (d * 0.196 + 0.09),
                    0.115,
                    h * 0.7,
                    0.17,
                    light,
                  )
              }
              for (let k = 0; k < Math.floor(w / 7); k++) {
                let l = X - w * 0.24 + 3.18 * k,
                  o = Z + d * 0.312
                box(l, Y + 0.86, o, 2.85, 1.72, 2.83, 0x979794)
                box(l, Y + 0.89, o + 1.42, 2.39, 0.98, 0.09, dark)
                cyl(l, Y + 1.77, o, 2.18, 0.12, 2.18, 0x373734)
                cyl(l, Y + 1.86, o, 0.38, 0.14, 0.38, 0x777873)
                box(l, Y + 0.28, o - 2.35, 1, 0.56, 2.25, 0xbcbec0)
              }
              box(X - w * 0.335, Y + 0.59, Z, 1.4, 1.18, d * 0.65, light)
              box(X - w * 0.335, Y + 0.64, Z - d * 0.278, w * 0.29, 1.21, 1.6, light)
            }
          }
          if (dist > 220 || starts.includes(a)) continue
          const hi = Y - a.base
          for (let k of [-1, 1]) {
            {
              box(X + k * (w / 2 - 0.19), Y + 0.37, Z, 0.38, 0.74, d, light)
              box(X, Y + 0.37, Z + k * (d / 2 - 0.19), w, 0.74, 0.38, light)
            }
            if (s === 1 || s === 5 || s === 6 || s === 2) {
              let blades = s === 1 ? Math.round(w / 5) : s === 5 ? 3 : 1
              let col = s === 2 ? 0xbcb9b3 : s === 1 ? 0xbec8ce : dark
              for (let l = 0; l <= blades; l++) {
                box(
                  X + (l / blades - 0.5) * (w - 0.59),
                  Y - hi * 0.5,
                  Z + k * d * 0.5,
                  s === 5 ? 0.86 : 0.52,
                  hi + 0.38,
                  1.1,
                  col,
                )
                box(
                  X + k * w * 0.5,
                  Y - hi * 0.5,
                  Z + (l / blades - 0.5) * (d - 0.59),
                  1.1,
                  hi + 0.34,
                  0.52,
                  col,
                )
              }
            }
            if (s === 0 || s === 4 || s === 3 || s === 6) {
              for (let y = Y; y > a.base + 1; y -= s === 4 ? 3.6 : s === 0 ? 14.4 : 18) {
                let open = s === 4
                box(X, y, Z + k * d * 0.5, w + 0.67, 0.32, open ? 2.6 : 1.16, open ? 0xc7c8c6 : dark)
                box(X + k * w * 0.5, y, Z, open ? 2.6 : 0.98, 0.32, d + 0.42, open ? 0xb2b4b2 : dark)
                if (open && dist < 166) {
                  box(X, y + 0.81, Z + k * (d * 0.5 + 1.29), w, 0.12, 0.1, 0x414547)
                  box(X + k * (w * 0.5 + 1.29), y + 0.81, Z, 0.1, 0.12, d, 0x414547)
                }
              }
            }
          }
        }
        if (dist > 235) continue
        function tree(l, o, h) {
          cyl(l, h * 0.27, o, 0.31, h * 0.54, 0.31, 0x433d35)
          let tint = [0x485a33, 0x707538, 0x30402a, 0x56643a][Math.floor(r() * 4)]
          for (let t = -1; t <= 1; t++)
            green.put(
              l + t * 1.04,
              h * (t === 0 ? 0.77 : 0.59),
              o + r() * 2 - 1,
              h * 0.55,
              h * 0.64,
              h * 0.53,
              tint,
            )
        }
        if (c.shore) continue
        if (c.plaza) {
          for (let k of [-1, 1]) {
            box(u + k * 26, 0.08, v, 0.44, 0.14, 54, 0x8f918a)
            led(u + k * 26, 0.16, v, 0.11, 0.09, 54, 0xeab48c)
            for (let h = -2; h <= 2; h++) {
              tree(u + k * 27, v + h * 11, 6 + r() * 3)
              box(u + k * 27, 0.27, v + h * 11, 2.7, 0.51, 2.7, 0x767177)
            }
          }
        }
        if (c.park) for (let k = 0; k < 28; k++) tree(u + r() * 47 - 24, v + r() * 47 - 24, 6 + r() * 6)
        for (let k = -1; k <= 1; k += 2) {
          for (let p = 0; p < 4; p++) {
            let a = u + p * 13 - 20,
              b = v + p * 13 - 20
            if (r() > 0.23) tree(a, v + k * 27.8, 5 + r() * 5)
            if (r() > 0.23) tree(u + k * 27.8, b, 5 + r() * 5)
          }
          cyl(u + k * 28, 4, v + k * 24, 0.16, 8, 0.16, 0x626464)
          led(u + k * 30.35, 7.86, v + k * 24, 1.06, 0.25, 0.43, 0xffb877)
          box(u + k * 29.36, 7.96, v + k * 24, 2.81, 0.18, 0.36, 0x575b5d)
        }
      }
    signs.end()
    for (let b of [buildings, kit, tanks, green, round, beams]) b.finish()
  }
  let oldLaunch = -1
  return (p, camera, elapsed) => {
    focus.value.set(p.x, p.y, p.z)
    shipping(elapsed, camera)
    clock.value = elapsed
    cars(p, p.age)
    sky.position.copy(camera.position)
    if (oldLaunch !== p.home.id || Math.abs(p.x - prevX) > 51 || Math.abs(p.z - prevZ) > 51) {
      prevX = Math.round(p.x / 80) * 80
      prevZ = Math.round(p.z / 80) * 80
      oldLaunch = p.home.id
      fill(prevX, prevZ, oldLaunch)
    }
  }
}
