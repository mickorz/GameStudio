import { heritage, waitan } from './waitan.js'
import { finishPass, riverBuildings } from './details.js'
import * as T from 'three'
import { icons, twist, jinR, steps, blade, portal } from './pudong.js'
import { common, uniforms } from '../render/glass.js'
const tau = Math.PI * 2
const vs = `
 varying vec3 pos; varying vec2 vUv; varying float kind;
 attribute float finish;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  pos=p.xyz;vUv=uv;kind=finish;gl_Position=projectionMatrix*viewMatrix*p;
 }`
const fs =
  common +
  `
 varying vec3 pos; varying vec2 vUv; varying float kind;
 void main(){
  vec3 e=pos-cameraPosition;
  float d=length(e);e/=d;
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  if(dot(n,e)>0.)n=-n;
  float k=floor(kind+.5),y=pos.y;
  float fl=k==0.?4.54:(k==1.?3.88:4.44);
  vec2 tile=vec2(vUv.x/(k==1.?1.34:1.64),y/fl),cell=floor(tile),uv=fract(tile);
  float grain=noise21(cell),on=noise21(vec2(floor(cell.x/4.),cell.y));
  float blur=clamp(.00024*d,.009,.31);
  vec2 edge=min(uv,1.-uv);
  float glass=smoothstep(.015-blur,.046+blur,edge.x)*smoothstep(.09-blur,.13+blur,edge.y);
  vec3 ray=reflect(e,n);
  ray.y+=(grain-.5)*.012+(.5-uv.y)*.008;
  vec3 skyCol=sunset(ray);
  float c=dot(ray,normalize(vec3(-.33,.105,-.947)));
  skyCol+=vec3(1.8,.88,.32)*pow(max(0.,c),125.);
  float cityLine=40.+120.*noise21(vec2(floor((vUv.x+ray.x*97.)/34.),2.));
  vec3 city=vec3(.035,.049,.091)+.14*step(.85,noise21(floor((vUv+ray.xy*73.)/vec2(1.6,3.6))));
  float horizon=atan(ray.x,-ray.z)*8.;
  float roof=45.+noise21(vec2(floor(horizon),6.))*56.+noise21(vec2(floor(horizon*2.),4.))*48.;
  float seen=y+ray.y*158.;
  vec2 projected=vec2(horizon*18.+pos.x*.047+pos.z*.073,seen/3.73);
  float lights=noise21(floor(projected));
  city=mix(vec3(.043,.069,.108),vec3(.129,.145,.185),noise21(vec2(floor(horizon*2.),5.)));
  city+=vec3(.32,.203,.13)*smoothstep(.65,.86,lights)*step(.29,fract(projected.y));
  cityLine=mix(roof,cityLine,.16);
  vec3 refl=mix(city,skyCol,smoothstep(cityLine-7.,cityLine+5.,y+ray.y*127.));
  vec3 body=k==1.?vec3(.48,.417,.38):k==2.?vec3(.119,.246,.328):vec3(.162,.224,.317);
  vec3 interior=mix(vec3(.746,.851,1.12),vec3(1.24,.722,.35),step(.47,noise21(cell*vec2(.03,.7))));
  float light=smoothstep(.54,.79,on*.73+grain*.27);
  float mullion=1.-smoothstep(.005,.036+blur,edge.x);
  vec3 panel=body*(.34+.29*grain)+refl*(.45+.35*pow(1.-abs(dot(e,n)),2.));
  panel+=interior*light*(.34+.32*grain)*(.4+.6*smoothstep(.02,.93,uv.y));
  // Inner wall and aluminium pressure bars, including shallow parallax.
  vec2 room=fract(tile+vec2(dot(e.xz,n.zx*vec2(-1.,1.))*.55,e.y*.26));
  float mull=1.-smoothstep(.024,.049+blur,edge.x);
  float ledge=1.-smoothstep(.013,.033+blur,edge.y);
  if(d<410.&&(k<3.||k==10.||k==11.)){
   float blind=step(.775,on)*step(.38+grain*.44,uv.y)*(.58+.22*step(.45,fract(uv.y*23.)));
   float desk=1.-smoothstep(.174,.231,room.y);
   float wallInset=1.-smoothstep(.021,.072,min(room.x,1.-room.x));
   panel*=1.-(.48*desk+.35*wallInset+.34*blind)*(1.-smoothstep(180.,410.,d));
   panel+=interior*light*.41*(1.-smoothstep(.01,.056,abs(room.y-.84)))*step(.17,room.x)*step(room.x,.83);
  }
  vec3 outCol=mix(body*(.34+.19*dot(n,vec3(-.64,.48,.5)))+.24*refl,panel,glass);
  outCol=mix(outCol,vec3(.12,.154,.17)+refl*.21,.59*mull+.25*ledge);
  outCol+=vec3(.18,.202,.22)*(1.-smoothstep(.004,.013+blur,abs(uv.x-.032)))*smoothstep(.17,.9,abs(n.x));
  outCol+=mullion*(.08+.045*grain);
  if(k==0.){
   float mech=abs(fract((y+5.)/67.5)-.5)*67.5;
   outCol=mix(outCol,outCol*.48,smoothstep(27.,30.,mech));
   outCol+=vec3(.37,.78,1.)*exp(-abs(mech-29.)*.94)*.55;
   outCol+=.12*vec3(.42,.64,.91)*smoothstep(.6,.95,fract(vUv.x/106.+y*.00018));
   float seam=abs(fract(vUv.x/318.*3.)-.5)*106.;
   outCol+=vec3(.64,.847,1.)*(.69*exp(-seam*.47)+.22*exp(-seam*.1));
   outCol+=vec3(.055,.14,.23)*smoothstep(435.,632.,y);
   if(y>584.)outCol=mix(outCol,vec3(.13,.287,.545)+.29*refl,.53);
  }else if(k==1.){
   outCol+=vec3(.69,.447,.158)*.16*(1.-glass);
   outCol*=.86+.14*step(.39,fract(vUv.x/5.));
  }else if(k==2.){
   outCol+=vec3(.078,.158,.208)*smoothstep(156.,470.,y);
   outCol+=vec3(.37,.73,1.)*.16*exp(-abs(mod(y,49.)-1.)*.82);
  }else if(k==3.){
   outCol=vec3(.34,.408,.47)*(.55+.25*dot(n,vec3(-.74,.6,.29)))+refl*.32;
  }else if(k==4.){
   float band=step(.76,fract(vUv.y/5.));
   outCol=mix(vec3(.231,.032,.117)+.47*refl+vec3(.63,.071,.24)*(.35+.41*grain),vec3(.038,.05,.117)+light*vec3(.87,.57,.51),band);
   outCol+=vec3(.92,.24,.42)*pow(max(0.,dot(n,normalize(vec3(-.4,.79,.55)))),6.);
   outCol+=vec3(.66,.24,.34)*mullion*.36;
   outCol*=.73+.27*smoothstep(.012,.087+blur,edge.y);
  }else if(k==5.)outCol=vec3(.91,.626,.289)*(.62+.33*dot(n,vec3(-.72,.36,.52)))+.27*refl;
  else if(k==6.)outCol=vec3(.48,1.04,1.52);
  else if(k==7.)outCol=vec3(1.5,1.09,.56);
  else if(k==8.)outCol=vec3(1.4,.098,.219)*(.8+.2*sin(now*4.));
  else if(k==10.){
   outCol=outCol*vec3(.73,.96,1.09)+vec3(.01,.051,.136);
   outCol+=vec3(.13,.3,.43)*pow(.5+.5*cos(vUv.x*.36+.02*y),7.);
  }else if(k==11.){
   outCol=mix(.49*refl+vec3(.022,.162,.21),outCol,.48);
   outCol+=vec3(.19,.32,.4)*(1.-glass)*.56;
  }else if(k==12.){
   vec2 st=vUv*vec2(.19,.47);
   float grooves=smoothstep(.39,.495,abs(fract(st.y)-.5));
   outCol=vec3(.62,.10,.079)*(.94+.22*dot(n,vec3(.3,.77,.65))+.11*noise21(floor(st)));
   outCol+=.14*refl+vec3(.41,.049,.017)*smoothstep(.63,1.,fract(y/3.));
   outCol*=.89+.11*grooves;
  }
  else outCol=vec3(.065,.117,.206)+refl*.37;
  ${finishPass}
  ${heritage}
  float fog=1.-exp(-.00000043*d*d);
  outCol=mix(outCol,mix(vec3(.29,.141,.281),vec3(.746,.26,.37),smoothstep(-.2,.48,e.y)),fog*.82);
  gl_FragColor=vec4(toLinear(outCol),1.);
 }`
