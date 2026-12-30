import { mane, flowMaterial } from './hair.js'
import { swatch } from '../render/pigment.js'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { cable } from './cord.js'
import { clamp, mix } from '../world/world.js'
const V = T.Vector3,
  pi = Math.PI,
  down = new V(0, -1, 0)
function group(root, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  g.position.set(x, y, z)
  root.add(g)
  return g
}
function textile(coat) {
  return new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { coat: { value: coat } },
    vertexShader: `
 varying vec3 tint,pt,n,P;
 void main(){
   tint=color;P=position;n=normalMatrix*normal;
   pt=(modelViewMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*vec4(pt,1.);
 }`,
    fragmentShader: `
 varying vec3 tint,pt,n,P;
 uniform float coat;
 void main(){
   vec3 v=normalize(-pt),N=normalize(n);
   float seam=sin(158.*P.y+sin(P.z*89.+P.x*94.)*1.4);
   float fold=sin(P.x*73.+P.y*181.+P.z*40.);
   float weave=sin(873.*P.y+P.z*79.)*cos(P.x*975.+P.z*882.);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
   float cloth=(1.-coat)*(.48+.52*step(.018,tint.r))*(1.-step(.86,tint.r)*step(.58,tint.g)*.63);
   N=normalize(N+vec3(fold*.077,seam*.088,0.)*cloth);
   vec3 key=normalize(vec3(-.55,.74,.63)),fill=normalize(vec3(1.,.24,.32));
   float soft=clamp(.6+.56*dot(N,key),0.,1.);
   float edge=pow(1.-max(0.,dot(N,v)),3.);
   vec3 base=tint*(1.+cloth*(.065*weave+.124*grain+.076*fold));
   vec3 shade=vec3(.26,.29,.51)+vec3(.71,.54,.42)*soft+vec3(.12,.275,.41)*max(dot(N,fill),0.);
   vec3 rimL=vec3(1.,.23,.078)*pow(max(0.,dot(N,normalize(vec3(-1.,.4,-.23)))),2.);
   vec3 rimR=vec3(.134,.488,1.)*pow(max(0.,dot(N,normalize(vec3(1.,.15,-.23)))),2.);
   float highlight=pow(max(0.,dot(N,normalize(key+v))),mix(36.,103.,coat));
   float low=pow(max(0.,dot(N,normalize(fill+v))),18.);
   vec3 reflected=reflect(-v,N);
   vec3 gloss=vec3(.026,.027,.052)*(.65+.31*soft);
   gloss+=vec3(.69,.18,.09)*pow(max(0.,1.-abs(reflected.y-.27)),10.);
   gloss+=vec3(.18,.31,.54)*smoothstep(.41,.7,reflected.y);
   gloss*=.56+.44*smoothstep(-.73,-.48,reflected.x);
   vec3 col=base*shade+vec3(.022,.021,.026)*soft*soft*.39+(.167+coat*.077)*edge*(rimL+rimR);
   col+=vec3(.983,.723,.572)*highlight*mix(.084,.62,coat)+vec3(.22,.4,.65)*low*.081;
   // Weave, grazing satin and longitudinal hair highlights.
   float fiber=.5+.5*cos(P.x*1415.+P.y*38.+P.z*803.+sin(P.y*30.)*3.);
   if(abs(coat-.24)<.01){
    vec3 H=normalize(v+key);
    float anis=pow(1.-abs(dot(normalize(vec3(.07,1.,.21)+N*.29),H)),6.);
    col+=vec3(.094,.168,.323)*(.25+.75*fiber)*(.24+anis)*(.36+edge);
    col+=edge*rimL*.25;
   }
   if(coat==0.){
    float dye=smoothstep(.036,.18,tint.r-tint.g);
    col+=dye*vec3(.173,.083,.072)*pow(max(dot(N,normalize(v+fill)),0.),9.);
    col+=cloth*vec3(.07,.065,.053)*pow(edge,1.35);
    col*=.94+.06*smoothstep(-.72,-.18,N.y);
   }
   col+=gloss*coat*.245; col+=vec3(.007,.014,.055)*coat*edge;
   gl_FragColor=vec4(col/(1.+col*.88)*vec3(.97,.96,.935),1.);
 }`,
  })
}
const suit = textile(0),
  lens = textile(0.54),
  silk = textile(0.24)
for (let item of [suit, lens, silk]) item.side = T.DoubleSide
const red = 0xc80c24,
  scarlet = 0xfb2534,
  ox = 0x700d1e,
  navy = 0x171825,
  deep = 0x09101f,
  cloth = 0xd5bfab,
  cream = 0xffefde,
  shade = 0xbca99a,
  rubber = 0x22232c,
  metal = 0xcac8c6,
  skin = 0xffc79f,
  lip = 0xc77964,
  hair = 0x101729
