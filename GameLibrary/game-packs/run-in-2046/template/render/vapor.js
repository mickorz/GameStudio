import * as T from 'three'
import { point, level } from '../core/course.js'
// One tileable 3D density texture, four octaves of smoothed noise. No image planes.
function density() {
  const N = 64,
    data = new Uint8ClampedArray(N ** 3)
  let seed = 9046
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const k = (x, y, z) => (x & 63) + ((y & 63) << 6) + ((z & 63) << 12)
  const a = Float32Array.from(data, random),
    smooth = (t) => t * t * (3 - 2 * t)
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let f = 0
        for (let d = 8; d >= 1; d /= 2) {
          let i = x - (x % d),
            j = y - (y % d),
            l = z - (z % d)
          let u = smooth((x % d) / d),
            v = smooth((y % d) / d),
            w = smooth((z % d) / d)
          const row = (b, h) => (1 - u) * a[k(i, b, h)] + u * a[k(i + d, b, h)]
          const layer = (h) => (1 - v) * row(j, h) + v * row(j + d, h)
          f += ((1 - w) * layer(l) + w * layer(l + d) - 0.5) * Math.pow(d, 0.69)
        }
        data[k(x, y, z)] = 128 + 46 * f
      }
  const t = new T.Data3DTexture(new Uint8Array(data.buffer), N, N, N)
  t.format = T.RedFormat
  t.minFilter = t.magFilter = T.LinearFilter
  t.wrapR = t.wrapS = t.wrapT = T.RepeatWrapping
  t.needsUpdate = true
  return t
}
let field
export function vapor(scene, u) {
  field ??= density()
  const mat = new T.ShaderMaterial({
    uniforms: { ...u, field: { value: field } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
 varying vec3 p,center;
 void main(){
  p=(instanceMatrix*vec4(position,1.)).xyz;center=instanceMatrix[3].xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `
 uniform highp sampler3D field;
 varying vec3 p,center;
 uniform vec3 keyDir,zenith,horizon,mist,keyTint;
 uniform float night,poster,clock,economy;
 float mass(vec3 q){
  vec3 r=(q-center)/vec3(19.,7.,10.);
  float f=texture(field,q*.039+vec3(clock*.004,0.,.024)).r;
  f+=.21*(texture(field,q*.127-vec3(.0,.001*clock,.0)).r-.5);
  float shape=max(dot(r,r),-r.y*1.44);
  return smoothstep(.385,.697,f+.135-.43*shape)*(1.-smoothstep(.77,1.,shape));
 }
 void main(){
  vec3 d=normalize(p-cameraPosition),end=(center+sign(d)*vec3(19.,7.,10.)-p)/(d+vec3(.000001));
  float len=min(end.x,min(end.y,end.z));
  float eye=distance(cameraPosition,p);
  if(eye>167.||len<.01)discard;
  float stepSize=len/(economy>.5?7.:15.);
  float trans=1.;vec3 sum=vec3(0.);
  vec3 q=p+d*(stepSize*.46);
  for(int i=0;i<15;i++){
   float f=mass(q);
   if(f>.01){
    float opacity=1.-exp(-f*.65*stepSize);
    float sun=clamp(1.-mass(q+keyDir*2.4)*1.18,0.,1.);
    float up=smoothstep(-5.,6.,q.y-center.y);
    vec3 base=mix(zenith*.33+mist*.45,horizon*.74+keyTint*.66,.20*sun+.49*up+.31*sun*up);
    base+=keyTint*sun*sun*.29;
    sum+=trans*opacity*base;trans*=1.-opacity;
   }
   if(trans<.025||(economy>.5&&i==6))break;
   q+=d*stepSize;
  }
  if(trans>.994)discard;
  vec3 cloud=mix(sum/(1.-trans),mist*.68+horizon*.32,smoothstep(36.,158.,eye)*.66);
  if(poster>.5)cloud=vec3(.024,.36,1.);
  gl_FragColor=vec4(cloud*(1.-night*.39),(1.-trans)*(1.-smoothstep(115.,167.,eye)));
 }`,
  })
  const n = 18,
    o = new T.InstancedMesh(new T.BoxGeometry(38, 14, 20), mat, n)
  for (let i = 0; i < n; i++) {
    const s = (n - i) * 37 + 1
    o.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(
        ...point(s, ((i % 3) - 1) * 15 + 9 * Math.cos(31 * i), level(s) + 18.6 + 2.42 * Math.cos(17 * i)),
      ),
    )
  }
  o.renderOrder = -1
  scene.add(o)
}