function shell() {
  const xyz = [],
    uv = [],
    types = [],
    ix = []
  function quad(a, b, c, d, k, u = 0, v = Math.hypot(b[0] - a[0], b[2] - a[2])) {
    let i = types.length
    xyz.push(...a, ...b, ...c, ...d)
    types.push(k, k, k, k)
    uv.push(u, a[1], v, b[1], v, c[1], u, d[1])
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function section(k, b, t, lower, upper = lower, length = null, cap = true) {
    let n = lower.length,
      u = 0
    for (let j = 0; j < n; j++) {
      let a = lower[j],
        p = lower[(j + 1) % n],
        c = upper[(j + 1) % n],
        d = upper[j]
      let v = u + (length ? length / n : Math.hypot(p[0] - a[0], p[1] - a[1]))
      quad([a[0], b, a[1]], [p[0], b, p[1]], [c[0], t, c[1]], [d[0], t, d[1]], k, u, v)
      u = v
    }
    if (cap) {
      for (let [ring, y] of [
        [lower, b],
        [upper, t],
      ]) {
        let l = ring.map((p) => [p[0], y, p[1]])
        for (let i = 1; i < l.length - 1; i++)
          quad(l[0], l[i], l[i + 1], l[i + 1], k === 12 ? 12 : k === 13 ? 13 : k === 16 ? 16 : 3)
      }
    }
  }
  function circle(r, x = 0, z = 0, n = 32) {
    return Array.from({ length: n }, (_, i) => [
      x + r * Math.cos((i * tau) / n),
      z + r * Math.sin((i * tau) / n),
    ])
  }
  function rect(w, d, x = 0, z = 0) {
    return [
      [x - w, z - d],
      [x + w, z - d],
      [x + w, z + d],
      [x - w, z + d],
    ]
  }
  function rod(k, a, b, r = 0.38, n = 5) {
    let vec = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    let side = new T.Vector3(Math.abs(vec.x) > 0.8 ? 0 : 1, 0, Math.abs(vec.x) > 0.8 ? 1 : 0)
      .cross(vec)
      .normalize()
    let front = vec.clone().cross(side)
    function point(p, i) {
      let t = (tau * i) / n
      return new T.Vector3(...p)
        .addScaledVector(side, r * Math.cos(t))
        .addScaledVector(front, r * Math.sin(t))
        .toArray()
    }
    for (let i = 0; i < n; i++) quad(point(a, i), point(a, i + 1), point(b, i + 1), point(b, i), k)
  }
  function complete() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('finish', new T.Float32BufferAttribute(types, 1))
    geo.setIndex(ix)
    geo.computeBoundingSphere()
    return geo
  }
  return { section, circle, rod, rect, quad, complete }
}
function tower(index) {
  const factory = shell(),
    { section: S, circle: C, rod: R, rect: B, quad: Q, complete } = factory
  if (index >= 8) {
    waitan(index, factory)
    const shape = complete()
    if (icons[index].bank) shape.rotateY(Math.PI / 2)
    return shape
  } else if (index === 0) {
    function ring(y, extra = 0) {
      return Array.from({ length: 72 }, (_, i) => twist(y, (i * tau) / 72).map((t) => t * (1 + extra)))
    }
    let prev = ring(0)
    for (let i = 1; i <= 72; i++) {
      let y = (i * 632) / 72,
        a = ((i - 1) * 632) / 72,
        next = ring(y)
      S(0, a, y, prev, next, 318, i === 72)
      for (let j of [12, 36, 60]) {
        R(19, [prev[j][0], a, prev[j][1]], [next[j][0], y, next[j][1]], 0.64)
      }
      // Three seams and narrow joint covers follow the twist.
      for (let j = 0; j < 72; j += 4) {
        R(19, [prev[j][0], a, prev[j][1]], [next[j][0], y, next[j][1]], 0.105, 4)
      }
      prev = next
    }
    for (let y of [583, 591, 619, 626, 632])
      S(y === 632 ? 6 : 19, y - 0.86, y, ring(y, 0.016), ring(y, 0.016), 318, false)
    S(14, 583, 592, ring(583, 0.011), ring(592, 0.011), 318, false)
    for (let y of [65, 134, 206, 276, 349, 424, 502]) {
      S(14, y, y + 4, ring(y, 0.012), ring(y + 4, 0.012), 318, false)
      for (let dh of [0, 3.85])
        S(19, y + dh, y + dh + 0.45, ring(y + dh, 0.017), ring(y + dh, 0.017), 318, false)
    }
    for (let j = 0; j < 72; j++) {
      const p = ring(605, 0.021)[j],
        q = ring(628, 0.021)[j]
      R(19, [p[0], 605, p[1]], [q[0], 628, q[1]], 0.25)
    }
    for (let y = 33; y < 588; y += 67.5) S(3, y, y + 1.25, ring(y, 0.012), ring(y + 1, 0.012), 318, false)
    // Screen, ventilation slots and three return fins under the upper reveal.
    for (let y = 592; y < 621; y += 4.42)
      S(19, y, y + 0.41, ring(y, 0.013), ring(y + 0.41, 0.013), 318, false)
    for (let j = 0; j < 3; j++) {
      const a = ring(603, 0.03),
        b = ring(627, 0.03)
      let start = 11 + 24 * j,
        end = start + 5
      Q(
        [a[start][0], 603, a[start][1]],
        [a[end][0], 603, a[end][1]],
        [b[end][0], 627, b[end][1]],
        [b[start][0], 627, b[start][1]],
        14,
      )
    }
    S(8, 632, 633, C(1.4, 4))
  } else if (index === 1) {
    function pagoda(r) {
      return [
        [-0.59, -1],
        [0.59, -1],
        [1, -0.59],
        [1, 0.59],
        [0.59, 1],
        [-0.59, 1],
        [-1, 0.59],
        [-1, -0.59],
      ].map(([x, z]) => [x * r, z * r])
    }
    for (let i = 0; i < steps.length - 1; i++) {
      let b = steps[i],
        t = steps[i + 1],
        r = jinR(i),
        p = pagoda(r)
      S(1, b, t, p)
      S(14, t - 4, t - 2, pagoda(r + 0.29), pagoda(r + 0.76))
      S(5, t - 2.2, t - 0.68, pagoda(r + 0.87), pagoda(r + 1.8))
      S(7, t - 0.8, t, pagoda(r + 1.8))
      for (let [x, z] of p) R(i > 11 ? 5 : 19, [x, b, z], [x, t, z], 0.87)
      for (let k of [-1, 1]) {
        for (let j = -2; j <= 2; j++) {
          let v = j * r * 0.175
          if (Math.abs(j) === 2 || j === 0) {
            S(13, b, t - 0.42, B(j === 0 ? 1.38 : 0.78, 1.26, v, k * r))
            S(13, b, t - 0.42, B(1.26, j === 0 ? 1.38 : 0.78, k * r, v))
            for (let s of [-1, 1]) {
              let o = (j === 0 ? 1.2 : 0.57) * s
              R(5, [v + o, b, k * (r + 1.28)], [v + o, t, k * (r + 1.28)], 0.184)
              R(5, [k * (r + 1.28), b, v + o], [k * (r + 1.28), t, v + o], 0.184)
            }
          }
          R(5, [v, b, k * r], [v, t, k * r], 0.45)
          R(5, [k * r, b, v], [k * r, t, v], 0.45)
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      let a = (i * tau) / 8
      R(19, [14 * Math.cos(a), 370, 14 * Math.sin(a)], [3 * Math.cos(a), 399, 3 * Math.sin(a)], 0.49)
      R(5, [8 * Math.cos(a), 383, 8 * Math.sin(a)], [4 * Math.cos(a), 401, 4 * Math.sin(a)], 0.28)
    }
    for (let i = 0; i < steps.length - 1; i++) {
      const b = steps[i],
        t = steps[i + 1],
        r = jinR(i)
      for (let s of [-1, 1])
        for (let u of [-1, 1]) {
          for (let d of [0.46, 0.515]) {
            R(19, [s * (r + 0.23), b, u * d * r], [s * (r + 0.23), t, u * d * r], 0.255)
            R(19, [u * d * r, b, s * (r + 0.23)], [u * d * r, t, s * (r + 0.23)], 0.255)
          }
        }
      S(19, t - 4.85, t - 4.43, pagoda(r + 0.58), pagoda(r + 0.58), null, false)
    }
    S(5, 385, 399, pagoda(12), pagoda(3))
    S(7, 399, 420.5, C(1.38), C(0.47))
    S(8, 419, 420.5, C(1.05))
  } else if (index === 2) {
    function slice(y) {
      let [w, d, r] = blade(y)
      return [
        [-w + r, -d],
        [w - r, -d],
        [w, -d + r],
        [w, d - r],
        [w - r, d],
        [-w + r, d],
        [-w, d - r],
        [-w, -d + r],
      ]
    }
    for (let i = 0; i < 25; i++) {
      let a = i * 17,
        b = a + 17
      S(2, a, b, slice(a), slice(b), 296, i === 24)
      for (let s of [-1, 1])
        for (let z of [-1, 1]) {
          function pt(y) {
            let [w, d, r] = blade(y)
            return [s * w, y, z * (d - r)]
          }
          R(6, pt(a), pt(b), 0.65)
          R(
            3,
            [s * (blade(a)[0] - blade(a)[2]), a, z * blade(a)[1]],
            [s * (blade(b)[0] - blade(b)[2]), b, z * blade(b)[1]],
            0.64,
          )
        }
    }
    for (let s of [-1, 1]) {
      function pier(y) {
        let [w, d] = blade(y),
          q = portal(y)
        return B((w - q) * 0.5, d, s * (w + q) * 0.5)
      }
      S(2, 425, 478, pier(425), pier(478))
      for (let z of [-1, 1]) {
        R(6, [s * 14, 425, z * blade(425)[1]], [s * portal(478), 478, z * blade(478)[1]], 0.71)
        R(6, [s * blade(425)[0], 425, z * blade(425)[1]], [s * 36, 492, z * 7], 0.84)
        R(6, [-36, 492, 7 * z], [36, 492, 7 * z], 0.71)
        R(6, [-27, 478, z * blade(478)[1]], [27, 478, z * blade(478)[1]], 0.77)
        R(6, [-16, 425, z * blade(425)[1]], [16, 425, z * blade(425)[1]], 0.74)
      }
    }
    S(2, 478, 492, B(blade(478)[0], blade(478)[1]), B(36, 7))
    S(6, 490, 492, B(36.45, 7.9))
    for (let z of [-1, 1]) {
      for (let s of [-1, 1]) {
        R(19, [s * 14, 425, z * blade(425)[1]], [s * portal(478), 478, z * blade(478)[1]], 1.18, 7)
        R(19, [s * blade(425)[0], 425, z * blade(425)[1]], [s * 35, 492, z * 7], 0.94, 6)
      }
      for (let y of [425, 478, 480, 488, 491])
        R(y === 480 ? 7 : 19, [-35, y, z * blade(y)[1]], [35, y, z * blade(y)[1]], 0.72, 6)
    }
    for (let y of [101, 204, 301, 400, 421, 484])
      S(
        14,
        y,
        y + 2.33,
        slice(y).map((p) => p.map((x) => x * 1.009)),
        slice(y + 2.33).map((p) => p.map((x) => x * 1.009)),
        296,
        false,
      )
    for (const sign of [-1, 1]) {
      // The diagonal shoulder seam folds towards the lower edge of the sky portal.
      for (let j = 0; j < 28; j++) {
        function chine(k) {
          const y = (425 * k) / 28,
            [w, d, r] = blade(y)
          return [sign * (w - r - 0.4) * (1 - (1.72 * y) / 425), y, sign * (d + 0.12)]
        }
        R(19, chine(j), chine(j + 1), 0.38)
      }
      for (let i = -16; i <= 16; i++)
        R(3, [2 * i, 479, sign * (blade(479)[1] + 0.25)], [2 * i, 491, 7.31 * sign], 0.149, 4)
    }
    for (let s of [-1, 1]) S(8, 491, 492, C(1.05, s * 35))
  } else if (index === 4) {
    // Fluted petal crown, twin concave faces and continuous vertical stainless ribs.
    const petal = (y, s = 0) =>
      Array.from({ length: 56 }, (_, i) => {
        let a = (tau * i) / 56,
          r = 1 - (0.14 * y) / 320 + 0.047 * Math.cos(a * 4 + 0.84)
        return [Math.cos(a) * (33 * r + s), Math.sin(a) * (21 * r + s) + 3.3 * Math.sin(a * 3 + y * 0.013)]
      })
    S(9, 0, 18, B(43, 30))
    S(7, 17, 17.6, B(43.2, 30.2))
    for (let j = 0; j < 28; j++) {
      let y = 18 + 10 * j,
        a = petal(y),
        b = petal(y + 10)
      S(10, y, y + 10, a, b, 172, j === 27)
      for (let k = 0; k < 56; k += 2)
        R(
          k % 14 === 0 ? 19 : 3,
          [a[k][0], y, a[k][1]],
          [b[k][0], y + 10, b[k][1]],
          k % 14 === 0 ? 0.34 : 0.147,
          4,
        )
    }
    let e = petal(298)
    function point(i) {
      let a = (tau * i) / 56
      return [e[i][0] * 1.04, 309.2 + 10.8 * Math.cos(2 * a), e[i][1] * 1.04]
    }
    for (let i = 0; i < 56; i++) {
      let n = (i + 1) % 56,
        U = point(i),
        V = point(n)
      Q([e[i][0], 298, e[i][1]], [e[n][0], 298, e[n][1]], V, U, 10)
      R(6, U, V, 0.36)
      Q(U, V, [V[0] * 0.88, V[1] - 0.48, V[2] * 0.88], [U[0] * 0.88, U[1] - 0.48, U[2] * 0.88], 19)
      for (let k of [0.27, 0.46, 0.67, 0.82])
        R(19, [U[0], 298 + (U[1] - 298) * k, U[2]], [V[0], 298 + (V[1] - 298) * k, V[2]], 0.156, 4)
      R(3, [e[i][0], 298, e[i][1]], U, 0.195)
    }
    for (let y = 20; y < 297; y += 4.37)
      S(19, y, y + 0.325, petal(y, 0.52), petal(y + 0.325, 0.52), 172, false)
    for (let y of [84, 173, 263, 297]) S(6, y, y + 0.52, petal(y, 0.29), petal(y, 0.29), 174, false)
  } else if (index === 5) {
    const face = (w, d, z = 0) => [
      [-w, -d + z],
      [w, -d + z],
      [w, d * 0.57 + z],
      [w * 0.69, d + z],
      [-w * 0.69, d + z],
      [-w, d * 0.57 + z],
    ]
    for (let s of [-1, 1]) {
      for (let j = -4; j < 5; j++) {
        S(19, 0, 26, B(0.64, 2.5, j * 9, s * 39))
        S(19, 0, 26, B(2.5, 0.64, s * 43, j * 8.5))
      }
      for (let j = 0; j < 3; j++) {
        R(19, [s * (18 + j * 0.75), 26, 24.1], [s * (18 + j * 0.75), 263, 23.7], 0.59)
        R(19, [s * 27.7, 28, 13], [s * 27.7, 244, 13], 0.68)
      }
      R(19, [s * 25, 251, 13], [s * 18, 312, -9], 1.42)
      R(19, [s * 18, 311, -9], [0, 275, -9], 1.03)
    }
    for (let s of [-1, 1]) {
      for (let x of [3.2, 5.3, 8.2]) {
        R(16, [x * s, 26, 24.41], [x * s, 283, 14.98], 0.63)
      }
      S(19, 1, 32, B(1.6, 3.65, s * 24, 38.1))
      R(19, [s * 24, 32, 38.1], [0, 36.5, 38.1], 1.69, 6)
      for (let x of [29, 34, 39]) S(22, 1, 25, B(1.97, 0.73, s * x, 38.1))
    }
    for (let y of [6, 17, 23]) S(8, y, y + 0.44, B(42.8, 39.2))
    S(2, 0, 26, B(42.5, 38.5))
    S(7, 25.2, 26, B(42.6, 38.6))
    S(11, 26, 252, face(28.5, 24))
    for (let i = 0; i < 5; i++) {
      let h = 252 + i * 7,
        f = face(28.5 - i * 0.9, 24 - 2 * i, -2 * i)
      S(11, h, h + 7, f)
      S(7, h + 6.32, h + 7, face(28.8 - i * 0.9, 24.25 - 2 * i, -2 * i))
    }
    for (let s of [-1, 1]) {
      for (let i = 0; i <= 7; i++)
        R(i === 7 ? 7 : 3, [s * i * 2.65, 26, 24.1], [s * i * 2.65, 252, 24.1], i === 7 ? 0.6 : 0.175)
      R(3, [s * 18, 282, -9], [s * 18, 333, -9], 0.83)
      R(7, [s * 18, 287, -8.26], [s * 18, 331, -8.26], 0.32)
      R(8, [s * 18, 331, -9], [s * 18, 333, -9], 1)
      R(5, [s * 25, 252, 13], [s * 18, 314, -9], 0.82)
      R(5, [s * 18, 314, -9], [0, 272, -9], 0.65)
    }
    for (let k = 0; k < 4; k++) S(3, 61 + 56 * k, 63 + 56 * k, face(28.8, 24.4))
  } else if (index === 6 || index === 7) {
    riverBuildings(index, factory)
  } else {
    for (let i = 0; i < 3; i++) {
      let a = (tau * i) / 3,
        x = Math.cos(a),
        z = Math.sin(a)
      R(16, [12 * x, 0, 12 * z], [12 * x, 290, 12 * z], 4.6, 14)
      R(16, [56 * x, 0, 56 * z], [10 * x, 77, 10 * z], 4.4, 14)
      R(19, [16.55 * x, 0, 16.55 * z], [16.55 * x, 279, 16.55 * z], 0.61)
    }
    for (let i = 0; i < 5; i++) {
      let y = 123 + i * 25
      S(14, y, y + 5.4, C(12.8))
      S(16, y - 0.48, y + 0.45, C(13.27))
      S(19, y + 5.2, y + 5.93, C(13.2))
      S(6, y + 1, y + 1.36, C(13.34))
    }
    S(3, 280, 435, C(5.6), C(1.2))
    for (let i = 0; i < 12; i++) S(i % 2 === 0 ? 16 : 14, 382 + 7 * i, 389 + 7 * i, C(3.4 - i * 0.18))
    S(8, 466, 468, C(1.7))
    // Open truss between the Pearl's three concrete shafts, lit observation pods.
    for (let k = 0; k < 3; k++) {
      const pt = (j, y) => [12 * Math.cos((tau * j) / 3), y, 12 * Math.sin((tau * j) / 3)]
      for (let j = 0; j < 5; j++) {
        let y = 128.5 + j * 25
        R(19, pt(k, y), pt(k + 1, y + 19.6), 0.45)
        R(19, pt(k + 1, y), pt(k, y + 19.6), 0.34)
        R(5, pt(k, y), pt(k + 1, y), 0.37)
      }
      const x = Math.cos((k * tau) / 3) * 38,
        z = Math.sin((k * tau) / 3) * 38
      for (let j = 0; j < 8; j++) {
        const ring = (i) => C(8.4 * Math.max(0.01, Math.sin((i * Math.PI) / 8)), x, z, 20)
        S(
          16,
          31 - 8.4 * Math.cos((j * Math.PI) / 8),
          31 - 8.4 * Math.cos(((j + 1) * Math.PI) / 8),
          ring(j),
          ring(j + 1),
          null,
          false,
        )
      }
      S(7, 29.6, 30.3, C(8.67, x, z, 20))
    }
    for (let [y, r] of [
      [92, 25],
      [268, 22.5],
      [350, 8],
    ]) {
      let dome = (i) => C(r * Math.max(0.018, Math.sin((Math.PI * i) / 24)), 0, 0, 48)
      for (let i = 1; i <= 24; i++)
        S(
          i < 10 || i > 21 ? 16 : 15,
          y - r * Math.cos((Math.PI * (i - 1)) / 24),
          y - r * Math.cos((Math.PI * i) / 24),
          dome(i - 1),
          dome(i),
          r * 6.28,
          false,
        )
      for (let k of [-1, 1]) S(7, y + k * 2.65, y + k * 2.65 + 0.74, C(r + 0.12))
      S(9, y - 2, y + 2, C(r + 0.25))
      for (let j = 0; j < 2; j++) {
        S(19, y - r * 0.56 + j * 0.9, y - r * 0.56 + j * 0.9 + 0.38, C(r * 0.88))
      }
      for (let j = 0; j < 48; j++) {
        let a = (j * tau) / 48,
          dx = Math.cos(a),
          dz = Math.sin(a)
        R(19, [dx * (r + 0.29), y - 2, dz * (r + 0.29)], [dx * (r + 0.29), y + 2, dz * (r + 0.29)], 0.128, 4)
      }
      S(14, y + r * 0.85, y + r * 0.89, C(0.58 * r))
      S(16, y - 0.38 * r, y - 0.28 * r, C(0.97 * r))
      S(7, y - 0.286 * r, y - 0.28 * r + 0.26, C(0.99 * r))
    }
  }
  const shape = complete()
  if (index === 0) {
    // An asymmetric parapet and inner reveal replace the flat cap.
    const p = shape.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 584) p.setY(i, y - ((y - 584) / 48) * Math.max(0, 9 - 0.262 * p.getX(i) + 0.117 * p.getZ(i)))
    }
    shape.computeBoundingSphere()
  }
  return shape
}
export function skyline(scene) {
  const material = new T.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: fs,
    side: T.DoubleSide,
    uniforms,
  })
  for (let m of icons) {
    let o = new T.Mesh(tower(m.key), material)
    o.name = m.name
    o.position.set(m.x, 0, m.z)
    scene.add(o)
  }
}