function pieces(g, m = suit) {
  let list = []
  function add(geo, c) {
    let a = geo.index ? geo.toNonIndexed() : geo,
      col = new T.Color(c),
      b = []
    a.deleteAttribute('uv')
    for (let i = 0; i < a.attributes.position.count; i++) b.push(col.r, col.g, col.b)
    a.setAttribute('color', new T.Float32BufferAttribute(b, 3))
    list.push(a)
  }
  function loft(c, rings, cx = 0, cz = 0, fold = 0) {
    let s = 36,
      p = [],
      ids = []
    rings.forEach(([y, w, d, z = 0, x = 0], i) => {
      for (let k = 0; k < s; k++) {
        let t = (k * pi * 2) / s,
          f = 1 + fold * (Math.cos(3 * t + i * 1.67) + 0.47 * Math.sin(7 * t - i * 2.68))
        p.push(
          cx + x + w * Math.sin(t) * f,
          y + fold * 0.084 * Math.sin(i * 2 + t * 3),
          cz + z + d * Math.cos(t) * f,
        )
        if (i) {
          let a = (i - 1) * s + k,
            b = (i - 1) * s + ((k + 1) % s)
          ids.push(a, b, b + s, a, b + s, a + s)
        }
      }
    })
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(ids)
    geo.computeVertexNormals()
    add(geo, c)
  }
  function block(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c)
  }
  function stripe(c, r, ...points) {
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new V(...p))),
        Math.max(4, points.length * 3),
        r,
        6,
      ),
      c,
    )
  }
  function oval(c, x, y, z, w, h, d) {
    add(new T.SphereGeometry(1, 20, 14).scale(w, h, d).translate(x, y, z), c)
  }
  function lock(c, points, w, d, n = 8, steps = 10) {
    let path = new T.CatmullRomCurve3(points.map((a) => new V(...a))),
      verts = [],
      faces = []
    let axis = new V(),
      tangent = new V(),
      other = new V(),
      sample = new V(),
      ref = new V(0, 0, 1)
    for (let j = 0; j <= steps; j++) {
      let u = j / steps,
        r = Math.max(0.009, Math.pow(1 - u, 0.65) * (0.7 + 0.54 * Math.sin(u * Math.PI)))
      path.getPoint(u, sample)
      path.getTangent(u, tangent)
      if (j === 0 && Math.abs(tangent.z) > 0.91) ref.set(1, 0, 0)
      axis.crossVectors(tangent, ref).normalize()
      other.crossVectors(tangent, axis).normalize()
      for (let i = 0; i < n; i++) {
        let x = r * Math.sin((2 * pi * i) / n) * w,
          z = r * Math.cos((2 * pi * i) / n) * d
        verts.push(
          sample.x + x * axis.x + z * other.x,
          sample.y + x * axis.y + z * other.y,
          sample.z + x * axis.z + z * other.z,
        )
        if (j) {
          let a = (j - 1) * n + i,
            b = (j - 1) * n + ((i + 1) % n)
          faces.push(a, a + n, b, b, a + n, b + n)
        }
      }
    }
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    add(geo, c)
  }
  function finish() {
    let mesh = new T.Mesh(mergeGeometries(list), m)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.name = g.name + '_mesh'
    g.add(mesh)
  }
  return { loft, block, stripe, oval, lock, finish }
}
function faceSculpt(head) {
  const ink = atob(swatch),
    pos = [],
    colors = [],
    index = []
  const color = new T.Color()
  // Interpolate the jawline and temples separately from the central facial depth.
  const profile = [
    [-0.014, 0.004, 0.075, 0.018],
    [0.006, 0.044, 0.087, 0.033],
    [0.031, 0.068, 0.093, 0.021],
    [0.055, 0.081, 0.095, 0.016],
    [0.088, 0.089, 0.096, 0.008],
    [0.122, 0.092, 0.094, 0],
    [0.151, 0.091, 0.09, 0],
    [0.17, 0.083, 0.078, 0],
  ]
  for (let j = 0; j <= 116; j++) {
    let y = -0.014 + (0.178 * j) / 116,
      b = Math.max(
        1,
        profile.findIndex((p) => p[0] >= y),
      ),
      a = profile[b - 1],
      p = profile[b]
    let t = clamp((y - a[0]) / (p[0] - a[0]), 0, 1)
    let w = mix(a[1], p[1], t),
      r = mix(a[2], p[2], t),
      jaw = mix(a[3], p[3], t)
    for (let i = 0; i <= 112; i++) {
      let angle = ((i - 56) / 56) * 1.47,
        x = w * Math.sin(angle)
      let z = -(r - jaw) * Math.pow(Math.cos(angle), 0.71) - jaw
      let nose = Math.exp((-x * x) / 0.000065 - (y - 0.052) ** 2 / 0.000189)
      let bridge = Math.exp((-x * x) / 0.000098 - (y - 0.07) ** 2 / 0.00054)
      let lip = Math.exp((-x * x) / 0.00029 - (y - 0.024) ** 2 / 0.00003)
      z -= 0.008 * nose + 0.004 * bridge + 0.003 * lip
      let n = j * 113 + i,
        o = n * 3
      pos.push(x, y, z)
      color.setRGB(
        ink.charCodeAt(o) / 255,
        ink.charCodeAt(o + 1) / 255,
        ink.charCodeAt(o + 2) / 255,
        T.SRGBColorSpace,
      )
      colors.push(color.r, color.g, color.b)
      if (j && i) index.push(n - 114, n - 1, n, n - 114, n, n - 113)
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  let paint = textile(0.045)
  paint.side = T.DoubleSide
  paint.fragmentShader = paint.fragmentShader
    .replace('float cloth=(1.-coat)', 'float cloth=0.*(1.-coat)')
    .replace('col/(1.+col*.88)*vec3(.97,.96,.935)', 'tint*(.72+.27*soft)+edge*rimL*.06')
  let face = new T.Mesh(geo, paint)
  face.name = 'Cindy_Face'
  head.add(face)
}
export function cindyModel() {
  const rig = (root, name, x = 0, y = 0, z = 0) => {
    let b = group(root, x, y, z)
    b.name = name
    return b
  }
  const body = new T.Group()
  body.name = 'Cindy'
  const chest = rig(body, 'Spine'),
    head = rig(chest, 'Head', 0, 0.601, -0.042)
  const legs = [],
    arms = [],
    locks = [],
    belts = []
  let p = pieces(chest)
  // Waist, cotton ribbing, short jacket, quilted shoulders.
  p.loft(skin, [
    [0.044, 0.119, 0.077],
    [0.13, 0.108, 0.079],
    [0.254, 0.118, 0.081],
    [0.39, 0.135, 0.09],
  ])
  p.loft(navy, [
    [0.148, 0.122, 0.092],
    [0.165, 0.123, 0.094],
    [0.24, 0.115, 0.086],
    [0.362, 0.154, 0.122, -0.021],
    [0.412, 0.155, 0.12, -0.019],
    [0.508, 0.16, 0.076, -0.01],
    [0.56, 0.075, 0.066, -0.018],
  ])
  p.loft(skin, [
    [0.493, 0.076, 0.062, -0.028],
    [0.554, 0.056, 0.052, -0.033],
    [0.61, 0.043, 0.046, -0.04],
    [0.681, 0.052, 0.054, -0.038],
  ])
  p.loft(
    red,
    [
      [0.166, 0.137, 0.097],
      [0.184, 0.148, 0.112],
      [0.214, 0.148, 0.113],
      [0.254, 0.153, 0.112],
      [0.277, 0.144, 0.117],
      [0.326, 0.168, 0.129, -0.005],
      [0.368, 0.173, 0.144, -0.013],
      [0.41, 0.179, 0.144, -0.014],
      [0.454, 0.196, 0.122, -0.013],
      [0.482, 0.204, 0.115, -0.011],
      [0.519, 0.17, 0.103, -0.02],
      [0.539, 0.106, 0.084, -0.028],
      [0.55, 0.079, 0.074, -0.032],
    ],
    0,
    0,
    0.029,
  )
  // Painted fabric insert on the front and a split zipper.
  p.loft(navy, [
    [0.157, 0.077, 0.01, -0.103],
    [0.204, 0.072, 0.013, -0.112],
    [0.26, 0.068, 0.017, -0.11],
    [0.334, 0.072, 0.02, -0.132],
    [0.394, 0.076, 0.016, -0.154],
    [0.425, 0.078, 0.014, -0.15],
    [0.448, 0.082, 0.017, -0.128],
    [0.49, 0.086, 0.018, -0.117],
    [0.525, 0.063, 0.015, -0.108],
  ])
  p.loft(skin, [
    [0.437, 0.079, 0.008, -0.154],
    [0.46, 0.078, 0.011, -0.14],
    [0.494, 0.077, 0.016, -0.13],
    [0.534, 0.06, 0.017, -0.111],
    [0.566, 0.046, 0.012, -0.09],
  ])
  p.loft(ox, [
    [0.17, 0.142, 0.113],
    [0.187, 0.153, 0.119],
    [0.208, 0.152, 0.118],
    [0.22, 0.144, 0.116],
  ])
  p.loft(0x23212b, [
    [0.132, 0.13, 0.094],
    [0.151, 0.133, 0.098],
    [0.163, 0.132, 0.093],
  ])
  p.loft(ox, [
    [0.51, 0.091, 0.081, -0.025],
    [0.567, 0.102, 0.094, -0.029],
    [0.594, 0.108, 0.103, -0.031],
  ])
  p.loft(navy, [
    [0.546, 0.102, 0.097, -0.029],
    [0.588, 0.111, 0.104, -0.031],
    [0.598, 0.101, 0.099, -0.031],
  ])
  p.loft(scarlet, [
    [0.574, 0.108, 0.104, -0.031],
    [0.579, 0.11, 0.106, -0.031],
  ])
  for (let k of [-1, 1]) {
    for (let [c, r, x] of [
      [deep, 0.007, 0.071],
      [metal, 0.0028, 0.065],
    ]) {
      p.stripe(
        c,
        r,
        [k * x, 0.165, -0.11],
        [k * x, 0.26, -0.107],
        [k * (x + 0.003), 0.36, -0.14],
        [k * (x + 0.009), 0.402, -0.152],
        [k * (x + 0.015), 0.483, -0.119],
        [k * (x + 0.017), 0.55, -0.093],
        [k * (x + 0.027), 0.591, -0.101],
      )
    }
    p.stripe(
      0xff5252,
      0.0016,
      [k * 0.102, 0.214, 0.091],
      [k * 0.116, 0.31, 0.083],
      [k * 0.127, 0.43, 0.093],
      [k * 0.133, 0.506, 0.057],
    )
    p.stripe(0x72081b, 0.003, [k * 0.046, 0.508, 0.074], [k * 0.106, 0.482, 0.083], [k * 0.146, 0.466, 0.073])
    for (let j = 0; j < 10; j++)
      p.block(
        metal,
        k * (0.068 + j * 0.0015),
        0.21 + 0.023 * j,
        -0.113 - 0.04 * Math.sin(j * 0.21),
        0.008,
        0.003,
        0.004,
      )
    p.stripe(
      ox,
      0.003,
      [k * 0.111, 0.191, 0.074],
      [k * 0.119, 0.31, 0.08],
      [k * 0.129, 0.432, 0.088],
      [k * 0.131, 0.505, 0.062],
    )
    p.stripe(
      cream,
      0.011,
      [k * 0.084, 0.54, -0.023],
      [k * 0.123, 0.533, -0.022],
      [k * 0.177, 0.514, -0.027],
      [k * 0.205, 0.49, -0.022],
    )
    p.block(ox, k * 0.112, 0.276, -0.08, 0.083, 0.023, 0.017, 0.13, 0, k * 0.67)
    p.oval(metal, k * 0.132, 0.202, -0.061, 0.006, 0.006, 0.005)
  }
  // Raised chevron, curved onto the back panel.
  for (let k of [-1, 1])
    for (let i = 0; i < 6; i++) {
      p.stripe(
        cream,
        0.006,
        [-0.087, 0.363 + k * (0.087 + i * 0.007), 0.102],
        [-0.032, 0.363 + k * (0.061 + i * 0.007), 0.13],
        [0.04, 0.363 + k * (0.024 + i * 0.007), 0.132],
        [0.088, 0.363 + k * (i * 0.006), 0.115],
      )
    }
  p.finish()
  p = pieces(body)
  p.loft(
    cloth,
    [
      [-0.114, 0.13, 0.074],
      [0, 0.174, 0.114],
      [0.06, 0.167, 0.105],
      [0.113, 0.136, 0.088],
      [0.132, 0.119, 0.078],
    ],
    0,
    0,
    0.042,
  )
  p.loft(deep, [
    [0.075, 0.155, 0.103],
    [0.088, 0.161, 0.106],
    [0.127, 0.149, 0.099],
    [0.134, 0.139, 0.097],
  ])
  p.block(metal, 0, 0.104, -0.102, 0.057, 0.045, 0.013)
  p.block(navy, 0, 0.106, -0.112, 0.043, 0.032, 0.01)
  for (let k of [-1, 1]) {
    p.block(navy, 0.105 * k, 0.109, 0.08, 0.021, 0.07, 0.04, 0, 0.55 * k)
    p.block(navy, 0.111 * k, 0.097, -0.072, 0.024, 0.063, 0.038, 0, -0.5 * k)
    p.block(shade, k * 0.074, 0.016, 0.106, 0.115, 0.055, 0.019, -0.07, 0.22 * k)
    p.oval(metal, k * 0.078, 0.009, 0.123, 0.005, 0.005, 0.002)
    p.stripe(shade, 0.0022, [0.019 * k, 0.035, 0.114], [0.082 * k, 0.04, 0.117], [0.132 * k, 0.031, 0.1])
    p.block(cream, k * 0.074, 0.029, 0.111, 0.12, 0.035, 0.02, 0.13, 0.22 * k)
    let tag = rig(body, k === 1 ? 'Scarlet_tab' : 'Belt_tab', 0.128 * k, 0.077, -0.087)
    belts.push(tag)
    let q = pieces(tag),
      len = k === 1 ? 0.397 : 0.196
    q.block(k === 1 ? red : rubber, 0, -len / 2, -0.044, 0.033, len, 0.009, 0.2)
    q.block(metal, 0, -len, -0.086, 0.038, 0.024, 0.013, 0.2)
    q.block(metal, 0, -0.05, -0.023, 0.037, 0.041, 0.011, 0.2)
    q.block(deep, 0, -0.05, -0.03, 0.028, 0.026, 0.009, 0.2)
    q.finish()
  }
  p.finish()
  // Sculpted face, eyes with layered iris, lids and catchlight.
  p = pieces(head)
  faceSculpt(head)
  head.scale.setScalar(1.085)
  p.loft(skin, [
    [-0.012, 0.017, 0.016, -0.052],
    [0.015, 0.054, 0.042, -0.025],
    [0.049, 0.075, 0.066, -0.004],
    [0.081, 0.087, 0.081, 0.006],
    [0.14, 0.088, 0.084, 0.006],
    [0.184, 0.071, 0.075],
    [0.217, 0.004, 0.004],
  ])
  for (let k of [-1, 1]) {
    p.oval(skin, k * 0.087, 0.061, 0.004, 0.016, 0.024, 0.013)
    p.oval(lip, k * 0.096, 0.061, 0.001, 0.006, 0.014, 0.007)
    p.stripe(
      cream,
      0.0038,
      [0.097 * k, 0.046, 0.001],
      [k * 0.103, 0.018, -0.018],
      [k * 0.101, -0.005, 0.007],
      [k * 0.097, 0.029, 0.007],
      [k * 0.097, 0.046, 0.001],
    )
    p.oval(metal, 0.096 * k, 0.043, 0, 0.005, 0.006, 0.005)
    p.stripe(
      cream,
      0.0034,
      [0.112 * k, 0.049, -0.043],
      [0.11 * k, 0.022, -0.055],
      [0.107 * k, 0.007, -0.077],
      [0.106 * k, -0.011, -0.057],
      [0.108 * k, 0.022, -0.055],
    )
  }
  p.finish()
  p = pieces(head, silk)
  p.loft(hair, [
    [0.028, 0.067, 0.068, 0.055],
    [0.079, 0.11, 0.089, 0.05],
    [0.135, 0.112, 0.109, 0.021],
    [0.168, 0.109, 0.113, 0.008],
    [0.199, 0.092, 0.107, 0.003],
    [0.22, 0.066, 0.077, 0.002],
    [0.237, 0.024, 0.038, 0.006],
    [0.24, 0.001, 0.001, 0.005],
  ])
  const hues = [0x0d1425, 0x131b30, 0x0d1b34, 0x172445, 0x151628, 0x111529]
  for (let n = 0; n < 14; n++) {
    let k = n / 13,
      x = k * 0.199 - 0.095
    // Asymmetric fringe tapered around the brows.
    p.lock(
      hues[n % 6],
      [
        [0.043, 0.224, 0.002],
        [x * 0.69 + 0.019, 0.192, -0.074],
        [x, 0.154, -0.101 + Math.abs(x) * 0.25],
        [x - 0.026, 0.105 + Math.abs(Math.sin(3 * k)) * 0.036, -0.106 + Math.abs(x) * 0.15],
      ],
      0.024,
      0.011,
    )
  }
  for (let i = 0; i < 6; i++) {
    let s = i / 5
    p.lock(
      hues[i],
      [
        [0.067, 0.21, -0.026],
        [0.041 + s * 0.035, 0.183, -0.083],
        [0.009 + s * 0.063, 0.137, -0.11],
        [-0.032 + s * 0.094, 0.086 + s * 0.036, -0.116],
      ],
      0.016,
      0.009,
      8,
      12,
    )
  }
  p.lock(
    hair,
    [
      [0.026, 0.226, 0],
      [0.007, 0.251, 0.03],
      [-0.039, 0.247, 0.043],
      [-0.063, 0.221, 0.068],
    ],
    0.006,
    0.004,
  )
  p.finish()
  for (let j = 0; j < 3; j++) {
    let l = rig(head, 'Bob_' + j, 0, 0.17, 0.017)
    locks.push(l)
    let q = pieces(l, flowMaterial(silk))
    for (let i = 0; i < 13; i++) {
      let a = -2.36 + ((i + 0.31 * j) / 12.65) * 4.72,
        s = Math.sin(a),
        c = Math.cos(a)
      let h = 0.189 + 0.027 * Math.sin(i * 7.24 + j * 11) + 0.018 * j,
        reach = 0.111 + 0.009 * j
      let t = (i % 3 === 0 ? -0.028 : 0.016) + 0.012 * Math.sin(i * 2 + j),
        side = 0.016 * Math.cos(j + 1.38 * i)
      let pts = [
        [s * 0.036, 0.058, c * 0.047],
        [s * 0.094, 0.029, c * 0.103],
        [s * reach, -0.042, c * (reach + 0.014)],
        [s * (reach + 0.003), -0.121, c * (reach + 0.01) + 0.009],
        [s * (reach + t) + side, -h, c * (reach + 0.015) + 0.048 + t],
      ]
      q.lock(hues[(i + j) % 6], pts, 0.031 - j * 0.003, 0.021, 8, 12)
      let tips = pts.slice(2).map(([x, y, z], k) => [x + 0.012 * s, y + 0.004 * k, z + 0.013 * c])
      q.lock(i % 4 === 0 ? 0x10509d : 0x142c54, tips, 0.0042, 0.0026, 5, 6)
      // Thin flyaways follow the same physical guide as the main locks.
      for (let u of [-1, 1]) {
        const fly = pts
          .slice(1)
          .map(([x, y, z], p) => [
            x + s * 0.014 + u * 0.008 + p * p * (s * 0.0019 + side * 0.091),
            y - 0.004 * p * (u + 1),
            z + c * 0.016 + p * p * 0.0027,
          ])
        q.lock(u < 0 ? 0x283650 : 0x070c1c, fly, 0.0029, 0.0019, 4, 8)
      }
    }
    q.finish()
  }
  for (let k of [-1, 1]) {
    const id = k > 0 ? 'R' : 'L'
    let thigh = rig(body, 'Thigh_' + id, k * 0.092, -0.022),
      shin = rig(thigh, 'Calf_' + id, 0, -0.444),
      foot = rig(shin, 'Trainer_' + id, 0, -0.425)
    legs.push({ thigh, shin, foot, k })
    p = pieces(thigh)
    p.loft(
      cloth,
      [
        [-0.509, 0.073, 0.084],
        [-0.471, 0.105, 0.106],
        [-0.415, 0.115, 0.109],
        [-0.382, 0.096, 0.099],
        [-0.355, 0.115, 0.117],
        [-0.287, 0.111, 0.106],
        [-0.176, 0.106, 0.111],
        [-0.114, 0.099, 0.11],
        [-0.051, 0.095, 0.109],
        [0.012, 0.086, 0.095],
        [0.061, 0.069, 0.078],
      ],
      0,
      0,
      0.072,
    )
    p.stripe(
      shade,
      0.003,
      [k * 0.091, 0.025, -0.011],
      [k * 0.109, -0.133, 0.006],
      [k * 0.114, -0.295, 0.016],
      [k * 0.098, -0.43, 0.012],
    )
    p.block(shade, k * 0.105, -0.203, 0.007, 0.039, 0.175, 0.153, 0, 0, k * -0.014)
    p.block(cloth, k * 0.121, -0.205, 0.005, 0.025, 0.155, 0.145)
    p.block(cream, k * 0.126, -0.145, 0.005, 0.032, 0.058, 0.159)
    p.block(rubber, k * 0.141, -0.22, 0.004, 0.009, 0.139, 0.029)
    p.block(metal, k * 0.146, -0.204, 0.004, 0.007, 0.033, 0.034)
    p.block(deep, k * 0.15, -0.203, 0.004, 0.005, 0.019, 0.024)
    p.block(navy, k * 0.14, -0.299, 0.012, 0.008, 0.128, 0.023, -0.13)
    p.block(cream, k * 0.137, -0.141, 0.003, 0.013, 0.054, 0.146)
    p.finish()
    p = pieces(shin)
    p.loft(
      cloth,
      [
        [-0.418, 0.071, 0.087],
        [-0.397, 0.101, 0.094],
        [-0.37, 0.108, 0.122, 0.012],
        [-0.341, 0.117, 0.116, 0.018],
        [-0.305, 0.124, 0.111, 0.014],
        [-0.272, 0.114, 0.103, 0.014],
        [-0.22, 0.124, 0.12, 0.026],
        [-0.154, 0.118, 0.122, 0.016],
        [-0.089, 0.109, 0.104],
        [-0.058, 0.121, 0.088],
        [0.006, 0.113, 0.115],
        [0.054, 0.095, 0.093],
      ],
      0,
      0,
      0.093,
    )
    p.loft(shade, [
      [-0.409, 0.074, 0.08],
      [-0.394, 0.097, 0.101],
      [-0.385, 0.102, 0.095],
    ])
    p.stripe(
      shade,
      0.003,
      [k * 0.101, -0.007, 0.008],
      [k * 0.117, -0.17, 0.011],
      [k * 0.118, -0.29, 0.02],
      [k * 0.101, -0.39, 0.011],
    )
    p.stripe(
      navy,
      0.003,
      [k * 0.075, -0.379, 0.046],
      [k * 0.103, -0.425, 0.052],
      [k * 0.11, -0.463, 0.076],
      [k * 0.111, -0.395, 0.038],
    )
    p.finish()
    p = pieces(foot)
    p.loft(rubber, [
      [-0.081, 0.059, 0.135, -0.045],
      [-0.065, 0.061, 0.14, -0.05],
      [-0.034, 0.062, 0.139, -0.046],
      [-0.02, 0.064, 0.103, -0.011],
      [0.031, 0.062, 0.077, -0.003],
      [0.063, 0.063, 0.068],
    ])
    p.loft(cream, [
      [-0.115, 0.061, 0.145, -0.049],
      [-0.086, 0.066, 0.151, -0.051],
      [-0.066, 0.066, 0.146, -0.05],
    ])
    p.loft(deep, [
      [-0.126, 0.062, 0.142, -0.049],
      [-0.114, 0.064, 0.148, -0.052],
      [-0.103, 0.063, 0.148, -0.051],
    ])
    p.oval(red, 0, -0.038, 0.077, 0.058, 0.042, 0.018)
    p.block(navy, 0, -0.069, 0.089, 0.066, 0.018, 0.013)
    p.block(red, 0, -0.103, 0.092, 0.049, 0.033, 0.015)
    for (let j = 0; j < 6; j++) p.block(0x3c3540, 0, -0.128, 0.034 - j * 0.032, 0.099, 0.006, 0.013)
    for (let s of [-1, 1]) {
      p.stripe(
        red,
        0.012,
        [s * 0.045, -0.026, 0.044],
        [s * 0.064, -0.045, -0.023],
        [s * 0.058, -0.068, -0.108],
      )
      p.stripe(
        cream,
        0.006,
        [s * 0.062, -0.024, -0.058],
        [s * 0.06, -0.051, -0.005],
        [s * 0.053, -0.049, 0.031],
      )
    }
    for (let i = 0; i < 4; i++)
      p.stripe(
        cream,
        0.0032,
        [-0.036, -0.012 - 0.009 * i, -0.092 - 0.019 * i],
        [0, 0.005 - 0.012 * i, -0.11 - 0.019 * i],
        [0.036, -0.012 - 0.009 * i, -0.092 - 0.019 * i],
      )
    p.finish()
    let shoulder = rig(chest, 'Jacket_' + id, k * 0.188, 0.461, -0.014),
      elbow = rig(shoulder, 'Sleeve_' + id, 0, -0.304),
      hand = rig(elbow, 'Hand_' + id, 0, -0.272)
    arms.push({ shoulder, elbow, hand, k })
    p = pieces(shoulder)
    p.loft(
      red,
      [
        [-0.36, 0.056, 0.055],
        [-0.317, 0.084, 0.08],
        [-0.25, 0.081, 0.081],
        [-0.22, 0.091, 0.078],
        [-0.134, 0.077, 0.076],
        [-0.102, 0.073, 0.071],
        [-0.055, 0.079, 0.084],
        [0.004, 0.075, 0.079],
        [0.046, 0.058, 0.057],
        [0.074, 0.037, 0.043],
        [0.081, 0.001, 0.001],
      ],
      0,
      0,
      0.061,
    )
    for (let j = -2; j <= 2; j++) {
      let z = j * 0.008
      p.stripe(
        cream,
        0.0086,
        [k * 0.003, 0.081, z],
        [k * 0.046, 0.06, z],
        [k * 0.076, 0.007, z],
        [k * 0.083, -0.082, z],
        [k * 0.083, -0.152, z],
        [k * 0.094, -0.239, z],
        [k * 0.089, -0.326, z],
      )
    }
    if (k === 1) {
      p.block(ox, k * 0.081, -0.132, 0.003, 0.02, 0.129, 0.102, 0, 0, -k * 0.082)
      p.block(red, k * 0.097, -0.135, 0.006, 0.008, 0.117, 0.096)
      p.block(deep, k * 0.105, -0.131, 0.012, 0.006, 0.105, 0.019)
      p.block(metal, k * 0.11, -0.121, 0.009, 0.006, 0.054, 0.006)
      p.block(navy, k * 0.109, -0.148, -0.001, 0.007, 0.035, 0.013)
    }
    p.finish()
    p = pieces(elbow)
    p.loft(
      red,
      [
        [-0.263, 0.044, 0.038],
        [-0.218, 0.062, 0.052],
        [-0.198, 0.087, 0.078],
        [-0.174, 0.089, 0.097],
        [-0.129, 0.079, 0.078],
        [-0.097, 0.092, 0.087],
        [-0.066, 0.091, 0.084],
        [-0.027, 0.085, 0.079],
        [0.021, 0.09, 0.08],
        [0.061, 0.061, 0.066],
      ],
      0,
      0,
      0.09,
    )
    for (let i = -2; i <= 2; i++)
      p.stripe(
        cream,
        0.008,
        [k * 0.089, 0.023, i * 0.008],
        [k * 0.099, -0.065, i * 0.008],
        [k * 0.089, -0.126, i * 0.008],
        [k * 0.1, -0.175, i * 0.008],
        [k * 0.062, -0.223, i * 0.008],
      )
    p.loft(navy, [
      [-0.278, 0.041, 0.044],
      [-0.262, 0.048, 0.05],
      [-0.232, 0.048, 0.051],
      [-0.208, 0.051, 0.05],
    ])
    p.loft(ox, [
      [-0.22, 0.052, 0.054],
      [-0.215, 0.055, 0.054],
    ])
    p.finish()
    p = pieces(hand)
    p.oval(skin, 0, -0.042, 0, 0.031, 0.068, 0.045)
    for (let i = 0; i < 4; i++) {
      let z = (i - 1.5) * 0.019
      p.stripe(
        skin,
        0.0095,
        [0.012 * k, -0.064, z],
        [0.007 * k, -0.104, z],
        [-0.023 * k, -0.128 + 0.006 * i, z],
        [-0.036 * k, -0.127 + 0.006 * i, z],
      )
    }
    p.oval(skin, -k * 0.023, -0.058, -0.031, 0.015, 0.04, 0.016)
    p.finish()
  }
  return { body, chest, head, legs, arms, locks, belts }
}
export function athlete(scene) {
  let { body, chest, head, legs, arms, locks, belts } = cindyModel()
  // Keep the near player's silhouette legible if a projecting sign crosses a limb.
  // A common depth remap preserves self-occlusion and leaves the free camera unchanged.
  const seen = new Map()
  body.traverse((o) => {
    if (!o.isMesh) return
    const src = o.material
    if (!seen.has(src)) {
      const m = src.clone()
      m.vertexShader = m.vertexShader.replace(
        'gl_Position=projectionMatrix*vec4(pt,1.);',
        'gl_Position=projectionMatrix*vec4(pt,1.); gl_Position.z=mix(-gl_Position.w,gl_Position.z,.39);',
      )
      seen.set(src, m)
    }
    o.material = seen.get(src)
  })
  const moveHair = mane(locks)
  scene.add(body)
  const cord = cable(scene)
  let hooked = 0,
    lastSide = 1,
    airTime = 0,
    carry = 0,
    lastT = 0
  const angles = new T.Euler(),
    facing = new T.Quaternion()
  function follow(bone, alpha, x, y, z, order = 'XYZ') {
    facing.setFromEuler(angles.set(x, y, z, order))
    bone.quaternion.slerp(facing, alpha)
  }
  const tip = new V(),
    aim = new V(),
    palm = new V(),
    rot = new T.Quaternion()
  function pose(g, t, shiftX = 0, shiftZ = 0) {
    let idle = g.phase !== 'air',
      h = g.hook,
      fall = clamp(-g.v / 32, 0, 1),
      rise = clamp(g.v / 28, 0, 1),
      lean = g.rolling
    let dt = clamp(t - lastT, 0.001, 0.1)
    lastT = t
    const core = idle || false ? 1 : 1 - Math.exp(-dt * 16)
    const limbs = idle || false ? 1 : 1 - Math.exp(-dt * 12)
    if (idle) {
      lastSide = 1
      airTime = 0
      carry = 0
    }
    if (h) {
      lastSide = h.side
      airTime = 0
      carry = clamp(h.force / 88, 0, 1)
    } else if (!idle) {
      airTime += dt
      carry *= Math.exp(-dt * 5)
    }
    hooked = h?.side || 0
    const glide = clamp(airTime * 2, 0, 1),
      twist = lastSide * Math.sin(glide * pi) * rise
    let reach = h ? clamp(h.time * 3.5, 0, 1) : 0,
      compress = h ? clamp(0.5 - h.pitch * 0.65 + rise * 0.3, 0.12, 1) : 0
    let wave = Math.sin(g.age * 4.5),
      spring = idle ? Math.sin(t * 3) : 0
    body.position.set(g.x + shiftX, g.y - 0.022 + 0.003 * spring, g.z + shiftZ)
    let swing = h ? -0.83 * h.pitch + 0.36 * rise : -(0.68 + 0.57 * fall) + 0.31 * rise
    follow(
      body,
      core,
      idle ? -0.09 : swing,
      -g.course - 0.62 * twist,
      -lean * 0.55 + (h ? hooked * 0.39 * carry : 0.58 * twist),
      'YXZ',
    )
    follow(
      chest,
      core,
      idle ? -0.16 + 0.014 * spring : -0.155 - 0.125 * compress + 0.16 * rise,
      idle ? 0.112 : hooked * -0.28 - lean * 0.28 - 0.38 * twist,
      idle ? -0.037 : hooked * 0.056,
    )
    follow(
      head,
      core,
      idle ? 0.22 : clamp(-swing * 0.64 + 0.174, 0.05, 0.84),
      idle ? -0.128 : -0.35 * hooked - lean * 0.27,
      0,
    )
    for (let { thigh, shin, foot, k } of legs) {
      let lead = k === lastSide
      let knee = lead
        ? 0.62 + compress * 1.08 + rise * 0.34 + 0.24 * wave
        : -0.53 + 0.32 * compress - 0.24 * wave
      follow(
        thigh,
        limbs,
        idle ? 0.254 + k * 0.156 : knee,
        k * (idle ? 0.047 : 0.12 + compress * 0.11),
        k * (idle ? 0.146 : 0.167 + fall * 0.14 + rise * 0.155 + Math.abs(lean) * 0.12),
      )
      shin.rotation.x = mix(
        shin.rotation.x,
        idle ? -0.396 : lead ? -1.19 - 0.61 * compress - 0.255 * rise : -0.42 - 0.53 * fall - 0.38 * reach,
        limbs,
      )
      foot.rotation.x = mix(
        foot.rotation.x,
        idle ? 0.09 - thigh.rotation.x - shin.rotation.x : -0.328 - 0.216 * rise,
        limbs,
      )
    }
    moveHair(g, t, dt)
    for (let [k, strap] of belts.entries()) {
      strap.rotation.x = idle ? -0.04 : -0.62 - 0.5 * rise - 0.22 * Math.sin(t * 11 + k)
      strap.rotation.z = lean * 0.38 + (idle ? 0.028 : 0.22) * Math.cos(t * 6 + k)
    }
    chest.updateWorldMatrix(true, false)
    cord.mesh.visible = false
    for (let { shoulder, elbow, hand, k } of arms) {
      if (h && k === hooked) {
        tip.set(h.x, h.y, h.z)
        aim.copy(tip)
        chest.worldToLocal(aim)
        aim.sub(shoulder.position).normalize()
        rot.setFromUnitVectors(down, aim)
        shoulder.quaternion.slerp(rot, false ? 1 : 1 - Math.exp(-dt * 32))
        elbow.rotation.x = mix(elbow.rotation.x, 0.075 + 0.25 * compress * (1 - carry * 0.8), core)
        palm.set(0, -0.088, 0)
        hand.localToWorld(palm)
        cord.move(palm, h, g, t)
      } else {
        let trail = k === lastSide ? Math.exp(-airTime * 4) : 0
        let ax = h ? -0.938 + rise * 0.54 + 0.21 * wave : -0.54 + rise * 0.36 + 0.24 * wave + 0.43 * trail
        let az = h ? 1.18 + 0.28 * wave + rise * 0.32 : 1.11 + trail * 0.76 + rise * 0.38 + 0.145 * wave * k
        follow(shoulder, core, idle ? -0.336 - 0.247 * k : ax, 0, k * (idle ? 0.24 : az))
        elbow.rotation.x = mix(
          elbow.rotation.x,
          idle ? 0.71 : h ? 0.53 + 0.44 * compress : 0.316 + 0.25 * trail,
          limbs,
        )
      }
    }
  }
  return { body, pose, cord, locks }
}
