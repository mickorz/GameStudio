import * as T from 'three'
import { plasterLight, stucco } from '../render/stucco.js'
import { marketMap } from './market-map.js'
import { wetShader } from '../render/wet-shading.js'
import { hardware } from '../render/hardware.js'
import { serviceMap, substrate } from './finish.js'
// RG stores mineral deposits and fine wear, BA stores the slope of the same tileable height field.
function weather() {
  const N = 256,
    at = (x, y) => (x & 255) + N * (y & 255),
    h = new Float32Array(N * N)
  let seed = 56247
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const smooth = (t) => t * t * (3 - 2 * t),
    out = new Uint8Array(N * N * 4)
  for (let step = 64; step >= 1; step /= 2) {
    let n = Float32Array.from(h, () => rand() - 0.5)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let a = x - (x % step),
          b = y - (y % step),
          u = smooth((x - a) / step),
          v = smooth((y - b) / step)
        let l = n[at(a, b)] * (1 - u) + n[at(a + step, b)] * u,
          r = n[at(a, b + step)] * (1 - u) + n[at(a + step, b + step)] * u
        h[at(x, y)] += (l * (1 - v) + r * v) * Math.pow(step, 0.38)
      }
  }
  const clip = (n) => Math.min(255, Math.max(0, 128 + 76 * n))
  for (let i = 0; i < h.length; i++) {
    let x = i % N,
      y = i >> 8
    out.set(
      [
        clip(h[i] * 0.29),
        rand() * 255,
        clip(h[at(x - 1, y)] - h[at(x + 1, y)]),
        clip(h[at(x, y - 1)] - h[at(x, y + 1)]),
      ],
      4 * i,
    )
  }
  const t = new T.DataTexture(out, N, N)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipMapLinearFilter
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
// Signage is a single original atlas, sampled only by the mounted sign and stencil quads.
function signage() {
  let paper = document.createElement('canvas')
  paper.width = 1024
  paper.height = 2048
  let ctx = paper.getContext('2d')
  const marks = [
    ['01', 'CLOUD   /   QUAY', '#167c91'],
    ['02', 'DOCK   /   LIFT', '#b95020'],
    ['03', 'SKY   /   GRID', '#6146a6'],
    ['04', 'CENTRAL   /   RAIL', '#105caa'],
    ['AERO', 'SKYLINE     TRANSIT', '#046782'],
    ['N 46', 'CARGO     SYSTEMS', '#203447'],
    ['VOLT', 'OFFSHORE    GRID', '#413382'],
    ['ORBIT', 'NIGHT     EXPRESS', '#952254'],
    ['云 港', 'AERIAL   PORT', '#156379'],
    ['货 运', 'FREIGHT    LIFT', '#a05323'],
    ['风 场', 'TURBINE     03', '#365092'],
    ['换 乘', 'TERMINAL   04', '#114193'],
    ['2046', 'RUN   /   SERVICE', '#164063'],
    ['CAUTION', 'LOADING    ZONE', '#303843'],
    ['AIR', 'CLEAN    ENERGY', '#076478'],
    ['RELAY', '04    /    LOOP', '#196199'],
  ]
  marks.forEach(([name, sub, col], i) => {
    ctx.save()
    ctx.translate((i % 2) * 512, (i >> 1) * 256)
    ctx.fillStyle = col
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#03172b'
    ctx.fillRect(0, 187, 512, 69)
    ctx.strokeStyle = '#f2f4e4'
    ctx.lineWidth = 5
    ctx.strokeRect(9, 9, 494, 238)
    ctx.fillStyle = i % 2 ? '#ffbe5b' : '#66fff4'
    for (let j = 0; j < 3; j++) {
      ctx.setTransform(1, 0, -0.33, 1, (i % 2) * 512 + 68 + j * 24, (i >> 1) * 256 + 32)
      ctx.fillRect(0, 0, 15, 116)
    }
    ctx.restore()
    ctx.save()
    ctx.translate((i % 2) * 512, (i >> 1) * 256)
    ctx.fillStyle = '#f3fff7'
    ctx.textAlign = 'center'
    ctx.font = 'italic 1000 170px Arial, Microsoft YaHei, sans-serif'
    ctx.fillText(name, 300, 151, 350)
    ctx.font = 'bold 34px Arial'
    ctx.fillText(sub, 256, 229, 452)
    ctx.restore()
  })
  const tex = new T.CanvasTexture(paper)
  tex.flipY = false
  tex.anisotropy = 4
  return tex
}
let facades, grain, signs, trim, scuffs
const vars = `uniform vec3 keyDir,fill,zenith,horizon,mist,keyTint;uniform float amber,night,dusk,clock,poster;`
const util = `
 float hash(vec2 a){vec3 p=fract(vec3(a.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float sq(float a){return a*a;}
 float sat(float x){return clamp(x,0.,1.);}
 vec3 skyColor(vec3 ray){
  float k=max(0.,dot(ray,keyDir));
  vec3 c=mix(horizon,zenith,smoothstep(-.035,.58,ray.y));
  c+=keyTint*(.18*pow(k,8.)+.72*pow(k,60.)+3.*pow(k,800.))*(1.-night*.8);
  return c;
 }`
