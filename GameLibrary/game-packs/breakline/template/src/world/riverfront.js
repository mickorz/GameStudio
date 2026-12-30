import * as T from 'three'
import { channel, sample, span, clockBend, shift } from './channel.js'
import { common, uniforms, clock } from '../render/glass.js'
import { masts } from './world.js'
const waterVertex = `
varying vec3 wp;varying vec2 st;
void main(){wp=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}
`
const waterFragment =
  common +
  `
varying vec3 wp;varying vec2 st;
float fb(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(noise21(i),noise21(i+vec2(1,0)),f.x),mix(noise21(i+vec2(0,1)),noise21(i+1.),f.x),f.y);
}
void main(){
 vec3 ray=wp-cameraPosition;
 float d=length(ray);ray/=d;
 vec2 u=wp.xz*.45;
 float crest=fb(u*vec2(1.,3.5)+vec2(now*.43,now*1.03));
 float swell=fb(u.yx*.39+vec2(now*.25,0.));
 float glint=fb(u*vec2(3.,6.)-now*.8);
 float waves=.52*crest+.29*swell+.19*glint;
 vec3 n=normalize(vec3(.12*(swell-.5),1.,.23*(waves-.5)));
 vec3 reflected=reflect(ray,n);
 float edge=abs(st.y);
 vec3 skyCol=sunset(reflected);
 float shore=st.x+(waves-.5)*14.+(swell-.5)*6.;
 float street=noise21(vec2(floor(shore*.095),7.));
 vec3 windows=mix(vec3(.34,.66,1.1),vec3(1.,.34,.19),step(.41,street));
 windows=mix(windows,vec3(1.16,.67,.31),step(.82,street));
 vec3 col=mix(vec3(.038,.079,.106),vec3(.10,.144,.209),swell);
 col+=skyCol*(.14+.55*pow(1.-abs(ray.y),3.))*(.45+waves);
 col+=windows*pow(street,5.)*pow(max(.02,edge),1.55)*smoothstep(.28,.79,crest);
 float point=abs(fract(shore/13.)-.5);
 col+=vec3(1.4,.74,.39)*exp(-point*17.)*smoothstep(.14,1.,edge)*smoothstep(.25,.63,waves);
 col+=vec3(.69,.31,.19)*pow(smoothstep(.52,.94,waves),3.);
 col*=1.-.57*smoothstep(.94,1.,edge);
 gl_FragColor=vec4(toLinear(haze(col,ray,d)),1.);
}`
function bed(scene) {
  const x = [],
    uv = [],
    f = []
  for (const p of channel) {
    for (let s of [-1, 1]) {
      const a = shift(p, p.r * s)
      x.push(a.x, 0.24, a.z)
      uv.push(p.s, s)
    }
    let i = x.length / 3 - 2
    if (i) f.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(x, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(f)
  const sea = new T.Mesh(
    g,
    new T.ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      uniforms,
      side: T.DoubleSide,
    }),
  )
  sea.name = '黄浦江'
  scene.add(sea)
}
// Bake a colour and sunlight term per face. Ships and quays share one draw per mesh.
function solid() {
  const pos = [],
    col = [],
    tri = []
  function quad(a, b, c, d, tint, light = 1) {
    let k = pos.length / 3,
      c0 = new T.Color(tint).multiplyScalar(light)
    for (const v of [a, b, c, d]) {
      pos.push(...v)
      col.push(c0.r, c0.g, c0.b)
    }
    tri.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  function box(x, y, z, w, h, d, c) {
    let l = x - w * 0.5,
      r = x + w * 0.5,
      b = y - h * 0.5,
      t = y + h * 0.5,
      p = z - d * 0.5,
      q = z + d * 0.5
    quad([l, t, p], [r, t, p], [r, t, q], [l, t, q], c, 1.11)
    quad([l, b, p], [r, b, p], [r, b, q], [l, b, q], c, 0.31)
    for (let i of [p, q]) quad([l, b, i], [r, b, i], [r, t, i], [l, t, i], c, i === p ? 0.81 : 1)
    for (let i of [l, r]) quad([i, b, p], [i, b, q], [i, t, q], [i, t, p], c, i === l ? 0.63 : 0.86)
  }
  function mesh() {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    g.setIndex(tri)
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  }
  return { mesh, quad, box }
}
function embankments(scene) {
  const { mesh, quad, box } = solid()
  for (let side of [-1, 1]) {
    let last
    for (let p of channel) {
      const point = (x, y) => {
        let a = shift(p, side * (p.r + x))
        return [a.x, y, a.z]
      }
      let row = [
        point(-0.25, 0),
        point(-0.25, 1.38),
        point(-0.25, 1.66),
        point(0.21, 1.66),
        point(0.21, 0.57),
        point(5.55, 0.57),
        point(7.2, 0.04),
      ]
      if (last)
        for (let i = 0; i < 6; i++)
          quad(
            last[i],
            last[i + 1],
            row[i + 1],
            row[i],
            [0x575064, 0xffba6e, 0xfce1a5, 0x9b7764, 0x655965, 0x3a4142][i],
          )
      const [x, , z] = row[3]
      box(x, 2.13, z, 0.23, 1.6, 0.23, 0x353443)
      box(x, 3.11, z, 0.43, 0.5, 0.43, 0xffcd75)
      last = row
    }
  }
  for (const m of masts) {
    box(m.x, m.y * 0.43, m.z, 0.68, m.y * 0.86, 0.68, 0x837483)
    box(m.x, m.y * 0.925, m.z, 0.33, m.y * 0.15, 0.33, 0xefd2a7)
    box(m.x, m.y - 1.36, m.z, 0.92, 0.88, 0.92, 0x83ecff)
    box(m.x, m.y - 0.24, m.z, 0.51, 0.5, 0.51, 0xff5361)
  }
  const edge = mesh()
  edge.name = '滨江步道'
  scene.add(edge)
}
function vessel(cargo, night) {
  const { mesh, quad, box } = solid()
  const w = cargo ? 6.6 : 6.1,
    h = cargo ? 2.1 : 2.73,
    len = cargo ? 45 : 31
  const plan = [
    [-0.97, 0.69],
    [-0.9, 0.92],
    [-0.76, 1],
    [0.58, 1],
    [0.81, 0.82],
    [0.94, 0.48],
    [1, 0.01],
  ]
  const trim = night ? 0x87e0ff : 0xffce67,
    cream = 0xe7dccc,
    iron = 0x233445
  for (let s of [-1, 1]) {
    for (let j = 1; j < plan.length; j++) {
      let P = (i, y, l) => [s * w * plan[i][1] * l, y, plan[i][0] * len]
      let k = j - 1
      quad(P(k, 0.02, 0.77), P(j, 0.02, 0.77), P(j, h, 1), P(k, h, 1), cargo ? 0x262938 : 0x7b878d, 0.62)
      quad(P(k, h, 1), P(j, h, 1), P(j, h, 0), P(k, h, 0), cargo ? 0x584e4a : 0xa19381)
      quad(P(k, h - 0.32, 1.01), P(j, h - 0.32, 1.01), P(j, h, 1.01), P(k, h, 1.01), cargo ? 0xbc5b35 : trim)
    }
    box(s * (w - 0.14), h + 0.44, -2, 0.12, 0.12, 1.46 * len, cargo ? 0x929796 : 0xfbd588)
    for (let i = -0.77 * len; i < 0.68 * len; i += 2.82)
      box(s * (w - 0.14), h + 0.23, i, 0.085, 0.64, 0.092, cream)
  }
  box(0, 1.2, -len * 0.95, w * 1.36, 2, 0.4, iron)
  function deck(y, z, depth, b, light) {
    box(0, y + 1.45, z, b * 2, 2.9, depth, cream)
    box(0, y + 1.65, z, b * 2 + 0.06, 1.88, depth + 0.09, 0x162838)
    for (let sign of [-1, 1]) {
      for (let i = 0; i < Math.floor(depth / 2.24); i++) {
        let c = i % 7 === 0 ? 0x51525e : i % 4 ? light : 0xffaf49
        box(sign * (b + 0.057), y + 1.69, z - depth * 0.5 + 1.23 + 2.23 * i, 0.084, 1.5, 1.96, c)
      }
      for (let x = -b + 1; x < b - 0.65; x += 1.66)
        box(x, y + 1.65, z + sign * (depth / 2 + 0.071), 1.42, 1.47, 0.06, light)
    }
    box(0, y + 2.96, z, b * 2 + 0.88, 0.27, depth + 1.51, cream)
    box(0, y + 3.02, z, b * 2 + 0.94, 0.15, depth + 1.61, cargo ? 0x585455 : trim)
  }
  if (cargo) {
    // Low Yangtze lighter, long tarpaulin-covered holds, wheelhouse aft.
    for (let i = 0; i < 3; i++) {
      let z = -14 + i * 16
      box(0, 2.82, z, 11, 1.29, 15.13, 0x573e3a)
      box(0, 3.54, z, 11.21, 0.38, 15.4, night ? 0x375988 : 0x425b5e)
      for (let n = 0; n < 6; n++) box(0, 3.74, z - 6.69 + n * 2.7, 11.25, 0.13, 0.16, 0x7c838c)
    }
    deck(h, -32, 10, 4.8, 0xffc985)
    deck(h + 3.18, -32, 5.08, 4.37, 0xf8bf73)
    for (let s of [-1, 1]) box(s * 4, 6, -38, 0.95, 5.4, 1.2, 0x3a3846)
    box(0, 5.1, 33, 0.31, 6.1, 0.31, cream)
    box(0, 8.2, 33, 0.45, 0.44, 0.45, 0xfff5c9)
  } else {
    deck(h, -2, 45.2, 5.3, 0xffc16d)
    deck(h + 3.15, -1.4, 40, 5, 0xffdc96)
    deck(h + 6.3, 12.8, 7.7, 4.4, 0xffe5be)
    for (let s of [-1, 1]) {
      box(s * 5, h + 7.24, -6, 0.12, 0.16, 27.4, trim)
      for (let j = -19; j < 8; j += 1.66) box(s * 5, h + 6.7, j, 0.075, 1.18, 0.08, cream)
      for (let z of [-17, -10, -3, 4]) box(4.14 * s, h + 7.85, z, 0.14, 3, 0.17, cream)
      box(s * 4.45, h + 9.47, -6, 0.23, 0.3, 23, trim)
    }
    box(0, h + 9.34, -6, 8.99, 0.3, 23, 0xc7bcab)
    box(0, h + 9.65, -6, 8.4, 0.45, 20, 0x635668)
  }
  let z = cargo ? -31 : 14,
    y = h + (cargo ? 6.2 : 9.57)
  box(0, y + 1.62, z, 0.2, 3.4, 0.2, cream)
  box(0, y + 2.45, z, 3.4, 0.11, 0.1, cream)
  box(0, y + 3.46, z, 0.44, 0.45, 0.44, 0xffe2ae)
  for (let k of [-1, 1]) box(k * 4.1, y + 0.12, z, 0.38, 0.33, 0.45, k < 0 ? 0xff341d : 0x5cffba)
  return mesh()
}
// Surface disturbance and elongated reflections sit on the river, never on the hull.
function wash(cargo, cool) {
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const wake = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { now: clock, tint: { value: new T.Color(cargo ? 0xedb677 : cool ? 0x80ceff : 0xffb04a) } },
      vertexShader:
        'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 st;uniform vec3 tint;uniform float now;
  void main(){
   vec2 v=vec2(abs(st.x-.5)*2.,st.y);
   float f=.5+.5*sin(v.y*215.-now*7.+4.*sin(v.x*21.+v.y*41.));
   float p=smoothstep(0.,.28,v.y)*(1.-smoothstep(.55,1.,v.y));
   float line=exp(-abs(v.x-.08-.79*v.y)*37.)*.81+exp(-v.x*4.)*.27;
   float glow=exp(-v.x*2.8)*smoothstep(.02,.25,v.y)*(1.-smoothstep(.25,.52,v.y));
   gl_FragColor=vec4(mix(vec3(.27,.55,.72),tint,glow*1.6),(.17+.72*f)*(glow*.88+line*p));
  }`,
    }),
  )
  wake.scale.set(47, 1, cargo ? 154 : 124)
  wake.position.set(0, 0.34, -31)
  return wake
}
export const fleet = []
for (let i = 0; i < 27; i++)
  for (let side of [-1, 1]) {
    let cargo = side > 0 ? i % 3 === 1 : i % 3 !== 1
    fleet.push({
      cargo,
      side,
      cool: i % 2 === 0,
      offset: clockBend + (i * span) / 27 + (side < 0 ? 91 : -63),
      speed: side * (cargo ? 4.17 : 7.35),
    })
  }
export function positionOf(a, time) {
  // Separate fast and slow lanes in both directions, so overtaking is safe.
  const lane = a.side * (a.cargo ? 48 : 21)
  return sample(a.offset + time * a.speed, lane)
}
export function riverfront(scene) {
  bed(scene)
  embankments(scene)
  const variants = [0, 1, 2, 3].map((i) => {
    let cargo = i > 1,
      cool = i % 2 === 0
    const b = vessel(cargo, cool)
    b.add(wash(cargo, cool))
    return b
  })
  const ships = fleet.map((a) => {
    let ship = variants[(a.cargo ? 2 : 0) + (a.cool ? 0 : 1)].clone()
    ship.name = a.cargo ? '浦江货轮' : '浦江游船'
    scene.add(ship)
    return ship
  })
  return (time, camera) => {
    for (let i = 0; i < ships.length; i++) {
      let boat = ships[i],
        q = positionOf(fleet[i], time)
      let d = Math.hypot(q.x - camera.position.x, q.z - camera.position.z)
      boat.visible = d < 1320
      if (!boat.visible) continue
      boat.position.set(q.x, 0.24 + Math.sin(time * 1.35 + i) * 0.053, q.z)
      boat.rotation.order = 'YXZ'
      boat.rotation.y = Math.atan2(q.tx, q.tz) + (fleet[i].side < 0 ? Math.PI : 0)
      boat.rotation.z = 0.006 * Math.sin(time * 1.21 + i)
      boat.children[0].visible = d < 680
      boat.children[0].position.y = 0.34 - boat.position.y
    }
  }
}
