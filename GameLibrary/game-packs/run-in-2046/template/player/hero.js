import * as T from 'three'
import { paceScale } from '../core/course.js'
import { stride, scale, shoeProfile, stepPose, grip } from './stride.js'
import { landingPose } from './landing.js'
import { character } from './rig.js'
import { clamp, ease, mix } from '../core/course.js'
const PI = Math.PI
export function robot(u) {
  const group = new T.Group(),
    model = new T.Group()
  const mat = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `
 #include <skinning_pars_vertex>
 attribute vec3 lit,halfTone,shade; varying vec3 a,b,c,n,world;
 void main(){
 vec3 transformed=position;vec3 objectNormal=normal;
 #include <skinbase_vertex>
 #include <skinning_vertex>
 #include <skinnormal_vertex>
 world=(modelMatrix*vec4(transformed,1.)).xyz;a=lit;b=halfTone;c=shade;n=normalMatrix*objectNormal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
 }`,
    fragmentShader: `
 varying vec3 a,b,c,n,world;uniform mat4 lightVP;uniform sampler2D shadowZ;uniform vec3 keyDir,fill,keyTint;uniform vec4 tube[10];uniform vec3 radiance[10];uniform vec4 lamps[8];uniform vec3 rgb[8];uniform float amber,dusk,night,whitebox;
 void main(){
 vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec3 sun=normalize(mat3(viewMatrix)*keyDir);
 vec3 L=normalize(mix(vec3(-.55,.78,.66),sun,.43));
 float f=dot(N,L);
 vec3 color=mix(c*.89+b*.11,b,smoothstep(-.47,-.42,f));
 color=mix(color,a,smoothstep(.05,.105,f));
 float q=dot(N,normalize(L+vec3(0,0,1)));
 color+=vec3(.051,.096,.136)*smoothstep(.945,.984,q);
 color+=vec3(.23,.28,.27)*smoothstep(.7,.85,1.-abs(N.z))*max(0.,-N.x*.7+N.y*.49);
 vec3 proj=(lightVP*vec4(world+.065*keyDir,1.)).xyz*.5+.5;
 float vis=whitebox>.5?1.:step(proj.z-.00028,texture2D(shadowZ,proj.xy).r);
 color*=vec3(.65)+.38*fill+.27*keyTint*vis;
 float rim=smoothstep(.5,.9,1.-abs(N.z));
 vec3 warm=mix(vec3(.99,.53,.187),vec3(.98,.35,.272),dusk);
 color+=rim*(.26+.15*max(.0,dot(N,sun)))*warm*(amber+dusk);
 color+=mix(vec3(.94,.13,.41),vec3(.142,.63,.99),smoothstep(-.245,.245,N.x))*night*rim*.57;
 color+=vec3(.08,.104,.13)*max(.0,-N.y)*(.49+.51*night);
 for(int i=0;i<8;i++){
  vec3 q=lamps[i].xyz-world;float d=length(q);
  if(d<lamps[i].w)color+=rgb[i]*pow(1.-d/lamps[i].w,2.)*(.15+.39*max(0.,dot(N,normalize(mat3(viewMatrix)*q))));
 }
 for(int i=0;i<10;i++){
  vec3 delta=tube[i].xyz-world;
  float q=dot(delta,delta);
  if(tube[i].w>.0&&q<24.){
   float edge=max(0.,dot(N,normalize(mat3(viewMatrix)*delta)));
   float strength=1.-q/24.;
   color+=radiance[i]*edge*strength*strength*(.044+.33*rim);
  }
 }
 float cloth=smoothstep(.22,.59,a.r-a.b);
 color*=mix(vec3(1.),vec3(1.04,.925,.78),cloth);
 float peak=max(color.r,max(color.g,color.b));
 if(peak>1.)color*=(1.+.12*(1.-exp(-6.*(peak-1.))))/peak;
 gl_FragColor=vec4(color,1.);
 }`,
  })
  const b = character(model, mat, null)
  for (const part of model.children) part.layers.enable(1)
  model.scale.setScalar(scale)
  group.add(model)
  const shoe = shoeProfile(model),
    hands = grip(model, b),
    landPose = landingPose(b)
  function pose(r, time, portrait = false) {
    let { act, s, phase: p, side, tilt } = r,
      fall = r.mode === 'out',
      land = 1 - ease(0, 3, s - r.land)
    const beat = (s * 2 * PI) / stride,
      sw = Math.cos(beat + 0.28),
      arc = Math.sin(PI * p),
      armed = act === 'bar' || act === 'zip'
    const slope = Math.atan((r.t.floor(s + 0.16, side) - r.t.floor(s - 0.16, side)) / 0.32)
    const touch = (s / stride) % 0.5
    const pelvis =
      touch < 0.094
        ? 359 - 17 * ease(0, 0.094, touch)
        : touch < 0.329
          ? 342 + 68 * ease(0.094, 0.329, touch)
          : 410 - 51 * ease(0.329, 0.5, touch)
    const latch =
      act === 'bar'
        ? ease(0.23, 0.43, p) * (1 - ease(0.57, 0.74, p))
        : act === 'zip'
          ? ease(0, 0.075, p) * (1 - ease(0.84, 0.964, p)) * (1 - ease(0, 0.94, r.kick ? s - r.kickAt : 0))
          : 0
    const release = r.release || 0,
      push = act === 'wall' ? ease(0.76, 0.97, p) : 0
    let flip = 0,
      lean = 0.27,
      roll = tilt * 0.23,
      height =
        (pelvis - 412 + Math.min(0, slope) * 112 * (1 - ease(0, 0.092, touch) + ease(0.4, 0.5, touch))) *
        scale,
      turn = tilt * -0.27
    if (act === 'wall') {
      roll = -side * (0.73 - 0.68 * push)
      lean = 0.23
      height = -0.16 * (1 - push)
    }
    if (act === 'jump') {
      lean = 0.24 + 0.2 * arc
      height = 0.03
    }
    if (act === 'slide') {
      height = -0.61
      lean = -0.85
      roll = -0.26
      turn = 0.38
    }
    if (act === 'spring') {
      flip = PI * 2 * ease(0.11, 0.9, p)
      roll = 0.3 * arc
    }
    if (act === 'bar') {
      height = -0.021
      lean = 0.07
      flip = -0.51 * Math.sin(p * PI * 2) * arc + 2 * PI * ease(0.575, 0.964, p)
      roll = 0.12 * arc * (1 - latch)
    }
    if (act === 'zip') {
      height = -0.022
      lean = -0.153
      flip = 0.084 * Math.sin(p * PI * 2)
      roll = -0.11 * arc
    }
    if (release) {
      turn += side * release * 1.47
      roll += side * 0.45 * release
      lean -= 0.26 * release
    }
    if (act === 'run') {
      height -= land * 0.098
      lean += land * 0.35
      roll += 0.013 * sw
    }
    if (fall) {
      flip = -r.fallen * 2.7
      roll += r.fallen * 1.8
    }
    if (portrait) {
      height = 0.005 * Math.sin(2.6 * time)
      lean = 0.04 + 0.018 * Math.sin(time * 2.5)
      roll = 0.014
      turn = 0.24
    }
    if (act === 'photo') {
      lean = 0.48
      turn = 0.5
      roll = -0.17
      height = 0
    }
    const rot = (n, x = 0, y = 0, z = 0) => b[n].rotation.set(x, y, z, 'YXZ')
    rot('Hips', flip, turn - sw * (armed ? 0.015 : act === 'run' ? 0.009 : 0.1), roll)
    b.Hips.position.set(0, 412 + height * 451, 10)
    rot('Spine', lean * 0.55, portrait ? -0.32 : sw * (armed ? 0.025 : 0.18))
    rot('Chest', lean * 0.45, sw * (armed ? 0.018 : 0.11))
    rot('Neck', -lean * 0.47)
    rot(
      'Head',
      -lean * 0.25,
      portrait ? 0.14 + 0.19 * Math.sin(time * 1.18) : -sw * 0.18 - tilt * 0.19,
      -roll * 0.45,
    )
    for (let k of [-1, 1]) {
      let l = k === 1 ? 'Left' : 'Right',
        q = sw * k
      let a = 0.26 + q * 0.93,
        e = -1.38 + q * 0.29,
        spread = 0.025,
        thigh = -0.51 - q * 0.92,
        shin = 0.59 + Math.max(0, -Math.cos(beat) * k) * 1.29,
        ankle = -(thigh + shin) * 0.66 + 0.28
      if (portrait) {
        thigh = -0.28 + k * 0.16
        shin = 0.47 - k * 0.15
        ankle = -0.19
        a = 0.15 - k * 0.2
        e = -0.44
        spread = 0.02
      }
      if (act === 'jump' || act === 'spring' || act === 'photo') {
        a = k > 0 ? 0.97 : -1.19
        e = k > 0 ? -0.61 : -1.26
        spread = 0.42
        thigh = k > 0 ? -1.62 : 0.19
        shin = k > 0 ? 1.04 : 1.34
        ankle = k > 0 ? 0.5 : -0.68
        if (act === 'spring') {
          thigh -= arc * 0.74
          shin += arc * 0.69
        }
        if (act === 'jump') {
          const swing = ease(0.12, 0.88, p),
            lead = k * (r.lane || -r.rollSide)
          thigh = -0.49 - 0.54 * arc + lead * (1.41 * swing - 0.9)
          shin = 0.72 + 0.77 * arc - 0.31 * lead
          ankle = 0.28 - 0.5 * lead * (2 * swing - 1)
          a = -0.13 + lead * (1.23 - 2.05 * swing)
          e = -0.66 - 0.54 * arc
          spread = 0.26 + 0.55 * arc
        }
      }
      if (act === 'wall') {
        spread = k === side ? 0.66 : 0.21
        e = -0.76
        thigh -= 0.1
        shin += 0.2
        spread += push * 0.57
        a = mix(a, -0.44, push)
        thigh = mix(thigh, k === side ? -1.29 : -0.21, push)
      }
      if (armed) {
        let reach = act === 'bar' ? (p - 0.5) * -5.6 : 0.08
        a = mix(-1.1 + q * 0.61, -PI + reach, latch)
        e = mix(-1.15, 0.06, latch)
        spread = mix(0.28, -0.28, latch)
        thigh = -0.26 + 0.41 * k
        shin = 0.68 + 0.45 * k
        ankle = -0.19
        if (act === 'bar' && p > 0.57) {
          thigh -= 1.36
          shin += 0.8
          a += 1.86 * ease(0.57, 0.77, p)
          spread += 0.15 * ease(0.57, 0.73, p)
        }
      }
      if (act === 'slide') {
        thigh = -1.35 - (k === 1 ? 0.53 : 0)
        shin = k === 1 ? 1.53 : 0.08
        ankle = 0.37
        a = 1.72
        e = -0.12
        spread = 0.1
      }
      if (act === 'run') {
        const phase = (s / stride + (k === 1 ? 0 : 0.5)) % 1
        let gait = stepPose(phase, b.Hips.position.y, shoe, slope)
        thigh = gait.thigh
        shin = gait.shin
        ankle = gait.ankle
        a = 0.21 + 1.09 * q
        e = -1.32 - 0.12 * q
        spread = 0.095 + 0.08 * Math.abs(tilt)
      }
      if (release) {
        thigh = mix(thigh, k === side ? -1.87 : 0.42, release)
        shin = mix(shin, k === side ? 0.47 : 1.65, release)
        a = mix(a, k === side ? 0.29 : -0.95, release)
        spread += release * 0.76
      }
      if (fall) {
        a = -1.53 + q
        e = -0.38
        spread = 1.13
        thigh -= k * 0.41
      }
      rot(l + 'Arm', a, 0, k * spread)
      rot(l + 'ForeArm', e)
      rot(l + 'Hand', 0, q * 0.28)
      rot(l + 'UpLeg', thigh, 0, k * (portrait ? 0.072 : act === 'run' ? 0.008 : 0.025))
      rot(l + 'Leg', shin)
      rot(l + 'Foot', ankle)
    }
    if (!portrait) landPose(r, slope)
  }
  const joints = Object.values(b),
    from = joints.map(() => new T.Quaternion()),
    root = new T.Vector3()
  let last = '',
    blend = 0
  function animate(r, t, dt) {
    if (last && last !== r.act && r.s > 1) {
      blend = 0.098 / paceScale
      root.copy(b.Hips.position)
      joints.forEach((o, i) => from[i].copy(o.quaternion))
    }
    if (r.rollPhase >= 0 || r.s <= 1) blend = 0
    last = r.act
    pose(r, t)
    if (blend > 0) {
      blend = Math.max(0, blend - dt)
      const f = ease(0, 0.098 / paceScale, blend)
      joints.forEach((o, i) => o.quaternion.slerp(from[i], f))
      b.Hips.position.lerp(root, f)
    }
  }
  return { group, pose, b, hands, animate }
}