export function sky(scene, u) {
  grain ??= weather()
  const dome = new T.Mesh(
    new T.SphereGeometry(440, 32, 24),
    new T.ShaderMaterial({
      uniforms: { ...u, grain: { value: grain } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader:
        vars +
        util +
        `
 varying vec3 ray;uniform sampler2D grain;
 void main(){
 vec3 r=normalize(ray),c=skyColor(r);
 vec2 p=r.xz/max(.06,r.y+.04)*vec2(.104,.238)+vec2(clock*.002,0.);
 float a=texture2D(grain,p).r*.62+texture2D(grain,p*2.51).r*.28+texture2D(grain,p*6.01).r*.1;
 // A distant cirrus veil and a denser sheet, with sun-facing cloud rims.
 vec2 w=p*vec2(.64,3.25)+vec2(clock*.0018,.17);
 float thin=texture2D(grain,w).r*.62+texture2D(grain,w*3.6).r*.38;
 c=mix(c,mist*.67+keyTint*.57,.38*smoothstep(.54,.82,thin)*smoothstep(.015,.46,r.y));
 float b=smoothstep(.435,.66,a)*smoothstep(-.035,.155,r.y);
 float toward=texture2D(grain,p+keyDir.xz*.037).r;
 float sidelight=sat(.56+1.45*(a-toward));
 float corona=pow(sat(dot(keyDir,r)),5.);
 vec3 scatter=mix(mist*.8+zenith*.19,horizon*1.17,sidelight*.97);
 scatter+=keyTint*(.3+.7*corona)*(1.-smoothstep(.45,.62,a));
 c=mix(c,scatter,b*(.87-.48*night));
 c=mix(c,mist,smoothstep(.0,.26,-r.y));
 c+=step(.996,hash(floor(r.xz*395.)))*night*smoothstep(.16,.62,r.y)*.67;
 if(poster>.5)c=mix(vec3(.025,.15,.98),vec3(.01,.73,1.),step(.48,b));
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = -2
  scene.add(dome)
}
// World-distance markings live in the same UVs as the bridge plates. When a
// plate releases, every part of the chevron on that plate follows it exactly.
const wayfinding = `
vec3 deckInk(vec2 uv,vec3 baseCoat) {
 float t=mod(uv.y,144.),x=abs(uv.x);
 if(t>=41.46&&t<48.){
  float along=abs(mod(t-42.+.73,1.46)-.73);
  if(t<45.46&&along<.52&&abs(x+along*1.17-1.36)<.17)return vec3(1.,.88,.22);
  if(t>47.82&&x<.76)return vec3(1.,.172,.044);
  if(t>=45.16&&x<.544){
   float tooth=(t-45.16)/.44;
   if(tooth<6.&&fract(tooth)<.30)return mix(vec3(.89,.295,.055),vec3(.031,.07,.119),mod(floor(tooth),2.));
  }
 }
 if(uv.y>=144.&&uv.y<433.&&t<1.&&x<3.5)
  return mix(vec3(.027,.081,.124),vec3(.94,.98,1.),mod(floor(uv.x*2.)+floor(t*2.),2.));
 return baseCoat;
}
`
export function surface(u, whitebox) {
  grain ??= weather()
  signs ??= signage()
  trim ??= serviceMap()
  scuffs ??= substrate()
  facades ??= hardware()
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...u,
      whitebox: { value: +whitebox },
      grain: { value: grain },
      signs: { value: signs },
      stuccoTex: { value: stucco() },
      market: { value: marketMap() },
      parts: { value: facades },
      trimMap: { value: trim },
      wearMap: { value: scuffs },
      cityField: { value: null },
    },
    vertexShader: `attribute vec3 tone;attribute float kind;attribute vec2 unit;
 varying vec3 P,C;varying vec2 U;varying float classId;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;classId=kind;C=tone;U=unit;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    // Single-pass material for unaccelerated WebGL. Keep authored UVs, silhouettes,
    // district colours, warning strips and lighting. No extra camera passes.
    fragmentShader: u.software.value
      ? vars +
        wayfinding +
        `
 varying vec3 P,C;varying vec2 U;varying float classId;
 uniform sampler2D signs,market,grain;
 uniform float cut,base;
 void main(){
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  if(1./gl_FragCoord.w<cut&&P.y>base+.19)discard;
  float k=floor(classId+.5);
  vec3 ray=cameraPosition-P;
  float d=length(ray);
  float sun=max(0.,dot(n,keyDir));
  vec3 c=C*(fill+.22+keyTint*sun*.85);
  if(k==47.||k==2.||k==7.||k==9.||k==29.)c=C*1.18;
  else if(k==46.||k==3.){
   float a=clamp(1.-abs(dot(n,ray/d)),0.,1.);
   float w=texture2D(grain,P.xz*.18).r;
   c=mix(c,zenith+.14,a*(.19+.24*w));
   if(k==3.)c=deckInk(U,c);
  }else if(k>=30.&&k<46.){
   float id=k-30.;
   vec2 st=id<8.?(vec2(id,0.)+.008+.984*U)*vec2(.125,.5):(vec2(mod(id,4.),floor(id*.25))+.009+.982*U)*.25;
   c=texture2D(market,st).rgb;
  }else if(k>=10.&&k<26.){
   vec2 st=(vec2(mod(k-10.,2.),floor((k-10.)*.5))+.01+.98*U)/vec2(2.,8.);
   c=texture2D(signs,st).rgb;
  }
  gl_FragColor=vec4(mix(c,mist,smoothstep(7.,150.,d)),1.);
 }`
      : vars +
        util +
        wayfinding +
        `
 varying vec3 P,C;varying vec2 U;varying float classId;
 uniform sampler2D stuccoTex,market,parts,grain,shadowZ,reflectionMap,signs,trimMap,wearMap,cityField;
 uniform mat4 lightVP,mirrorVP;
 uniform vec4 lamps[8];uniform vec3 rgb[8];
 uniform float shadowSize,cut,base,whitebox,under,economy;
${plasterLight}
${wetShader}
 // Four lateral samples of the five-decimetre roof field, weighted by receiver height.
 vec4 roof(vec2 delta,float h){
  vec2 p=(P.xz+vec2(80.,580.)+delta)/vec2(160.,640.);
  vec4 sampleRoof=texture2D(cityField,p);
  float dh=sampleRoof.a*127.5-30.-h;
  float block=smoothstep(-.6,1.45,dh/length(delta));
  return vec4(sampleRoof.rgb*block,block);
 }
 // GGX normal distribution, Schlick Fresnel and separable visibility.
 vec3 directGGX(vec3 n,vec3 v,vec3 l,float rough,vec3 f0){
  vec3 h=normalize(v+l);
  float nv=max(.025,dot(n,v)),nl=max(0.,dot(n,l)),nh=sat(dot(n,h));
  float a2=sq(sq(max(.22,rough)));
  float D=a2/(3.141593*sq(nh*nh*(a2-1.)+1.)+.00001);
  float k=sq(rough+1.)*.125;
  float G=.25/(mix(nl,1.,k)*mix(nv,1.,k));
  vec3 F=mix(f0,vec3(1.),pow(1.-sat(dot(v,h)),5.));
  return F*(D*G*nl);
 }
 float shade(vec3 n){
  vec3 p=(lightVP*vec4(P+n*.039,1.)).xyz*.5+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>=.499||p.z>1.||p.z<0.)return 1.;
  // Separable tent weights vary continuously across texel boundaries.
  vec2 grid=p.xy/shadowSize,sub=fract(grid)-.5;
  vec2 origin=(floor(grid)+.5)*shadowSize;
  float v=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 delta=vec2(float(i),float(j));
   vec2 q=abs(sub-delta);
   vec2 w=mix(.75-q*q,.5*(1.5-q)*(1.5-q),step(vec2(.5),q));
   v+=w.x*w.y*step(p.z-.00031,texture2D(shadowZ,origin+delta*shadowSize).r);
  }
  return mix(v,1.,smoothstep(.405,.499,edge));
 }
 float seam(float x,float width){
  float a=clamp(fwidth(x),.0002,.24);
  return 1.-smoothstep(width-a*.46,width+a*.53,abs(fract(x+.5)-.5));
 }
 void main(){
 float wall=floor(classId+.5);float K=wall>=50.?26.:wall;vec3 n=normalize(cross(dFdx(P),dFdy(P)));
 if(under==1.&&(dot(deckPlane,vec4(P,1.))<.013||K==3.))discard;
 if(under==2.&&K==46.)discard;
 if(1./gl_FragCoord.w<cut&&P.y>base+.19)discard;
 vec3 v=cameraPosition-P;float d=length(v);v/=d;
 if(d>296.)discard;
 if(whitebox>.5){
 float f=dot(n,normalize(vec3(-.65,1.,.43)));
 vec3 c=K==2.?C:mix(vec3(.42,.56,.69),vec3(.95),smoothstep(-.35,.86,f))*(.44+.55*C.g);
 gl_FragColor=vec4(mix(c,vec3(.83,.92,.96),1.-exp(-d*.006)),1.);return;
 }
 vec3 c=C,e=vec3(0.);float rough=.64,metal=.16,ao=1.,wet=0.,glaze=0.,puddle=0.;
 vec2 uv=abs(n.y)>.72?P.xz:vec2(abs(n.z)>.66?P.x:P.z,P.y);
 vec4 m=texture2D(grain,uv*.235),b=texture2D(grain,uv*1.22);
 vec4 scratches=texture2D(wearMap,uv*.658);
 vec2 tilt=(m.ba-.5)+(b.ba-.5)*.36+(scratches.ba-.5)*.41;
 vec3 flatN=n;
 vec2 edge=min(U,1.-U);
 vec2 meter=edge/max(vec2(.0001),fwidth(U))*d*.00135;
 float border=min(meter.x,meter.y);
 float wear=smoothstep(.59,.89,b.r*.66+m.g*.34+scratches.r*.47);
 float sun=dot(n,keyDir);
 float vis=sun<0.||d>57.?1.:shade(n);
 float fade=1.-smoothstep(18.,72.,d);
 float sky=sat(.48+.52*n.y);
 if(K==1.){
  // Staggered glazing, mullions, louvres, recessed warm offices and reflected sky.
  vec2 g=vec2((P.x+P.z)*.59,P.y*.34),f=fract(g);
  float room=hash(floor(g)),row=hash(vec2(floor(g.y),floor(g.x/5.)));
  float win=(1.-seam(g.x,.031))*smoothstep(.15,.21,f.y)*(1.-seam(g.y,.044));
  glaze=win;
  float office=step(.79-night*.26,row*.59+room*.41);
  vec3 R=reflect(-v,n);
  vec3 env=skyColor(R)*(.295+.25*smoothstep(-.12,.58,R.y));
  float skyLine=hash(floor(vec2((R.x+R.z)*10.,.46)))*.59-.1;
  env*=.43+.57*smoothstep(skyLine,skyLine+.03,R.y);
  c=mix(C*.26,C*(.72+row*.53),win);
  c+=win*env*(.41+room*.4);
  c*=.65+.35*smoothstep(.02,.44,f.y);
  c+=step(.944,f.y)*.13*win;
  e=office*mix(vec3(1.,.64,.34),vec3(.41,.8,1.),step(.5,room))*win*(.21+.54*night+.14*dusk)*(.58+.36*step(.55,fract(f.y*6.)));
  // Parallax reveals the recessed ceiling and mullion shadows at oblique angles.
  vec2 eye=vec2(dot(vec3(n.z,0.,-n.x),v),v.y)/max(.28,abs(dot(n,v)));
  vec2 roomUV=f-eye*vec2(.16,.11);
  float behind=step(.04,roomUV.x)*step(roomUV.x,.96)*step(.21,roomUV.y)*step(roomUV.y,.98);
  float led=step(.754,roomUV.y)*step(roomUV.y,.807)*step(.18,roomUV.x)*step(roomUV.x,.82);
  c*=1.-.28*(1.-behind)*win*fade;
  e*=.54+.46*behind;
  e+=mix(vec3(1.,.8,.54),vec3(.53,.87,1.),step(.53,room))*led*office*win*.54*fade;
  c+=env*win*(.27+.23*amber);
  e+=vec3(.13,.17,.23)*win*seam(g.x,.008);
  rough=.23;metal=.31;
 }else if(K==3.){
  // Local track coordinates keep the plates, traction strips and grooves aligned through banked turns.
  float lane=U.x,t=U.y,sw=C.r*10.,r=sw-abs(lane);
  vec2 plate=vec2(lane/2.55+.5,t*.3333333);
  float key=hash(floor(plate));
  float gap=max(seam(plate.x,.0038),seam(plate.y,.004));
  float lip=max(seam(plate.x+.006,.003),seam(plate.y+.006,.003));
  vec2 p=(.5-abs(fract(plate)-.5))*vec2(2.55,3.);
  float groove=1.-smoothstep(.006,.017,abs(min(p.x,p.y)-.088));
  float rivet=1.-smoothstep(.018,.032,length(p-vec2(.16)));
  float dash=seam(lane/2.55+.5,.016)*smoothstep(.1,.14,fract(t*.3333))*(1.-smoothstep(.38,.4,fract(t*.3333)));
  float oil=texture2D(grain,vec2(lane*.16,t*.093)).r;
  vec4 scrape=texture2D(wearMap,vec2(lane*.41,t*.51));
  vec3 marks=texture2D(trimMap,plate*.25).rgb;
  float stripe=1.-smoothstep(.055,.091,abs(abs(fract(plate.x)-.5)-.255));
  float tracks=stripe*texture2D(grain,vec2(lane*1.3,t*.04)).r;
  // Retain the painted centre marks and the roughness of the two dry wheel paths.
  float runoff=smoothstep(.37,1.63,abs(lane))*smoothstep(.24,.58,r);
  float height=oil+.296*(m.r-.5)+.129*runoff-.121*tracks-.043*(1.-runoff)-.12*gap;
  float film=smoothstep(.28,.61,height);
  puddle=smoothstep(.532,.642,height)*smoothstep(.14,.72,r);
  float lipWater=smoothstep(.49,.531,height)*(1.-smoothstep(.53,.58,height));
  wet=(.26*film+.74*puddle)*(.73+.27*smoothstep(.08,.29,r));
  vec2 wave=waterSlope(P.xz,d);
  e+=vec3(.021,.044,.057)*lipWater*fade;
  tilt=mix(.77*tilt+.18*(scrape.ba-.5),.124*tilt+wave,puddle);
  tilt+=lipWater*.055*(m.ba-.5);
  float strip=smoothstep(.52,.57,r);
  vec3 alloy=mix(vec3(.117,.237,.318),vec3(.398,.502,.566),key*.69+.16);
  // Porcelain blue edging in the port, oxidized iron at the freight dock.
  float port=1.-amber-dusk-night;
  alloy*=vec3(1.)+port*vec3(-.18,.088,.085)+amber*vec3(.18,.02,-.049);
  float band=step(.57,r)*(1.-smoothstep(.81,.835,r));
  alloy=mix(alloy,mix(vec3(.008,.492,.638),vec3(.869,.339,.081),amber),band*(.79-.5*wear));
  alloy*=.87+.18*m.r+.09*b.g-.14*oil;
  vec3 rail=vec3(.22,.29,.35)*(.83+.15*b.g+.22*m.r);
  rail*=1.-.64*seam(t*5.,.22)*smoothstep(.13,.16,r)*(1.-smoothstep(.37,.39,r));
  c=mix(rail,alloy,strip);
  c=mix(c,vec3(.96,.64,.22),step(.438,r)*(1.-step(.497,r))*(.95-.52*wear));
  c*=1.-.74*gap-.18*rivet*fade-.18*groove*fade;
  c+=.135*lip*fade+.16*dash*strip;
  float patina=sat(.98-.83*wear-.38*scrape.r-.23*tracks);
  c=mix(c,vec3(.95,.69,.21),marks.r*patina*strip);
  c=mix(c,vec3(.85,.9,.93),marks.g*patina*strip);
  c*=1.-.66*marks.b*strip;
  float cutSteel=sat(.65*scratches.r+.71*scrape.r+.37*lip);
  c*=1.-.42*wet-.105*tracks;
  c+=vec3(.10,.103,.108)*cutSteel;
  rough=clamp(.58-.448*wet+.092*(scrape.g-.5)-.16*cutSteel+.06*marks.b,.104,.8);
  metal=mix(.26+.54*cutSteel,.06,wet);
  ao=.59+.41*smoothstep(.02,.85,r);
  e+=vec3(.04,.65,.91)*exp(-r*3.)*(.68+night);
  n=normalize(n+vec3(tilt.x,0.,tilt.y)*(.075+.036*wet));
 }else if(K==46.){
  c=vec3(.042,.124,.17);metal=.67;rough=.126;
 }else if(K==47.){
  c=C*.058;
  e=C*(under==1.?2.65:1.46);
 }else if(K==9.){
  c*=.84+.16*m.r;
  e+=C*(.197+.22*night);rough=.41;metal=.28;
 }else if(K>=30.){
  float id=K-30.;
  vec2 st=id<8.?(vec2(id,0.)+.008+.984*U)*vec2(.125,.5):(vec2(mod(id,4.),floor(id*.25))+.009+.982*U)*.25;
  vec3 ink=texture2D(market,st).rgb;
  float flash=.5+.5*pow(.5+.5*cos(clock*1.67+P.z*.18),3.);
  float glow=id==12.?.184:id==0.||id==2.?(.399+.24*flash):id==13.?.54:.45;
  c=ink*.53;e=ink*glow;
  if(id==0.||id==2.)e+=vec3(.21,.095,.048)*flash*smoothstep(.3,.94,ink.r);
  rough=.77;metal=.06;
 }else if(K==26.){
  vec3 spill;float shadow;
  c=mineral(C,P,n,U,uv,wall,fade,border,m,spill,shadow);
  ao*=shadow;
  e+=c*.151*shadow+spill;
  rough=.92;metal=.012;
  n=normalize(n+vec3(tilt.x,tilt.y,tilt.x)*.048*fade);
 }else if(K==27.||K==28.){
  c=mix(c,vec3(.22,.091,.065),wear*.48);
  e+=C*(K==28.?.39:.12);
  rough=.46;metal=.35;
  if(K==28.)c*=.68+.35*b.g;
 }else if(K==29.){
  float ribs=.77+.17*cos(P.y*82.)+.06*cos(P.y*164.);
  float glow=pow(max(0.,dot(v,n)),2.);
  e=mix(vec3(.58,.058,.013),vec3(1.32,.518,.141),glow)*ribs;
  c=vec3(.34,.038,.01);metal=.018;rough=.88;
 }else if(K>=10.){
  float i=floor(K+.01)-10.;
  vec2 xy=(vec2(mod(i,2.),floor(i*.5))+mix(vec2(.01),vec2(.99),U))/vec2(2.,8.);
  vec3 ink=texture2D(signs,xy).rgb;
  c=ink*.32;e=ink*(.57+.39*night+.065*sin(45.*P.y));
  rough=.4;
 }else if(K==2.||K==7.){
  c*=.1;e=C*(K==7.?(.61+.39*sin(clock*4.+P.z*.06)):1.);
 }else{
  if(K==4.){rough=.32;metal=.68;c+=vec3(.06,.072,.077)*sq(m.r);}
  if(K==8.){rough=.81;metal=.018;e+=c*(.15*sat(-sun)+.073*sky);c*=.81+.39*m.r;}
  if(K==5.){
   c*=.81+.143*m.r;rough=.43;
   float seamline=max(seam(uv.x*.48,.012),seam(P.y*.72,.012));
   c*=1.-.41*seamline;
   e+=C*.12;
  }
  if(K==6.){
   e=C*.46;rough=.35;
   c*=.88+.11*step(.32,fract(uv.y*30.));
   c=mix(c,vec3(.58,.47,.32),wear*.4);
  }
  // Project hardware along vertical faces. Signed horizontal tangent keeps the stencil upright on each bank.
  if(d<64.&&abs(n.y)<.42&&(K==0.||K==4.||K==5.)){
   vec2 plane=vec2((abs(n.z)>.66?P.x*sign(n.z):-P.z*sign(n.x))*.356,-P.y*.36);
   float id=K==5.?2.:floor(hash(floor(plane)+.59)*4.);
   vec2 tile=vec2(mod(id,2.),floor(id*.5));
   vec2 scaled=.5*plane;
   vec3 hw=textureGrad(parts,.5*(tile+mix(vec2(.007),vec2(.993),fract(plane))),dFdx(scaled),dFdy(scaled)).rgb;
   vec3 enamel=mix(vec3(.006,.545,.715),vec3(.995,.299,.038),sat(amber+.83*step(1.5,id)));
   enamel=mix(enamel,vec3(.62,.127,.384),dusk*.65);
   float detail=step(.64,hash(floor(plane*.5)+3.9));
   float show=(K==4.?.18*detail:K==5.?.68:detail*.86)*fade;
   float residue=sat(1.-.74*wear-.64*scratches.r);
   c=mix(c,enamel,hw.r*show*residue);
   c=mix(c,vec3(.938,.87,.675),hw.g*show*residue);
   c*=1.-.88*show*hw.b;
   ao*=1.-.54*hw.b*show;
   rough=mix(rough,.29,show*hw.r);
   metal=mix(metal,.07,show*(hw.g+hw.r));
   // Lower ledges accumulate grime; fresh rain streaks cut through the dry oxide.
   float runoff=texture2D(grain,vec2(plane.x*3.,plane.y*.211)).r;
   float rust=smoothstep(.69,.94,runoff)*pow(fract(plane.y),3.);
   c=mix(c,vec3(.34,.108,.051),rust*show);
  }
  if(d<66.){
   float bevel=1.-smoothstep(.002,.036,border);
   c*=.8+.23*m.r+.15*b.g;
   float chip=fade*sat(bevel*(.31+.99*wear)+scratches.r*(.13+wear));
   c=mix(c,vec3(.62,.64,.65),.49*chip);
   c+=fade*bevel*(.045+.10*wear);
   rough=clamp(rough-.18*chip+.19*(scratches.g-.46),.18,.89);
   metal=mix(metal,.82,.68*chip);
   if((K==0.||K==4.)&&abs(n.y)<.6){
    vec2 panel=vec2(uv.x*.32,uv.y*.33);
    float cut=max(seam(panel.x,.0032),seam(panel.y,.0044));
    float finish=hash(floor(panel));
    float fastening=1.-smoothstep(.006,.012,length(abs(fract(panel)-.5)-vec2(.462)));
    c*=.95+.08*finish-fade*(.31*cut+.39*fastening);
    c+=.058*seam(panel.y+.007,.002)*fade;
    if(K==0.&&abs(n.y)>.425){
     vec2 xy=vec2(fract(panel.x),1.-fract(panel.y));
     vec3 service=texture2D(trimMap,(xy+floor(vec2(finish,fract(finish*3.17))*4.))*.25).rgb;
     float weight=fade*smoothstep(.23,.64,finish);
     c=mix(c,vec3(.84,.91,.96),service.g*weight*.67);
     c*=1.-weight*service.b*.52;
     c+=vec3(.39,.214,.061)*service.r*weight;
    }
   }
   float stain=texture2D(grain,uv*vec2(.61,.086)).r;
   c*=1.-.28*smoothstep(.6,.98,stain)*fade;
   n=normalize(n+vec3(tilt.x,tilt.y,tilt.x)*.064*fade);
  }
 }
 vec3 R=reflect(-v,n);
 float facing=sat(dot(n,v)),fres=pow(1.-facing,4.);
 float NdL=sat(dot(n,keyDir));
 vec3 cold=fill*(.52+.48*sky)+mix(vec3(.058,.036,.022),vec3(.07,.09,.16),night)*(1.-sky);
 if(under<.5&&economy<.5&&d<54.&&abs(P.x)<66.){
  vec2 origin=flatN.xz*1.25;
  vec4 walls=.25*(roof(origin+vec2(8.,3.),P.y)+roof(origin-vec2(8.,3.),P.y)+roof(origin+vec2(3.,-8.),P.y)+roof(origin-vec2(3.,-8.),P.y));
  float influence=1.-smoothstep(26.,54.,d);
  cold*=1.-walls.a*influence*.62;
  cold+=walls.rgb*keyTint*influence*.167;
 }
 vec3 bounce=mix(vec3(.13,.075,.032),vec3(.063,.18,.29),night);
 cold+=bounce*(1.-sky)*(.78+.24*amber);
 // Quiet cladding sits behind the action. Keep lit windows, route ink and signal lights independent.
 if(K==0.||K==1.||K==4.){
  float luma=dot(c,vec3(.26,.64,.10));
  c=mix(c,vec3(luma)*vec3(1.022,.986,.935),K==1.?.32:.58);
 }
 vec3 f0=mix(vec3(.041),c*c,metal);
 if(K==26.||K==27.||K==28.){
  NdL=mix(NdL,smoothstep(.25,.29,NdL)*.81,.74);
  cold+=vec3(.111,.12,.132);
 }
 vec3 l=cold+keyTint*(1.38*NdL*vis);
 vec3 diffuse=c*l*ao*(1.-.14*metal);
 vec3 glint=directGGX(n,v,keyDir,rough,f0);
 diffuse+=keyTint*vis*sqrt(max(vec3(0.),glint))*mix(.6,.23,rough);
 diffuse+=skyColor(R)*(.036+.56*fres)*metal*(1.-.6*rough);
 if(K==3.){
  vec3 env=deckBounce(R,tilt,rough,wet,d);
  float coat=(.027+.443*wet+.137*puddle)+(.193+.135*wet)*fres;
  // Keep the path of the runner quiet. Save the stronger image for the gutters.
  float centre=1.-smoothstep(.46,2.23,abs(U.x));
  coat*=1.-.228*centre-.117*smoothstep(7.,14.,d);
  diffuse=mix(diffuse,env,min(.753,coat)*ao);
  diffuse+=vec3(.14,.19,.29)*night*(.26-.21*wet);
 }else if(K==46.){
  diffuse=silverGlass(diffuse,R,fres,d);
 }
 if(under<.5&&d<20.&&(K==3.||K==4.||K==1.||K==46.||K==26.||K==27.)){
  float sheen=K==3.?wet:K==46.?.85:K==1.?glaze*.71:0.;
  diffuse+=edgeLight(n,R,sheen,rough,c,metal,d);
 }
 if(d<18.&&under<.5&&K!=2.){
  for(int i=0;i<8;i++){
   vec3 q=lamps[i].xyz-P;
   float D=dot(q,q),reach=lamps[i].w;
   if(D<reach*reach){
    vec3 a=q*inversesqrt(D+.0001);
    float fall=sq(1.-D/(reach*reach));
    float specular=pow(sat(dot(a,R)),mix(68.,6.,rough));
    if(K==3.)specular*=.74+2.41*wet;
    diffuse+=rgb[i]*fall*(.61*c*sat(dot(a,n))+(.147+metal*.48)*specular);
   }
  }
 }
 // Large luminaires wash the lower structural bays, with a hard lintel and a softer falloff below.
 if((K<6.||K==26.)&&K!=2.&&K!=3.&&abs(flatN.y)<.45){
  float lateral=dot(flatN,vec3(.73,0.,.68));
  float band=fract((P.y-base+3.8)*.098+floor((P.x+P.z)*.051)*.161);
  float pool=smoothstep(.08,.82,band)*(1.-smoothstep(.84,.86,band));
  float bay=smoothstep(.19,.68,hash(floor(vec2((P.x+P.z)*.051,(P.y-base+3.8)*.098))));
  vec3 wash=mix(vec3(.024,.215,.337),vec3(.641,.268,.087),smoothstep(-.5,.6,lateral));
  wash=mix(wash,vec3(.735,.103,.044),amber*.71+dusk*.36);
  diffuse+=wash*c*pool*bay*fade;
 }
 vec3 col=diffuse+e;
 if(K==3.)col=deckInk(U,col);
 float mistHeight=max(0.,base-P.y);
 float fog=1.-exp(-max(0.,d-8.)*(.0047+night*.0026+amber*.002)-max(0.,base-P.y-5.)*.027);
 vec3 air=mix(mist,horizon,smoothstep(.16,.96,dot(-v,keyDir))*.67);
 air=mix(air,zenith+.10,smoothstep(9.,83.,mistHeight)*.68);
 air+=keyTint*(.13+.135*amber)*pow(sat(dot(-v,keyDir)),14.);
 col=mix(col,air,sat(fog));
 if(K!=2.&&K!=6.&&K!=7.&&K!=9.&&K<10.){
  float luma=dot(col,vec3(.25,.66,.09));
  float distanceFade=smoothstep(20.,78.,d);
  col=mix(col,luma*vec3(.96,1.,1.05),(K==3.?.02:.09)+.25*distanceFade+(K==3.?.04:.18)*dusk);
 }
 // Sample the same shadow volume through the urban haze, including the gaps in the overhead trusses.
 if(under<.5&&economy<.5&&night<.94&&d>6.){
  float beam=0.,jitter=hash(gl_FragCoord.xy);
  vec3 ray=-v*min(d,23.)/8.;
  for(int i=0;i<8;i++){
   vec3 p=(lightVP*vec4(cameraPosition+ray*(float(i)+jitter),1.)).xyz*.5+.5;
   beam+=step(p.z,texture2D(shadowZ,p.xy).r);
  }
  col+=keyTint*beam*(.002+.013*pow(sat(dot(-v,keyDir)),3.))*smoothstep(6.,25.,d)*(1.-night);
 }
 // Roll bright highlights into the display range without neutralising coloured signals.
 if(K==26.){
  // Compress reflected white light. Retain the underlying hue on sunny walls.
  float high=max(col.r,max(col.g,col.b));
  col*=1.-.159*smoothstep(.628,1.36,high);
 }
 float peak=max(col.r,max(col.g,col.b));
 if(under>.5&&(K==6.||K==2.)&&min(C.g,C.b)>.77)col*=under==1.?.59:.67;\n if(peak>.77&&K!=2.&&K!=7.&&!(under==1.&&(K==47.||K==29.||K>=30.)))col*= (.77+.23*(1.-exp(-4.35*(peak-.77))))/peak;
 if(poster>.5&&under<.5){
  float y=dot(col,vec3(.24,.66,.1));
  vec3 ink=mix(vec3(.012,.014,.055),vec3(.018,.06,.312),smoothstep(.054,.082,y));
  ink=mix(ink,vec3(.008,.228,.991),smoothstep(.19,.203,y));
  ink=mix(ink,vec3(.004,.708,.997),smoothstep(.316,.338,y));
  ink=mix(ink,vec3(.274,1.,.722),smoothstep(.563,.57,y));
  if(K==2.||K==7.||K>28.||K==8.)ink=mix(vec3(.71,.004,.34),vec3(1.,.028,.589),smoothstep(.05,.44,y));
  col=ink;
 }
 gl_FragColor=vec4(col,1.);
 }`,
  })
}
