import * as T from 'three'
import { clock } from './glass.js'
// A quarter-resolution bloom pass. Linear values, one final sRGB conversion.
export function film(renderer) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const main = new T.WebGLRenderTarget(8, 8, { depthBuffer: true, stencilBuffer: false })
  const shine = new T.WebGLRenderTarget(8, 8, { depthBuffer: false })
  const uniforms = {
    frame: { value: main.texture },
    halo: { value: shine.texture },
    texel: { value: new T.Vector2() },
  }
  const vertexShader = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const down = new T.ShaderMaterial({
    uniforms: { frame: uniforms.frame, texel: uniforms.texel },
    vertexShader,
    fragmentShader: `
 varying vec2 q;uniform sampler2D frame;uniform vec2 texel;
 vec3 lamp(vec2 a){vec3 c=texture2D(frame,q+texel*a).rgb;
 return c*smoothstep(.17,.65,max(max(c.r,c.g),c.b));}
 void main(){vec3 c=lamp(vec2(-1.,-1.))+lamp(vec2(1.,1.))+lamp(vec2(-1.,1.))+lamp(vec2(1.,-1.));gl_FragColor=vec4(c*.25,1.);}`,
  })
  const blend = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
 varying vec2 q;uniform sampler2D frame,halo;uniform vec2 texel;
 vec3 glow(vec2 a){return texture2D(halo,q+texel*a).rgb;}
 void main(){
  vec3 col=texture2D(frame,q).rgb;
  vec3 bloom=glow(vec2(0.))*.29;
  bloom+=(glow(vec2(4.,0.))+glow(vec2(-4.,0.))+glow(vec2(0.,4.))+glow(vec2(0.,-4.)))*.119;
  bloom+=(glow(vec2(-9.,9.))+glow(vec2(9.,-9.))+glow(vec2(9.,9.))+glow(vec2(-9.,-9.)))*.061;
  col+=bloom*.48;
  vec2 e=q-.5;
  col*=1.068-.48*dot(e,e);
  col=pow(max(col,vec3(0.)),vec3(.454545));
  col+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.015;
  gl_FragColor=vec4(col,1.);
 }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), down)
  scene.add(quad)
  const sz = new T.Vector2()
  function warmup() {
    quad.material = down
    let glow = renderer.compileAsync(scene, camera)
    quad.material = blend
    let final = renderer.compileAsync(scene, camera)
    return Promise.all([glow, final])
  }
  function present(city, cam) {
    renderer.getDrawingBufferSize(sz)
    if (sz.x !== main.width || sz.y !== main.height) {
      main.setSize(sz.x, sz.y)
      shine.setSize(Math.ceil(sz.x / 4), Math.ceil(sz.y / 4))
      uniforms.texel.value.set(1 / sz.x, 1 / sz.y)
    }
    renderer.setRenderTarget(main)
    renderer.render(city, cam)
    quad.material = down
    renderer.setRenderTarget(shine)
    renderer.render(scene, camera)
    quad.material = blend
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }
  return Object.assign(present, { warmup })
}
function signAtlas() {
  let a = document.createElement('canvas')
  a.width = 1024
  a.height = 1024
  let g = a.getContext('2d')
  const types = [
    '星 海',
    'ARC / 07',
    '霓 川',
    '暮 色',
    'M E T R O',
    'ORBIT',
    '映 画',
    '天 际',
    'NOVA',
    '東 岸',
    '深 夜',
    '弦 月',
    'LUMEN',
    '潮 汐',
    '港 湾',
    'A E R O',
  ]
  for (let [k, text] of types.entries()) {
    let x = (k % 2) * 512,
      y = Math.floor(k / 2) * 128,
      ink = ['#e33976', '#43ecff', '#ff433c', '#ff9654', '#5f8cff', '#ea87ff'][k % 6]
    g.fillStyle = '#111425'
    g.fillRect(x, y, 512, 128)
    g.strokeStyle = ink
    g.shadowColor = ink
    g.shadowBlur = 14
    g.lineWidth = 3
    g.strokeRect(x + 7, y + 6, 498, 116)
    g.font = '900 72px Arial, Microsoft YaHei, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    g.fillText(text, x + 256, y + 64, 470)
    g.shadowBlur = 21
    g.fillText(text, x + 256, y + 64, 470)
    g.fillStyle = '#ffeae6'
    g.shadowBlur = 0
    g.lineWidth = 1.75
    g.strokeStyle = '#fff1dc'
    g.strokeText(text, x + 256, y + 64, 470)
  }
  let map = new T.CanvasTexture(a)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return map
}
export function lighting(scene) {
  const geo = new T.PlaneGeometry(1, 1),
    mtx = new T.Matrix4(),
    map = signAtlas()
  const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
    float k=mod(floor(abs(instanceMatrix[3].x*1.47+instanceMatrix[3].z*2.97)),16.);
    vMapUv=vec2((mod(k,2.)+uv.x)*.5,(7.-floor(k/2.)+uv.y)*.125);`,
    )
  }
  let logos = new T.InstancedMesh(geo, mat, 320),
    luminous = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 6400)
  logos.frustumCulled = luminous.frustumCulled = false
  scene.add(logos, luminous)
  let c = new T.Color()
  function tube(x, y, z, w, h, d, tint) {
    if (luminous.count >= 6400) return
    luminous.setMatrixAt(luminous.count, mtx.makeScale(w, h, d).setPosition(x, y, z))
    luminous.setColorAt(luminous.count++, c.set(tint))
  }
  function sign(x, y, z, w, h, side, k) {
    if (logos.count >= 320) return
    mtx.makeRotationY(side === 0 ? 0 : side === 1 ? Math.PI / 2 : side === 2 ? Math.PI : -Math.PI / 2)
    mtx.scale(new T.Vector3(w, h, 1))
    mtx.setPosition(x, y, z)
    logos.setMatrixAt(logos.count++, mtx)
  }
  return {
    start() {
      logos.count = luminous.count = 0
    },
    tube,
    sign,
    end() {
      for (let o of [logos, luminous]) {
        o.instanceMatrix.needsUpdate = true
        if (o.instanceColor) o.instanceColor.needsUpdate = true
      }
    },
  }
}
