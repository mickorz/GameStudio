// Sun-space depth, local deck reflection and a screen-space contact / glow pass.
// All colour shaders here output display-referred values. Only the final pass goes to screen.
import * as T from 'three'
import { grades } from './grade.js'
import { wetUniforms, paneCamera, steps } from './reflectors.js'
import { point, level, ease, yaw } from '../core/course.js'
const v = (...p) => new T.Vector3(...p),
  uni = (value) => ({ value })
export function optics(renderer, whitebox) {
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(
    debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
  )
  const mobile = matchMedia('(pointer:coarse)').matches,
    forceLite = software || new URLSearchParams(location.search).has('lite') || whitebox
  let lite = forceLite,
    slow = 0,
    frames = 0,
    w = 0,
    h = 0
  const rt = (n, samples = 0) =>
    new T.WebGLRenderTarget(n, n, { depthTexture: new T.DepthTexture(n, n), samples })
  const size = software ? 384 : mobile || lite ? 1024 : 2048
  const sunRT = rt(size),
    stage = rt(16, mobile || lite ? 0 : 4)
  stage.texture.colorSpace = T.NoColorSpace
  const hdr = !mobile && renderer.extensions.has('EXT_color_buffer_float')
  const reflection = new T.WebGLRenderTarget(16, 16, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  reflection.texture.colorSpace = T.NoColorSpace
  const sun = new T.OrthographicCamera(-27, 27, 27, -27, 0.5, 158),
    mirror = new T.PerspectiveCamera()
  const zmat = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  const u = {
    ...wetUniforms(),
    poster: uni(0),
    lamps: uni(Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0))),
    rgb: uni(Array.from({ length: 8 }, () => v())),
    lightVP: uni(new T.Matrix4()),
    shadowZ: uni(sunRT.depthTexture),
    keyDir: uni(v(-0.83, 1, -0.47).normalize()),
    shadowSize: uni(1 / size),
    mirrorVP: uni(new T.Matrix4()),
    reflectionMap: uni(null),
    under: uni(0),
    economy: uni(+lite),
    clock: uni(0),
    amber: uni(0),
    dusk: uni(0),
    night: uni(0),
    mist: uni(v()),
    zenith: uni(v()),
    horizon: uni(v()),
    fill: uni(v()),
    keyTint: uni(v()),
    cut: uni(0),
    base: uni(0),
  }
  u.software = { value: +software }
  const reflectGlass = paneCamera(renderer, u, mobile)
  const glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const copy = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const pass = (uniforms, shader) =>
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'varying vec2 st;uniform sampler2D sceneMap;uniform vec2 px;' + shader,
      }),
    )
  const U = {
    look: uni(grades()),
    zone: uni(0),
    smoothEdges: uni(stage.samples === 0 ? 1 : 0),
    sceneMap: uni(stage.texture),
    px: uni(new T.Vector2()),
    depth: uni(stage.depthTexture),
    bloom: uni(glow.texture),
    economy: u.economy,
    night: u.night,
  }
  const extract = pass(
    U,
    `
 vec3 bright(vec2 a){vec3 c=texture2D(sceneMap,a).rgb;return c*smoothstep(.71,1.,max(c.g,max(c.r,c.b)))*smoothstep(.32,.83,dot(c,vec3(.3,.5,.2)));}
 void main(){
 vec2 p=px*1.5;
 gl_FragColor=vec4(.25*(bright(st-p)+bright(st+p)+bright(st+vec2(p.x,-p.y))+bright(st+vec2(-p.x,p.y))),1.);
 }`,
  )
  const composite = pass(
    U,
    `
 uniform sampler2D depth,bloom,look;
 uniform float zone;
 vec3 grade(vec3 c,float k){
  vec3 a=clamp(c,0.,1.)*31.;
  vec2 u=(a.xy+vec2(32.*floor(a.z),k*32.)+.5)/vec2(1024.,128.);
  return mix(texture2D(look,u).rgb,texture2D(look,u+vec2(.03125,0.)).rgb,fract(a.z));
 }uniform float economy,night,smoothEdges;
 float zAt(vec2 a){return .065/(1.-texture2D(depth,a).x*.999891667);}
 float occlude(float z,vec2 d){
 float a=z-zAt(st+d),b=z-zAt(st-d);
 float f=max(z*.046,.15);
 return smoothstep(.006*f,.29*f,min(a,b)+.51*abs(a-b))*(1.-smoothstep(f,3.6*f,max(abs(a),abs(b))));
 }
 void main(){
 vec3 c=texture2D(sceneMap,st).rgb;
 // In the single-sample path, blend subpixels along high-contrast edges only.
 if(smoothEdges>.5){
  vec3 lum=vec3(.299,.587,.114);
  vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
  float w=dot(texture2D(sceneMap,st-dx).rgb,lum),e=dot(texture2D(sceneMap,st+dx).rgb,lum);
  float n=dot(texture2D(sceneMap,st-dy).rgb,lum),s=dot(texture2D(sceneMap,st+dy).rgb,lum);
  vec2 tangent=vec2(s-n,w-e);
  float edge=length(tangent);
  if(edge>.09){
   vec2 d=px*tangent*(.79/edge);
   vec3 along=.5*(texture2D(sceneMap,st-d).rgb+texture2D(sceneMap,st+d).rgb);
   float diag=abs(tangent.x*tangent.y)/(edge*edge);
   c=mix(c,along,smoothstep(.09,.34,edge)*(.22+diag*.98));
  }
 }
 if(economy<.5){
 float z=zAt(st);
 if(z<54.){
 vec2 r=px*clamp(52./z,2.,11.);
 float a=occlude(z,r*vec2(.38,0))+occlude(z,r*vec2(0,.38))+occlude(z,r*vec2(.78,.78))+occlude(z,r*vec2(.78,-.78));
 c*=1.-.077*a*(1.-smoothstep(20.,54.,z));
 }
 }
 vec3 g=vec3(0.);
 for(int i=0;i<8;i++){
 float a=float(i)*.785398;
 vec2 t=vec2(cos(a),sin(a))*px;
 g+=texture2D(bloom,st+t*6.).rgb+texture2D(bloom,st+t*16.).rgb*.68+texture2D(bloom,st+t*34.).rgb*.45;
 }
 c+=g*(.006+night*.017)*(1.-.55*c);
 float j=floor(zone);
 c=mix(grade(c,j),grade(c,min(j+1.,3.)),fract(zone));
 // Fine ink only on real depth discontinuities. Preserve lit faces and distant silhouettes.
 float center=zAt(st);
 if(center<95.){
  vec2 stepPx=px*clamp(.00131/px.y,.92,1.84);
  float x=zAt(st+vec2(stepPx.x,0.)),y=zAt(st+vec2(0.,stepPx.y));
  float a=zAt(st-vec2(stepPx.x,0.)),b=zAt(st-vec2(0.,stepPx.y));
  float jump=max(abs(x+a-2.*center),abs(y+b-2.*center))/center;
  float line=smoothstep(.018,.081,jump)*(1.-smoothstep(37.,95.,center));
  c=mix(c,vec3(.017,.026,.064),line*.715*(1.-.61*smoothstep(.68,.995,max(c.r,c.g))));
 }
 c*=1.-.34*dot(st-.5,st-.5);
 gl_FragColor=vec4(c,1.);
 }`,
  )
  function light(s) {
    const a = ease(104, 155, s),
      b = ease(255, 310, s),
      c = ease(395, 452, s)
    U.zone.value = a + b + c
    u.amber.value = a - b
    u.dusk.value = b - c
    u.night.value = c
    const blend = (p, x, y, z, t) =>
      u[p].value
        .fromArray(x)
        .lerp(v(...y), a)
        .lerp(v(...z), b)
        .lerp(v(...t), c)
    blend('mist', [0.27, 0.546, 0.681], [0.68, 0.468, 0.329], [0.255, 0.564, 0.589], [0.268, 0.282, 0.47])
    blend(
      'horizon',
      [0.465, 0.799, 0.903],
      [0.956, 0.707, 0.481],
      [0.59, 0.804, 0.788],
      [0.714, 0.426, 0.516],
    )
    blend('zenith', [0.052, 0.343, 0.627], [0.065, 0.298, 0.54], [0.054, 0.337, 0.516], [0.067, 0.064, 0.235])
    blend('fill', [0.358, 0.494, 0.597], [0.389, 0.443, 0.563], [0.377, 0.48, 0.571], [0.321, 0.336, 0.516])
    blend(
      'keyTint',
      [0.809, 0.648, 0.375],
      [0.927, 0.456, 0.134],
      [0.824, 0.603, 0.429],
      [0.247, 0.405, 0.529],
    )
    blend('keyDir', [-0.86, 1, -0.58], [-0.96, 0.63, -0.94], [0.94, 0.49, -0.78], [0.45, 1, -0.51])
    u.keyDir.value.normalize()
  }
  function resize() {
    const sz = renderer.getDrawingBufferSize(new T.Vector2())
    w = sz.x
    h = sz.y
    stage.setSize(w, h)
    glow.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    const ratio = mobile ? 0.46 : 0.64
    reflection.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio))
    U.px.value.set(1 / w, 1 / h)
  }
  function render(scene, cam, s, dt, base, cut, time, menu, r) {
    light(s)
    u.base.value = base
    u.clock.value = time
    if (!w) resize()
    if (whitebox || software) {
      u.cut.value = cut
      renderer.render(scene, cam)
      return
    }
    if (dt > 0 && dt <= 0.08 && frames++ > 45 && !lite) {
      slow = Math.max(0, slow + (dt > 0.035 ? 1 : -0.32))
      if (slow > 24) {
        lite = true
        u.economy.value = 1
        renderer.setPixelRatio(renderer.getPixelRatio() * 0.8)
        resize()
      }
    }
    u.cut.value = 0
    // Stabilise the light frustum on a texel grid. Use the character's skinned meshes as casters.
    const aim = v(...point(s + (menu ? -9 : 11), 0, level(s) + 1))
    sun.position.copy(aim).addScaledVector(u.keyDir.value, 77)
    sun.lookAt(aim)
    sun.updateMatrixWorld()
    const shift = v(0, 0, 0).applyMatrix4(sun.matrixWorldInverse),
      q = 54 / size
    sun.translateX(shift.x - Math.round(shift.x / q) * q)
    sun.translateY(shift.y - Math.round(shift.y / q) * q)
    sun.updateMatrixWorld()
    u.lightVP.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)
    sun.layers.set(1)
    scene.overrideMaterial = zmat
    renderer.setRenderTarget(sunRT)
    renderer.render(scene, sun)
    scene.overrideMaterial = null
    steps(u, r, time)
    u.mirrorReady.value = 0
    u.paneMix.value = 0
    // A tangent plane follows the longitudinal ramp. Use the local centre-line
    // speed to account for the difference in radius between inside and outside lanes.
    const a = yaw(s),
      side = r.side,
      span = 1.35
    const along = (d) => v(...point(d, r.t.center(d, side), r.t.floor(d, side)))
    const delta = along(s + span).sub(along(s - span))
    const n = v(Math.cos(a), 0, Math.sin(a)).cross(delta).normalize()
    const ground = v(...point(s, r.x, base + 0.02))
    u.deckPlane.value.set(n.x, n.y, n.z, -ground.dot(n))
    const distance = v().subVectors(cam.position, ground).dot(n)
    if (!lite && distance > 0.01) {
      mirror.position.copy(cam.position).addScaledVector(n, -2 * distance)
      const dir = cam.getWorldDirection(v()).reflect(n)
      mirror.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(n)
      mirror.lookAt(dir.add(mirror.position))
      mirror.projectionMatrix.copy(cam.projectionMatrix)
      mirror.updateMatrixWorld()
      u.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      u.under.value = 1
      u.reflectionMap.value = null
      renderer.setRenderTarget(reflection)
      renderer.render(scene, mirror)
      u.under.value = 0
      u.reflectionMap.value = reflection.texture
      reflectGlass(scene, cam, s)
      u.mirrorReady.value = 1
    }
    u.cut.value = cut
    renderer.setRenderTarget(stage)
    renderer.render(scene, cam)
    renderer.setRenderTarget(glow)
    renderer.render(extract, copy)
    renderer.setRenderTarget(null)
    renderer.render(composite, copy)
  }
  return { u, render, resize, software }
}
